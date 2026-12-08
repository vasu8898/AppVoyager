import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { feedbackInputSchema } from '@/lib/validation';
import { api, assertSameOrigin, json, rateLimit, readJson } from '@/server/http/api';
import { getCurrentUser } from '@/server/auth/session';
import { getDb } from '@/server/db/client';
import { insertFeedback } from '@/server/repositories/feedback';

const schema = feedbackInputSchema.extend({
  anonymousId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{8,64}$/)
    .nullable()
    .optional(),
});

/** POST /api/v1/feedback — report incorrect info, suggest an app, or general feedback. */
export const POST = api(async (request: NextRequest) => {
  assertSameOrigin(request);
  await rateLimit(request, 'feedback', { windowSeconds: 3600, max: 10 });
  const input = await readJson(request, schema);
  if (input.website) {
    // Honeypot filled in: pretend success, store nothing.
    return json({ received: true }, { status: 202 });
  }
  const user = await getCurrentUser();
  await insertFeedback(getDb(), {
    kind: input.kind,
    message: input.message,
    email: input.email,
    pageUrl: input.pageUrl?.startsWith('/') ? input.pageUrl : null,
    appId: input.appId,
    userId: user?.id ?? null,
    anonymousId: input.anonymousId ?? null,
  });
  return json({ received: true }, { status: 202 });
});
