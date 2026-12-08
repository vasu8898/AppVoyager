import 'server-only';
import { categoryInputSchema, collectionInputSchema } from '@/lib/validation';
import { hasPermission, type Permission } from '@/lib/workflow';
import type { PublishStatus } from '@/lib/domain';
import { getDb, type Db } from '@/server/db/client';
import type { StaffContext } from '@/server/auth/session';
import * as repo from '@/server/repositories/admin-taxonomy';
import { existingAppIds, slugTaken } from '@/server/repositories/admin-apps';
import { conflict, forbidden, mapDbError, notFound, validationFailed } from '@/server/http/errors';
import { parseOrThrow, revalidatePublicCatalog } from './common';

function requirePermission(staff: StaffContext, permission: Permission) {
  if (!hasPermission(staff.role, permission)) throw forbidden();
}

async function tx<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  try {
    return (await (db as ReturnType<typeof getDb>).begin((t) => fn(t))) as T;
  } catch (error) {
    throw mapDbError(error);
  }
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function createCategory(staff: StaffContext, raw: unknown, db: Db = getDb()) {
  requirePermission(staff, 'category.manage');
  const input = parseOrThrow(categoryInputSchema, raw);
  const id = await tx(db, async (t) => {
    if (await slugTaken(t, 'categories', input.slug))
      throw conflict('Slug already in use', { slug: 'Already in use' });
    return repo.insertCategory(t, input);
  });
  revalidatePublicCatalog();
  return id;
}

export async function updateCategory(
  staff: StaffContext,
  id: string,
  raw: unknown,
  appIds: string[] | undefined,
  db: Db = getDb(),
) {
  requirePermission(staff, 'category.manage');
  const input = parseOrThrow(categoryInputSchema, raw);
  await tx(db, async (t) => {
    if (await slugTaken(t, 'categories', input.slug, id)) {
      throw conflict('Slug already in use', { slug: 'Already in use' });
    }
    if (!(await repo.updateCategory(t, id, input))) throw notFound('Category');
    if (appIds) {
      const unique = [...new Set(appIds)];
      const known = await existingAppIds(t, unique);
      if (known.length !== unique.length) throw validationFailed({ appIds: 'Unknown app' });
      await repo.setCategoryApps(t, id, unique);
    }
  });
  revalidatePublicCatalog();
}

export async function deleteCategory(staff: StaffContext, id: string, db: Db = getDb()) {
  requirePermission(staff, 'category.manage');
  await tx(db, async (t) => {
    const category = await repo.getAdminCategory(t, id);
    if (!category) throw notFound('Category');
    if (category.appCount > 0) {
      throw conflict(`Move its ${category.appCount} app(s) to another category before deleting it`);
    }
    await repo.deleteCategory(t, id);
  });
  revalidatePublicCatalog();
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

async function assertEntries(t: Db, entries: { appId: string }[]) {
  const ids = entries.map((e) => e.appId);
  const known = await existingAppIds(t, ids);
  if (known.length !== ids.length) throw validationFailed({ entries: 'Unknown app in collection' });
}

export async function createCollection(staff: StaffContext, raw: unknown, db: Db = getDb()) {
  requirePermission(staff, 'collection.manage');
  const input = parseOrThrow(collectionInputSchema, raw);
  return tx(db, async (t) => {
    if (await slugTaken(t, 'collections', input.slug)) {
      throw conflict('Slug already in use', { slug: 'Already in use' });
    }
    await assertEntries(t, input.entries);
    return repo.insertCollection(t, input, staff.user.id);
  });
}

export async function updateCollection(
  staff: StaffContext,
  id: string,
  raw: unknown,
  db: Db = getDb(),
) {
  requirePermission(staff, 'collection.manage');
  const input = parseOrThrow(collectionInputSchema, raw);
  await tx(db, async (t) => {
    if (await slugTaken(t, 'collections', input.slug, id)) {
      throw conflict('Slug already in use', { slug: 'Already in use' });
    }
    await assertEntries(t, input.entries);
    if (!(await repo.updateCollection(t, id, input))) throw notFound('Collection');
  });
  revalidatePublicCatalog();
}

export async function setCollectionStatus(
  staff: StaffContext,
  id: string,
  status: PublishStatus,
  db: Db = getDb(),
) {
  requirePermission(staff, 'collection.manage');
  await tx(db, async (t) => {
    if (status === 'published' && (await repo.countPublishedAppsInCollection(t, id)) === 0) {
      throw conflict('Add at least one published app before publishing this collection');
    }
    if (!(await repo.setCollectionStatus(t, id, status))) throw notFound('Collection');
  });
  revalidatePublicCatalog();
}

export async function deleteCollection(staff: StaffContext, id: string, db: Db = getDb()) {
  requirePermission(staff, 'collection.manage');
  if (!(await tx(db, (t) => repo.deleteCollection(t, id)))) throw notFound('Collection');
  revalidatePublicCatalog();
}
