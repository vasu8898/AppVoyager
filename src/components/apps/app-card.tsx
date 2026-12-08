import type { AppCard as AppCardData } from '@/lib/domain';
import { cn, truncate } from '@/lib/utils';
import { AppLogo } from './app-logo';
import { PricingBadge } from './pricing-badge';
import { SaveButton } from '@/components/saved/save-button';
import { TrackedLink } from '@/components/analytics/tracked-link';

/**
 * Problem-first card: the line people scan for is "what it helps with", so it gets the
 * most weight after the name. The whole card is one link; Save stays a separate control.
 */
export function AppCard({
  app,
  className,
  note,
  position,
  source,
}: {
  app: AppCardData;
  className?: string;
  /** Editorial note (collections) shown instead of the tagline. */
  note?: string;
  position?: number;
  source?: string;
}) {
  const solves = app.primaryUseCase ?? truncate(app.problemSolved || app.shortDescription, 110);
  return (
    <article
      className={cn(
        'group relative flex flex-col rounded-[var(--radius-surface)] border border-line bg-white p-5 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-[var(--shadow-lift)]',
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <AppLogo name={app.name} src={app.logoUrl} size={52} />
        <div className="min-w-0 flex-1 pr-8">
          <h3 className="text-[1.0625rem] leading-snug font-semibold text-ink">
            <TrackedLink
              href={`/apps/${app.slug}`}
              event={source ? 'search_result_clicked' : undefined}
              properties={
                source ? { appSlug: app.slug, position: position ?? null, source } : undefined
              }
              appId={app.id}
              className="outline-none after:absolute after:inset-0 after:rounded-[var(--radius-surface)] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-blue"
            >
              {app.name}
            </TrackedLink>
          </h3>
          <p className="mt-0.5 line-clamp-2 text-sm text-slate">{note || app.tagline}</p>
        </div>
      </div>

      {solves ? (
        <p className="mt-4 border-l-2 border-brass pl-3 text-sm leading-relaxed text-ink/85">
          <span className="sr-only">Helps you: </span>
          {solves}
        </p>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {app.primaryCategory ? (
          <span className="text-xs text-slate">{app.primaryCategory.name}</span>
        ) : null}
        <span className="ml-auto">
          <PricingBadge model={app.pricingModel} />
        </span>
      </div>

      <div className="absolute top-4 right-4 z-10">
        <SaveButton appId={app.id} appName={app.name} variant="icon" />
      </div>
    </article>
  );
}

export function AppGrid({
  apps,
  className,
  source,
  offset = 0,
}: {
  apps: AppCardData[];
  className?: string;
  source?: string;
  offset?: number;
}) {
  return (
    <ul className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {apps.map((app, i) => (
        <li key={app.id} className="flex">
          <AppCard app={app} className="w-full" source={source} position={offset + i + 1} />
        </li>
      ))}
    </ul>
  );
}
