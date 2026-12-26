import { auth, db } from '@/lib/firebase';
import { collection, addDoc, getDocs, query, where, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { toast } from 'sonner';

export interface PinningRecord {
  id?: string;
  userId?: string;
  title: string;
  fileType: 'audio' | 'image' | 'metadata';
  cid: string;
  gatewayUrl: string;
  sizeBytes: number;
  provider: 'IPFS' | 'Arweave' | 'TonStorage';
  pinnedAt: any;
  status: 'pinned' | 'syncing' | 'failed';
}

const MAX_PINNING_SIZE_BYTES = 500 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set<PinningRecord['fileType']>(['audio', 'image', 'metadata']);
const ALLOWED_PROVIDERS = new Set<PinningRecord['provider']>(['IPFS', 'Arweave', 'TonStorage']);

function isSafeHttpsGatewayUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export async function pinAssetToDecentralizedStorage(
  title: string,
  fileType: 'audio' | 'image' | 'metadata',
  sizeBytes: number,
  provider: 'IPFS' | 'Arweave' | 'TonStorage' = 'IPFS'
): Promise<PinningRecord> {
  const uid = auth.currentUser?.uid;
  if (!db || !uid) {
    const message = 'You must be signed in to create a pinning record.';
    toast.error(message);
    throw new Error(message);
  }

  const cleanTitle = title.trim();
  if (!cleanTitle || cleanTitle.length > 300) {
    const message = 'Title must be between 1 and 300 characters.';
    toast.error(message);
    throw new Error(message);
  }
  if (!ALLOWED_FILE_TYPES.has(fileType)) {
    throw new Error(`Unsupported file type: ${fileType}`);
  }
  if (!ALLOWED_PROVIDERS.has(provider)) {
    throw new Error(`Unsupported storage provider: ${provider}`);
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > MAX_PINNING_SIZE_BYTES) {
    throw new Error('Asset size must be between 0 bytes and 500 MB.');
  }

  // Generate a client request identifier until backend pinning confirms the final CID.
  const randomHex = Array.from({ length: 46 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const cid = provider === 'Arweave' ? `ar://${randomHex.slice(0, 43)}` : `bafybeic${randomHex.slice(0, 50)}`;
  const gatewayUrl = provider === 'Arweave'
    ? `https://arweave.net/${cid.replace('ar://', '')}`
    : `https://ipfs.io/ipfs/${cid}`;

  if (!isSafeHttpsGatewayUrl(gatewayUrl)) {
    throw new Error('Generated gateway URL failed safety validation.');
  }

  const record: PinningRecord = {
    userId: uid,
    title: cleanTitle,
    fileType,
    cid,
    gatewayUrl,
    sizeBytes,
    provider,
    pinnedAt: new Date().toISOString(),
    // Clients must not self-attest 'pinned' status; backend verification promotes to 'pinned'.
    status: 'syncing'
  };

  try {
    const docRef = await addDoc(collection(db, 'pinningRecords'), {
      ...record,
      createdAt: serverTimestamp()
    });
    record.id = docRef.id;
  } catch (err) {
    console.error('[pinningService] Firestore write failed:', err);
    toast.error('Failed to save pinning record. Please try again.');
    throw err;
  }

  toast.success(`Pinning request queued for ${fileType} "${cleanTitle}" on ${provider}.`, {
    description: `Ref: ${cid.slice(0, 16)}...`
  });

  return record;
}

export async function fetchPinningRecords(): Promise<PinningRecord[]> {
  try {
    const uid = auth.currentUser?.uid;
    if (!db || !uid) return [];
    const q = query(
      collection(db, 'pinningRecords'),
      where('userId', '==', uid),
      orderBy('pinnedAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as PinningRecord));
  } catch (err) {
    console.warn('[pinningService] Fetch warning:', err);
    return [];
  }
}
