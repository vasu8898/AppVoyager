import 'server-only';
import type { CategoryInput, CollectionInput } from '@/lib/validation';
import type { PublishStatus } from '@/lib/domain';
import type { Db } from '@/server/db/client';

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string | null;
  position: number;
  appCount: number;
  publishedAppCount: number;
}

export async function listAdminCategories(db: Db): Promise<AdminCategory[]> {
  return db<AdminCategory[]>`
    select c.id, c.name, c.slug, c.description, c.icon, c.position,
      (select count(*)::int from public.app_categories ac where ac.category_id = c.id) as app_count,
      (select count(*)::int from public.app_categories ac join public.apps a on a.id = ac.app_id
        where ac.category_id = c.id and a.status = 'published') as published_app_count
    from public.categories c
    order by c.position, c.name
  `;
}

export async function getAdminCategory(db: Db, id: string) {
  const [row] = await db<AdminCategory[]>`
    select c.id, c.name, c.slug, c.description, c.icon, c.position,
      (select count(*)::int from public.app_categories ac where ac.category_id = c.id) as app_count,
      (select count(*)::int from public.app_categories ac join public.apps a on a.id = ac.app_id
        where ac.category_id = c.id and a.status = 'published') as published_app_count
    from public.categories c where c.id = ${id}
  `;
  if (!row) return null;
  const appIds = await db<{ appId: string }[]>`
    select app_id from public.app_categories where category_id = ${id}
  `;
  return { ...row, appIds: appIds.map((r) => r.appId) };
}

export async function insertCategory(db: Db, input: CategoryInput): Promise<string> {
  const [row] = await db<{ id: string }[]>`
    insert into public.categories ${db({
      name: input.name,
      slug: input.slug,
      description: input.description,
      icon: input.icon,
      position: input.position,
    })}
    returning id
  `;
  return row!.id;
}

export async function updateCategory(db: Db, id: string, input: CategoryInput): Promise<boolean> {
  const rows = await db`
    update public.categories set ${db({
      name: input.name,
      slug: input.slug,
      description: input.description,
      icon: input.icon,
      position: input.position,
    })}
    where id = ${id}
    returning id
  `;
  return rows.length > 0;
}

/** Makes the category's app list exactly `appIds` (keeps existing primary flags). */
export async function setCategoryApps(db: Db, categoryId: string, appIds: readonly string[]) {
  await db`
    delete from public.app_categories
    where category_id = ${categoryId} and not (app_id = any(${appIds as string[]}::uuid[]))
  `;
  if (appIds.length) {
    await db`
      insert into public.app_categories (app_id, category_id, is_primary)
      select a.id, ${categoryId},
        not exists (select 1 from public.app_categories x where x.app_id = a.id and x.is_primary)
      from public.apps a
      where a.id = any(${appIds as string[]}::uuid[])
      on conflict (app_id, category_id) do nothing
    `;
  }
}

export async function deleteCategory(db: Db, id: string): Promise<boolean> {
  const rows = await db`delete from public.categories where id = ${id} returning id`;
  return rows.length > 0;
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

export interface AdminCollection {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  categoryId: string | null;
  isFeatured: boolean;
  status: PublishStatus;
  publishedAt: Date | null;
  updatedAt: Date;
  appCount: number;
}

export async function listAdminCollections(db: Db): Promise<AdminCollection[]> {
  return db<AdminCollection[]>`
    select col.id, col.title, col.slug, col.description, col.cover_image, col.category_id,
      col.is_featured, col.status, col.published_at, col.updated_at,
      (select count(*)::int from public.collection_apps ca where ca.collection_id = col.id) as app_count
    from public.collections col
    order by (col.status = 'archived'), col.updated_at desc
  `;
}

export async function getAdminCollection(db: Db, id: string) {
  const [row] = await db<AdminCollection[]>`
    select col.id, col.title, col.slug, col.description, col.cover_image, col.category_id,
      col.is_featured, col.status, col.published_at, col.updated_at,
      (select count(*)::int from public.collection_apps ca where ca.collection_id = col.id) as app_count
    from public.collections col where col.id = ${id}
  `;
  if (!row) return null;
  const entries = await db<
    { appId: string; editorialNote: string; appName: string; appStatus: string }[]
  >`
    select ca.app_id, ca.editorial_note, a.name as app_name, a.status::text as app_status
    from public.collection_apps ca join public.apps a on a.id = ca.app_id
    where ca.collection_id = ${id}
    order by ca.position, ca.id
  `;
  return { ...row, entries };
}

function collectionValues(input: CollectionInput) {
  return {
    title: input.title,
    slug: input.slug,
    description: input.description,
    cover_image: input.coverImage,
    category_id: input.categoryId,
    is_featured: input.isFeatured,
  };
}

export async function insertCollection(db: Db, input: CollectionInput, userId: string | null) {
  const [row] = await db<{ id: string }[]>`
    insert into public.collections ${db({ ...collectionValues(input), created_by: userId })}
    returning id
  `;
  await setCollectionEntries(db, row!.id, input.entries);
  return row!.id;
}

export async function updateCollection(
  db: Db,
  id: string,
  input: CollectionInput,
): Promise<boolean> {
  const rows = await db`
    update public.collections set ${db(collectionValues(input))} where id = ${id} returning id
  `;
  if (!rows.length) return false;
  await setCollectionEntries(db, id, input.entries);
  return true;
}

export async function setCollectionEntries(
  db: Db,
  collectionId: string,
  entries: CollectionInput['entries'],
) {
  await db`delete from public.collection_apps where collection_id = ${collectionId}`;
  if (!entries.length) return;
  await db`
    insert into public.collection_apps ${db(
      entries.map((e, position) => ({
        collection_id: collectionId,
        app_id: e.appId,
        editorial_note: e.editorialNote,
        position,
      })),
    )}
  `;
}

export async function setCollectionStatus(
  db: Db,
  id: string,
  status: PublishStatus,
): Promise<boolean> {
  const rows = await db`
    update public.collections set
      status = ${status},
      published_at = case when ${status} = 'published' then coalesce(published_at, now()) else published_at end
    where id = ${id}
    returning id
  `;
  return rows.length > 0;
}

export async function countPublishedAppsInCollection(db: Db, id: string): Promise<number> {
  const [row] = await db<{ n: number }[]>`
    select count(*)::int as n from public.collection_apps ca
    join public.apps a on a.id = ca.app_id and a.status = 'published'
    where ca.collection_id = ${id}
  `;
  return row?.n ?? 0;
}

export async function deleteCollection(db: Db, id: string): Promise<boolean> {
  const rows = await db`delete from public.collections where id = ${id} returning id`;
  return rows.length > 0;
}
