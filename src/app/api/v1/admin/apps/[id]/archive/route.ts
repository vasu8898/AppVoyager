import { json } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { transitionApp } from '@/server/services/admin-apps';

/** POST /api/v1/admin/apps/:id/archive (PRD §11). Same as /transition with action "archive". */
export const POST = adminRoute<{ id: string }>(null, async (_request, staff, params) =>
  json(await transitionApp(staff, parseId(params.id, 'App'), 'archive')),
);
