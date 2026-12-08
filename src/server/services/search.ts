import 'server-only';
import type { AppCard, Paginated, SearchSort } from '@/lib/domain';
import type { SearchParamsInput } from '@/lib/validation';
import { getDb, type Db } from '@/server/db/client';
import { getAppCardsByIds } from '@/server/repositories/catalog';
import * as searchRepo from '@/server/repositories/search';

export interface SearchResult extends Paginated<AppCard> {
  query: string;
  category: string | null;
  sort: SearchSort;
}

export async function searchCatalog(
  input: SearchParamsInput,
  db: Db = getDb(),
): Promise<SearchResult> {
  const q: searchRepo.SearchQuery = {
    query: input.q,
    category: input.category,
    pricing: input.pricing,
    platforms: input.platform,
    sort: input.sort,
    limit: input.pageSize,
    offset: (input.page - 1) * input.pageSize,
  };
  const { hits, total: pageTotal } = await searchRepo.searchAppIds(db, q);
  const total =
    hits.length === 0 && input.page > 1 ? await searchRepo.countSearchResults(db, q) : pageTotal;
  const items = await getAppCardsByIds(
    db,
    hits.map((h) => h.appId),
  );
  return {
    items,
    total,
    page: input.page,
    pageSize: input.pageSize,
    totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    query: input.q,
    category: input.category,
    sort: input.sort,
  };
}

export function getSuggestions(prefix: string, db: Db = getDb()) {
  const clean = prefix.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (clean.length < 2) return Promise.resolve([]);
  return searchRepo.searchSuggestions(db, clean, 6);
}
