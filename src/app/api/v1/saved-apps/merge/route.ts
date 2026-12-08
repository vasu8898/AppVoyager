import type { NextRequest } from 'next/server';
import { mergeSavedAppsSchema } from '@/lib/validation';
import { api, assertSameOrigin, json, rateLimit, readJson } from '@/server/http/api';
import { requireUser } from '@/server/auth/session';
import { mergeLocalSavedApps } from '@/server/services/saved-apps';

/** POST /api/v1/saved-apps/merge { appIds } — moves browser bookmarks into the account. */
export const POST = api(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();
  await rateLimit(request, 'saved-merge', { windowSeconds: 60, max: 10, key: user.id });
  const { appIds } = await readJson(request, mergeSavedAppsSchema);
  return json(await mergeLocalSavedApps(user.id, appIds));
});
