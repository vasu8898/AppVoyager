import 'server-only';
import type { Db } from '@/server/db/client';

export interface AnalyticsEventInput {
  eventName: string;
  userId?: string | null;
  anonymousId?: string | null;
  appId?: string | null;
  properties?: Record<string, unknown>;
}

export async function insertEvent(db: Db, e: AnalyticsEventInput): Promise<void> {
  await db`
    insert into public.analytics_events (event_name, user_id, anonymous_id, app_id, properties)
    values (
      ${e.eventName}, ${e.userId ?? null}, ${e.anonymousId ?? null},
      (select id from public.apps where id = ${e.appId ?? null}::uuid),
      ${db.json((e.properties ?? {}) as Parameters<typeof db.json>[0])}
    )
  `;
}

export interface QueryStat {
  query: string;
  searches: number;
  avgResults: number;
}

/** Most frequent searches over the period (lower-cased, trimmed). */
export async function topSearches(
  db: Db,
  options: { days?: number; limit?: number; zeroResultsOnly?: boolean } = {},
) {
  return db<QueryStat[]>`
    select lower(trim(properties ->> 'query')) as query,
      count(*)::int as searches,
      round(avg(coalesce((properties ->> 'resultsCount')::numeric, 0)), 1)::float as avg_results
    from public.analytics_events
    where event_name = 'search_performed'
      and created_at > now() - make_interval(days => ${options.days ?? 30})
      and coalesce(trim(properties ->> 'query'), '') <> ''
      and (${!options.zeroResultsOnly} or coalesce((properties ->> 'resultsCount')::int, 0) = 0)
    group by 1
    order by searches desc, query
    limit ${options.limit ?? 10}
  `;
}

export async function topViewedApps(db: Db, options: { days?: number; limit?: number } = {}) {
  return db<{ appId: string; name: string; slug: string; views: number; officialClicks: number }[]>`
    select a.id as app_id, a.name, a.slug,
      count(*) filter (where e.event_name = 'app_viewed')::int as views,
      count(*) filter (where e.event_name = 'official_link_clicked')::int as official_clicks
    from public.analytics_events e
    join public.apps a on a.id = e.app_id
    where e.created_at > now() - make_interval(days => ${options.days ?? 30})
      and e.event_name in ('app_viewed', 'official_link_clicked')
    group by a.id
    order by views desc
    limit ${options.limit ?? 10}
  `;
}

export async function eventCounts(db: Db, days = 30) {
  return db<{ eventName: string; count: number }[]>`
    select event_name, count(*)::int as count
    from public.analytics_events
    where created_at > now() - make_interval(days => ${days})
    group by event_name
    order by count desc
  `;
}
