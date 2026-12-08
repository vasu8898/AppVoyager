import type { Metadata } from 'next';
import Link from 'next/link';
import { POPULAR_SEARCHES } from '@/lib/constants';
import { normalizeSearchParams, searchParamsSchema } from '@/lib/validation';
import { pageMetadata } from '@/lib/seo';
import { pluralize } from '@/lib/utils';
import { getCategories } from '@/server/services/catalog';
import { searchCatalog } from '@/server/services/search';
import { SearchForm } from '@/components/search/search-form';
import { DiscoverFilters, SortSelect } from '@/components/search/discover-filters';
import { AppGrid } from '@/components/apps/app-card';
import { Container, EmptyState } from '@/components/common/section';
import { Pagination } from '@/components/common/pagination';
import { TrackEvent } from '@/components/analytics/analytics';
import { Button } from '@/components/ui/button';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = searchParamsSchema.parse(normalizeSearchParams(await searchParams));
  const base = pageMetadata({
    title: params.q ? `Apps to ${params.q.replace(/^i want to /i, '')}` : 'Discover apps',
    description: params.q
      ? `Apps that can help you ${params.q.replace(/^i want to /i, '')}, explained in plain English.`
      : 'Search apps by the problem you want to solve. Filter by category, price and platform.',
    path: '/discover',
    // Search result pages are thin and endless: keep them out of the index, follow links.
    noIndex: Boolean(params.q) || params.pricing.length > 0 || params.platform.length > 0,
  });
  return base;
}

export default async function DiscoverPage({ searchParams }: Props) {
  const raw = normalizeSearchParams(await searchParams);
  const params = searchParamsSchema.parse(raw);
  const [categories, result] = await Promise.all([getCategories(), searchCatalog(params)]);
  const categoryName = categories.find((c) => c.slug === params.category)?.name;

  const hrefFor = (page: number) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(raw)) {
      if (key !== 'page') next.set(key, Array.isArray(value) ? value.join(',') : value);
    }
    if (page > 1) next.set('page', String(page));
    return `/discover${next.size ? `?${next}` : ''}`;
  };

  const heading = params.q
    ? `Apps for “${params.q}”`
    : categoryName
      ? `${categoryName} apps`
      : 'Discover apps';
  const filtersActive = params.pricing.length > 0 || params.platform.length > 0 || params.category;

  return (
    <>
      {params.q ? (
        <TrackEvent
          event="search_performed"
          properties={{
            query: params.q.toLowerCase(),
            resultsCount: result.total,
            category: params.category,
            page: params.page,
          }}
        />
      ) : null}
      <div className="border-b border-line bg-white">
        <Container className="py-8 sm:py-10">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{heading}</h1>
          <p className="mt-2 text-slate">
            Describe what you want to do in your own words. We match it against what each app
            actually helps with.
          </p>
          <SearchForm key={params.q} defaultValue={params.q} className="mt-6 max-w-3xl" />
        </Container>
      </div>

      <Container className="py-8">
        <div className="grid gap-8 lg:grid-cols-[15rem_1fr]">
          <aside aria-label="Filters">
            <DiscoverFilters categories={categories} />
          </aside>

          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate" aria-live="polite">
                {result.total === 0
                  ? 'No matching apps'
                  : `${pluralize(result.total, 'app')} found`}
                {result.totalPages > 1 ? `, page ${result.page} of ${result.totalPages}` : ''}
              </p>
              <SortSelect value={params.sort} />
            </div>

            {result.items.length > 0 ? (
              <>
                <AppGrid
                  apps={result.items}
                  source={params.q ? 'search' : 'browse'}
                  offset={(result.page - 1) * result.pageSize}
                  className="lg:grid-cols-2 xl:grid-cols-3"
                />
                <Pagination page={result.page} totalPages={result.totalPages} hrefFor={hrefFor} />
              </>
            ) : (
              <EmptyState
                title={params.q ? 'No apps match that yet' : 'No apps match these filters'}
                action={
                  filtersActive ? (
                    <Button asChild variant="secondary">
                      <Link
                        href={
                          params.q ? `/discover?q=${encodeURIComponent(params.q)}` : '/discover'
                        }
                      >
                        Remove filters
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild variant="secondary">
                      <Link href="/categories">Browse categories</Link>
                    </Button>
                  )
                }
              >
                <p>
                  {params.q
                    ? 'Try fewer or simpler words, describe the task rather than an app name, or try one of these:'
                    : 'Try removing a filter, or start from one of these:'}
                </p>
                <ul className="mt-4 flex flex-wrap justify-center gap-2">
                  {POPULAR_SEARCHES.slice(0, 5).map((q) => (
                    <li key={q}>
                      <Link
                        href={`/discover?q=${encodeURIComponent(q)}`}
                        className="inline-block rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-navy/30"
                      >
                        {q}
                      </Link>
                    </li>
                  ))}
                </ul>
              </EmptyState>
            )}
          </div>
        </div>
      </Container>
    </>
  );
}
