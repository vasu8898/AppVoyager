import 'server-only';
import { cache } from 'react';
import { getDb } from '@/server/db/client';
import * as catalog from '@/server/repositories/catalog';

export const getCategories = cache(() => catalog.listCategories(getDb()));
export const getCategory = cache((slug: string) => catalog.getCategoryBySlug(getDb(), slug));
export const getPublishedApp = cache((slug: string) => catalog.getAppDetail(getDb(), { slug }));
export const getPublishedCollection = cache((slug: string) =>
  catalog.getCollectionBySlug(getDb(), slug),
);

export async function getHomepageData() {
  const db = getDb();
  const [categories, trending, featured, hiddenGems, recent, collections] = await Promise.all([
    catalog.listCategories(db),
    catalog.listTrendingAppCards(db, 8),
    catalog.listAppCards(db, 'featured', 8),
    catalog.listAppCards(db, 'hidden_gems', 4),
    catalog.listAppCards(db, 'recent', 8),
    catalog.listCollections(db, { limit: 6 }),
  ]);
  return { categories, trending, featured, hiddenGems, recent, collections };
}

export async function getCategoryPageData(categoryId: string) {
  const db = getDb();
  const [featured, apps, collections] = await Promise.all([
    catalog.listAppCardsInCategory(db, categoryId, { featuredOnly: true, limit: 4 }),
    catalog.listAppCardsInCategory(db, categoryId),
    catalog.listCollections(db, { categoryId, limit: 6 }),
  ]);
  return { featured, apps, collections };
}

export async function getAppPageExtras(appId: string) {
  const db = getDb();
  const [related, collections] = await Promise.all([
    catalog.listRelatedAppCards(db, appId, 4),
    catalog.listCollectionsContainingApp(db, appId, 3),
  ]);
  return { related, collections };
}

export function getCollections() {
  return catalog.listCollections(getDb(), { limit: 100 });
}

export async function getCollectionExtras(collectionId: string, categoryId: string | null) {
  const all = await catalog.listCollections(getDb(), {
    categoryId: categoryId ?? undefined,
    limit: 7,
  });
  return all.filter((c) => c.id !== collectionId).slice(0, 3);
}

export function findRedirect(type: 'app' | 'category' | 'collection', slug: string) {
  return catalog.resolveSlugRedirect(getDb(), type, slug);
}

export function getSitemapEntries() {
  return catalog.listSitemapEntries(getDb());
}

export function getTrending(limit = 12) {
  return catalog.listTrendingAppCards(getDb(), limit);
}

export function getFeatured(limit = 12) {
  return catalog.listAppCards(getDb(), 'featured', limit);
}
