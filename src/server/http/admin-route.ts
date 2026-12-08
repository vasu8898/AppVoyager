import 'server-only';
import type { NextRequest } from 'next/server';
import type { Permission } from '@/lib/workflow';
import { idSchema } from '@/lib/validation';
import { requireStaff, type StaffContext } from '@/server/auth/session';
import { api, assertSameOrigin, type RouteContext } from './api';
import { notFound } from './errors';

/**
 * Admin route: same-origin check for mutations, then a server-side role check.
 * Never rely on the UI hiding a button.
 */
export function adminRoute<P extends Record<string, string> = Record<string, string>>(
  permission: Permission | null,
  handler: (request: NextRequest, staff: StaffContext, params: P) => Promise<Response>,
) {
  return api<P>(async (request, context: RouteContext<P>) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') assertSameOrigin(request);
    const staff = await requireStaff(permission ?? undefined);
    return handler(request, staff, await context.params);
  });
}

export function parseId(value: string | undefined, what = 'Record'): string {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw notFound(what);
  return parsed.data;
}
