import 'server-only';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/server/auth/supabase';
import { AppError } from '@/server/http/errors';

/**
 * Deletes the Supabase Auth user. Foreign keys cascade to profiles, saved apps and
 * admin roles; editorial records keep their content with the editor set to null.
 */
export async function deleteAccount(userId: string) {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error)
    throw new AppError('upstream_error', 'Could not delete the account. Please try again.');
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Session cookies are cleared by the client redirect anyway.
  }
}
