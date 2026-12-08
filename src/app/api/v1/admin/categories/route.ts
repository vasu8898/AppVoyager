import { z } from 'zod';
import { json, readJson } from '@/server/http/api';
import { adminRoute } from '@/server/http/admin-route';
import { getDb } from '@/server/db/client';
import { listAdminCategories } from '@/server/repositories/admin-taxonomy';
import { createCategory } from '@/server/services/admin-taxonomy';

export const GET = adminRoute(null, async () =>
  json({ items: await listAdminCategories(getDb()) }),
);

export const POST = adminRoute('category.manage', async (request, staff) => {
  const body = await readJson(request, z.record(z.string(), z.unknown()));
  return json({ id: await createCategory(staff, body) }, { status: 201 });
});
