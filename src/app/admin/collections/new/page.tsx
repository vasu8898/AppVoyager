import { getDb } from '@/server/db/client';
import { listAdminCategories } from '@/server/repositories/admin-taxonomy';
import { listAppOptions } from '@/server/repositories/admin-apps';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { CollectionForm } from '@/components/admin/collection-form';

export default async function NewCollectionPage() {
  const db = getDb();
  const [apps, categories] = await Promise.all([listAppOptions(db), listAdminCategories(db)]);
  return (
    <>
      <AdminPageHeader title="New collection" />
      <CollectionForm
        id={null}
        status={null}
        initial={{
          title: '',
          slug: '',
          description: '',
          coverImage: '',
          categoryId: '',
          isFeatured: false,
          entries: [],
        }}
        apps={apps}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      />
    </>
  );
}
