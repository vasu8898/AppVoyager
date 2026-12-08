import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';
import { absoluteUrl } from '@/lib/env';
import { formatDate, pluralize, truncate } from '@/lib/utils';
import {
  findRedirect,
  getCollectionExtras,
  getPublishedCollection,
} from '@/server/services/catalog';
import { AppCard } from '@/components/apps/app-card';
import { CollectionCard } from '@/components/apps/collection-card';
import { Container, Section } from '@/components/common/section';
import { Breadcrumbs } from '@/components/seo/breadcrumbs';
import { JsonLd } from '@/components/seo/json-ld';
import { TrackEvent } from '@/components/analytics/analytics';

export const revalidate = 300;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await getPublishedCollection(slug);
  if (!c) return { title: 'Collection not found', robots: { index: false } };
  return pageMetadata({
    title: c.title,
    description: truncate(
      c.description || `${c.title}: ${pluralize(c.appCount, 'app')} picked by our editors.`,
      158,
    ),
    path: `/collections/${c.slug}`,
    image: c.coverImage,
    type: 'article',
  });
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  const collection = await getPublishedCollection(slug);
  if (!collection || collection.entries.length === 0) {
    const moved = collection ? null : await findRedirect('collection', slug);
    if (moved) permanentRedirect(`/collections/${moved}`);
    notFound();
  }
  const related = await getCollectionExtras(collection.id, collection.category?.id ?? null);

  return (
    <>
      <TrackEvent event="collection_viewed" properties={{ slug: collection.slug }} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: collection.title,
          url: absoluteUrl(`/collections/${collection.slug}`),
          itemListElement: collection.entries.map((e, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: absoluteUrl(`/apps/${e.app.slug}`),
            name: e.app.name,
          })),
        }}
      />
      <div className="topo-pattern bg-navy text-white">
        <Container className="py-10 sm:py-14">
          <div className="[&_a]:text-white/70 [&_a:hover]:text-white [&_span]:text-white/90 [&_svg]:text-white/40">
            <Breadcrumbs
              items={[
                { name: 'Collections', href: '/collections' },
                { name: collection.title, href: `/collections/${collection.slug}` },
              ]}
            />
          </div>
          <h1 className="mt-8 max-w-3xl text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
            {collection.title}
          </h1>
          {collection.description ? (
            <p className="mt-4 max-w-2xl text-lg text-white/75">{collection.description}</p>
          ) : null}
          <p className="mt-6 text-sm text-white/60">
            {pluralize(collection.entries.length, 'app')}
            {collection.publishedAt ? `, published ${formatDate(collection.publishedAt)}` : ''}
          </p>
        </Container>
      </div>

      <Container className="py-10">
        <ol className="space-y-5">
          {collection.entries.map((entry, i) => (
            <li
              key={entry.app.id}
              className="grid gap-4 md:grid-cols-[3rem_1fr_1.1fr] md:items-start"
            >
              <span className="font-display text-3xl font-semibold text-line-strong" aria-hidden>
                {i + 1}
              </span>
              <AppCard app={entry.app} />
              {entry.editorialNote ? (
                <div className="rounded-[var(--radius-surface)] bg-white p-5 ring-1 ring-line">
                  <h2 className="font-sans text-sm font-semibold text-navy">Why it’s here</h2>
                  <p className="mt-2 leading-relaxed text-ink/85">{entry.editorialNote}</p>
                </div>
              ) : null}
            </li>
          ))}
        </ol>

        {related.length > 0 ? (
          <Section title="More collections">
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((c) => (
                <li key={c.id}>
                  <CollectionCard collection={c} />
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </Container>
    </>
  );
}
