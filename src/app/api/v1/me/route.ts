import type { NextRequest } from 'next/server';
import { isSupabaseAuthConfigured } from '@/lib/env';
import { api, assertSameOrigin, json, rateLimit } from '@/server/http/api';
import { getCurrentUser, getStaffContext, requireUser } from '@/server/auth/session';
import { deleteAccount } from '@/server/services/account';

/** GET /api/v1/me — who is signed in (used by statically cached pages). */
export const GET = api(async () => {
  const user = await getCurrentUser();
  const staff = user ? await getStaffContext() : null;
  return json(
    {
      authEnabled: isSupabaseAuthConfigured(),
      user: user ? { email: user.email } : null,
      isStaff: Boolean(staff),
      role: staff?.role ?? null,
    },
    { cache: 'private' },
  );
});

/** DELETE /api/v1/me — permanently deletes the account, profile and bookmarks. */
export const DELETE = api(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();
  await rateLimit(request, 'delete-account', { windowSeconds: 3600, max: 5, key: user.id });
  await deleteAccount(user.id);
  return json({ deleted: true });
});
