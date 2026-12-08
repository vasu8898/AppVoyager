import { z } from 'zod';
import { VERIFICATION_STALE_DAYS } from '@/lib/constants';
import { adminAppListSchema } from '@/lib/validation';
import { json, parseQuery, readJson } from '@/server/http/api';
import { adminRoute } from '@/server/http/admin-route';
import { getDb } from '@/server/db/client';
import { listAdminApps } from '@/server/repositories/admin-apps';
import { createApp } from '@/server/services/admin-apps';

const PAGE_SIZE = 50;

/** GET /api/v1/admin/apps?status=&q=&view=all|review|stale&page= */
export const GET = adminRoute(null, async (request) => {
  const f = parseQuery(request, adminAppListSchema);
  const result = await listAdminApps(getDb(), {
    status: f.status,
    q: f.q,
    view: f.view,
    staleDays: VERIFICATION_STALE_DAYS,
    limit: PAGE_SIZE,
    offset: (f.page - 1) * PAGE_SIZE,
  });
  return json({ ...result, page: f.page, pageSize: PAGE_SIZE });
});

/** POST /api/v1/admin/apps — creates a draft. Body: AppInput. */
export const POST = adminRoute('app.edit', async (request, staff) => {
  const body = await readJson(request, z.record(z.string(), z.unknown()));
  const id = await createApp(staff, body);
  return json({ id }, { status: 201 });
});
