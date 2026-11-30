# TonJam Security Specification

## Data & Blockchain Invariants
1. A **User** must have a unique `uid`; `role`, `isAdmin`, verification flags, balances (`tjBalance`, `jamBalance`, `tjPoints`, `tonBalance`, `earnings`), and reward ledger entries are server/admin-managed only.
2. A **Track** must belong to the authenticated `artistId`.
3. An **NFT** settlement (`owner`, `ownerId`, `verified`, `txHash`, `settlementStatus`, `highestBid`, `highestBidder`) is server-authoritative via verified TON Testnet (`-3`) settlement; Mainnet (`-239`) is strictly rejected.
4. **Platform Fee**: Fixed **5% (500 bps)** platform fee using integer nanoton math (`/src/lib/fees.ts` & Tact contracts) plus `0–15%` creator resale royalties.
5. **Transactions & Royalties** (`transactions`, `royalties`, `nftSales`, `verifiedTonTransactions`, `rewardLedger`) cannot be arbitrarily forged or settled client-side.
6. **Admin** status can only be granted by existing admins via `/admins/{uid}` and server-side custom claims (`POST /api/admin/users/:uid/role`), never by the user.
7. **Storage Uploads**: Non-SVG raster images (`jpeg`, `jpg`, `png`, `webp`, `gif`, `avif`, `<= 10MB`) and validated audio (`<= 50MB`) only, enforced in both `storage.rules` and server magic-byte checks.

## The Dirty Dozen (Attacker Payloads)

1. **Privilege Escalation**: Attempt to create or update a user profile with `role: "admin"` or `isAdmin: true`.
2. **Identity Spoofing**: Attempt to update another user's profile metadata.
3. **Ghost Artist**: Attempt to mark oneself as `isVerifiedArtist: true` / `verified: true` without admin approval.
4. **Wildcard Subcollection Bypass**: Attempt to write under `users/{uid}/rewardLedger` or `users/{uid}/ownedNFTs` directly.
5. **Orphaned Track**: Create a track for an artist that isn't the caller.
6. **Double Spend / Balance Tampering**: Updating own `tjBalance` / `jamBalance` / `royalties` without backend settlement.
7. **Mainnet (`-239`) Replay or Forgery**: Submitting Mainnet chain ID, Mainnet treasury, or replayed TON `txHash`.
8. **Shadow Field Injection**: Injecting `verified: true` or `settlementStatus: 'confirmed'` into an NFT or listing document.
9. **Auction Self-Bid / Expired Bid**: Attempting to bid on one's own auction or after `endTime`.
10. **SVG XSS Upload**: Uploading `image/svg+xml` via Firebase Storage or `/api/upload`.
11. **Unauthenticated NFT Mutation**: Modifying `nfts/{id}` views/likes without authentication.
12. **PII / Admin Leak**: Attempting unauthorized reads on `verificationRequests`, `partnershipContributions`, or `messages`.

## Test Coverage
- `src/tests/backendSecurityAndTonTestnet.test.ts` verifies backend auth/RBAC, SSRF/path-traversal/SVG blocks, OAuth proof signing, TON Testnet (`-3`) exclusivity, and 5% nanoton math.
- `src/tests/firestoreRulesSecurity.test.ts` validates `firestore.rules` & `storage.rules` invariants and runs live Firestore Emulator tests when Java/Emulator is available.

