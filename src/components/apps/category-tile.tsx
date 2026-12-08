import Link from 'next/link';
import type { Category } from '@/lib/domain';
import { CategoryIcon } from '@/components/common/category-icon';

export function CategoryTile({ category }: { category: Category }) {
  return (
    <Link
      href={`/categories/${category.slug}`}
      className="group flex h-full flex-col items-start gap-3 rounded-[var(--radius-surface)] border border-line bg-white p-3.5 transition-colors hover:border-navy/30 sm:flex-row sm:gap-4 sm:p-4"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy/[0.06] text-navy transition-colors group-hover:bg-navy group-hover:text-white sm:size-11">
        <CategoryIcon icon={category.icon} className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[0.9375rem] leading-snug font-medium text-ink">
          {category.name}
        </span>
        <span className="mt-0.5 block text-xs text-slate">
          {category.appCount === 0
            ? 'Apps coming soon'
            : `${category.appCount} ${category.appCount === 1 ? 'app' : 'apps'}`}
        </span>
      </span>
    </Link>
  );
}
