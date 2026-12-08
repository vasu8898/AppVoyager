import { z } from 'zod';
import { json, readJson } from '@/server/http/api';
import { adminRoute } from '@/server/http/admin-route';
import { getDb } from '@/server/db/client';
import { listAdminCollections } from '@/server/repositories/admin-taxonomy';
import { createCollection } from '@/server/services/admin-taxonomy';

export const GET = adminRoute(null, async () =>
  json({ items: await listAdminCollections(getDb()) }),
);

export const POST = adminRoute('collection.manage', async (request, staff) => {
  const body = await readJson(request, z.record(z.string(), z.unknown()));
  return json({ id: await createCollection(staff, body) }, { status: 201 });
});
