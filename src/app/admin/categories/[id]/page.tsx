import { notFound } from 'next/navigation';
import { idSchema } from '@/lib/validation';
import { getDb } from '@/server/db/client';
import { getAdminCategory } from '@/server/repositories/admin-taxonomy';
import { listAppOptions } from '@/server/repositories/admin-apps';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { CategoryForm } from '@/components/admin/category-form';

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const db = getDb();
  const [category, apps] = await Promise.all([getAdminCategory(db, id), listAppOptions(db)]);
  if (!category) notFound();
  return (
    <>
      <AdminPageHeader title={category.name} description={`/categories/${category.slug}`} />
      <CategoryForm
        key={category.slug + category.appIds.length}
        id={category.id}
        initial={{
          name: category.name,
          slug: category.slug,
          description: category.description,
          icon: category.icon ?? '',
          position: category.position,
        }}
        apps={apps}
        assignedAppIds={category.appIds}
      />
    </>
  );
}
