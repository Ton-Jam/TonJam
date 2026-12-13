import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { uploadBytesResumable } from 'firebase/storage';
import { auth } from '../lib/firebase';
import { validateFile } from '../lib/utils';
import { validateStorageFile, uploadAudio, uploadCover } from '../services/storageService';
import { validateMediaMagicBytes } from '../lib/serverSecurity';

vi.mock('axios', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
  },
}));

vi.mock('firebase/storage', () => ({
  ref: vi.fn((_storage, path) => ({ fullPath: path })),
  uploadBytesResumable: vi.fn(),
  getDownloadURL: vi.fn(),
}));

vi.mock('../lib/firebase', () => ({
  storage: {},
  auth: {
    currentUser: {
      uid: 'artist-uid-123',
      getIdToken: vi.fn().mockResolvedValue('mock-firebase-id-token'),
    },
  },
}));

function makeMockTaskWithError(code: string, message: string) {
  return {
    on: (_event: string, _onProgress: any, onError: (err: any) => void) => {
      onError({ code, message });
    },
  };
}

describe('Track Upload Pipeline & Resilient Fallback Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (auth as any).currentUser = {
      uid: 'artist-uid-123',
      getIdToken: vi.fn().mockResolvedValue('mock-firebase-id-token'),
    };
  });

  describe('1. Client File Validation with Generic / Empty Browser MIME Types', () => {
    it('accepts valid audio and artwork files when browser leaves type empty or application/octet-stream', () => {
      const flacEmpty = new File([new Uint8Array([0x66, 0x4c, 0x61, 0x43])], 'master.flac', { type: '' });
      const m4aOctet = new File([new Uint8Array([0x00, 0x00, 0x00, 0x20])], 'demo.m4a', {
        type: 'application/octet-stream',
      });
      const avifEmpty = new File([new Uint8Array([0x00, 0x00, 0x00, 0x1c])], 'cover.avif', { type: '' });

      expect(validateFile(flacEmpty, 'audio', 50).isValid).toBe(true);
      expect(validateFile(m4aOctet, 'audio', 50).isValid).toBe(true);
      expect(validateFile(avifEmpty, 'image', 10).isValid).toBe(true);

      expect(validateStorageFile(flacEmpty, 'audio').isValid).toBe(true);
      expect(validateStorageFile(m4aOctet, 'audio').isValid).toBe(true);
      expect(validateStorageFile(avifEmpty, 'image').isValid).toBe(true);
    });

    it('rejects SVG, executable files, and oversized tracks', () => {
      const svgFile = new File(['<svg><script>alert(1)</script></svg>'], 'cover.svg', {
        type: 'image/svg+xml',
      });
      const exeAsMp3 = new File(['MZ'], 'payload.exe', { type: 'application/x-msdownload' });
      const bigAudio = new File([new Uint8Array(16)], 'huge.mp3', { type: 'audio/mpeg' });
      Object.defineProperty(bigAudio, 'size', { value: 60 * 1024 * 1024 });

      expect(validateFile(svgFile, 'image', 10).isValid).toBe(false);
      expect(validateFile(exeAsMp3, 'audio', 50).isValid).toBe(false);
      expect(validateFile(bigAudio, 'audio', 50).isValid).toBe(false);

      expect(validateStorageFile(svgFile, 'image').isValid).toBe(false);
      expect(validateStorageFile(exeAsMp3, 'audio').isValid).toBe(false);
      expect(validateStorageFile(bigAudio, 'audio').isValid).toBe(false);
    });
  });

  describe('2. Resilient Storage Fallback (Firebase 404 -> Pinata IPFS -> Server /api/upload)', () => {
    it('falls back to Pinata IPFS when Firebase Storage bucket is unavailable (404)', async () => {
      (uploadBytesResumable as any).mockImplementation(() =>
        makeMockTaskWithError('storage/bucket-not-found', 'Firebase Storage: 404 Not Found')
      );

      (axios.post as any).mockResolvedValueOnce({
        data: {
          success: true,
          ipfsHash: 'QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG',
          ipfsUrl: 'https://gateway.pinata.cloud/ipfs/QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG',
        },
      });

      const audioFile = new File([new Uint8Array([0x49, 0x44, 0x33, 0x04])], 'track.mp3', {
        type: 'audio/mpeg',
      });

      const res = await uploadAudio(audioFile);

      expect(res.downloadUrl).toBe(
        'https://gateway.pinata.cloud/ipfs/QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG'
      );
      expect(axios.post).toHaveBeenCalledWith(
        '/api/pinata/upload',
        expect.any(FormData),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer mock-firebase-id-token',
          }),
        })
      );
    });

    it('falls back to authenticated /api/upload when both Firebase Storage and Pinata fail', async () => {
      (uploadBytesResumable as any).mockImplementation(() =>
        makeMockTaskWithError('storage/bucket-not-found', '404 Not Found')
      );

      (axios.post as any)
        .mockRejectedValueOnce({
          response: { data: { error: 'Pinata quota reached' } },
          message: 'Request failed with status code 502',
        })
        .mockResolvedValueOnce({
          data: {
            url: '/uploads/file-123-cover.webp',
            downloadUrl: '/uploads/file-123-cover.webp',
            coverUrl: '/uploads/file-123-cover.webp',
            filename: 'file-123-cover.webp',
            size: 12,
            contentType: 'image/webp',
          },
        });

      const coverFile = new File(
        [Buffer.from('RIFF\x00\x00\x00\x00WEBP')],
        'cover.webp',
        { type: '' }
      );
      const progressCalls: number[] = [];

      const res = await uploadCover(coverFile, (p) => progressCalls.push(p));

      expect(res.downloadUrl).toBe('/uploads/file-123-cover.webp');
      expect(progressCalls).toContain(100);
      expect(axios.post).toHaveBeenNthCalledWith(
        2,
        '/api/upload',
        expect.any(FormData),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer mock-firebase-id-token',
          }),
        })
      );
    });

    it('throws clear authentication error when /api/upload fallback runs without signed-in user', async () => {
      (auth as any).currentUser = null;
      (axios.post as any).mockRejectedValueOnce(new Error('Pinata unavailable'));

      const audioFile = new File([new Uint8Array([0x49, 0x44, 0x33, 0x04])], 'unauth.mp3', {
        type: 'audio/mpeg',
      });

      await expect(uploadAudio(audioFile)).rejects.toThrow(/Authentication required/i);
    });
  });

  describe('3. Server Magic-Byte Verification Alignment', () => {
    it('accepts valid M4A, WebM audio, and AVIF images even with generic MIME', () => {
      const m4aHeader = Buffer.from([
        0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20,
      ]);
      expect(validateMediaMagicBytes(m4aHeader, '.m4a', 'audio/m4a', 1024)).toMatchObject({
        valid: true,
        kind: 'audio',
      });
      expect(validateMediaMagicBytes(m4aHeader, '.m4a', 'application/octet-stream', 1024)).toMatchObject({
        valid: true,
        kind: 'audio',
      });

      const webmHeader = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
      expect(validateMediaMagicBytes(webmHeader, '.webm', 'audio/webm', 1024)).toMatchObject({
        valid: true,
        kind: 'audio',
      });

      const avifHeader = Buffer.from([
        0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
      ]);
      expect(validateMediaMagicBytes(avifHeader, '.avif', 'image/avif', 1024)).toMatchObject({
        valid: true,
        kind: 'image',
      });
    });

    it('still blocks masqueraded HTML/SVG/EXE payloads regardless of extension', () => {
      const htmlBuf = Buffer.from('<!DOCTYPE html><html><script>alert(1)</script></html>');
      expect(validateMediaMagicBytes(htmlBuf, '.jpg', 'image/jpeg', 512).valid).toBe(false);

      const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
      expect(validateMediaMagicBytes(svgBuf, '.webp', 'image/webp', 512).valid).toBe(false);

      const exeBuf = Buffer.from('MZ\x90\x00\x03\x00');
      expect(validateMediaMagicBytes(exeBuf, '.m4a', 'audio/m4a', 512).valid).toBe(false);
    });
  });
});
