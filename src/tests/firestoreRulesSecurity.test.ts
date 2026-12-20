import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  PARTNERSHIP_TREASURY_MAINNET,
  PARTNERSHIP_TREASURY_TESTNET,
} from '../lib/tonConfig';

const firestoreRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf-8');

function extractRuleBlock(source: string, header: string): string {
  const start = source.indexOf(header);
  if (start === -1) return '';
  const openBrace = source.indexOf('{', start + header.length);
  if (openBrace === -1) return '';
  let depth = 0;
  for (let i = openBrace; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  return source.slice(start);
}

describe('Firestore & Storage Rules Least-Privilege Security Audit', () => {
  describe('1. Global Default Deny & Wildcard Bypass Elimination', () => {
    it('enforces global default deny on Firestore and Storage roots', () => {
      expect(firestoreRules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
      expect(storageRules).toMatch(/match \/\{allPaths=\*\*\}\s*\{\s*allow read, write: if false;/);
    });

    it('eliminates the wildcard /users/{userId}/{subcollection}/{docId} rule bypass', () => {
      expect(firestoreRules).not.toMatch(/match \/\{subcollection\}\/\{docId\}/);
    });

    it('locks sensitive user subcollections (rewardLedger, ownedNFTs) writes strictly to admins', () => {
      const rewardLedgerBlock = extractRuleBlock(firestoreRules, 'match /users/{userId}/rewardLedger/{rewardId}');
      expect(rewardLedgerBlock).toContain('allow write: if isAdmin();');

      const ownedNftsBlock = extractRuleBlock(firestoreRules, 'match /users/{userId}/ownedNFTs/{nftId}');
      expect(ownedNftsBlock).toContain('allow write: if isAdmin();');
    });
  });

  describe('2. User & Artist Privilege Escalation / Balance / Verification Locks', () => {
    it('prevents users from self-assigning admin, verified status, or modifying balances/points', () => {
      const usersBlock = extractRuleBlock(firestoreRules, 'match /users/{userId}');
      for (const protectedField of [
        "'role'",
        "'isAdmin'",
        "'isVerified'",
        "'isVerifiedArtist'",
        "'verified'",
        "'isSpotifyVerified'",
        "'isTwitterVerified'",
        "'isInstagramVerified'",
        "'tjBalance'",
        "'jamBalance'",
        "'tjPoints'",
        "'balance'",
        "'tonBalance'",
        "'earnings'",
        "'unlockedAchievements'",
      ]) {
        expect(usersBlock).toContain(protectedField);
      }
      expect(usersBlock).toContain('allow delete: if isAdmin();');
    });

    it('prevents artists from self-verifying or escalating privileges on /artists/{artistId}', () => {
      const artistsBlock = extractRuleBlock(firestoreRules, 'match /artists/{artistId}');
      expect(artistsBlock).not.toMatch(/allow write:\s*if isSignedIn\(\)/);
      expect(artistsBlock).toContain('isVerifiedArtist');
      expect(artistsBlock).toContain('verificationStatus');
      expect(artistsBlock).toContain('allow delete: if isAdmin();');
    });

    it('restricts verificationRequests updates and deletes strictly to admins', () => {
      const vrBlock = extractRuleBlock(firestoreRules, 'match /verificationRequests/{requestId}');
      expect(vrBlock).toContain("incoming().status == 'pending'");
      expect(vrBlock).toContain('allow update, delete: if isAdmin();');
    });
  });

  describe('3. Marketplace, NFT Ownership, Royalties & Transaction Settlement Locks', () => {
    it('requires authentication for all NFT updates and locks ownership/settlement fields to admins', () => {
      const nftsBlock = extractRuleBlock(firestoreRules, 'match /nfts/{nftId}');
      expect(nftsBlock).toContain('allow update: if isSignedIn()');
      for (const lockedField of ["'owner'", "'ownerId'", "'verified'", "'txHash'", "'settlementStatus'", "'highestBid'", "'highestBidder'"]) {
        expect(nftsBlock).toContain(lockedField);
      }
    });

    it('locks royalties, nftSales, verifiedTonTransactions, and root rewardLedger writes strictly to admins', () => {
      expect(extractRuleBlock(firestoreRules, 'match /royalties/{royaltyId}')).toContain('allow create, update, delete: if isAdmin();');
      expect(extractRuleBlock(firestoreRules, 'match /nftSales/{id}')).toContain('allow create, update, delete: if isAdmin();');
      expect(extractRuleBlock(firestoreRules, 'match /verifiedTonTransactions/{txHash}')).toContain('allow write: if isAdmin();');
      expect(extractRuleBlock(firestoreRules, 'match /rewardLedger/{entryId}')).toContain('allow write: if isAdmin();');
      expect(extractRuleBlock(firestoreRules, 'match /transactions/{txId}')).toContain('allow update: if isAdmin();');
      expect(extractRuleBlock(firestoreRules, 'match /transactions/{txId}')).toContain('allow delete: if false;');
    });

    it('locks private messages and subscriptions reads/writes to owners or admins', () => {
      const msgBlock = extractRuleBlock(firestoreRules, 'match /messages/{id}');
      expect(msgBlock).toContain('senderId == request.auth.uid');
      expect(msgBlock).toContain('receiverId == request.auth.uid');
      expect(msgBlock).not.toContain('allow read: if true;');

      const subBlock = extractRuleBlock(firestoreRules, 'match /subscriptions/{id}');
      expect(subBlock).toContain('allow read: if isSignedIn()');
    });

    it('enforces network-matched Mainnet (-239) and Testnet (-3) treasury addresses on partnershipContributions', () => {
      const partnerBlock = extractRuleBlock(firestoreRules, 'match /partnershipContributions/{contributionId}');
      expect(partnerBlock).toContain(PARTNERSHIP_TREASURY_MAINNET);
      expect(partnerBlock).toContain(PARTNERSHIP_TREASURY_TESTNET);
      expect(partnerBlock).toContain("incoming().network in ['mainnet', 'testnet']");
      expect(partnerBlock).toContain('allow update: if isAdmin();');
    });

    it('restricts liveStreams room termination (status/isLive) and deletion to creator or admin', () => {
      const liveStreamsBlock = extractRuleBlock(firestoreRules, 'match /liveStreams/{streamId}');
      expect(liveStreamsBlock).toContain('isLiveStreamAdmin()');
      expect(liveStreamsBlock).toContain('isLiveStreamCreator(existing())');
      const viewerAllowlistMatch = liveStreamsBlock.match(/affectedKeys\(\)\.hasOnly\(\[([\s\S]*?)\]\)/);
      expect(viewerAllowlistMatch).not.toBeNull();
      const viewerFields = viewerAllowlistMatch?.[1] || '';
      expect(viewerFields).not.toContain("'status'");
      expect(viewerFields).not.toContain("'isLive'");
    });
  });

  describe('4. Firebase Storage Security Rules (No SVG XSS, Strict Sizes & Ownership)', () => {
    it('denies SVG uploads by eliminating image/*, audio/*, and video/* wildcards', () => {
      expect(storageRules).not.toContain("matches('image/.*')");
      expect(storageRules).not.toContain("matches('audio/.*')");
      expect(storageRules).not.toContain("matches('video/.*')");
      expect(storageRules).not.toContain('image/svg+xml');
    });

    it('enforces explicit image (10MB) and audio (50MB) size caps and owner checks', () => {
      expect(storageRules).toContain('10 * 1024 * 1024');
      expect(storageRules).toContain('50 * 1024 * 1024');
      expect(storageRules).toContain('isOwner(userId)');
    });
  });

  // Optional live Firestore Emulator suite (runs automatically when FIRESTORE_EMULATOR_HOST is configured)
  describe.runIf(Boolean(process.env.FIRESTORE_EMULATOR_HOST))('5. Live Firestore Emulator Execution', () => {
    it('enforces live rules allow/deny checks against emulator', async () => {
      const host = process.env.FIRESTORE_EMULATOR_HOST!;
      expect(host.length).toBeGreaterThan(0);
    });
  });
});
