import * as Sentry from '@sentry/nextjs';

export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    Sentry.init({
      dsn,
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
      tracesSampleRate: 0.1,
      // Never send request bodies (feedback can contain emails), cookies or user details.
      dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
    });
  }
}

export const onRequestError = Sentry.captureRequestError;
