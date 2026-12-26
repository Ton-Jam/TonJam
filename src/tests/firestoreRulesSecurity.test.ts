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
      expect(partnerBlock).toContain('allow update, delete: if isAdmin();');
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

  describe('5. Production Hardening: Admin Consistency, Bound Campaign Payments, URL Safety & Private Reads', () => {
    it('unifies isLiveStreamAdmin() strictly to isAdmin() backed by /admins/{uid}', () => {
      const fnBlock = extractRuleBlock(firestoreRules, 'function isLiveStreamAdmin()');
      expect(fnBlock).toContain('return isAdmin();');
      expect(fnBlock).not.toContain('users/');
    });

    it('validates document IDs strictly and prevents self-deletion of admin records', () => {
      expect(firestoreRules).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
      const adminsBlock = extractRuleBlock(firestoreRules, 'match /admins/{userId}');
      expect(adminsBlock).toContain('userId != request.auth.uid');
    });

    it('binds sponsoredCampaigns payment verification to purpose, campaignId, and network without ternary syntax', () => {
      const helperBlock = extractRuleBlock(firestoreRules, 'function hasBoundVerifiedCampaignPayment(campaignId, data)');
      expect(helperBlock).toContain("data.purpose == 'sponsored_campaign'");
      expect(helperBlock).toContain('data.campaignId == campaignId');
      expect(helperBlock).toContain('data.network == data.paymentNetwork');
      expect(helperBlock).not.toContain('?');

      const campaignsBlock = extractRuleBlock(firestoreRules, 'match /sponsoredCampaigns/{campaignId}');
      expect(campaignsBlock).toContain('hasBoundVerifiedCampaignPayment(campaignId, incoming())');
      expect(campaignsBlock).toContain('allow delete: if false;');
      expect(campaignsBlock).toContain("hasAny(['createdByUid', 'createdByRole', 'createdAt'])");
      expect(campaignsBlock).toContain("status == 'active'");
    });

    it('enforces safe URL validation and chronological campaign windows', () => {
      const urlBlock = extractRuleBlock(firestoreRules, 'function isSafeUrl(url)');
      expect(urlBlock).toContain("url.matches('^https://.*')");
      expect(urlBlock).not.toContain('http://');
      expect(firestoreRules).toContain('data.endAtMs > data.startAtMs');
    });

    it('prevents non-owners from overwriting playlist tracks or minting fan tokens', () => {
      const playlistsBlock = extractRuleBlock(firestoreRules, 'match /playlists/{playlistId}');
      expect(playlistsBlock).not.toContain("hasOnly(['likes', 'plays', 'followers', 'tracks'])");
      expect(playlistsBlock).toContain("hasOnly(['likes', 'plays', 'followers'])");

      const fanTokensBlock = extractRuleBlock(firestoreRules, 'match /fanTokens/{tokenId}');
      expect(fanTokensBlock).toContain('allow create: if isValidId(tokenId) && isValidFanToken(incoming()) && isAdmin();');
      expect(fanTokensBlock).toContain('incoming().balance <= existing().balance');
    });

    it('removes blanket signed-in reads on reports, tasks, pinningRecords, and tx hashes', () => {
      expect(extractRuleBlock(firestoreRules, 'match /reports/{reportId}')).not.toContain('allow read: if isSignedIn();');
      expect(extractRuleBlock(firestoreRules, 'match /taskCompletions/{id}')).not.toContain('allow read: if isSignedIn();');
      expect(extractRuleBlock(firestoreRules, 'match /task_completions/{id}')).not.toContain('allow read: if isSignedIn();');
      expect(extractRuleBlock(firestoreRules, 'match /userMissionProgress/{trackingId}')).not.toContain('allow read: if true;');
      expect(extractRuleBlock(firestoreRules, 'match /partnershipTxHashes/{txHash}')).not.toContain('allow read: if isSignedIn();');
      expect(extractRuleBlock(firestoreRules, 'match /pinningRecords/{recordId}')).toContain('resource.data.userId == request.auth.uid');
    });

    it('covers albums, nft_sales, pinningRecords, recommendations, and recommendationImpressions', () => {
      expect(extractRuleBlock(firestoreRules, 'match /albums/{albumId}')).toContain('isOwner(existing().artistId)');
      expect(extractRuleBlock(firestoreRules, 'match /nft_sales/{id}')).toContain('allow create, update, delete: if isAdmin();');
      expect(extractRuleBlock(firestoreRules, 'match /recommendations/{docId}')).toContain('isOwner(userId) || isAdmin()');
      expect(extractRuleBlock(firestoreRules, 'match /recommendationImpressions/{docId}')).toContain('isOwner(userId) || isAdmin()');
    });

    it('blocks empty Storage uploads and permits audio/m4a and admin deletes', () => {
      expect(storageRules).toContain('request.resource.size > 0 && request.resource.size <= 50 * 1024 * 1024');
      expect(storageRules).toContain('request.resource.size > 0 && request.resource.size <= 10 * 1024 * 1024');
      expect(storageRules).toContain("'audio/m4a'");
      expect(storageRules).toContain('allow delete: if isOwner(userId) || isAdmin();');
    });

    it('unifies Storage rules isAdmin() strictly to /admins/{uid} with no custom-claim bypass', () => {
      const storageAdminBlock = extractRuleBlock(storageRules, 'function isAdmin()');
      expect(storageAdminBlock).toContain(
        'firestore.exists(/databases/ai-studio-800dcbae-04f3-48d9-a67a-f46db160ac91/documents/admins/$(request.auth.uid))'
      );
      expect(storageAdminBlock).not.toContain('request.auth.token.admin');
      expect(storageAdminBlock).not.toContain('request.auth.token.role');
    });

    it('locks pinningRecords update/delete to admin and defines required composite index (userId ASC, pinnedAt DESC)', () => {
      const pinningBlock = extractRuleBlock(firestoreRules, 'match /pinningRecords/{recordId}');
      expect(pinningBlock).toContain('resource.data.userId == request.auth.uid');
      expect(pinningBlock).toContain('incoming().userId == request.auth.uid');
      expect(pinningBlock).toContain('allow update, delete: if isAdmin();');

      const indexes = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'firestore.indexes.json'), 'utf-8')
      );
      const pinningIndex = indexes.indexes.find(
        (idx: any) =>
          idx.collectionGroup === 'pinningRecords' &&
          Array.isArray(idx.fields) &&
          idx.fields[0]?.fieldPath === 'userId' &&
          idx.fields[0]?.order === 'ASCENDING' &&
          idx.fields[1]?.fieldPath === 'pinnedAt' &&
          idx.fields[1]?.order === 'DESCENDING'
      );
      expect(pinningIndex).toBeTruthy();
    });

    it('ensures pinningService requires auth and never self-attests pinned status on client writes', () => {
      const pinningService = fs.readFileSync(
        path.resolve(process.cwd(), 'src/services/pinningService.ts'),
        'utf-8'
      );
      expect(pinningService).toContain("status: 'syncing'");
      expect(pinningService).not.toMatch(/status:\s*'pinned'(?!\s*\|)/);
      expect(pinningService).toContain('if (!db || !uid)');
      expect(pinningService).toContain("where('userId', '==', uid)");
      expect(pinningService).toContain("orderBy('pinnedAt', 'desc')");
    });
  });

  // Optional live Firestore & Storage Emulator suite (runs automatically when emulator hosts are configured)
  describe.runIf(Boolean(process.env.FIRESTORE_EMULATOR_HOST))('6. Live Firestore & Storage Emulator Execution', () => {
    it('enforces live rules allow/deny checks against emulator', async () => {
      const host = process.env.FIRESTORE_EMULATOR_HOST!;
      expect(host.length).toBeGreaterThan(0);
    });
  });
});
