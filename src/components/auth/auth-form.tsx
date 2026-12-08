'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { getSupabaseBrowserClient, googleAuthEnabled } from '@/lib/supabase-browser';
import { safeNextPath } from '@/lib/safe-redirect';

type Mode = 'login' | 'signup' | 'forgot' | 'reset';

const TITLES: Record<Mode, { title: string; submit: string; busy: string }> = {
  login: { title: 'Sign in', submit: 'Sign in', busy: 'Signing in…' },
  signup: { title: 'Create an account', submit: 'Create account', busy: 'Creating account…' },
  forgot: { title: 'Reset your password', submit: 'Send reset link', busy: 'Sending…' },
  reset: { title: 'Choose a new password', submit: 'Save new password', busy: 'Saving…' },
};

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message))
    return 'That email and password don’t match. Check them and try again.';
  if (/email not confirmed/i.test(message))
    return 'Confirm your email first: open the link we sent you.';
  if (/already registered/i.test(message))
    return 'An account with this email already exists. Sign in instead.';
  if (/password should be at least/i.test(message))
    return 'Use at least 8 characters for your password.';
  if (/rate limit/i.test(message)) return 'Too many attempts. Wait a minute and try again.';
  return message;
}

export function AuthForm({ mode }: { mode: Mode }) {
  const id = useId();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'), mode === 'signup' ? '/saved' : '/');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    params.get('error') === 'link'
      ? 'That link has expired or was already used. Request a new one.'
      : null,
  );
  const [done, setDone] = useState<string | null>(null);
  const supabase = getSupabaseBrowserClient();
  const copy = TITLES[mode];

  if (!supabase) {
    return (
      <Alert tone="info" title="Accounts aren’t switched on yet">
        You can still browse and save apps in this browser without an account.
      </Alert>
    );
  }

  async function onSubmit(form: HTMLFormElement) {
    if (!supabase) return;
    const data = new FormData(form);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    setBusy(true);
    setError(null);
    const callback = (path: string) =>
      `${window.location.origin}/auth/callback?next=${encodeURIComponent(path)}`;
    try {
      if (mode === 'login') {
        const { error: e } = await supabase.auth.signInWithPassword({ email, password });
        if (e) throw e;
        window.location.assign(next);
        return;
      }
      if (mode === 'signup') {
        if (password.length < 8) throw new Error('Password should be at least 8 characters');
        const { data: res, error: e } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback(next) },
        });
        if (e) throw e;
        if (res.session) {
          window.location.assign(next);
          return;
        }
        setDone(
          `We sent a confirmation link to ${email}. Open it to finish creating your account.`,
        );
      }
      if (mode === 'forgot') {
        const { error: e } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: callback('/reset-password'),
        });
        if (e) throw e;
        setDone(`If an account exists for ${email}, a reset link is on its way.`);
      }
      if (mode === 'reset') {
        if (password.length < 8) throw new Error('Password should be at least 8 characters');
        const { error: e } = await supabase.auth.updateUser({ password });
        if (e) throw e;
        setDone('Your password has been changed.');
      }
    } catch (e) {
      setError(friendly(e instanceof Error ? e.message : 'Something went wrong'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="text-3xl font-semibold tracking-[-0.03em]">{copy.title}</h1>
      {mode === 'login' ? (
        <p className="mt-2 text-slate">
          Sync your saved apps across devices. Browsing never needs an account.
        </p>
      ) : null}
      {mode === 'forgot' ? (
        <p className="mt-2 text-slate">We’ll email you a link to choose a new password.</p>
      ) : null}

      {done ? (
        <Alert tone="success" className="mt-8">
          {done}
          {mode === 'reset' ? (
            <p className="mt-2">
              <Link href="/" className="font-medium text-blue underline-offset-4 hover:underline">
                Continue to AppVoyager
              </Link>
            </p>
          ) : null}
        </Alert>
      ) : (
        <form
          className="mt-8 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit(e.currentTarget);
          }}
        >
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {mode !== 'reset' ? (
            <div>
              <Label htmlFor={`${id}-email`}>Email</Label>
              <Input
                id={`${id}-email`}
                name="email"
                type="email"
                autoComplete="email"
                required
                className="mt-1.5"
              />
            </div>
          ) : null}
          {mode !== 'forgot' ? (
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor={`${id}-password`}>
                  {mode === 'reset' ? 'New password' : 'Password'}
                </Label>
                {mode === 'login' ? (
                  <Link
                    href="/forgot-password"
                    className="text-sm text-blue underline-offset-4 hover:underline"
                  >
                    Forgot password?
                  </Link>
                ) : null}
              </div>
              <Input
                id={`${id}-password`}
                name="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={mode === 'login' ? undefined : 8}
                required
                className="mt-1.5"
                aria-describedby={mode !== 'login' ? `${id}-password-hint` : undefined}
              />
              {mode !== 'login' ? (
                <p id={`${id}-password-hint`} className="mt-1 text-xs text-slate">
                  At least 8 characters.
                </p>
              ) : null}
            </div>
          ) : null}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? copy.busy : copy.submit}
          </Button>
          {(mode === 'login' || mode === 'signup') && googleAuthEnabled ? (
            <Button
              variant="secondary"
              className="w-full"
              disabled={busy}
              onClick={() =>
                void supabase.auth.signInWithOAuth({
                  provider: 'google',
                  options: {
                    redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
                  },
                })
              }
            >
              Continue with Google
            </Button>
          ) : null}
        </form>
      )}

      <p className="mt-8 text-sm text-slate">
        {mode === 'login' ? (
          <>
            New here?{' '}
            <Link
              href={`/signup?next=${encodeURIComponent(next)}`}
              className="font-medium text-blue underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-medium text-blue underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
