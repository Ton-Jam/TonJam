import fs from 'fs';
import path from 'path';
import { TonClient, Address } from '@ton/ton';
import {
  type TonNetwork,
  getTonConfig,
  resolveTonNetwork,
  verifyChainMatchesNetwork,
  validateTonAddressForNetwork,
} from './tonConfig';

export const MAX_AUDIO_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.webm']);
export const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
export const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.sh', '.bat', '.cmd', '.bin', '.msi', '.js', '.mjs', '.cjs',
  '.py', '.php', '.vbs', '.scr', '.com', '.jar', '.apk', '.wsf', '.hta',
  '.svg', '.html', '.htm', '.xml',
]);

export const ALLOWED_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/ogg',
  'audio/flac',
  'audio/x-flac',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/mp4',
  'audio/webm',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export interface MediaValidationResult {
  valid: boolean;
  kind?: 'audio' | 'image';
  reason?: string;
}

/**
 * Inspects file header magic bytes and rejects SVG/HTML/XML masquerading as media.
 */
export function validateMediaMagicBytes(
  header: Buffer,
  ext: string,
  mimetype: string,
  sizeBytes: number
): MediaValidationResult {
  const lowerExt = ext.toLowerCase();
  const lowerMime = (mimetype || '').toLowerCase();

  if (BLOCKED_EXTENSIONS.has(lowerExt) || lowerMime.includes('svg') || lowerMime.includes('html') || lowerMime.includes('xml')) {
    return { valid: false, reason: `File type (${lowerExt || lowerMime}) is strictly prohibited.` };
  }

  const textHead = header.slice(0, Math.min(header.length, 256)).toString('utf8').trimStart().toLowerCase();
  if (
    textHead.startsWith('<svg') ||
    textHead.startsWith('<?xml') ||
    textHead.startsWith('<!doctype html') ||
    textHead.startsWith('<html') ||
    textHead.includes('<script')
  ) {
    return { valid: false, reason: 'SVG, XML, or HTML content is forbidden in media uploads.' };
  }

  const isImage = ALLOWED_IMAGE_EXTENSIONS.has(lowerExt) || lowerMime.startsWith('image/');
  const isAudio = ALLOWED_AUDIO_EXTENSIONS.has(lowerExt) || lowerMime.startsWith('audio/');

  if (!isImage && !isAudio) {
    return { valid: false, reason: `Unsupported media file type: ${lowerExt || lowerMime}` };
  }

  if (isImage) {
    if (sizeBytes > MAX_IMAGE_FILE_BYTES) {
      return { valid: false, reason: 'Image files must not exceed 10MB.' };
    }
    const isJpeg = header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isPng =
      header.length >= 8 &&
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a;
    const isGif =
      header.length >= 6 &&
      (header.slice(0, 6).toString('ascii') === 'GIF87a' || header.slice(0, 6).toString('ascii') === 'GIF89a');
    const isWebp =
      header.length >= 12 &&
      header.slice(0, 4).toString('ascii') === 'RIFF' &&
      header.slice(8, 12).toString('ascii') === 'WEBP';
    const isAvif =
      header.length >= 12 &&
      header.slice(4, 8).toString('ascii') === 'ftyp' &&
      (header.slice(8, 12).toString('ascii') === 'avif' || header.slice(8, 12).toString('ascii') === 'avis');

    if (!isJpeg && !isPng && !isGif && !isWebp && !isAvif) {
      return { valid: false, reason: 'Image file failed magic-byte signature verification.' };
    }
    return { valid: true, kind: 'image' };
  }

  // Audio validation
  if (sizeBytes > MAX_AUDIO_FILE_BYTES) {
    return { valid: false, reason: 'Audio files must not exceed 50MB.' };
  }

  const isId3 = header.length >= 3 && header.slice(0, 3).toString('ascii') === 'ID3';
  const isMp3Sync = header.length >= 2 && header[0] === 0xff && (header[1] & 0xe0) === 0xe0;
  const isWav =
    header.length >= 12 &&
    header.slice(0, 4).toString('ascii') === 'RIFF' &&
    header.slice(8, 12).toString('ascii') === 'WAVE';
  const isOgg = header.length >= 4 && header.slice(0, 4).toString('ascii') === 'OggS';
  const isFlac = header.length >= 4 && header.slice(0, 4).toString('ascii') === 'fLaC';
  const isFtyp = header.length >= 8 && header.slice(4, 8).toString('ascii') === 'ftyp';
  const isAdtsAac = header.length >= 2 && header[0] === 0xff && (header[1] === 0xf1 || header[1] === 0xf9);
  const isWebm =
    header.length >= 4 &&
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3;

  if (!isId3 && !isMp3Sync && !isWav && !isOgg && !isFlac && !isFtyp && !isAdtsAac && !isWebm) {
    return { valid: false, reason: 'Audio file failed magic-byte signature verification.' };
  }

  return { valid: true, kind: 'audio' };
}

export async function validateUploadedDiskFile(file: Express.Multer.File): Promise<MediaValidationResult> {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const fd = await fs.promises.open(file.path, 'r');
  try {
    const buf = Buffer.alloc(256);
    const { bytesRead } = await fd.read(buf, 0, 256, 0);
    return validateMediaMagicBytes(buf.slice(0, bytesRead), ext, file.mimetype, file.size);
  } finally {
    await fd.close();
  }
}

export function resolveUploadsPathSafely(uploadsDir: string, requestUrlOrPath: string): string | null {
  const cleaned = requestUrlOrPath.replace(/^\/uploads\/+/, '');
  if (!cleaned || cleaned.includes('\0')) return null;
  const baseDir = path.resolve(uploadsDir);
  const resolved = path.resolve(baseDir, cleaned);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function isAllowedCorsOrigin(origin?: string): boolean {
  if (!origin) return true; // Non-browser curl/server calls or same-origin without Origin header
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return true;
    }

    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl) {
      try {
        if (new URL(appUrl).origin === parsed.origin) return true;
      } catch {}
    }

    const extraOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (extraOrigins.includes(parsed.origin)) {
      return true;
    }

    // Production Vercel or AI Studio Cloud Run HTTPS origins
    if (
      parsed.protocol === 'https:' &&
      (hostname.endsWith('.vercel.app') || hostname.endsWith('.run.app') || hostname === 'tonjam.app' || hostname.endsWith('.tonjam.app'))
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function normalizeSocialLinks(
  raw: unknown
): { spotify?: string; twitter?: string; instagram?: string; website?: string; list: { platform: string; url: string }[] } {
  const result: { spotify?: string; twitter?: string; instagram?: string; website?: string; list: { platform: string; url: string }[] } = {
    list: [],
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      const platform = String(item?.platform || '').trim().toLowerCase();
      const url = String(item?.url || '').trim();
      if (!platform || !url) continue;
      if (platform === 'spotify') result.spotify = url;
      else if (platform === 'twitter' || platform === 'x') result.twitter = url;
      else if (platform === 'instagram') result.instagram = url;
      else if (platform === 'website') result.website = url;
      result.list.push({ platform, url });
    }
    return result;
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, any>;
    for (const key of ['spotify', 'twitter', 'instagram', 'website'] as const) {
      const val = typeof obj[key] === 'string' ? obj[key].trim() : '';
      if (val) {
        result[key] = val;
        result.list.push({ platform: key, url: val });
      }
    }
  }

  return result;
}

export interface VerifyTonTestnetInput {
  txHash?: string;
  recipientAddress: string;
  senderAddress?: string;
  expectedNanotons?: string;
  minNanotons?: string;
  paymentReference?: string;
  network?: string | number | null;
  chainId?: string | number | null;
  client?: {
    getTransactions: (address: Address, opts: { limit: number }) => Promise<any[]>;
  };
}

export interface VerifyTonTestnetOutput {
  verified: boolean;
  status: 'created' | 'pending' | 'confirmed' | 'failed' | 'expired';
  txHash?: string;
  sender?: string;
  recipient?: string;
  nanotons?: string;
  network: TonNetwork;
  chainId: -239 | -3;
  message: string;
}

export async function verifyTonTransfer(
  input: VerifyTonTestnetInput
): Promise<VerifyTonTestnetOutput> {
  const network: TonNetwork = resolveTonNetwork(input.network);
  const cfg = getTonConfig(network);

  if (input.chainId !== undefined && input.chainId !== null) {
    verifyChainMatchesNetwork(input.chainId, network);
  }

  if (!input.recipientAddress || !validateTonAddressForNetwork(input.recipientAddress, network)) {
    return {
      verified: false,
      status: 'failed',
      network,
      chainId: cfg.chainId,
      message: `Valid ${cfg.network} (${cfg.chainIdStr}) recipient address is required.`,
    };
  }

  if (input.senderAddress && !validateTonAddressForNetwork(input.senderAddress, network)) {
    return {
      verified: false,
      status: 'failed',
      network,
      chainId: cfg.chainId,
      message: `Valid ${cfg.network} (${cfg.chainIdStr}) sender address is required.`,
    };
  }

  const client =
    input.client ||
    new TonClient({
      endpoint: cfg.endpoint,
      apiKey: process.env.TONCENTER_API_KEY || undefined,
    });

  const parsedRecipient = Address.parse(input.recipientAddress);
  const parsedSender = input.senderAddress ? Address.parse(input.senderAddress) : null;

  const transactions = await client.getTransactions(parsedRecipient, { limit: 25 });

  for (const tx of transactions) {
    if (!tx?.inMessage?.info) continue;
    const info = tx.inMessage.info as any;
    if (info.type !== 'internal') continue;

    // 1. Recipient verification
    let destMatches = false;
    try {
      const destAddr = typeof info.dest === 'string' ? Address.parse(info.dest) : info.dest;
      destMatches =
        destAddr.equals(parsedRecipient) || destAddr.toRawString() === parsedRecipient.toRawString();
    } catch {
      destMatches = String(info.dest).toLowerCase() === input.recipientAddress.toLowerCase();
    }
    if (!destMatches) continue;

    // 2. Sender verification (when specified)
    if (parsedSender) {
      let senderMatches = false;
      try {
        const srcAddr = typeof info.src === 'string' ? Address.parse(info.src) : info.src;
        senderMatches =
          srcAddr.equals(parsedSender) || srcAddr.toRawString() === parsedSender.toRawString();
      } catch {
        senderMatches = String(info.src).toLowerCase() === String(input.senderAddress).toLowerCase();
      }
      if (!senderMatches) continue;
    }

    // 3. Exact or minimum nanotons verification
    const inCoins = BigInt(info.value?.coins ? info.value.coins.toString() : '0');
    if (input.expectedNanotons) {
      if (inCoins < BigInt(input.expectedNanotons)) continue;
      // Strict equality when exact amount is required unless caller explicitly uses minNanotons
      if (!input.minNanotons && inCoins !== BigInt(input.expectedNanotons)) continue;
    }
    if (input.minNanotons && inCoins < BigInt(input.minNanotons)) {
      continue;
    }

    // 4. Execution status (must not be aborted)
    if (tx.description && (tx.description as any).aborted) {
      return {
        verified: false,
        status: 'failed',
        txHash: tx.hash().toString('hex'),
        network,
        chainId: cfg.chainId,
        message: 'On-chain transaction execution aborted.',
      };
    }

    const matchedTxHash = tx.hash().toString('hex');
    if (input.txHash && matchedTxHash !== input.txHash) {
      if (!input.paymentReference) continue;
    }

    if (input.paymentReference) {
      let memoMatches = false;
      if (tx.inMessage.body) {
        try {
          const slice = tx.inMessage.body.beginParse();
          if (slice.remainingBits >= 32) {
            const op = slice.loadUint(32);
            if (op === 0) {
              const text = slice.loadStringTail();
              if (text && text.includes(input.paymentReference)) {
                memoMatches = true;
              }
            }
          }
        } catch {}

        if (!memoMatches) {
          try {
            const rawBoc = tx.inMessage.body.toBoc().toString('base64');
            if (rawBoc.includes(input.paymentReference)) {
              memoMatches = true;
            }
          } catch {}
        }
      }
      if (!memoMatches) continue;
    }

    return {
      verified: true,
      status: 'confirmed',
      txHash: matchedTxHash,
      sender: info.src ? String(info.src) : input.senderAddress,
      recipient: info.dest ? String(info.dest) : input.recipientAddress,
      nanotons: inCoins.toString(),
      network,
      chainId: cfg.chainId,
      message: `Transaction successfully verified on ${cfg.network} (${cfg.chainIdStr}).`,
    };
  }

  return {
    verified: false,
    status: 'pending',
    network,
    chainId: cfg.chainId,
    message: `Transaction is pending on-chain ${cfg.network} confirmation.`,
  };
}

export async function verifyTonTestnetTransfer(
  input: VerifyTonTestnetInput
): Promise<VerifyTonTestnetOutput> {
  return verifyTonTransfer({ ...input, network: input.network || 'testnet' });
}
