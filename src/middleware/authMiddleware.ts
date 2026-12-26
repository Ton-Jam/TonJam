import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { getAuthAdmin, getFirestoreAdmin } from '../lib/firebase-admin';

export interface AuthRequest extends Request {
  user?: any;
}

// Per-process ephemeral fallback secret for development and automated testing only.
// Production MUST provide a persistent cryptographically secure OAUTH_STATE_SECRET.
const EPHEMERAL_HMAC_SECRET = crypto.randomBytes(32).toString('hex');
const MIN_OAUTH_STATE_SECRET_LENGTH = 32;
const WEAK_PLACEHOLDER_SECRETS = new Set([
  'changeme',
  'secret',
  'dev-secret',
  'test-secret',
  'oauth-state-secret',
  'replace-me',
  'your-secret-here',
]);

function validateOAuthStateSecret(secret: string): { valid: boolean; reason?: string } {
  if (!secret) {
    return { valid: false, reason: 'OAUTH_STATE_SECRET is missing' };
  }
  if (secret.length < MIN_OAUTH_STATE_SECRET_LENGTH) {
    return {
      valid: false,
      reason: `OAUTH_STATE_SECRET must be at least ${MIN_OAUTH_STATE_SECRET_LENGTH} characters`,
    };
  }
  if (WEAK_PLACEHOLDER_SECRETS.has(secret.toLowerCase())) {
    return { valid: false, reason: 'OAUTH_STATE_SECRET uses a weak placeholder value' };
  }
  if (/^(.)\1+$/.test(secret)) {
    return { valid: false, reason: 'OAUTH_STATE_SECRET lacks sufficient entropy' };
  }
  return { valid: true };
}

/**
 * Validates OAUTH_STATE_SECRET configuration.
 * In production (NODE_ENV === 'production'), throws an error without revealing the secret value.
 * In development and test environments, returns the configured secret or an ephemeral fallback.
 */
export function assertOAuthStateSecretConfigured(): string {
  const configured = (process.env.OAUTH_STATE_SECRET || '').trim();
  if (process.env.NODE_ENV === 'production') {
    const check = validateOAuthStateSecret(configured);
    if (!check.valid) {
      throw new Error(
        `[AuthMiddleware] Fatal production configuration error: ${check.reason}. ` +
          'Configure a persistent, cryptographically random OAUTH_STATE_SECRET via your hosting secret manager.'
      );
    }
    return configured;
  }
  return configured || EPHEMERAL_HMAC_SECRET;
}

function getHmacSecret(): string {
  return assertOAuthStateSecretConfigured();
}

/**
 * Signs an OAuth state payload with HMAC-SHA256 + timestamp to prevent OAuth CSRF.
 */
export function signOAuthState(payload: Record<string, any>, ttlMs: number = 10 * 60 * 1000): string {
  const body = {
    ...payload,
    nonce: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(stateToken?: string | null): { valid: boolean; payload?: any; reason?: string } {
  if (!stateToken || typeof stateToken !== 'string') {
    return { valid: false, reason: 'Missing OAuth state token' };
  }
  const parts = stateToken.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'Malformed OAuth state token' };
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getHmacSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Invalid OAuth state signature' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed?.exp || Date.now() > Number(parsed.exp)) {
      return { valid: false, reason: 'Expired OAuth state token' };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: 'Unreadable OAuth state payload' };
  }
}

export function signOAuthProof(provider: string, providerAccountId?: string, handle?: string): string {
  return signOAuthState(
    {
      kind: 'oauth_proof',
      provider: provider.toLowerCase(),
      providerAccountId: providerAccountId || '',
      handle: handle || '',
    },
    30 * 60 * 1000
  );
}

export function verifyOAuthProof(token?: string | null, expectedProvider?: string) {
  const res = verifyOAuthState(token);
  if (!res.valid || res.payload?.kind !== 'oauth_proof') {
    return { valid: false, reason: res.reason || 'Invalid OAuth verification proof' };
  }
  if (expectedProvider && res.payload.provider !== expectedProvider.toLowerCase()) {
    return { valid: false, reason: 'OAuth proof provider mismatch' };
  }
  return res;
}

/**
 * Standard Firebase ID token verification middleware.
 */
export async function verifyFirebaseToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No authorization token provided' });
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Malformed authorization header' });
  }

  const authAdmin = getAuthAdmin();
  if (!authAdmin) {
    console.warn('[AuthMiddleware] Firebase Auth Admin not available');
    return res.status(503).json({ error: 'Service Unavailable: Authentication service offline' });
  }

  try {
    const decodedToken = await authAdmin.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error: any) {
    console.warn('[AuthMiddleware] ID token verification rejected:', error?.message || error);
    return res.status(403).json({ error: 'Unauthorized: Invalid or expired ID token' });
  }
}

export const requireAuth = verifyFirebaseToken;

/**
 * Optional authentication middleware.
 */
export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    return next();
  }

  const authAdmin = getAuthAdmin();
  if (authAdmin) {
    try {
      const decoded = await authAdmin.verifyIdToken(token);
      req.user = decoded;
    } catch {
      // Ignored for optional auth
    }
  }
  next();
}

/**
 * Strict administrator authorization middleware.
 * Requires verified Firebase token AND either admin custom claim or /admins/{uid} document.
 */
export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user || !req.user.uid) {
    return res.status(401).json({ error: 'Unauthorized: Authentication required for administrative operations' });
  }

  if (req.user.admin === true || req.user.role === 'admin') {
    return next();
  }

  const firestoreAdmin = getFirestoreAdmin();
  if (firestoreAdmin) {
    try {
      const adminDoc = await firestoreAdmin.collection('admins').doc(req.user.uid).get();
      if (adminDoc.exists) {
        return next();
      }
    } catch (err) {
      console.error('[AuthMiddleware] Error checking admin document:', err);
    }
  }

  return res.status(403).json({ error: 'Forbidden: Administrative privileges required' });
}

/**
 * In-memory sliding-window rate limiter.
 */
export function createRateLimiter({
  windowMs = 60000,
  maxRequests = 30,
  message = 'Too many requests, please try again later.',
}: {
  windowMs?: number;
  maxRequests?: number;
  message?: string;
}) {
  const requestCounts = new Map<string, { count: number; resetTime: number }>();

  const interval = setInterval(() => {
    const now = Date.now();
    for (const [key, value] of requestCounts.entries()) {
      if (now > value.resetTime) {
        requestCounts.delete(key);
      }
    }
  }, 300000);
  if (typeof interval.unref === 'function') interval.unref();

  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const forwarded = req.headers?.['x-forwarded-for'];
    const firstForwarded = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : undefined;
    const identifier = req.user?.uid || req.ip || firstForwarded || 'global';
    const key = String(identifier);
    const now = Date.now();

    const record = requestCounts.get(key);
    if (!record || now > record.resetTime) {
      requestCounts.set(key, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);
      return res.status(429).json({
        error: message,
        retryAfter: retryAfterSeconds,
      });
    }

    record.count++;
    next();
  };
}

function extractEmbeddedIpv4(ip: string): string {
  const lower = ip.toLowerCase();
  let suffix: string | null = null;
  if (lower.startsWith('::ffff:')) {
    suffix = lower.slice(7);
  } else if (lower.startsWith('0:0:0:0:0:ffff:')) {
    suffix = lower.slice('0:0:0:0:0:ffff:'.length);
  }
  if (!suffix) return lower;

  // Already dotted IPv4 (e.g. 127.0.0.1)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(suffix)) {
    return suffix;
  }

  // Node URL normalizes ::ffff:127.0.0.1 -> ::ffff:7f00:1 (two hex hextets)
  const hexPair = suffix.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexPair) {
    const hi = parseInt(hexPair[1], 16);
    const lo = parseInt(hexPair[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }

  return suffix;
}

function isPrivateOrReservedIp(ipRaw: string): { blocked: boolean; reason?: string } {
  const ip = ipRaw.replace(/^\[|\]$/g, '').toLowerCase();
  const v4Mapped = extractEmbeddedIpv4(ip);

  if (v4Mapped === '127.0.0.1' || ip === '::1' || v4Mapped === '0.0.0.0' || ip === '::' || ip === '0:0:0:0:0:0:0:1') {
    return { blocked: true, reason: 'Loopback and localhost destinations are forbidden' };
  }

  if (v4Mapped.startsWith('169.254.')) {
    return { blocked: true, reason: 'Cloud instance metadata service destination is forbidden' };
  }

  const ipv4Match = v4Mapped.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const o1 = parseInt(ipv4Match[1], 10);
    const o2 = parseInt(ipv4Match[2], 10);
    if (o1 === 0 || o1 === 127) {
      return { blocked: true, reason: 'Loopback and unspecified destinations are forbidden' };
    }
    if (o1 === 10) {
      return { blocked: true, reason: 'Private network destination (10.0.0.0/8) is forbidden' };
    }
    if (o1 === 100 && o2 >= 64 && o2 <= 127) {
      return { blocked: true, reason: 'Shared CGNAT network destination (100.64.0.0/10) is forbidden' };
    }
    if (o1 === 169 && o2 === 254) {
      return { blocked: true, reason: 'Cloud instance metadata service destination is forbidden' };
    }
    if (o1 === 172 && o2 >= 16 && o2 <= 31) {
      return { blocked: true, reason: 'Private network destination (172.16.0.0/12) is forbidden' };
    }
    if (o1 === 192 && o2 === 168) {
      return { blocked: true, reason: 'Private network destination (192.168.0.0/16) is forbidden' };
    }
    if (o1 >= 224) {
      return { blocked: true, reason: 'Multicast or reserved IP destinations are forbidden' };
    }
  }

  // IPv6 private/link-local/ULA/NAT64/multicast checks
  if (net.isIPv6(ip)) {
    if (
      ip === '::1' ||
      ip === '::' ||
      ip.startsWith('fc') ||
      ip.startsWith('fd') ||
      ip.startsWith('fe8') ||
      ip.startsWith('fe9') ||
      ip.startsWith('fea') ||
      ip.startsWith('feb') ||
      ip.startsWith('ff') ||
      ip.startsWith('64:ff9b:')
    ) {
      return { blocked: true, reason: 'Private or link-local IPv6 destinations are forbidden' };
    }
  }

  return { blocked: false };
}

/**
 * Synchronous SSRF URL syntax & IP validator.
 */
export function validateSafeRemoteUrl(rawUrl: string): { valid: boolean; reason?: string } {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'Empty or invalid URL parameter' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: 'Malformed URL format' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTP and HTTPS protocols are allowed' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Credentials in remote URLs are forbidden' };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    return { valid: false, reason: 'Loopback and localhost destinations are forbidden' };
  }

  // Block integer/hex/octal obfuscated IP representations (e.g., 0x7f000001, 2130706433, 0177.0.0.1)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(hostname) || /^0[0-7]+\./.test(hostname)) {
    return { valid: false, reason: 'Obfuscated IP hostnames are forbidden' };
  }

  const ipCheck = isPrivateOrReservedIp(hostname);
  if (ipCheck.blocked) {
    return { valid: false, reason: ipCheck.reason };
  }

  return { valid: true };
}

/**
 * Async DNS-resolving SSRF guard to block domains resolving to private/loopback/metadata IPs.
 */
export async function validateSafeRemoteUrlWithDns(rawUrl: string): Promise<{ valid: boolean; reason?: string }> {
  const syncResult = validateSafeRemoteUrl(rawUrl);
  if (!syncResult.valid) return syncResult;

  const hostname = new URL(rawUrl).hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIP(hostname)) {
    return syncResult;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      return { valid: false, reason: 'Hostname could not be resolved' };
    }
    for (const rec of records) {
      const check = isPrivateOrReservedIp(rec.address);
      if (check.blocked) {
        return { valid: false, reason: check.reason || 'Hostname resolved to forbidden private IP' };
      }
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: 'DNS resolution failed for remote URL' };
  }
}
