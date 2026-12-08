'use client';

import { ANON_ID_KEY } from './constants';
import { publicEnv } from './env';
import type { AnalyticsEventName } from './validation';

type Props = Record<string, string | number | boolean | null>;

function trackingAllowed(): boolean {
  if (typeof window === 'undefined') return false;
  const dnt =
    navigator.doNotTrack === '1' ||
    (window as unknown as { doNotTrack?: string }).doNotTrack === '1';
  const gpc =
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  return !dnt && !gpc;
}

/** Random, non-identifying id so we can count returning visitors. */
export function getAnonymousId(): string | null {
  if (!trackingAllowed()) return null;
  try {
    let id = window.localStorage.getItem(ANON_ID_KEY);
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, '');
      window.localStorage.setItem(ANON_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

let posthogPromise: Promise<typeof import('posthog-js').default | null> | null = null;

export function initPosthog() {
  if (!publicEnv.posthogKey || !trackingAllowed() || posthogPromise) return;
  posthogPromise = import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(publicEnv.posthogKey!, {
        api_host: publicEnv.posthogHost,
        capture_pageview: 'history_change',
        persistence: 'localStorage',
        autocapture: false,
        disable_session_recording: true,
        respect_dnt: true,
        ip: false,
      } as Parameters<typeof posthog.init>[1]);
      const anon = getAnonymousId();
      if (anon) posthog.register({ av_anon_id: anon });
      return posthog;
    })
    .catch(() => null);
}

export function track(
  event: AnalyticsEventName,
  options: { appId?: string | null; properties?: Props } = {},
) {
  if (!trackingAllowed()) return;
  const body = JSON.stringify({
    event,
    anonymousId: getAnonymousId(),
    appId: options.appId ?? null,
    properties: options.properties ?? {},
  });
  try {
    const sent = navigator.sendBeacon?.(
      '/api/v1/events',
      new Blob([body], { type: 'application/json' }),
    );
    if (!sent) {
      void fetch('/api/v1/events', {
        method: 'POST',
        body,
        keepalive: true,
        headers: { 'content-type': 'application/json' },
      }).catch(() => {});
    }
  } catch {
    // Analytics must never break the page.
  }
  void posthogPromise?.then((ph) =>
    ph?.capture(event, { ...options.properties, appId: options.appId ?? undefined }),
  );
}
