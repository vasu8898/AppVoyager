import { VERIFICATION_STALE_DAYS } from '@/lib/constants';
import { getDb } from '@/server/db/client';
import { listAdminApps } from '@/server/repositories/admin-apps';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { AppTable } from '@/components/admin/app-table';

export default async function ReviewQueuePage() {
  const db = getDb();
  const [review, stale] = await Promise.all([
    listAdminApps(db, {
      view: 'review',
      staleDays: VERIFICATION_STALE_DAYS,
      limit: 200,
      offset: 0,
    }),
    listAdminApps(db, { view: 'stale', staleDays: VERIFICATION_STALE_DAYS, limit: 200, offset: 0 }),
  ]);
  return (
    <>
      <AdminPageHeader
        title="Review queue"
        description="AI drafts waiting for an editor, profiles waiting for approval, and published profiles that need re-checking."
      />
      <section aria-labelledby="awaiting" className="space-y-3">
        <h2 id="awaiting" className="font-sans text-base font-semibold">
          Waiting for a person ({review.total})
        </h2>
        <AppTable apps={review.items} empty="Nothing is waiting for review." />
      </section>
      <section aria-labelledby="stale" className="mt-10 space-y-3">
        <h2 id="stale" className="font-sans text-base font-semibold">
          Published but not verified in {VERIFICATION_STALE_DAYS} days ({stale.total})
        </h2>
        <AppTable apps={stale.items} empty="All published profiles were verified recently." />
      </section>
    </>
  );
}
