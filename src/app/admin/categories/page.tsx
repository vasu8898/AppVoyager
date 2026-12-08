import Link from 'next/link';
import { getDb } from '@/server/db/client';
import { listAdminCategories } from '@/server/repositories/admin-taxonomy';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { CategoryIcon } from '@/components/common/category-icon';
import { Button } from '@/components/ui/button';

export default async function AdminCategoriesPage() {
  const categories = await listAdminCategories(getDb());
  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="Shown on the homepage and in navigation, in display order."
        actions={
          <Button asChild>
            <Link href="/admin/categories/new">New category</Link>
          </Button>
        }
      />
      <ul className="divide-y divide-line rounded-[var(--radius-surface)] border border-line bg-white">
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              href={`/admin/categories/${c.id}`}
              className="flex items-center gap-4 px-4 py-3 hover:bg-mist"
            >
              <span className="grid size-9 place-items-center rounded-lg bg-navy/[0.06] text-navy">
                <CategoryIcon icon={c.icon} className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-medium">{c.name}</span>
                <span className="block truncate text-sm text-slate">{c.description}</span>
              </span>
              <span className="text-right text-sm text-slate tabular-nums">
                {c.publishedAppCount} live / {c.appCount} total
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
