import { pageMetadata } from '@/lib/seo';
import { getCollections } from '@/server/services/catalog';
import { CollectionCard } from '@/components/apps/collection-card';
import { Container, EmptyState } from '@/components/common/section';
import { Breadcrumbs } from '@/components/seo/breadcrumbs';

export const revalidate = 300;

export const metadata = pageMetadata({
  title: 'App collections',
  description:
    'Hand-picked sets of useful apps for students, travellers, saving money, getting organised and more.',
  path: '/collections',
});

export default async function CollectionsPage() {
  const collections = await getCollections();
  return (
    <Container className="py-10 sm:py-14">
      <Breadcrumbs items={[{ name: 'Collections', href: '/collections' }]} />
      <h1 className="mt-6 text-4xl font-semibold tracking-[-0.03em]">Collections</h1>
      <p className="mt-2 max-w-2xl text-lg text-slate">
        Short, opinionated lists put together by our editors, with a note on why each app made the
        cut.
      </p>
      {collections.length === 0 ? (
        <EmptyState className="mt-10" title="No collections yet">
          Collections appear here once their apps have been reviewed and published.
        </EmptyState>
      ) : (
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <li key={c.id}>
              <CollectionCard collection={c} />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
