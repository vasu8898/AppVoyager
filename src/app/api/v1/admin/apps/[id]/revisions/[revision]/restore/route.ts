import { json } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { notFound } from '@/server/http/errors';
import { restoreRevision } from '@/server/services/admin-apps';

export const POST = adminRoute<{ id: string; revision: string }>(
  'app.edit',
  async (_request, staff, params) => {
    const n = Number(params.revision);
    if (!Number.isInteger(n) || n < 1) throw notFound('Revision');
    return json(await restoreRevision(staff, parseId(params.id, 'App'), n));
  },
);
