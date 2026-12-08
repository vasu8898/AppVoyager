'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/sheet';
import { LOCAL_SAVED_APPS_KEY } from '@/lib/constants';

export function AccountActions({ email }: { email: string }) {
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    await fetch('/auth/signout', { method: 'POST' }).catch(() => null);
    // Full reload on purpose: cached pages re-read the session from /api/v1/me.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/');
  }

  async function deleteAccount() {
    setBusy(true);
    setError(null);
    const res = await fetch('/api/v1/me', { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: { message?: string } } | null;
      setError(body?.error?.message ?? 'Could not delete your account. Please try again.');
      setBusy(false);
      return;
    }
    try {
      window.localStorage.removeItem(LOCAL_SAVED_APPS_KEY);
    } catch {}
    // Full reload on purpose: cached pages re-read the session from /api/v1/me.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/?account=deleted');
  }

  return (
    <div className="mt-8 space-y-10">
      <Button variant="secondary" onClick={() => void signOut()}>
        Sign out
      </Button>

      <section
        aria-labelledby="danger"
        className="rounded-[var(--radius-surface)] border border-danger/20 bg-white p-5"
      >
        <h2 id="danger" className="font-sans text-base font-semibold">
          Delete account
        </h2>
        <p className="mt-1 text-sm text-slate">
          Permanently deletes your account and saved apps. This can’t be undone.
        </p>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="danger-outline" size="sm" className="mt-4">
              Delete my account
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle className="font-display text-xl font-semibold">
              Delete your account?
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm text-slate">
              This permanently removes {email} and all saved apps. Type <strong>DELETE</strong> to
              confirm.
            </DialogDescription>
            {error ? (
              <Alert tone="danger" className="mt-4">
                {error}
              </Alert>
            ) : null}
            <div className="mt-4">
              <Label htmlFor="confirm-delete">Confirmation</Label>
              <Input
                id="confirm-delete"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-1.5"
                autoComplete="off"
              />
            </div>
            <div className="mt-6 flex justify-end">
              <Button
                variant="danger"
                disabled={confirm !== 'DELETE' || busy}
                onClick={() => void deleteAccount()}
              >
                {busy ? 'Deleting…' : 'Delete account permanently'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </section>
    </div>
  );
}
