import type { NextRequest } from 'next/server';
import { saveAppInputSchema } from '@/lib/validation';
import { api, assertSameOrigin, json, rateLimit, readJson } from '@/server/http/api';
import { requireUser } from '@/server/auth/session';
import { listSavedApps, saveApp } from '@/server/services/saved-apps';
import { getDb } from '@/server/db/client';
import { listSavedAppIds } from '@/server/repositories/saved-apps';

/** GET /api/v1/saved-apps — the signed-in user's bookmarks (?idsOnly=1 for just ids). */
export const GET = api(async (request: NextRequest) => {
  const user = await requireUser();
  if (request.nextUrl.searchParams.get('idsOnly')) {
    return json({ appIds: await listSavedAppIds(getDb(), user.id) }, { cache: 'private' });
  }
  const items = await listSavedApps(user.id);
  return json({ items, appIds: items.map((a) => a.id) }, { cache: 'private' });
});

/** POST /api/v1/saved-apps { appId } */
export const POST = api(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();
  await rateLimit(request, 'saved', { windowSeconds: 60, max: 60, key: user.id });
  const { appId } = await readJson(request, saveAppInputSchema);
  await saveApp(user.id, appId);
  return json({ saved: true, appId }, { status: 201 });
});
