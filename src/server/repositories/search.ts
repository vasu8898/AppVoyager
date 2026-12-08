import 'server-only';
import type { Platform, PricingModel, SearchSort, SearchSuggestion } from '@/lib/domain';
import type { Db } from '@/server/db/client';

export interface SearchHit {
  appId: string;
  score: number;
  matchedTerms: number;
  totalTerms: number;
}

export interface SearchQuery {
  query: string;
  category: string | null;
  pricing: PricingModel[];
  platforms: Platform[];
  sort: SearchSort;
  limit: number;
  offset: number;
}

/** Ranked ids of published apps. Ranking lives in public.search_apps() (SQL). */
export async function searchAppIds(
  db: Db,
  q: SearchQuery,
): Promise<{ hits: SearchHit[]; total: number }> {
  const rows = await db<(SearchHit & { totalCount: string })[]>`
    select app_id, score, matched_terms, total_terms, total_count
    from public.search_apps(
      ${q.query || null},
      ${q.category},
      ${q.pricing.length ? q.pricing : null}::public.pricing_model[],
      ${q.platforms.length ? q.platforms : null}::public.platform[],
      ${q.sort},
      ${q.limit},
      ${q.offset}
    )
  `;
  const total = rows[0] ? Number(rows[0].totalCount) : 0;
  return {
    hits: rows.map((r) => ({
      appId: r.appId,
      score: Number(r.score),
      matchedTerms: r.matchedTerms,
      totalTerms: r.totalTerms,
    })),
    total,
  };
}

/**
 * Count when the requested page is past the end (search_apps only reports the total
 * on rows it returns).
 */
export async function countSearchResults(db: Db, q: SearchQuery): Promise<number> {
  const rows = await db<{ totalCount: string }[]>`
    select total_count from public.search_apps(
      ${q.query || null}, ${q.category},
      ${q.pricing.length ? q.pricing : null}::public.pricing_model[],
      ${q.platforms.length ? q.platforms : null}::public.platform[],
      'relevance', 1, 0
    )
  `;
  return rows[0] ? Number(rows[0].totalCount) : 0;
}

export async function searchSuggestions(
  db: Db,
  prefix: string,
  limit = 6,
): Promise<SearchSuggestion[]> {
  return db<
    SearchSuggestion[]
  >`select kind, label, slug from public.search_suggestions(${prefix}, ${limit})`;
}
