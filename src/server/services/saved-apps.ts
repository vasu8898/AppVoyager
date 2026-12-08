import 'server-only';
import type { AppCard } from '@/lib/domain';
import { getDb, type Db } from '@/server/db/client';
import { getAppCardsByIds } from '@/server/repositories/catalog';
import * as saved from '@/server/repositories/saved-apps';
import { notFound } from '@/server/http/errors';

export async function listSavedApps(userId: string, db: Db = getDb()): Promise<AppCard[]> {
  const ids = await saved.listSavedAppIds(db, userId);
  return getAppCardsByIds(db, ids);
}

export async function saveApp(userId: string, appId: string, db: Db = getDb()) {
  const [published] = await saved.filterPublishedAppIds(db, [appId]);
  if (!published) throw notFound('App');
  await saved.saveApps(db, userId, [appId]);
}

export async function unsaveApp(userId: string, appId: string, db: Db = getDb()) {
  await saved.unsaveApp(db, userId, appId);
}

/** Moves bookmarks kept in the browser into the account (after sign-in). */
export async function mergeLocalSavedApps(userId: string, appIds: string[], db: Db = getDb()) {
  const added = await saved.saveApps(db, userId, appIds);
  const ids = await saved.listSavedAppIds(db, userId);
  return { added, appIds: ids };
}

/** Cards for bookmarks stored only in the browser (anonymous visitors). */
export function getCardsForIds(appIds: string[], db: Db = getDb()) {
  return getAppCardsByIds(db, appIds.slice(0, 200));
}
