'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { track } from '@/lib/analytics-client';
import type { AnalyticsEventName } from '@/lib/validation';

type Props = ComponentProps<typeof Link> & {
  event?: AnalyticsEventName;
  appId?: string;
  properties?: Record<string, string | number | boolean | null>;
};

export function TrackedLink({ event, appId, properties, onClick, ...props }: Props) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        if (event) track(event, { appId, properties });
        onClick?.(e);
      }}
    />
  );
}

/** External link (official site, store pages) that records official_link_clicked. */
export function OfficialLink({
  href,
  appId,
  kind,
  className,
  children,
}: {
  href: string;
  appId: string;
  kind: 'website' | 'app_store' | 'play_store' | 'pricing';
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={className}
      onClick={() => track('official_link_clicked', { appId, properties: { kind } })}
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
