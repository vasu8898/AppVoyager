import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { publicEnv, isSupabaseAuthConfigured } from '@/lib/env';
import { requireEnv } from '@/server/env';
import { AppError } from '@/server/http/errors';

/** Supabase client bound to the request cookies (Server Components, Actions, Route Handlers). */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  if (!isSupabaseAuthConfigured()) {
    throw new AppError('not_configured', 'Accounts are not configured on this server');
  }
  const cookieStore = await cookies();
  return createServerClient(publicEnv.supabaseUrl!, publicEnv.supabaseAnonKey!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: cookies are read-only there. The proxy
          // (src/proxy.ts) refreshes sessions, so this is safe to ignore.
        }
      },
    },
  });
}

/** Service-role client: server only, bypasses RLS. Used for storage uploads and account deletion. */
export function createSupabaseAdminClient(): SupabaseClient {
  if (!publicEnv.supabaseUrl) {
    throw new AppError('not_configured', 'NEXT_PUBLIC_SUPABASE_URL is not set');
  }
  const key = requireEnv('SUPABASE_SERVICE_ROLE_KEY', 'storage uploads and account deletion');
  return createClient(publicEnv.supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
