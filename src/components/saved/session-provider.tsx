'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LOCAL_SAVED_APPS_KEY } from '@/lib/constants';
import { track } from '@/lib/analytics-client';

interface SessionState {
  status: 'loading' | 'signed_out' | 'signed_in';
  email: string | null;
  isStaff: boolean;
  authEnabled: boolean;
}

interface SavedState {
  savedIds: Set<string>;
  ready: boolean;
  isSaved: (appId: string) => boolean;
  toggle: (appId: string) => Promise<void>;
  error: string | null;
}

const SessionContext = createContext<SessionState>({
  status: 'loading',
  email: null,
  isStaff: false,
  authEnabled: false,
});
const SavedContext = createContext<SavedState | null>(null);

function readLocal(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_SAVED_APPS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 500)
      : [];
  } catch {
    return [];
  }
}

function writeLocal(ids: string[]) {
  try {
    window.localStorage.setItem(LOCAL_SAVED_APPS_KEY, JSON.stringify(ids));
  } catch {
    // Storage full or blocked (private mode): bookmarks still work for this visit.
  }
}

/**
 * Public pages are statically cached, so who is signed in is resolved in the browser.
 * Signed out: bookmarks live in localStorage. Signed in: they sync with the account, and
 * anything saved before signing in is merged once.
 */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionState>({
    status: 'loading',
    email: null,
    isStaff: false,
    authEnabled: false,
  });
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = readLocal();
      let me: { user: { email: string | null } | null; isStaff: boolean; authEnabled: boolean } = {
        user: null,
        isStaff: false,
        authEnabled: false,
      };
      try {
        const res = await fetch('/api/v1/me', { cache: 'no-store' });
        if (res.ok) me = (await res.json()) as typeof me;
      } catch {}
      if (cancelled) return;
      if (!me.user) {
        setSession({
          status: 'signed_out',
          email: null,
          isStaff: false,
          authEnabled: me.authEnabled,
        });
        setSavedIds(new Set(local));
        setReady(true);
        return;
      }
      setSession({
        status: 'signed_in',
        email: me.user.email,
        isStaff: me.isStaff,
        authEnabled: true,
      });
      try {
        const res = local.length
          ? await fetch('/api/v1/saved-apps/merge', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ appIds: local }),
            })
          : await fetch('/api/v1/saved-apps?idsOnly=1', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { appIds: string[] };
          if (!cancelled) setSavedIds(new Set(data.appIds));
          if (local.length) writeLocal([]);
        }
      } catch {}
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback(
    async (appId: string) => {
      setError(null);
      const wasSaved = savedIds.has(appId);
      const next = new Set(savedIds);
      if (wasSaved) next.delete(appId);
      else next.add(appId);
      setSavedIds(next);
      track(wasSaved ? 'app_unsaved' : 'app_saved', { appId });

      if (session.status !== 'signed_in') {
        writeLocal([...next]);
        return;
      }
      try {
        const res = wasSaved
          ? await fetch(`/api/v1/saved-apps/${appId}`, { method: 'DELETE' })
          : await fetch('/api/v1/saved-apps', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ appId }),
            });
        if (!res.ok) throw new Error(String(res.status));
      } catch {
        setSavedIds(savedIds); // roll back
        setError('Could not update your saved apps. Check your connection and try again.');
      }
    },
    [savedIds, session.status],
  );

  const saved = useMemo<SavedState>(
    () => ({ savedIds, ready, isSaved: (id) => savedIds.has(id), toggle, error }),
    [savedIds, ready, toggle, error],
  );

  return (
    <SessionContext.Provider value={session}>
      <SavedContext.Provider value={saved}>{children}</SavedContext.Provider>
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}

export function useSavedApps(): SavedState {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error('useSavedApps must be used inside <SessionProvider>');
  return ctx;
}
