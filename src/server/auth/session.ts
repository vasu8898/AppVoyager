import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { isSupabaseAuthConfigured } from '@/lib/env';
import type { AdminRole } from '@/lib/domain';
import { hasPermission, type Permission } from '@/lib/workflow';
import { getDb } from '@/server/db/client';
import { forbidden, unauthorized } from '@/server/http/errors';
import { createSupabaseServerClient } from './supabase';

export interface SessionUser {
  id: string;
  email: string | null;
}

export interface StaffContext {
  user: SessionUser;
  role: AdminRole;
}

/**
 * The signed-in user, verified with the Supabase Auth server (never trusts the cookie
 * alone). Cached per request.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseAuthConfigured()) return null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? null };
  } catch {
    return null;
  }
});

export async function getAdminRole(userId: string): Promise<AdminRole | null> {
  const [row] = await getDb()<{ role: AdminRole }[]>`
    select role from public.admin_roles where user_id = ${userId}
  `;
  return row?.role ?? null;
}

export const getStaffContext = cache(async (): Promise<StaffContext | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const role = await getAdminRole(user.id);
  return role ? { user, role } : null;
});

/** For API routes and server actions: throws 401/403 AppErrors. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireStaff(permission?: Permission): Promise<StaffContext> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  const staff = await getStaffContext();
  if (!staff) throw forbidden('This area is for AppVoyager staff');
  if (permission && !hasPermission(staff.role, permission)) throw forbidden();
  return staff;
}

/** For pages: redirects instead of throwing. */
export async function requireStaffPage(nextPath = '/admin'): Promise<StaffContext> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const staff = await getStaffContext();
  if (!staff) redirect('/forbidden');
  return staff;
}
