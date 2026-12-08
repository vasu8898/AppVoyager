import Link from 'next/link';
import { BadgeCheck, Check, ExternalLink, Gem, Minus, Smartphone } from 'lucide-react';
import {
  PLATFORM_LABELS,
  PRICING_LABELS,
  RESOURCE_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
} from '@/lib/constants';
import type { AppDetail } from '@/lib/domain';
import { absoluteUrl } from '@/lib/env';
import { displayHost, formatDate } from '@/lib/utils';
import type { AppCard as AppCardData, CollectionSummary } from '@/lib/domain';
import { AppLogo } from '@/components/apps/app-logo';
import { AppCard } from '@/components/apps/app-card';
import { PricingBadge } from '@/components/apps/pricing-badge';
import { PlatformList } from '@/components/apps/platform-list';
import { CollectionCard } from '@/components/apps/collection-card';
import { Container } from '@/components/common/section';
import { Breadcrumbs } from '@/components/seo/breadcrumbs';
import { JsonLd } from '@/components/seo/json-ld';
import { SaveButton } from '@/components/saved/save-button';
import { OfficialLink } from '@/components/analytics/tracked-link';
import { TrackEvent } from '@/components/analytics/analytics';
import { FeedbackDialog } from '@/components/feedback/feedback-dialog';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';

function SectionBlock({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="scroll-mt-24 border-t border-line py-10 first:border-t-0 first:pt-0"
    >
      <h2 id={id} className="mb-4 text-[1.55rem] font-semibold tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="prose-av">
      {text
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
    </div>
  );
}

function structuredData(app: AppDetail) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name,
    description: app.shortDescription || app.whatItDoes,
    url: absoluteUrl(`/apps/${app.slug}`),
    ...(app.websiteUrl
      ? { sameAs: [app.websiteUrl, app.appStoreUrl, app.playStoreUrl].filter(Boolean) }
      : {}),
    ...(app.logoUrl ? { image: app.logoUrl } : {}),
    applicationCategory: app.primaryCategory?.name,
    operatingSystem: app.platforms.map((p) => PLATFORM_LABELS[p]).join(', ') || undefined,
    // Only state "free" when verified; we never publish prices as structured data.
    ...(app.pricingModel === 'free'
      ? { offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }
      : {}),
  };
}

/**
 * The full public profile (PRD §5.5, sections A–M). Shared by the public page and the
 * admin preview so editors see exactly what visitors will.
 */
export function AppProfile({
  app,
  related,
  collections,
  preview = false,
}: {
  app: AppDetail;
  related: AppCardData[];
  collections: CollectionSummary[];
  preview?: boolean;
}) {
  const verifiedSources = app.sources.filter((s) => s.verifiedAt);
  const pricing = app.pricingDetails;

  const toc = [
    { id: 'what-it-does', label: 'What it does', show: Boolean(app.whatItDoes) },
    { id: 'problem', label: 'Problem it solves', show: Boolean(app.problemSolved) },
    { id: 'how-it-helps', label: 'How it helps', show: Boolean(app.howItHelps) },
    { id: 'who', label: 'Who it’s for', show: app.targetAudience.length > 0 },
    { id: 'examples', label: 'Real-life examples', show: app.realLifeExamples.length > 0 },
    { id: 'features', label: 'Useful features', show: app.features.length > 0 },
    { id: 'pricing', label: 'Pricing', show: true },
    {
      id: 'pros-cons',
      label: 'Advantages and limitations',
      show: app.advantages.length + app.limitations.length > 0,
    },
    { id: 'alternatives', label: 'Alternatives', show: app.alternatives.length > 0 },
    { id: 'sources', label: 'Sources', show: true },
  ].filter((t) => t.show);

  return (
    <>
      {preview ? null : (
        <TrackEvent event="app_viewed" appId={app.id} properties={{ slug: app.slug }} />
      )}
      {preview ? null : <JsonLd data={structuredData(app)} />}

      {/* A. Basic information */}
      <div className="border-b border-line bg-white">
        <Container className="py-8 sm:py-12">
          <Breadcrumbs
            items={[
              ...(app.primaryCategory
                ? [
                    {
                      name: app.primaryCategory.name,
                      href: `/categories/${app.primaryCategory.slug}`,
                    },
                  ]
                : [{ name: 'Discover', href: '/discover' }]),
              { name: app.name, href: `/apps/${app.slug}` },
            ]}
          />
          <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-start">
            <AppLogo name={app.name} src={app.logoUrl} size={88} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {app.resourceType !== 'app' ? (
                  <Badge tone="outline">{RESOURCE_TYPE_LABELS[app.resourceType]}</Badge>
                ) : null}
                {app.isHiddenGem ? (
                  <Badge tone="brass">
                    <Gem aria-hidden /> Hidden gem
                  </Badge>
                ) : null}
              </div>
              <h1 className="mt-1 text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">
                {app.name}
              </h1>
              {app.tagline ? <p className="mt-2 text-xl text-ink/75">{app.tagline}</p> : null}
              {app.shortDescription ? (
                <p className="mt-4 max-w-2xl text-slate">{app.shortDescription}</p>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {app.websiteUrl ? (
                  <OfficialLink
                    href={app.websiteUrl}
                    appId={app.id}
                    kind="website"
                    className={buttonVariants({ variant: 'primary' })}
                  >
                    Visit official website
                    <ExternalLink aria-hidden />
                  </OfficialLink>
                ) : null}
                <SaveButton appId={app.id} appName={app.name} />
              </div>

              {app.lastVerifiedAt ? (
                <p className="mt-5 inline-flex items-center gap-2 text-sm text-ink/75">
                  <BadgeCheck className="size-4 text-success" aria-hidden />
                  Checked against official sources on {formatDate(app.lastVerifiedAt)}
                </p>
              ) : null}
            </div>
          </div>
        </Container>
      </div>

      <Container className="py-10">
        <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
          <article className="min-w-0">
            {app.whatItDoes ? (
              <SectionBlock id="what-it-does" title="What does it do?">
                <Paragraphs text={app.whatItDoes} />
              </SectionBlock>
            ) : null}

            {app.problemSolved ? (
              <SectionBlock id="problem" title="What problem does it solve?">
                <Paragraphs text={app.problemSolved} />
              </SectionBlock>
            ) : null}

            {app.howItHelps ? (
              <SectionBlock id="how-it-helps" title="How does it make life easier?">
                <Paragraphs text={app.howItHelps} />
              </SectionBlock>
            ) : null}

            {app.targetAudience.length > 0 ? (
              <SectionBlock id="who" title="Who should use it?">
                <ul className="flex flex-wrap gap-2">
                  {app.targetAudience.map((a) => (
                    <li
                      key={a}
                      className="rounded-full bg-navy/[0.06] px-3.5 py-1.5 text-sm font-medium text-navy"
                    >
                      {a}
                    </li>
                  ))}
                </ul>
              </SectionBlock>
            ) : null}

            {app.realLifeExamples.length > 0 ? (
              <SectionBlock id="examples" title="Real-life examples">
                <ul className="space-y-3">
                  {app.realLifeExamples.map((ex) => (
                    <li
                      key={ex}
                      className="prose-av flex gap-3 rounded-[var(--radius-surface)] bg-white p-4 ring-1 ring-line"
                    >
                      <span className="mt-2 size-2 shrink-0 rounded-full bg-brass" aria-hidden />
                      <span>{ex}</span>
                    </li>
                  ))}
                </ul>
              </SectionBlock>
            ) : null}

            {app.features.length > 0 ? (
              <SectionBlock id="features" title="Most useful features">
                <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-surface)] border border-line bg-white">
                  {app.features.map((f) => (
                    <li key={f.id ?? f.name} className="p-5 sm:p-6">
                      <h3 className="font-sans text-lg font-semibold text-ink">{f.name}</h3>
                      {f.description ? <p className="mt-1.5 text-ink/85">{f.description}</p> : null}
                      {f.userBenefit ? (
                        <p className="mt-3 text-sm">
                          <span className="font-medium text-navy">Why it matters: </span>
                          <span className="text-ink/80">{f.userBenefit}</span>
                        </p>
                      ) : null}
                      {f.example ? (
                        <p className="mt-2 text-sm">
                          <span className="font-medium text-navy">For example: </span>
                          <span className="text-ink/80">{f.example}</span>
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </SectionBlock>
            ) : null}

            <SectionBlock id="pricing" title="Pricing">
              <div className="rounded-[var(--radius-surface)] border border-line bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <PricingBadge model={app.pricingModel} />
                  {pricing.hasFreePlan !== null && pricing.hasFreePlan !== undefined ? (
                    <span className="text-sm text-ink/80">
                      {pricing.hasFreePlan ? 'Has a free plan' : 'No free plan'}
                    </span>
                  ) : null}
                  {pricing.hasPaidPlan !== null && pricing.hasPaidPlan !== undefined ? (
                    <span className="text-sm text-ink/80">
                      {pricing.hasPaidPlan ? 'Paid plans available' : 'No paid plans'}
                    </span>
                  ) : null}
                </div>
                {app.pricingModel === 'unknown' ? (
                  <p className="mt-3 text-ink/85">
                    We haven’t verified this app’s pricing yet. Check the official website for
                    current prices.
                  </p>
                ) : null}
                {pricing.summary ? <p className="mt-3 text-ink/85">{pricing.summary}</p> : null}
                {pricing.subscriptionInfo ? (
                  <p className="mt-2 text-sm text-ink/80">
                    <span className="font-medium text-ink">Subscriptions: </span>
                    {pricing.subscriptionInfo}
                  </p>
                ) : null}
                {pricing.limitations ? (
                  <p className="mt-2 text-sm text-ink/80">
                    <span className="font-medium text-ink">Good to know: </span>
                    {pricing.limitations}
                  </p>
                ) : null}
                <p className="mt-4 text-xs text-slate">
                  Prices change often and can differ by country. Always confirm on the official site
                  before you pay.
                  {pricing.pricingUrl ? (
                    <>
                      {' '}
                      <OfficialLink
                        href={pricing.pricingUrl}
                        appId={app.id}
                        kind="pricing"
                        className="text-blue underline underline-offset-4"
                      >
                        Official pricing page
                      </OfficialLink>
                    </>
                  ) : null}
                </p>
              </div>
            </SectionBlock>

            {app.advantages.length + app.limitations.length > 0 ? (
              <SectionBlock id="pros-cons" title="Advantages and limitations">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-[var(--radius-surface)] border border-line bg-white p-5">
                    <h3 className="font-sans font-semibold text-ink">Advantages</h3>
                    <ul className="mt-3 space-y-2.5">
                      {app.advantages.map((a) => (
                        <li key={a} className="flex gap-2.5 text-ink/85">
                          <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden />
                          {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-[var(--radius-surface)] border border-line bg-white p-5">
                    <h3 className="font-sans font-semibold text-ink">Limitations</h3>
                    <ul className="mt-3 space-y-2.5">
                      {app.limitations.map((l) => (
                        <li key={l} className="flex gap-2.5 text-ink/85">
                          <Minus className="mt-1 size-4 shrink-0 text-warning" aria-hidden />
                          {l}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </SectionBlock>
            ) : null}

            {app.alternatives.length > 0 ? (
              <SectionBlock id="alternatives" title="Alternatives">
                <ul className="grid gap-4 sm:grid-cols-2">
                  {app.alternatives.map((alt) => (
                    <li key={alt.app.id} className="flex">
                      <AppCard app={alt.app} note={alt.note || undefined} className="w-full" />
                    </li>
                  ))}
                </ul>
              </SectionBlock>
            ) : null}

            <SectionBlock id="sources" title="Sources and verification">
              <p className="text-ink/80">
                {app.lastVerifiedAt
                  ? `An AppVoyager editor last checked this profile against the sources below on ${formatDate(app.lastVerifiedAt)}.`
                  : 'This profile is based on the sources below.'}{' '}
                Apps change; if something is out of date, tell us.
              </p>
              <ul className="mt-4 divide-y divide-line rounded-[var(--radius-surface)] border border-line bg-white">
                {(verifiedSources.length ? verifiedSources : app.sources).map((s) => (
                  <li
                    key={s.sourceUrl}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <span>
                      <a
                        href={s.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="font-medium text-blue underline-offset-4 hover:underline"
                      >
                        {s.sourceName}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                      <span className="ml-2 text-slate">{SOURCE_TYPE_LABELS[s.sourceType]}</span>
                    </span>
                    {s.verifiedAt ? (
                      <span className="text-xs text-slate">Checked {formatDate(s.verifiedAt)}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <FeedbackDialog
                  kind="incorrect_info"
                  appId={app.id}
                  triggerLabel="Report incorrect information"
                  tone="link"
                />
              </div>
            </SectionBlock>
          </article>

          <aside
            className="order-first space-y-6 lg:sticky lg:top-24 lg:order-none lg:self-start"
            aria-label="At a glance"
          >
            <div className="rounded-[var(--radius-surface)] border border-line bg-white p-5">
              <h2 className="font-sans text-sm font-semibold text-ink">At a glance</h2>
              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="text-slate">Price</dt>
                  <dd className="mt-1">{PRICING_LABELS[app.pricingModel]}</dd>
                </div>
                {app.categories.length > 0 ? (
                  <div>
                    <dt className="text-slate">Category</dt>
                    <dd className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {app.categories.map((c) => (
                        <Link
                          key={c.id}
                          href={`/categories/${c.slug}`}
                          className="text-blue underline-offset-4 hover:underline"
                        >
                          {c.name}
                        </Link>
                      ))}
                    </dd>
                  </div>
                ) : null}
                {app.platforms.length > 0 ? (
                  <div>
                    <dt className="text-slate">Works on</dt>
                    <dd className="mt-2">
                      <PlatformList platforms={app.platforms} />
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-slate">Get it</dt>
                  <dd className="mt-1 space-y-1.5">
                    {app.websiteUrl ? (
                      <OfficialLink
                        href={app.websiteUrl}
                        appId={app.id}
                        kind="website"
                        className="flex items-center gap-1.5 text-blue underline-offset-4 hover:underline"
                      >
                        <ExternalLink className="size-3.5" aria-hidden />{' '}
                        {displayHost(app.websiteUrl)}
                      </OfficialLink>
                    ) : null}
                    {app.appStoreUrl ? (
                      <OfficialLink
                        href={app.appStoreUrl}
                        appId={app.id}
                        kind="app_store"
                        className="flex items-center gap-1.5 text-blue underline-offset-4 hover:underline"
                      >
                        <Smartphone className="size-3.5" aria-hidden /> App Store
                      </OfficialLink>
                    ) : null}
                    {app.playStoreUrl ? (
                      <OfficialLink
                        href={app.playStoreUrl}
                        appId={app.id}
                        kind="play_store"
                        className="flex items-center gap-1.5 text-blue underline-offset-4 hover:underline"
                      >
                        <Smartphone className="size-3.5" aria-hidden /> Google Play
                      </OfficialLink>
                    ) : null}
                  </dd>
                </div>
                {app.lastVerifiedAt ? (
                  <div>
                    <dt className="text-slate">Last verified</dt>
                    <dd className="mt-1">{formatDate(app.lastVerifiedAt)}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {toc.length > 3 ? (
              <nav aria-label="On this page" className="hidden px-1 lg:block">
                <h2 className="font-sans text-sm font-semibold text-ink">On this page</h2>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {toc.map((t) => (
                    <li key={t.id}>
                      <a href={`#${t.id}`} className="text-slate hover:text-ink">
                        {t.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
          </aside>
        </div>

        {app.complementary.length > 0 ? (
          <section aria-labelledby="works-with" className="mt-14 border-t border-line pt-10">
            <h2 id="works-with" className="text-2xl font-semibold tracking-[-0.02em]">
              Works well with
            </h2>
            <p className="mt-1 text-slate">
              Apps that complement {app.name} rather than replace it.
            </p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {app.complementary.map((c) => (
                <li key={c.app.id} className="flex">
                  <AppCard app={c.app} note={c.note || undefined} className="w-full" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* M. Related applications */}
        {related.length > 0 ? (
          <section aria-labelledby="related" className="mt-14 border-t border-line pt-10">
            <h2 id="related" className="text-2xl font-semibold tracking-[-0.02em]">
              Related apps
            </h2>
            <p className="mt-1 text-slate">Other apps that help with similar things.</p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((r) => (
                <li key={r.id} className="flex">
                  <AppCard app={r} className="w-full" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {collections.length > 0 ? (
          <section aria-labelledby="in-collections" className="mt-14">
            <h2 id="in-collections" className="text-2xl font-semibold tracking-[-0.02em]">
              Featured in
            </h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {collections.map((c) => (
                <li key={c.id}>
                  <CollectionCard collection={c} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </Container>
    </>
  );
}
