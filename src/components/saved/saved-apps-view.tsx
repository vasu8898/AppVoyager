'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { AppCard } from '@/lib/domain';
import { AppGrid } from '@/components/apps/app-card';
import { EmptyState } from '@/components/common/section';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useSavedApps, useSession } from './session-provider';

export function SavedAppsView() {
  const session = useSession();
  const { savedIds, ready, error } = useSavedApps();
  const [apps, setApps] = useState<AppCard[] | null>(null);
  const idsKey = [...savedIds].sort().join(',');

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    (async () => {
      if (savedIds.size === 0) {
        setApps([]);
        return;
      }
      try {
        const res =
          session.status === 'signed_in'
            ? await fetch('/api/v1/saved-apps', { cache: 'no-store' })
            : await fetch(`/api/v1/apps?ids=${encodeURIComponent([...savedIds].join(','))}`);
        const data = (await res.json()) as { items?: AppCard[] };
        if (!cancelled) setApps((data.items ?? []).filter((a) => savedIds.has(a.id)));
      } catch {
        if (!cancelled) setApps([]);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- idsKey captures savedIds
  }, [ready, idsKey, session.status]);

  return (
    <div className="mt-2">
      <p className="max-w-2xl text-lg text-slate">
        {session.status === 'signed_in'
          ? 'Your saved apps are synced to your account.'
          : 'Saved apps are kept in this browser. Sign in to keep them across devices.'}
      </p>
      {session.status === 'signed_out' && session.authEnabled ? (
        <Button asChild variant="secondary" size="sm" className="mt-4">
          <Link href="/login?next=/saved">Sign in to sync</Link>
        </Button>
      ) : null}
      {error ? (
        <Alert tone="danger" className="mt-6">
          {error}
        </Alert>
      ) : null}

      <div className="mt-10" aria-busy={apps === null}>
        {apps === null ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading saved apps">
            {[0, 1, 2].map((i) => (
              <li
                key={i}
                className="h-48 animate-pulse rounded-[var(--radius-surface)] bg-white ring-1 ring-line"
              />
            ))}
          </ul>
        ) : apps.length === 0 ? (
          <EmptyState
            title="Nothing saved yet"
            action={
              <Button asChild>
                <Link href="/discover">Discover apps</Link>
              </Button>
            }
          >
            Tap the bookmark on any app to keep it here for later.
          </EmptyState>
        ) : (
          <AppGrid apps={apps} />
        )}
      </div>
    </div>
  );
}
