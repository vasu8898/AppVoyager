import { z } from 'zod';
import { httpUrl } from '@/lib/validation';
import { json, readJson } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { generateAppContent } from '@/server/services/ai-content';

export const maxDuration = 120;

const schema = z.object({
  mode: z.enum(['fill_empty', 'replace']).default('fill_empty'),
  extraUrls: z.array(httpUrl).max(5).default([]),
});

/** POST /api/v1/admin/apps/:id/generate-content — AI draft from approved sources. Never publishes. */
export const POST = adminRoute<{ id: string }>(
  'app.ai_generate',
  async (request, staff, params) => {
    const { mode, extraUrls } = await readJson(request, schema);
    return json(await generateAppContent(staff, parseId(params.id, 'App'), { mode, extraUrls }));
  },
);
