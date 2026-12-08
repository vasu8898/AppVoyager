import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';
import { findRedirect, getCategory, getCategoryPageData } from '@/server/services/catalog';
import { AppGrid } from '@/components/apps/app-card';
import { CollectionCard } from '@/components/apps/collection-card';
import { CategoryIcon } from '@/components/common/category-icon';
import { Container, EmptyState, Section } from '@/components/common/section';
import { Breadcrumbs } from '@/components/seo/breadcrumbs';
import { SearchForm } from '@/components/search/search-form';
import { TrackEvent } from '@/components/analytics/analytics';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export const revalidate = 300;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) return { title: 'Category not found', robots: { index: false } };
  return pageMetadata({
    title: `${category.name} apps`,
    description: category.description,
    path: `/categories/${category.slug}`,
    // Empty categories are thin content: don't index them until they have apps.
    noIndex: category.appCount === 0,
  });
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) {
    const moved = await findRedirect('category', slug);
    if (moved) permanentRedirect(`/categories/${moved}`);
    notFound();
  }
  const { featured, apps, collections } = await getCategoryPageData(category.id);
  const featuredIds = new Set(featured.map((a) => a.id));
  const rest = apps.filter((a) => !featuredIds.has(a.id));

  return (
    <>
      <TrackEvent event="category_viewed" properties={{ slug: category.slug }} />
      <div className="border-b border-line bg-white">
        <Container className="py-8 sm:py-12">
          <Breadcrumbs
            items={[
              { name: 'Categories', href: '/categories' },
              { name: category.name, href: `/categories/${category.slug}` },
            ]}
          />
          <div className="mt-8 flex items-start gap-5">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-navy text-white">
              <CategoryIcon icon={category.icon} className="size-7" />
            </span>
            <div>
              <h1 className="text-4xl font-semibold tracking-[-0.03em]">{category.name}</h1>
              <p className="mt-2 max-w-2xl text-lg text-slate">{category.description}</p>
            </div>
          </div>
          {category.appCount > 0 ? (
            <SearchForm
              className="mt-8 max-w-2xl"
              extraParams={{ category: category.slug }}
              placeholder={`Search ${category.name.toLowerCase()} apps`}
              label={`Search ${category.name} apps`}
            />
          ) : null}
        </Container>
      </div>

      <Container>
        {apps.length === 0 ? (
          <EmptyState
            className="mt-10"
            title="No apps here yet"
            action={
              <Button asChild variant="secondary">
                <Link href="/categories">See other categories</Link>
              </Button>
            }
          >
            Our editors are still checking the first {category.name.toLowerCase()} apps against
            official sources.
          </EmptyState>
        ) : null}

        {featured.length > 0 ? (
          <Section title={`Editors’ picks in ${category.name}`}>
            <AppGrid apps={featured} />
          </Section>
        ) : null}

        {rest.length > 0 ? (
          <Section
            title={
              featured.length ? `All ${category.name.toLowerCase()} apps` : `${category.name} apps`
            }
          >
            <AppGrid apps={rest} />
          </Section>
        ) : null}

        {collections.length > 0 ? (
          <Section title="Related collections">
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {collections.map((c) => (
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
