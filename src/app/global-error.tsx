'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="en">
      <body
        style={{ fontFamily: 'system-ui, sans-serif', padding: '4rem 1.5rem', textAlign: 'center' }}
      >
        <h1>AppVoyager is having trouble</h1>
        <p>Please refresh the page in a moment.</p>
        {error.digest ? (
          <p style={{ fontSize: 12, color: '#64748b' }}>Reference: {error.digest}</p>
        ) : null}
      </body>
    </html>
  );
}
