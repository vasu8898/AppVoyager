import Link from 'next/link';
import { Gem } from 'lucide-react';
import { POPULAR_SEARCHES, SITE } from '@/lib/constants';
import { pageMetadata } from '@/lib/seo';
import { absoluteUrl } from '@/lib/env';
import { getHomepageData } from '@/server/services/catalog';
import { SearchForm } from '@/components/search/search-form';
import { AppGrid } from '@/components/apps/app-card';
import { CategoryTile } from '@/components/apps/category-tile';
import { CollectionCard } from '@/components/apps/collection-card';
import { Container, Section } from '@/components/common/section';
import { TrackEvent } from '@/components/analytics/analytics';
import { JsonLd } from '@/components/seo/json-ld';

export const revalidate = 300;

export const metadata = pageMetadata({
  description: SITE.description,
  path: '/',
});

export default async function HomePage() {
  const { categories, trending, featured, hiddenGems, recent, collections } =
    await getHomepageData();
  const featuredIds = new Set(featured.map((a) => a.id));
  const trendingOnly = trending.filter((a) => !featuredIds.has(a.id)).slice(0, 6);

  return (
    <>
      <TrackEvent event="homepage_viewed" />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE.name,
          url: absoluteUrl('/'),
          potentialAction: {
            '@type': 'SearchAction',
            target: `${absoluteUrl('/discover')}?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />

      {/* 1. Hero search */}
      <section
        className="topo-pattern relative overflow-hidden bg-navy text-white"
        aria-labelledby="hero-title"
      >
        <Container className="pt-16 pb-14 sm:pt-24 sm:pb-20">
          <h1
            id="hero-title"
            className="max-w-[15ch] text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]"
          >
            Find the right apps for everything you want to do.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/75">
            Discover useful apps, understand what they do, and find digital tools that make everyday
            life easier.
          </p>
          <SearchForm variant="hero" className="mt-10 max-w-3xl" />

          {/* 2. Popular searches */}
          <div className="mt-8 max-w-3xl">
            <h2 className="font-sans text-sm font-medium text-white/60">People often start with</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {POPULAR_SEARCHES.map((q) => (
                <li key={q}>
                  <Link
                    href={`/discover?q=${encodeURIComponent(q)}`}
                    className="inline-block rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-sm text-white/85 transition-colors hover:border-brass/70 hover:bg-white/10 hover:text-white"
                  >
                    {q}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <Container>
        {/* 3. Explore categories */}
        <Section
          title="Explore by category"
          description="Browse apps grouped by the part of life they help with."
          href="/categories"
          hrefLabel="All categories"
        >
          <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.id}>
                <CategoryTile category={c} />
              </li>
            ))}
          </ul>
        </Section>

        {/* 4. Trending */}
        {trendingOnly.length > 0 ? (
          <Section
            title="Trending this week"
            description="The profiles people are reading most right now."
          >
            <AppGrid apps={trendingOnly} />
          </Section>
        ) : null}

        {/* 5. Apps you should know */}
        {featured.length > 0 ? (
          <Section
            title="Apps you should know"
            description="Everyday tools our editors think almost everyone could use."
            href="/discover"
            hrefLabel="Discover more"
          >
            <AppGrid apps={featured.slice(0, 6)} />
          </Section>
        ) : null}

        {/* 6. Hidden gems */}
        {hiddenGems.length > 0 ? (
          <section
            aria-labelledby="hidden-gems"
            className="my-6 rounded-[var(--radius-panel)] bg-brass-50 p-6 sm:p-10"
          >
            <div className="mb-6 flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brass text-navy">
                <Gem className="size-5" aria-hidden />
              </span>
              <div>
                <h2
                  id="hidden-gems"
                  className="text-2xl font-semibold tracking-[-0.02em] sm:text-[1.75rem]"
                >
                  Hidden gems
                </h2>
                <p className="mt-1 text-ink/70">
                  Lesser-known apps that solve a real problem well.
                </p>
              </div>
            </div>
            <AppGrid apps={hiddenGems} className="lg:grid-cols-2" />
          </section>
        ) : null}

        {/* 7. Popular collections */}
        {collections.length > 0 ? (
          <Section
            title="Collections"
            description="Hand-picked sets of apps for a goal or a kind of person."
            href="/collections"
            hrefLabel="All collections"
          >
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {collections.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <CollectionCard collection={c} />
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {/* 8. Recently added */}
        {recent.length > 0 ? (
          <Section
            title="Recently added"
            description="The newest profiles in the catalogue."
            href="/discover?sort=recent"
            hrefLabel="See newest"
          >
            <AppGrid apps={recent.slice(0, 6)} />
          </Section>
        ) : (
          <Section
            title="The catalogue is being written"
            description="Our editors are checking the first app profiles against official sources."
          >
            <p className="max-w-2xl text-slate">
              Every profile is reviewed by a person before it appears here. In the meantime, try a
              search or{' '}
              <Link className="text-blue underline underline-offset-4" href="/about">
                read how we choose and verify apps
              </Link>
              .
            </p>
          </Section>
        )}
      </Container>
    </>
  );
}
