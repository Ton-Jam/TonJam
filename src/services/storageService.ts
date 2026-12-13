import { 
  ref, 
  uploadBytesResumable, 
  getDownloadURL, 
  UploadTask, 
  UploadMetadata 
} from 'firebase/storage';
import { storage, auth } from '../lib/firebase';
import axios from 'axios';

export interface StorageUploadResponse {
  downloadUrl: string;
  path: string;
  fullPath?: string;
  size?: number;
  contentType?: string;
}

export interface UploadOptions {
  onProgress?: (progress: number) => void;
  metadata?: Record<string, string>;
  maxRetries?: number;
  retryDelayMs?: number;
  onTaskCreated?: (task: UploadTask) => void;
}

// Supported audio formats & constraints
export const ALLOWED_AUDIO_MIMES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/flac',
  'audio/x-flac',
  'audio/ogg',
  'audio/aac',
  'audio/x-m4a',
  'audio/mp4',
  'audio/m4a',
  'audio/webm'
];

export const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.flac', '.ogg', '.aac', '.m4a', '.webm'];
export const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

// Supported artwork formats & constraints
export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif'
];

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Validates audio or artwork file format, mime type, and byte size
 */
export function validateStorageFile(
  file: File | Blob, 
  type: 'audio' | 'image' | 'any'
): { isValid: boolean; error?: string } {
  const size = file.size;

  if (type === 'audio') {
    if (size > MAX_AUDIO_SIZE_BYTES) {
      const sizeMb = (size / (1024 * 1024)).toFixed(1);
      return { 
        isValid: false, 
        error: `Audio file exceeds maximum size limit of 50 MB (Current: ${sizeMb} MB).` 
      };
    }

    if (file instanceof File) {
      const fileName = file.name.toLowerCase();
      const hasValidExt = ALLOWED_AUDIO_EXTENSIONS.some(ext => fileName.endsWith(ext));
      const hasValidMime = file.type ? ALLOWED_AUDIO_MIMES.includes(file.type.toLowerCase()) : true;
      if (!hasValidExt && !hasValidMime) {
        return { 
          isValid: false, 
          error: `Unsupported audio format. Allowed: MP3, WAV, FLAC, OGG, AAC, M4A.` 
        };
      }
    }
  }

  if (type === 'image') {
    if (size > MAX_IMAGE_SIZE_BYTES) {
      const sizeMb = (size / (1024 * 1024)).toFixed(1);
      return { 
        isValid: false, 
        error: `Artwork file exceeds maximum size limit of 10 MB (Current: ${sizeMb} MB).` 
      };
    }

    if (file instanceof File) {
      const fileName = file.name.toLowerCase();
      const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.some(ext => fileName.endsWith(ext));
      const hasValidMime = file.type ? ALLOWED_IMAGE_MIMES.includes(file.type.toLowerCase()) : true;
      if (!hasValidExt && !hasValidMime) {
        return { 
          isValid: false, 
          error: `Unsupported artwork format. Allowed: JPG, JPEG, PNG, WEBP, GIF.` 
        };
      }
    }
  }

  return { isValid: true };
}

/**
 * Sanitize filename to prevent directory traversal or invalid storage keys
 */
export function sanitizeStorageFileName(rawName: string): string {
  const base = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${Date.now()}_${base}`;
}

const EXT_TO_MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
  '.m4a': 'audio/mp4',
  '.webm': 'audio/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.json': 'application/json',
};

function resolveContentType(file: File | Blob, path: string): string {
  const rawType = (file.type || '').toLowerCase().trim();
  if (rawType && rawType !== 'application/octet-stream') {
    return rawType;
  }
  const sourceName = (file instanceof File ? file.name : path).toLowerCase();
  const dotIdx = sourceName.lastIndexOf('.');
  if (dotIdx !== -1) {
    const ext = sourceName.slice(dotIdx);
    if (EXT_TO_MIME[ext]) return EXT_TO_MIME[ext];
  }
  return 'application/octet-stream';
}

function toNamedFile(file: File | Blob, path: string, contentType: string): File {
  if (file instanceof File) {
    if (file.type && file.type !== 'application/octet-stream') return file;
    return new File([file], file.name, { type: contentType, lastModified: file.lastModified || Date.now() });
  }
  const fallbackName = path.split('/').pop() || `upload_${Date.now()}`;
  return new File([file], fallbackName, { type: contentType, lastModified: Date.now() });
}

let firebaseStorageUnavailable = false;

function isBucketUnavailableError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    code.includes('bucket-not-found') ||
    code.includes('project-not-found') ||
    msg.includes('404') ||
    msg.includes('not found') ||
    msg.includes('no default bucket')
  );
}

function isNonRetryableStorageError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    isBucketUnavailableError(err) ||
    code.includes('unauthorized') ||
    code.includes('unauthenticated') ||
    code.includes('canceled') ||
    code.includes('invalid-argument') ||
    msg.includes('permission') ||
    msg.includes('403') ||
    msg.includes('401')
  );
}

async function uploadViaServerEndpoint(
  file: File,
  onProgress?: (progress: number) => void
): Promise<StorageUploadResponse> {
  const authHeaders = await getAuthTokenHeader();
  if (!authHeaders.Authorization) {
    throw new Error('Authentication required to upload media files. Please sign in first.');
  }

  const formData = new FormData();
  formData.append('file', file);

  const response = await axios.post('/api/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
      ...authHeaders,
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const pct = Math.min(100, Math.round((progressEvent.loaded * 100) / progressEvent.total));
        onProgress(pct);
      }
    },
  });

  const downloadUrl =
    response.data?.downloadUrl ||
    response.data?.url ||
    response.data?.audioUrl ||
    response.data?.coverUrl;

  if (!downloadUrl) {
    throw new Error(response.data?.error || 'Server upload did not return a valid file URL.');
  }

  if (onProgress) onProgress(100);

  return {
    downloadUrl,
    path: response.data?.filename || file.name,
    fullPath: downloadUrl,
    size: response.data?.size ?? file.size,
    contentType: response.data?.contentType || file.type,
  };
}

/**
 * Resilient media upload: attempts Firebase Storage when configured and available,
 * then transparently falls back to Pinata IPFS (/api/pinata/upload) and /api/upload.
 */
export const uploadFile = async (
  file: File | Blob, 
  path: string, 
  onProgress?: (progress: number) => void,
  options?: UploadOptions
): Promise<StorageUploadResponse> => {
  const resolvedType = resolveContentType(file, path);
  const maxRetries = options?.maxRetries ?? 2;
  const retryDelayMs = options?.retryDelayMs ?? 1000;
  let firebaseError: any = null;

  if (!firebaseStorageUnavailable && auth.currentUser) {
    let attempt = 0;
    while (attempt <= maxRetries) {
      try {
        return await new Promise<StorageUploadResponse>((resolve, reject) => {
          const storageRef = ref(storage, path);

          const metadata: UploadMetadata = {
            contentType: resolvedType,
            customMetadata: {
              uploadedAt: new Date().toISOString(),
              uploaderUid: auth.currentUser?.uid || 'anonymous',
              ...(options?.metadata || {})
            }
          };

          const uploadTask: UploadTask = uploadBytesResumable(storageRef, file, metadata);

          if (options?.onTaskCreated) {
            options.onTaskCreated(uploadTask);
          }

          uploadTask.on(
            'state_changed',
            (snapshot) => {
              const total = snapshot.totalBytes;
              const transferred = snapshot.bytesTransferred;
              if (total > 0) {
                const percent = Math.min(100, Math.round((transferred / total) * 100));
                if (onProgress) {
                  onProgress(percent);
                }
                if (options?.onProgress) {
                  options.onProgress(percent);
                }
              }
            },
            (error) => {
              console.warn(`[Firebase Storage] Upload error at attempt ${attempt + 1}:`, error?.code || error?.message || error);
              reject(error);
            },
            async () => {
              try {
                const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
                resolve({
                  downloadUrl,
                  path,
                  fullPath: uploadTask.snapshot.ref.fullPath,
                  size: uploadTask.snapshot.totalBytes,
                  contentType: resolvedType
                });
              } catch (urlErr) {
                reject(urlErr);
              }
            }
          );
        });
      } catch (err: any) {
        firebaseError = err;
        if (isBucketUnavailableError(err)) {
          firebaseStorageUnavailable = true;
          break;
        }
        if (isNonRetryableStorageError(err)) {
          break;
        }
        attempt++;
        if (attempt > maxRetries) {
          break;
        }
        console.warn(`[Firebase Storage] Transient upload failure, retrying in ${retryDelayMs * attempt}ms...`);
        await new Promise(r => setTimeout(r, retryDelayMs * attempt));
      }
    }
  }

  // Fallback 1: JSON metadata -> Pinata JSON endpoint
  if (resolvedType === 'application/json' || path.endsWith('.json')) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ipfsUrl = await uploadJSONToPinata(parsed, (p) => {
        onProgress?.(p);
        options?.onProgress?.(p);
      });
      return {
        downloadUrl: ipfsUrl,
        path,
        fullPath: ipfsUrl,
        size: file.size,
        contentType: 'application/json',
      };
    } catch (jsonFallbackErr: any) {
      throw new Error(
        jsonFallbackErr?.message ||
        firebaseError?.message ||
        'Failed to upload metadata JSON.'
      );
    }
  }

  // Fallback 2: Media upload -> Pinata IPFS -> Local authenticated /api/upload
  const namedFile = toNamedFile(file, path, resolvedType);
  const progressHandler = (pct: number) => {
    onProgress?.(pct);
    options?.onProgress?.(pct);
  };

  try {
    const ipfsUrl = await uploadToPinata(namedFile, progressHandler);
    return {
      downloadUrl: ipfsUrl,
      path,
      fullPath: ipfsUrl,
      size: namedFile.size,
      contentType: resolvedType,
    };
  } catch (pinataErr: any) {
    console.warn('[storageService] Pinata fallback failed, trying /api/upload:', pinataErr?.message || pinataErr);
    try {
      return await uploadViaServerEndpoint(namedFile, progressHandler);
    } catch (serverErr: any) {
      throw new Error(
        serverErr?.response?.data?.error ||
        serverErr?.message ||
        pinataErr?.message ||
        firebaseError?.message ||
        'Media upload failed across all storage backends.'
      );
    }
  }
};

/**
 * Uploads an audio master file to Firebase Storage at audio/{userId}/{sanitizedFileName}
 */
export const uploadAudio = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<StorageUploadResponse> => {
  const validation = validateStorageFile(file, 'audio');
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const userId = auth.currentUser?.uid || 'anonymous';
  const cleanName = sanitizeStorageFileName(file.name);
  const storagePath = `audio/${userId}/${cleanName}`;
  
  return uploadFile(file, storagePath, onProgress, {
    metadata: {
      originalName: file.name,
      fileCategory: 'audio_master'
    }
  });
};

/**
 * Uploads a cover artwork image to Firebase Storage at images/{userId}/{sanitizedFileName}
 */
export const uploadCover = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<StorageUploadResponse> => {
  const validation = validateStorageFile(file, 'image');
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const userId = auth.currentUser?.uid || 'anonymous';
  const cleanName = sanitizeStorageFileName(file.name);
  const storagePath = `images/${userId}/${cleanName}`;
  
  return uploadFile(file, storagePath, onProgress, {
    metadata: {
      originalName: file.name,
      fileCategory: 'track_cover'
    }
  });
};

/**
 * Uploads an avatar image to Firebase Storage at users/{userId}/avatars/{sanitizedFileName}
 */
export const uploadAvatar = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<StorageUploadResponse> => {
  const validation = validateStorageFile(file, 'image');
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const userId = auth.currentUser?.uid;
  if (!userId) {
    throw new Error('Authentication required to upload user profile avatar.');
  }

  const cleanName = sanitizeStorageFileName(file.name);
  const storagePath = `users/${userId}/avatars/${cleanName}`;
  
  return uploadFile(file, storagePath, onProgress, {
    metadata: {
      originalName: file.name,
      fileCategory: 'user_avatar'
    }
  });
};

/**
 * Uploads a profile cover banner image to Firebase Storage at users/{userId}/covers/{sanitizedFileName}
 */
export const uploadProfileCover = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<StorageUploadResponse> => {
  const validation = validateStorageFile(file, 'image');
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const userId = auth.currentUser?.uid;
  if (!userId) {
    throw new Error('Authentication required to upload user profile cover banner.');
  }

  const cleanName = sanitizeStorageFileName(file.name);
  const storagePath = `users/${userId}/covers/${cleanName}`;
  
  return uploadFile(file, storagePath, onProgress, {
    metadata: {
      originalName: file.name,
      fileCategory: 'user_profile_cover'
    }
  });
};

/**
 * Uploads an NFT media asset to Firebase Storage at nfts/{userId}/{sanitizedFileName}
 */
export const uploadNFTArtwork = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<StorageUploadResponse> => {
  const validation = validateStorageFile(file, 'image');
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const userId = auth.currentUser?.uid || 'anonymous';
  const cleanName = sanitizeStorageFileName(file.name);
  const storagePath = `nfts/${userId}/${cleanName}`;
  
  return uploadFile(file, storagePath, onProgress, {
    metadata: {
      originalName: file.name,
      fileCategory: 'nft_artwork'
    }
  });
};

/**
 * Uploads JamSpace community post media to Firebase Storage at posts/{userId}/{sanitizedFileName}
 */
export const uploadPostMedia = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<StorageUploadResponse> => {
  const userId = auth.currentUser?.uid || 'anonymous';
  const cleanName = sanitizeStorageFileName(file.name);
  const storagePath = `posts/${userId}/${cleanName}`;
  
  return uploadFile(file, storagePath, onProgress, {
    metadata: {
      originalName: file.name,
      fileCategory: 'jamspace_post'
    }
  });
};

export const uploadPostImage = uploadPostMedia;

/**
 * Uploads NFT metadata JSON to Firebase Storage
 */
export const uploadMetadata = async (metadata: any): Promise<StorageUploadResponse> => {
  const userId = auth.currentUser?.uid;
  if (!userId) {
    throw new Error('User must be authenticated to upload metadata');
  }

  const storagePath = `nft/${userId}/${Date.now()}_metadata.json`;
  const blob = new Blob([JSON.stringify(metadata, null, 2)], { type: 'application/json' });
  return uploadFile(blob, storagePath);
};

/**
 * Helper to obtain Firebase ID token for authenticated server proxy requests
 */
async function getAuthTokenHeader(): Promise<Record<string, string>> {
  try {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) {
        return { Authorization: `Bearer ${token}` };
      }
    }
  } catch (err) {
    console.warn("[storageService] Failed to get user auth token for server proxy:", err);
  }
  return {};
}

/**
 * Uploads a file to Pinata IPFS via secure authenticated server proxy.
 * Rejects with a clear error if Pinata is unconfigured or returns an error.
 */
export const uploadToPinata = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<string> => {
  const authHeaders = await getAuthTokenHeader();
  const formData = new FormData();
  formData.append('file', file);
  
  try {
    const response = await axios.post('/api/pinata/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        ...authHeaders
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percentCompleted);
        }
      }
    });

    if (response.data?.success && (response.data.ipfsUrl || response.data.ipfsHash)) {
      if (response.data.ipfsUrl && !response.data.simulated) {
        return response.data.ipfsUrl;
      }
      if (response.data.ipfsHash && !response.data.simulated) {
        return `https://gateway.pinata.cloud/ipfs/${response.data.ipfsHash}`;
      }
    }

    if (response.data?.error) {
      throw new Error(`Pinata upload error: ${response.data.error}`);
    }

    throw new Error('Pinata response missing valid IPFS CID.');
  } catch (err: any) {
    const serverMessage = err.response?.data?.error || err.response?.data?.message || err.message;
    throw new Error(`IPFS Upload failed: ${serverMessage}`);
  }
};

export interface PinataStatus {
  configured: boolean;
  authMode: 'jwt' | 'api_key' | 'none';
  hasJwt: boolean;
  hasApiKeyPair: boolean;
  authenticated: boolean | null;
  verifyError?: string;
  maxFileSizeBytes: number;
  gatewayBaseUrl: string;
}

/**
 * Checks Pinata IPFS backend configuration status without exposing credentials.
 */
export const getPinataStatus = async (verify: boolean = false): Promise<PinataStatus> => {
  const authHeaders = await getAuthTokenHeader();
  const response = await axios.get<PinataStatus>('/api/pinata/status', {
    params: verify ? { verify: 'true' } : undefined,
    headers: authHeaders,
  });
  return response.data;
};

/**
 * Uploads JSON metadata to Pinata IPFS via secure authenticated server proxy.
 * Rejects with a clear error if Pinata is unconfigured or returns an error.
 */
export const uploadJSONToPinata = async (
  json: any, 
  onProgress?: (progress: number) => void
): Promise<string> => {
  if (onProgress) onProgress(30);
  const authHeaders = await getAuthTokenHeader();
  
  try {
    const response = await axios.post('/api/pinata/upload-json', json, {
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders
      }
    });

    if (onProgress) onProgress(100);

    if (response.data?.success && (response.data.ipfsUrl || response.data.ipfsHash)) {
      if (response.data.ipfsUrl && !response.data.simulated) {
        return response.data.ipfsUrl;
      }
      if (response.data.ipfsHash && !response.data.simulated) {
        return `https://gateway.pinata.cloud/ipfs/${response.data.ipfsHash}`;
      }
    }

    if (response.data?.error) {
      throw new Error(`Pinata metadata upload error: ${response.data.error}`);
    }

    throw new Error('Pinata metadata response missing valid IPFS CID.');
  } catch (err: any) {
    const serverMessage = err.response?.data?.error || err.response?.data?.message || err.message;
    throw new Error(`IPFS Metadata Upload failed: ${serverMessage}`);
  }
};
