import { notFound } from 'next/navigation';
import { idSchema } from '@/lib/validation';
import { getDb } from '@/server/db/client';
import { getAdminCollection, listAdminCategories } from '@/server/repositories/admin-taxonomy';
import { listAppOptions } from '@/server/repositories/admin-apps';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { CollectionForm } from '@/components/admin/collection-form';

export default async function EditCollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const db = getDb();
  const [collection, apps, categories] = await Promise.all([
    getAdminCollection(db, id),
    listAppOptions(db),
    listAdminCategories(db),
  ]);
  if (!collection) notFound();
  return (
    <>
      <AdminPageHeader title={collection.title} description={`/collections/${collection.slug}`} />
      <CollectionForm
        key={collection.updatedAt.toISOString()}
        id={collection.id}
        status={collection.status}
        initial={{
          title: collection.title,
          slug: collection.slug,
          description: collection.description,
          coverImage: collection.coverImage ?? '',
          categoryId: collection.categoryId ?? '',
          isFeatured: collection.isFeatured,
          entries: collection.entries.map((e) => ({
            appId: e.appId,
            editorialNote: e.editorialNote,
          })),
        }}
        apps={apps}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      />
    </>
  );
}
