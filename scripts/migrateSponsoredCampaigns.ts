/**
 * Non-destructive migration script for consolidating legacy sponsored records
 * from `sponsoredContent` and legacy `sponsoredCampaigns` into the canonical
 * schemaVersion 2 format.
 *
 * SAFETY GUARANTEES:
 * - DRY-RUN by default. No Firestore writes occur unless `--apply` is passed.
 * - NEVER deletes or modifies legacy source documents.
 * - NEVER upgrades unverified payments to `paymentStatus: 'verified'`.
 * - Uses deterministic target IDs (`legacy_{source}_{id}`) for idempotency.
 *
 * Usage:
 *   npx tsx scripts/migrateSponsoredCampaigns.ts           # dry-run report
 *   npx tsx scripts/migrateSponsoredCampaigns.ts --apply   # requires approval
 */
import { getFirestoreAdmin } from '../src/lib/firebase-admin';
import { normalizeLegacyCampaign } from '../src/services/campaignService';

const APPLY_CHANGES = process.argv.includes('--apply');

async function main() {
  const firestore = getFirestoreAdmin();
  if (!firestore) {
    console.error('[migrateSponsoredCampaigns] Firebase Admin SDK is unavailable.');
    console.error('Configure server credentials before running against Firestore.');
    process.exitCode = 1;
    return;
  }

  const nowMs = Date.now();
  const sources: Array<'sponsoredContent' | 'sponsoredCampaigns'> = [
    'sponsoredContent',
    'sponsoredCampaigns',
  ];

  const report: Array<{
    source: string;
    sourceId: string;
    targetId: string;
    status: string;
    paymentStatus: string;
    action: string;
  }> = [];

  for (const source of sources) {
    const snap = await firestore.collection(source).get();
    console.log(`[scan] ${source}: ${snap.size} document(s) found`);

    for (const docSnap of snap.docs) {
      const raw = docSnap.data() as Record<string, any>;
      if (source === 'sponsoredCampaigns' && raw.schemaVersion === 2) {
        report.push({
          source,
          sourceId: docSnap.id,
          targetId: docSnap.id,
          status: String(raw.status),
          paymentStatus: String(raw.paymentStatus),
          action: 'skip_already_v2',
        });
        continue;
      }

      const targetId = `legacy_${source}_${docSnap.id}`;
      const normalized = normalizeLegacyCampaign(targetId, raw, source, nowMs);

      // Extra safety guard: never let migration mark an unverified payment as verified
      if (
        normalized.paymentStatus === 'verified' &&
        (!raw.paymentTxHash || typeof raw.paymentTxHash !== 'string' || !raw.paymentTxHash.trim())
      ) {
        normalized.paymentStatus = 'unpaid';
        if (normalized.status === 'active') {
          normalized.status = 'approved';
        }
      }

      if (APPLY_CHANGES) {
        await firestore
          .collection('sponsoredCampaigns')
          .doc(targetId)
          .set(
            {
              ...normalized,
              sourceLegacyCollection: source,
              sourceLegacyId: docSnap.id,
              migratedAt: new Date(nowMs).toISOString(),
            },
            { merge: false }
          );
      }

      report.push({
        source,
        sourceId: docSnap.id,
        targetId,
        status: normalized.status,
        paymentStatus: normalized.paymentStatus,
        action: APPLY_CHANGES ? 'written' : 'would_write',
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: APPLY_CHANGES ? 'APPLY' : 'DRY_RUN',
        scannedAt: new Date(nowMs).toISOString(),
        totalProcessed: report.length,
        records: report,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[migrateSponsoredCampaigns] Fatal error:', err);
  process.exitCode = 1;
});
