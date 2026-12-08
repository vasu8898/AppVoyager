import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import { getCategories } from '@/server/services/catalog';
import { CategoryIcon } from '@/components/common/category-icon';
import { Container } from '@/components/common/section';
import { Breadcrumbs } from '@/components/seo/breadcrumbs';

export const revalidate = 300;

export const metadata = pageMetadata({
  title: 'App categories',
  description:
    'Browse apps by category: productivity, finance, education, health, travel, security and more.',
  path: '/categories',
});

export default async function CategoriesPage() {
  const categories = await getCategories();
  return (
    <Container className="py-10 sm:py-14">
      <Breadcrumbs items={[{ name: 'Categories', href: '/categories' }]} />
      <h1 className="mt-6 text-4xl font-semibold tracking-[-0.03em]">Categories</h1>
      <p className="mt-2 max-w-2xl text-lg text-slate">
        Pick the part of life you want help with. Each category explains what its apps are good for.
      </p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              href={`/categories/${c.slug}`}
              className="group flex h-full flex-col rounded-[var(--radius-surface)] border border-line bg-white p-6 transition-colors hover:border-navy/30"
            >
              <span className="grid size-12 place-items-center rounded-xl bg-navy/[0.06] text-navy transition-colors group-hover:bg-navy group-hover:text-white">
                <CategoryIcon icon={c.icon} className="size-6" />
              </span>
              <span className="mt-5 font-display text-xl font-semibold text-ink">{c.name}</span>
              <span className="mt-1.5 text-sm leading-relaxed text-slate">{c.description}</span>
              <span className="mt-auto pt-5 text-sm font-medium text-blue">
                {c.appCount === 0
                  ? 'Apps coming soon'
                  : `${c.appCount} ${c.appCount === 1 ? 'app' : 'apps'}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
