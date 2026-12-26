# TonJam Security Specification

## Data & Blockchain Invariants
1. A **User** must have a unique `uid`; `role`, `isAdmin`, verification flags, balances (`tjBalance`, `jamBalance`, `tjPoints`, `tonBalance`, `earnings`), and reward ledger entries are server/admin-managed only.
2. **Admin Authorization**: Single source of truth in Firestore is presence in `/admins/{uid}` (`isAdmin()` and `isLiveStreamAdmin()` both strictly verify `/admins/{uid}`). Self-deletion of an admin's own record is blocked to prevent lockout.
3. A **Track** or **Album** must belong to the authenticated `artistId`, and ownership fields remain immutable after creation.
4. An **NFT** settlement (`owner`, `ownerId`, `verified`, `txHash`, `settlementStatus`, `highestBid`, `highestBidder`) is server-authoritative via verified TON settlement.
5. **Platform Fee**: Fixed **5% (500 bps)** platform fee using integer nanoton math (`/src/lib/fees.ts` & Tact contracts) plus `0–15%` creator resale royalties.
6. **Transactions, Royalties, Sales & Replay Locks** (`transactions`, `royalties`, `nftSales`, `nft_sales`, `verifiedTonTransactions`, `partnershipTxHashes`, `rewardLedger`) cannot be forged or settled client-side.
7. **Sponsored Campaigns**: Editorial `status` and `paymentStatus` are decoupled. Non-admin creators can only submit `pending_review` / `unpaid` / `paymentRequired: true` drafts. Transitioning `paymentStatus` to `'verified'` requires a matching backend-written `verifiedTonTransactions/{txHash}` document bound to `purpose == 'sponsored_campaign'`, the exact `campaignId`, and matching `network`. Active campaigns require `paymentStatus in ['verified', 'not_required']`.
8. **Campaign & Announcement Safety**: Document IDs are strictly validated (`^[a-zA-Z0-9_-]+$`, `1–128` chars), `bannerUrl`/`destinationUrl` only accept `https://...` or safe single-slash internal paths (`isSafeUrl`), `endAtMs > startAtMs` is enforced, campaign deletion is blocked (soft-archive only), and `adminAuditLogs` are append-only/immutable.
9. **Private & Owner-Scoped Collections**: `reports`, `messages`, `songRequests`, `playlistFolders`, `fanTokens`, `unlockedContents`, `taskCompletions`, `task_completions`, `userMissionProgress`, `subscriptions`, `pinningRecords`, `nft_sales`, `verifiedTonTransactions`, `partnershipTxHashes`, `users/{userId}/recommendations`, and `users/{userId}/recommendationImpressions` restrict reads/writes strictly to owners/participants/admins (no blanket signed-in reads).
10. **Storage Uploads**: Default-deny root, non-empty size checks (`size > 0`), non-SVG raster images (`jpeg`, `jpg`, `png`, `webp`, `gif`, `avif`, `<= 10MB`), validated audio (`<= 50MB`, including `audio/m4a`), video (`<= 50MB`), JSON metadata (`<= 2MB`), and admin-only campaign banners (`<= 5MB`). Owners or admins can delete user/content files.

## The Dirty Dozen (Attacker Payloads)

1. **Privilege Escalation**: Attempt to create or update a user profile with `role: "admin"` or `isAdmin: true`, or self-delete the last `/admins/{uid}` record.
2. **Identity Spoofing**: Attempt to update another user's profile, post, comment, playlist tracks, follow, like, repost, reaction, or message sender/receiver fields.
3. **Ghost Artist**: Attempt to mark oneself as `isVerifiedArtist: true` / `verified: true` without admin approval.
4. **Wildcard Subcollection Bypass**: Attempt to write under `users/{uid}/rewardLedger` or `users/{uid}/ownedNFTs` directly.
5. **Orphaned / Forged Ownership**: Create a track/album/collection/playlist/poll/community for another user, or omit ownership fields to hijack updates.
6. **Double Spend / Balance / Fan Token Tampering**: Updating own `tjBalance` / `jamBalance` / `royalties` or creating/increasing `fanTokens.balance` client-side without backend settlement.
7. **Cross-Campaign or Cross-Network Payment Replay**: Reusing a `verifiedTonTransactions` hash from another campaign, purpose, or network to activate a sponsored campaign.
8. **Shadow Field Injection**: Injecting `verified: true`, `paymentVerifiedAt`, `reviewedByUid`, or `settlementStatus: 'confirmed'` on create/update.
9. **Governance Vote Spoofing**: Incrementing `proposals/{id}` vote counters without atomically creating `/proposals/{id}/votes/{uid}`.
10. **SVG XSS / Empty File / Dangerous URL Injection**: Uploading `image/svg+xml` or 0-byte files to Storage, or saving `javascript:` / `http:` URLs in campaigns/announcements.
11. **Blanket Read / Moderation Leak**: Reading other users' `reports`, `verificationRequests`, `partnershipContributions`, `partnershipTxHashes`, `taskCompletions`, `pinningRecords`, or `messages`.
12. **Campaign Audit Tampering**: Deleting a `sponsoredCampaigns` document or mutating/deleting `adminAuditLogs` entries.

## Remaining Architectural Follow-Ups
- Split private fields (e.g., `email`) out of public `/users/{userId}` documents so public profile reads never expose PII.
- Move `fanTokens` earning/purchasing flows and `sponsoredCampaigns` analytics counter aggregation to trusted backend endpoints.
- Confirm `storage.rules` is deployed separately via `firebase deploy --only storage` whenever Storage rules change.

## Test Coverage
- `src/tests/backendSecurityAndTonTestnet.test.ts` verifies backend auth/RBAC, SSRF/path-traversal/SVG blocks, OAuth proof signing, TON Testnet exclusivity, and 5% nanoton math.
- `src/tests/firestoreRulesSecurity.test.ts` validates `firestore.rules` & `storage.rules` invariants and runs live Firestore Emulator checks when `FIRESTORE_EMULATOR_HOST` is configured.
