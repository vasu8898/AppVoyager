import type { NextRequest } from 'next/server';
import { idSchema } from '@/lib/validation';
import { api, assertSameOrigin, json, type RouteContext } from '@/server/http/api';
import { requireUser } from '@/server/auth/session';
import { notFound } from '@/server/http/errors';
import { unsaveApp } from '@/server/services/saved-apps';

/** DELETE /api/v1/saved-apps/:appId */
export const DELETE = api(
  async (request: NextRequest, { params }: RouteContext<{ appId: string }>) => {
    assertSameOrigin(request);
    const user = await requireUser();
    const parsed = idSchema.safeParse((await params).appId);
    if (!parsed.success) throw notFound('Saved app');
    await unsaveApp(user.id, parsed.data);
    return json({ saved: false, appId: parsed.data });
  },
);
