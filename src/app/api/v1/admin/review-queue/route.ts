import { VERIFICATION_STALE_DAYS } from '@/lib/constants';
import { json } from '@/server/http/api';
import { adminRoute } from '@/server/http/admin-route';
import { getDb } from '@/server/db/client';
import { listAdminApps } from '@/server/repositories/admin-apps';

/** GET /api/v1/admin/review-queue — AI drafts, apps in review, and apps needing an update. */
export const GET = adminRoute(null, async () => {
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
  return json({ review: review.items, stale: stale.items });
});
