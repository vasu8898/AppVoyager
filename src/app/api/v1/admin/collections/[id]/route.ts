import { z } from 'zod';
import { json, readJson } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { deleteCollection, updateCollection } from '@/server/services/admin-taxonomy';

type P = { id: string };

/** PATCH /api/v1/admin/collections/:id — body: CollectionInput (title, slug, entries…) */
export const PATCH = adminRoute<P>('collection.manage', async (request, staff, params) => {
  const body = await readJson(request, z.record(z.string(), z.unknown()));
  await updateCollection(staff, parseId(params.id, 'Collection'), body);
  return json({ updated: true });
});

export const DELETE = adminRoute<P>('collection.manage', async (_request, staff, params) => {
  await deleteCollection(staff, parseId(params.id, 'Collection'));
  return json({ deleted: true });
});
