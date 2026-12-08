import { z } from 'zod';
import { json, readJson } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { notFound } from '@/server/http/errors';
import { getDb } from '@/server/db/client';
import { setFeedbackStatus } from '@/server/repositories/feedback';

export const PATCH = adminRoute<{ id: string }>(
  'feedback.read',
  async (request, _staff, params) => {
    const { status } = await readJson(
      request,
      z.object({ status: z.enum(['new', 'reviewed', 'resolved']) }),
    );
    if (!(await setFeedbackStatus(getDb(), parseId(params.id, 'Feedback'), status)))
      throw notFound('Feedback');
    return json({ status });
  },
);
