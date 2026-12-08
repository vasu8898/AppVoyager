import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Section({
  title,
  description,
  href,
  hrefLabel,
  children,
  className,
  id,
}: {
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const headingId = id ?? `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section aria-labelledby={headingId} className={cn('py-10 sm:py-14', className)}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="max-w-2xl">
          <h2
            id={headingId}
            className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[1.75rem]"
          >
            {title}
          </h2>
          {description ? <p className="mt-1.5 text-slate">{description}</p> : null}
        </div>
        {href ? (
          <Link
            href={href}
            className="text-sm font-medium text-blue underline-offset-4 hover:underline"
          >
            {hrefLabel ?? 'See all'}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function Container({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8', className)}>{children}</div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-panel)] border border-dashed border-line-strong bg-white px-6 py-12 text-center',
        className,
      )}
    >
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      {children ? <div className="mx-auto mt-2 max-w-md text-slate">{children}</div> : null}
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}
