import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/safe-redirect';
import { createSupabaseServerClient } from '@/server/auth/supabase';

/** Email confirmation, password recovery and OAuth all land here with a one-time code. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const next = safeNextPath(request.nextUrl.searchParams.get('next'), '/');
  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(next, request.nextUrl.origin));
    } catch {}
  }
  return NextResponse.redirect(new URL('/login?error=link', request.nextUrl.origin));
}
