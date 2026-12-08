import { z } from 'zod';
import { WORKFLOW_ACTIONS, type WorkflowAction } from '@/lib/workflow';
import { json, readJson } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { transitionApp } from '@/server/services/admin-apps';

const schema = z.object({
  action: z.enum(Object.keys(WORKFLOW_ACTIONS) as [WorkflowAction, ...WorkflowAction[]]),
});

/** POST /api/v1/admin/apps/:id/transition { action } — permission is checked per action. */
export const POST = adminRoute<{ id: string }>(null, async (request, staff, params) => {
  const { action } = await readJson(request, schema);
  return json(await transitionApp(staff, parseId(params.id, 'App'), action));
});
