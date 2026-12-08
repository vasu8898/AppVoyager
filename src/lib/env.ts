// Public (browser-safe) configuration. Only NEXT_PUBLIC_* values belong here; Next.js
// inlines them at build time, so each must be referenced literally.
import { SITE } from './constants';

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export const publicEnv = {
  siteUrl: (clean(process.env.NEXT_PUBLIC_SITE_URL) ?? SITE.defaultUrl).replace(/\/+$/, ''),
  supabaseUrl: clean(process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  posthogKey: clean(process.env.NEXT_PUBLIC_POSTHOG_KEY),
  posthogHost: clean(process.env.NEXT_PUBLIC_POSTHOG_HOST) ?? 'https://eu.i.posthog.com',
  sentryDsn: clean(process.env.NEXT_PUBLIC_SENTRY_DSN),
} as const;

export function isSupabaseAuthConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);
}

export function absoluteUrl(path = '/'): string {
  return `${publicEnv.siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
}
