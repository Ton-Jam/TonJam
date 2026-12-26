import { describe, it, expect, vi, beforeEach } from 'vitest';
import path from 'path';
import fs from 'fs';
import {
  TON_TESTNET_CHAIN_ID,
  TON_MAINNET_CHAIN_ID,
  TON_NETWORK_MODE,
  PARTNERSHIP_TREASURY_MAINNET,
  PARTNERSHIP_TREASURY_TESTNET,
  getActiveTonNetwork,
  resolveTonNetwork,
  assertTestnetMode,
  isMainnetChainId,
  rejectMainnetChain,
  verifyChainMatchesNetwork,
  validateMainnetAddress,
  validateTestnetAddress,
} from '../lib/tonConfig';
import {
  PLATFORM_FEE_BPS,
  MAX_CREATOR_ROYALTY_BPS,
  NANOTONS_PER_TON,
  parseTonToNanotons,
  nanotonsToTonNumber,
  calculatePrimarySaleBreakdown,
  calculateSecondarySaleBreakdown,
  calculateAuctionSettlementBreakdown,
} from '../lib/fees';
import {
  escapeHtml,
  resolveUploadsPathSafely,
  validateMediaMagicBytes,
  isAllowedCorsOrigin,
  normalizeSocialLinks,
} from '../lib/serverSecurity';
import {
  verifyFirebaseToken,
  requireAdmin,
  createRateLimiter,
  validateSafeRemoteUrl,
  signOAuthState,
  verifyOAuthState,
  assertOAuthStateSecretConfigured,
  AuthRequest,
} from '../middleware/authMiddleware';

vi.mock('../lib/firebase-admin', () => ({
  getAuthAdmin: vi.fn(),
  getFirestoreAdmin: vi.fn(),
}));

describe('Production Security & TON Mainnet (-239) / Testnet (-3) Audit Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. TON Mainnet (-239) Default & Dual-Network Chain Guards', () => {
    it('defaults to TON Mainnet (-239) while supporting Testnet (-3) chain validation', () => {
      expect(TON_TESTNET_CHAIN_ID).toBe('-3');
      expect(TON_MAINNET_CHAIN_ID).toBe('-239');
      expect(TON_NETWORK_MODE).toBe('mainnet');
      expect(getActiveTonNetwork()).toBe('mainnet');
      expect(resolveTonNetwork('mainnet')).toBe('mainnet');
      expect(resolveTonNetwork('testnet')).toBe('testnet');
      expect(assertTestnetMode('testnet')).toBe('testnet');
      expect(assertTestnetMode('-3')).toBe('testnet');
      expect(() => assertTestnetMode('mainnet')).toThrow(/blocked/i);
      expect(() => assertTestnetMode('-239')).toThrow(/blocked/i);

      expect(isMainnetChainId('-239')).toBe(true);
      expect(isMainnetChainId('mainnet')).toBe(true);
      expect(isMainnetChainId('-3')).toBe(false);

      expect(() => rejectMainnetChain('-239')).toThrow(/Mainnet/i);
      expect(() => rejectMainnetChain('-3')).not.toThrow();

      expect(() => verifyChainMatchesNetwork('-239', 'mainnet')).not.toThrow();
      expect(() => verifyChainMatchesNetwork('-3', 'mainnet')).toThrow(/Network mismatch/i);
      expect(() => verifyChainMatchesNetwork('-3', 'testnet')).not.toThrow();
      expect(() => verifyChainMatchesNetwork('-239', 'testnet')).toThrow(/Network mismatch/i);
    });

    it('accepts valid Mainnet/Testnet addresses and isolates treasury networks cleanly', () => {
      expect(validateMainnetAddress(PARTNERSHIP_TREASURY_MAINNET)).toBe(true);
      expect(validateMainnetAddress(PARTNERSHIP_TREASURY_TESTNET)).toBe(false);

      expect(validateTestnetAddress(PARTNERSHIP_TREASURY_TESTNET)).toBe(true);
      expect(validateTestnetAddress('kQB3ncyBUTjZUA5EnFKR5_EnOMI9V1tTEAAPaiU71gc4Tp6n')).toBe(true);
      expect(validateTestnetAddress('0:1111111111111111111111111111111111111111111111111111111111111111')).toBe(true);

      expect(validateTestnetAddress(PARTNERSHIP_TREASURY_MAINNET)).toBe(false);
      expect(validateTestnetAddress('EQB3ncyBUTjZUA5EnFKR5_EnOMI9V1tTEAAPaiU71gc4TiUt')).toBe(false);
      expect(validateTestnetAddress('EQAA_MOCK_CONTRACT')).toBe(false);
      expect(validateTestnetAddress('')).toBe(false);
    });
  });

  describe('2. Integer Nanoton Fee Math (5% / 500 bps + Creator Royalty)', () => {
    it('uses 500 bps platform fee and preserves exact nanoton sum without rounding loss', () => {
      expect(PLATFORM_FEE_BPS).toBe(500);
      expect(MAX_CREATOR_ROYALTY_BPS).toBe(1500);

      const priceNano = parseTonToNanotons('10');
      expect(priceNano).toBe(10n * NANOTONS_PER_TON);
      expect(nanotonsToTonNumber(priceNano)).toBe(10);

      const primary = calculatePrimarySaleBreakdown(priceNano);
      expect(primary.platformFeeNanotons).toBe(500_000_000n); // 5%
      expect(primary.sellerProceedsNanotons).toBe(9_500_000_000n); // 95%
      expect(primary.platformFeeNanotons + primary.sellerProceedsNanotons).toBe(priceNano);

      const secondary = calculateSecondarySaleBreakdown(priceNano, 1000); // 10 TON with 10% royalty
      expect(secondary.platformFeeNanotons).toBe(500_000_000n); // 0.5 TON (5%)
      expect(secondary.creatorRoyaltyNanotons).toBe(1_000_000_000n); // 1.0 TON (10%)
      expect(secondary.sellerProceedsNanotons).toBe(8_500_000_000n); // 8.5 TON (85%)
      expect(
        secondary.platformFeeNanotons +
          secondary.creatorRoyaltyNanotons +
          secondary.sellerProceedsNanotons
      ).toBe(priceNano);
    });

    it('handles fractional nanotons safely, clamps royalty <= 15%, and rejects zero/negative amounts', () => {
      const primeNano = 1_234_567_891n;
      const split = calculateAuctionSettlementBreakdown(primeNano, 750);

      expect(split.platformFeeNanotons).toBe((primeNano * 500n) / 10_000n);
      expect(split.creatorRoyaltyNanotons).toBe((primeNano * 750n) / 10_000n);
      expect(
        split.platformFeeNanotons + split.creatorRoyaltyNanotons + split.sellerProceedsNanotons
      ).toBe(primeNano);

      const capped = calculateSecondarySaleBreakdown(1_000_000_000n, 5000);
      expect(capped.royaltyBps).toBe(1500);

      expect(() => calculateSecondarySaleBreakdown(0n, 500)).toThrow(/greater than zero/i);
    });

    it('verifies Tolk 1.5 smart contracts enforce DEFAULT_PLATFORM_FEE_BPS = 500, owner guards, and anti-self-buy/bid guards', () => {
      const nftItemContract = fs.readFileSync(
        path.resolve(process.cwd(), 'contracts/tolk/TonJamNFTItem.tolk'),
        'utf-8'
      );
      const feesModule = fs.readFileSync(
        path.resolve(process.cwd(), 'contracts/tolk/fees-management.tolk'),
        'utf-8'
      );
      const marketplaceContract = fs.readFileSync(
        path.resolve(process.cwd(), 'contracts/tolk/TonJamMarketplace.tolk'),
        'utf-8'
      );

      expect(nftItemContract).toContain('assert (in.senderAddress == currentOwner) throw ErrorCode.OnlyOwner;');
      expect(feesModule).toContain('const DEFAULT_PLATFORM_FEE_BPS: uint16 = 500');
      expect(marketplaceContract).toContain('storage.feeBps');
      expect(marketplaceContract).toContain('assert (in.senderAddress != parties.sellerAddress) throw ErrorCode.SellerCannotBuyOwnNft;');
      expect(marketplaceContract).toContain('assert (in.senderAddress != participants.sellerAddress) throw ErrorCode.SellerCannotBid;');
    });
  });

  describe('3. OAuth CSRF State Signing, Proof Verification & XSS Escaping', () => {
    it('signs and verifies CSRF state and OAuth proof tokens, rejecting tampered payloads', () => {
      const signed = signOAuthState({
        provider: 'spotify',
        kind: 'oauth_proof',
        providerAccountId: 'sp_123',
        handle: 'dj_testnet',
      });

      const ok = verifyOAuthState(signed);
      expect(ok.valid).toBe(true);
      expect(ok.payload?.provider).toBe('spotify');
      expect(ok.payload?.kind).toBe('oauth_proof');
      expect(ok.payload?.handle).toBe('dj_testnet');

      const parts = signed.split('.');
      const tampered = `${parts[0]}X.${parts[1]}`;
      expect(verifyOAuthState(tampered).valid).toBe(false);
      expect(verifyOAuthState(null).valid).toBe(false);
    });

    it('fails closed in production when OAUTH_STATE_SECRET is missing or weak without leaking its value', () => {
      const origNodeEnv = process.env.NODE_ENV;
      const origSecret = process.env.OAUTH_STATE_SECRET;
      try {
        process.env.NODE_ENV = 'production';
        delete process.env.OAUTH_STATE_SECRET;
        expect(() => assertOAuthStateSecretConfigured()).toThrow(/OAUTH_STATE_SECRET is missing/);
        expect(() => signOAuthState({ provider: 'spotify' })).toThrow(/OAUTH_STATE_SECRET is missing/);

        const shortSecret = 'too-short-secret-value';
        process.env.OAUTH_STATE_SECRET = shortSecret;
        let caughtMsg = '';
        try {
          assertOAuthStateSecretConfigured();
        } catch (err: any) {
          caughtMsg = err?.message || '';
        }
        expect(caughtMsg).toMatch(/at least 32 characters/);
        expect(caughtMsg).not.toContain(shortSecret);

        process.env.OAUTH_STATE_SECRET = 'a'.repeat(40);
        expect(() => assertOAuthStateSecretConfigured()).toThrow(/entropy/);
      } finally {
        if (origNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = origNodeEnv;
        if (origSecret === undefined) delete process.env.OAUTH_STATE_SECRET;
        else process.env.OAUTH_STATE_SECRET = origSecret;
      }
    });

    it('verifies OAuth state consistently across simulated server restarts/instances with a persistent secret', async () => {
      const origNodeEnv = process.env.NODE_ENV;
      const origSecret = process.env.OAUTH_STATE_SECRET;
      const persistentSecret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
      try {
        process.env.NODE_ENV = 'production';
        process.env.OAUTH_STATE_SECRET = persistentSecret;

        expect(assertOAuthStateSecretConfigured()).toBe(persistentSecret);
        const tokenFromInstanceA = signOAuthState({ provider: 'twitter', userId: 'uid_abc' });

        // Simulate fresh module load on another server instance / post-restart
        vi.resetModules();
        const freshModule = await import('../middleware/authMiddleware');
        const verifiedOnInstanceB = freshModule.verifyOAuthState(tokenFromInstanceA);
        expect(verifiedOnInstanceB.valid).toBe(true);
        expect(verifiedOnInstanceB.payload?.provider).toBe('twitter');
        expect(verifiedOnInstanceB.payload?.userId).toBe('uid_abc');

        // Different secret must reject
        process.env.OAUTH_STATE_SECRET = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
        expect(freshModule.verifyOAuthState(tokenFromInstanceA).valid).toBe(false);
      } finally {
        if (origNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = origNodeEnv;
        if (origSecret === undefined) delete process.env.OAUTH_STATE_SECRET;
        else process.env.OAUTH_STATE_SECRET = origSecret;
      }
    });

    it('escapes HTML script injection payloads cleanly', () => {
      const malicious = `<script>alert("xss")</script>&'`;
      const escaped = escapeHtml(malicious);
      expect(escaped).not.toContain('<script>');
      expect(escaped).toContain('&lt;script&gt;');
      expect(escaped).toContain('&quot;xss&quot;');
      expect(escaped).toContain('&amp;');
      expect(escaped).toContain('&#39;');
    });

    it('normalizes both array and object socialLinks without losing handles', () => {
      const fromArray = normalizeSocialLinks([
        { platform: 'spotify', url: 'https://open.spotify.com/artist/123', handle: 'novapulse' },
        { platform: 'twitter', url: 'https://x.com/novapulse' },
      ]);
      expect(fromArray.spotify).toBe('https://open.spotify.com/artist/123');
      expect(fromArray.twitter).toBe('https://x.com/novapulse');
      expect(fromArray.list.length).toBe(2);

      const fromObject = normalizeSocialLinks({
        instagram: 'https://instagram.com/novapulse',
        website: 'https://novapulse.ton',
      });
      expect(fromObject.instagram).toBe('https://instagram.com/novapulse');
      expect(fromObject.website).toBe('https://novapulse.ton');
      expect(fromObject.list.length).toBe(2);
    });
  });

  describe('4. SSRF, Path Traversal, Magic Bytes & SVG XSS Protection', () => {
    it('blocks private IPv4, loopback, metadata IP, IPv6 loopback/ULA, and non-HTTP protocols', () => {
      expect(validateSafeRemoteUrl('http://127.0.0.1/secret').valid).toBe(false);
      expect(validateSafeRemoteUrl('http://169.254.169.254/latest/meta-data/').valid).toBe(false);
      expect(validateSafeRemoteUrl('http://10.0.0.1/internal').valid).toBe(false);
      expect(validateSafeRemoteUrl('http://192.168.1.10/admin').valid).toBe(false);
      expect(validateSafeRemoteUrl('http://[::1]/local').valid).toBe(false);
      expect(validateSafeRemoteUrl('http://[::ffff:127.0.0.1]/local').valid).toBe(false);
      expect(validateSafeRemoteUrl('file:///etc/passwd').valid).toBe(false);
      expect(validateSafeRemoteUrl('https://gateway.pinata.cloud/ipfs/QmValidHash').valid).toBe(true);
    });

    it('confines /uploads paths and rejects path traversal attempts', () => {
      const uploadDir = path.resolve('/tmp/tonjam-uploads-test');
      const safe = resolveUploadsPathSafely(uploadDir, '/uploads/track-123.mp3');
      expect(safe).toBe(path.join(uploadDir, 'track-123.mp3'));

      expect(resolveUploadsPathSafely(uploadDir, '/uploads/../../etc/passwd')).toBeNull();
      expect(resolveUploadsPathSafely(uploadDir, '../secret.env')).toBeNull();
      expect(resolveUploadsPathSafely(uploadDir, '')).toBeNull();
    });

    it('accepts genuine PNG/JPEG/MP3 magic bytes and blocks SVG XSS & spoofed executables', () => {
      const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
      expect(validateMediaMagicBytes(pngBuf, '.png', 'image/png', 1024)).toMatchObject({ valid: true, kind: 'image' });

      const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
      expect(validateMediaMagicBytes(jpgBuf, '.jpg', 'image/jpeg', 1024)).toMatchObject({ valid: true, kind: 'image' });

      const mp3Buf = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
      expect(validateMediaMagicBytes(mp3Buf, '.mp3', 'audio/mpeg', 2048)).toMatchObject({ valid: true, kind: 'audio' });

      const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
      expect(validateMediaMagicBytes(svgPayload, '.svg', 'image/svg+xml', 128).valid).toBe(false);
      expect(validateMediaMagicBytes(svgPayload, '.png', 'image/png', 128).valid).toBe(false);

      const exePayload = Buffer.from('MZ\x90\x00\x03\x00\x00\x00');
      expect(validateMediaMagicBytes(exePayload, '.mp3', 'audio/mpeg', 512).valid).toBe(false);
    });

    it('enforces explicit CORS allowlist', () => {
      expect(isAllowedCorsOrigin('http://localhost:3000')).toBe(true);
      expect(isAllowedCorsOrigin('https://tonjam.app')).toBe(true);
      expect(isAllowedCorsOrigin('https://evil-phishing.com')).toBe(false);
      expect(isAllowedCorsOrigin('javascript:alert(1)')).toBe(false);
    });
  });

  describe('5. Auth Middleware, Admin RBAC & Rate Limiting', () => {
    it('denies unauthenticated requests (401) and non-admin callers (403)', async () => {
      const next = vi.fn();
      const unauthReq: Partial<AuthRequest> = { headers: {} };
      const res1: any = {
        code: 0,
        body: null,
        status(c: number) { this.code = c; return this; },
        json(b: any) { this.body = b; return this; },
      };

      await verifyFirebaseToken(unauthReq as AuthRequest, res1, next);
      expect(res1.code).toBe(401);
      expect(next).not.toHaveBeenCalled();

      const nonAdminReq: Partial<AuthRequest> = { user: { uid: 'u1', role: 'artist', admin: false } };
      const res2: any = {
        code: 0,
        body: null,
        status(c: number) { this.code = c; return this; },
        json(b: any) { this.body = b; return this; },
      };
      await requireAdmin(nonAdminReq as AuthRequest, res2, next);
      expect(res2.code).toBe(403);
      expect(next).not.toHaveBeenCalled();
    });

    it('enforces sliding-window rate limits (429)', () => {
      const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
      const req: Partial<AuthRequest> = { user: { uid: 'rate-test-uid' } };
      let status = 200;
      const res: any = {
        setHeader: vi.fn(),
        status(c: number) { status = c; return this; },
        json: vi.fn(),
      };
      const next = vi.fn();

      limiter(req as AuthRequest, res, next);
      limiter(req as AuthRequest, res, next);
      expect(next).toHaveBeenCalledTimes(2);

      limiter(req as AuthRequest, res, next);
      expect(status).toBe(429);
      expect(next).toHaveBeenCalledTimes(2);
    });
  });
});
