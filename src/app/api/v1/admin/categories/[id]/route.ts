import { z } from 'zod';
import { idSchema } from '@/lib/validation';
import { json, readJson } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { deleteCategory, updateCategory } from '@/server/services/admin-taxonomy';

type P = { id: string };

const schema = z.object({
  category: z.record(z.string(), z.unknown()),
  appIds: z.array(idSchema).max(1000).optional(),
});

/** PATCH /api/v1/admin/categories/:id { category, appIds? } */
export const PATCH = adminRoute<P>('category.manage', async (request, staff, params) => {
  const { category, appIds } = await readJson(request, schema);
  await updateCategory(staff, parseId(params.id, 'Category'), category, appIds);
  return json({ updated: true });
});

export const DELETE = adminRoute<P>('category.manage', async (_request, staff, params) => {
  await deleteCategory(staff, parseId(params.id, 'Category'));
  return json({ deleted: true });
});
