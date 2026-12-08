'use client';

import { useEffect, useRef } from 'react';
import { initPosthog, track } from '@/lib/analytics-client';
import type { AnalyticsEventName } from '@/lib/validation';

export function AnalyticsInit() {
  useEffect(() => {
    initPosthog();
  }, []);
  return null;
}

/** Fires one analytics event when the page renders (e.g. app_viewed). */
export function TrackEvent({
  event,
  appId,
  properties,
}: {
  event: AnalyticsEventName;
  appId?: string;
  properties?: Record<string, string | number | boolean | null>;
}) {
  const key = `${event}:${appId ?? ''}:${JSON.stringify(properties ?? {})}`;
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (sent.current === key) return;
    sent.current = key;
    track(event, { appId, properties });
  }, [key, event, appId, properties]);
  return null;
}
