import { z } from 'zod';
import { json, readJson } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { notFound } from '@/server/http/errors';
import {
  deleteAppPermanently,
  getEditableAppWithReadiness,
  updateApp,
} from '@/server/services/admin-apps';

type P = { id: string };

export const GET = adminRoute<P>(null, async (_request, _staff, params) => {
  const result = await getEditableAppWithReadiness(parseId(params.id, 'App'));
  if (!result) throw notFound('App');
  return json(result);
});

const patchSchema = z.object({
  app: z.record(z.string(), z.unknown()),
  changeSummary: z.string().trim().max(300).optional(),
});

/** PATCH /api/v1/admin/apps/:id { app: AppInput, changeSummary? } */
export const PATCH = adminRoute<P>('app.edit', async (request, staff, params) => {
  const { app, changeSummary } = await readJson(request, patchSchema);
  const result = await updateApp(staff, parseId(params.id, 'App'), app, { changeSummary });
  return json(result);
});

/** DELETE /api/v1/admin/apps/:id — permanent; super admins only. Prefer archiving. */
export const DELETE = adminRoute<P>('app.delete', async (_request, staff, params) => {
  await deleteAppPermanently(staff, parseId(params.id, 'App'));
  return json({ deleted: true });
});
