import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseAuthConfigured } from '@/lib/env';
import { assertSameOrigin } from '@/server/http/api';
import { createSupabaseServerClient } from '@/server/auth/supabase';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
  } catch {
    return new NextResponse(null, { status: 403 });
  }
  if (isSupabaseAuthConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  return NextResponse.json({ signedOut: true }, { headers: { 'cache-control': 'no-store' } });
}
