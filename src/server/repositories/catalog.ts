import 'server-only';
import type {
  AppCard,
  AppDetail,
  AppFeature,
  AppRelation,
  AppSource,
  AppUseCase,
  Category,
  CategoryRef,
  CollectionDetail,
  CollectionEntry,
  CollectionSummary,
  ContentStatus,
  Platform,
  PricingDetails,
  PricingModel,
  PublishStatus,
  RelationType,
  ResourceType,
  SourceType,
} from '@/lib/domain';
import type { Db } from '@/server/db/client';

// ---------------------------------------------------------------------------
// App cards
// ---------------------------------------------------------------------------

interface CardRow {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  shortDescription: string;
  problemSolved: string;
  primaryUseCase: string | null;
  logoUrl: string | null;
  pricingModel: PricingModel;
  primaryCategory: CategoryRef | null;
  platforms: Platform[];
}

/** Columns for an app card. Expects the apps table aliased as `a`. */
export function cardColumns(db: Db) {
  return db`
    a.id, a.name, a.slug, a.tagline, a.short_description, a.problem_solved, a.logo_url,
    a.pricing_model,
    (
      select json_build_object('id', c.id, 'name', c.name, 'slug', c.slug)
      from public.app_categories ac
      join public.categories c on c.id = ac.category_id
      where ac.app_id = a.id
      order by ac.is_primary desc, c.position, c.name
      limit 1
    ) as primary_category,
    coalesce(
      (select array_agg(p.platform::text order by p.platform) from public.app_platforms p where p.app_id = a.id),
      '{}'
    ) as platforms,
    (
      select uc.title from public.app_use_cases uc
      where uc.app_id = a.id order by uc.position, uc.created_at limit 1
    ) as primary_use_case
  `;
}

function toCard(row: CardRow): AppCard {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline,
    shortDescription: row.shortDescription,
    problemSolved: row.problemSolved,
    primaryUseCase: row.primaryUseCase,
    logoUrl: row.logoUrl,
    pricingModel: row.pricingModel,
    primaryCategory: row.primaryCategory,
    platforms: row.platforms ?? [],
  };
}

/** Cards for the given ids, in the order given. */
export async function getAppCardsByIds(
  db: Db,
  ids: readonly string[],
  options: { publishedOnly?: boolean } = {},
): Promise<AppCard[]> {
  if (ids.length === 0) return [];
  const publishedOnly = options.publishedOnly ?? true;
  const rows = await db<CardRow[]>`
    select ${cardColumns(db)}
    from public.apps a
    where a.id = any(${ids as string[]}::uuid[])
      and (${!publishedOnly} or a.status = 'published')
  `;
  const byId = new Map(rows.map((r) => [r.id, toCard(r)]));
  return ids.map((id) => byId.get(id)).filter((c): c is AppCard => Boolean(c));
}

export type CardListKind = 'featured' | 'hidden_gems' | 'recent' | 'free';

export async function listAppCards(db: Db, kind: CardListKind, limit = 8): Promise<AppCard[]> {
  const rows = await db<CardRow[]>`
    select ${cardColumns(db)}
    from public.apps a
    where a.status = 'published'
      and (${kind !== 'featured'} or a.is_featured)
      and (${kind !== 'hidden_gems'} or a.is_hidden_gem)
      and (${kind !== 'free'} or a.pricing_model in ('free', 'freemium'))
    order by
      case when ${kind === 'recent'} then a.published_at end desc nulls last,
      a.published_at desc nulls last,
      lower(a.name)
    limit ${limit}
  `;
  return rows.map(toCard);
}

/** Apps viewed most in the last `days` days; falls back to featured, then recent. */
export async function listTrendingAppCards(db: Db, limit = 8, days = 7): Promise<AppCard[]> {
  const rows = await db<CardRow[]>`
    with views as (
      select e.app_id, count(*) as n
      from public.analytics_events e
      where e.event_name = 'app_viewed'
        and e.created_at > now() - make_interval(days => ${days})
        and e.app_id is not null
      group by e.app_id
    )
    select ${cardColumns(db)}
    from public.apps a
    left join views v on v.app_id = a.id
    where a.status = 'published'
    order by coalesce(v.n, 0) desc, a.is_featured desc, a.published_at desc nulls last
    limit ${limit}
  `;
  return rows.map(toCard);
}

export async function listAppCardsInCategory(
  db: Db,
  categoryId: string,
  options: { featuredOnly?: boolean; limit?: number } = {},
): Promise<AppCard[]> {
  const rows = await db<CardRow[]>`
    select ${cardColumns(db)}
    from public.apps a
    join public.app_categories ac on ac.app_id = a.id and ac.category_id = ${categoryId}
    where a.status = 'published' and (${!options.featuredOnly} or a.is_featured)
    order by a.is_featured desc, lower(a.name)
    limit ${options.limit ?? 200}
  `;
  return rows.map(toCard);
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listCategories(db: Db): Promise<Category[]> {
  return db<Category[]>`
    select c.id, c.name, c.slug, c.description, c.icon, c.position,
      (
        select count(*)::int from public.app_categories ac
        join public.apps a on a.id = ac.app_id and a.status = 'published'
        where ac.category_id = c.id
      ) as app_count
    from public.categories c
    order by c.position, c.name
  `;
}

export async function getCategoryBySlug(db: Db, slug: string): Promise<Category | null> {
  const [row] = await db<Category[]>`
    select c.id, c.name, c.slug, c.description, c.icon, c.position,
      (
        select count(*)::int from public.app_categories ac
        join public.apps a on a.id = ac.app_id and a.status = 'published'
        where ac.category_id = c.id
      ) as app_count
    from public.categories c
    where c.slug = ${slug}
  `;
  return row ?? null;
}

// ---------------------------------------------------------------------------
// App detail
// ---------------------------------------------------------------------------

interface AppRow extends CardRow {
  resourceType: ResourceType;
  whatItDoes: string;
  howItHelps: string;
  targetAudience: string[];
  advantages: string[];
  limitations: string[];
  realLifeExamples: string[];
  websiteUrl: string | null;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
  pricingDetails: PricingDetails;
  isFeatured: boolean;
  isHiddenGem: boolean;
  status: ContentStatus;
  publishedAt: Date | null;
  lastVerifiedAt: Date | null;
  updatedAt: Date;
}

export async function getAppDetail(
  db: Db,
  key: { slug: string } | { id: string },
  options: { publishedOnly?: boolean } = {},
): Promise<AppDetail | null> {
  const publishedOnly = options.publishedOnly ?? true;
  const bySlug = 'slug' in key;
  const [row] = await db<AppRow[]>`
    select ${cardColumns(db)},
      a.resource_type, a.what_it_does, a.how_it_helps, a.target_audience, a.advantages,
      a.limitations, a.real_life_examples, a.website_url, a.app_store_url, a.play_store_url,
      a.pricing_details, a.is_featured, a.is_hidden_gem, a.status, a.published_at,
      a.last_verified_at, a.updated_at
    from public.apps a
    where ${bySlug ? db`a.slug = ${(key as { slug: string }).slug}` : db`a.id = ${(key as { id: string }).id}`}
      and (${!publishedOnly} or a.status = 'published')
  `;
  if (!row) return null;

  const [categories, features, useCases, sources, relations] = await Promise.all([
    db<CategoryRef[]>`
      select c.id, c.name, c.slug from public.app_categories ac
      join public.categories c on c.id = ac.category_id
      where ac.app_id = ${row.id}
      order by ac.is_primary desc, c.position
    `,
    db<AppFeature[]>`
      select f.id, f.name, f.description, f.user_benefit, f.example
      from public.app_features f where f.app_id = ${row.id}
      order by f.position, f.created_at
    `,
    db<AppUseCase[]>`
      select uc.id, uc.title, uc.description, uc.keywords
      from public.app_use_cases uc where uc.app_id = ${row.id}
      order by uc.position, uc.created_at
    `,
    db<AppSource[]>`
      select s.id, s.source_name, s.source_url, s.source_type, s.notes, s.retrieved_at, s.verified_at
      from public.app_sources s where s.app_id = ${row.id}
      order by (s.source_type = 'official_website') desc, s.created_at
    `,
    db<{ relatedAppId: string; relationType: RelationType; note: string }[]>`
      select r.related_app_id, r.relation_type, r.note
      from public.app_relations r where r.app_id = ${row.id}
      order by r.relation_type, r.position
    `,
  ]);

  const relatedCards = await getAppCardsByIds(
    db,
    relations.map((r) => r.relatedAppId),
    { publishedOnly },
  );
  const cardById = new Map(relatedCards.map((c) => [c.id, c]));
  const toRelation = (r: (typeof relations)[number]): AppRelation | null => {
    const app = cardById.get(r.relatedAppId);
    return app ? { app, relationType: r.relationType, note: r.note } : null;
  };
  const resolved = relations.map(toRelation).filter((r): r is AppRelation => r !== null);

  return {
    ...toCard(row),
    resourceType: row.resourceType,
    whatItDoes: row.whatItDoes,
    howItHelps: row.howItHelps,
    targetAudience: row.targetAudience,
    advantages: row.advantages,
    limitations: row.limitations,
    realLifeExamples: row.realLifeExamples,
    websiteUrl: row.websiteUrl,
    appStoreUrl: row.appStoreUrl,
    playStoreUrl: row.playStoreUrl,
    pricingDetails: row.pricingDetails ?? {},
    categories,
    features,
    useCases,
    sources: sources.map((s) => ({ ...s, sourceType: s.sourceType as SourceType })),
    alternatives: resolved.filter((r) => r.relationType === 'alternative'),
    complementary: resolved.filter((r) => r.relationType === 'complementary'),
    isFeatured: row.isFeatured,
    isHiddenGem: row.isHiddenGem,
    status: row.status,
    publishedAt: row.publishedAt,
    lastVerifiedAt: row.lastVerifiedAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Published apps that share categories or use-case keywords with the given app,
 * excluding apps it already links to.
 */
export async function listRelatedAppCards(db: Db, appId: string, limit = 4): Promise<AppCard[]> {
  const rows = await db<CardRow[]>`
    with me as (
      select
        array(select ac.category_id from public.app_categories ac where ac.app_id = ${appId}) as cats,
        array(select unnest(uc.keywords) from public.app_use_cases uc where uc.app_id = ${appId}) as kws
    ),
    candidates as (
      select a.id,
        (select count(*) from public.app_categories ac, me
          where ac.app_id = a.id and ac.category_id = any(me.cats)) * 2
        + (select count(*) from public.app_use_cases uc, me, unnest(uc.keywords) k
          where uc.app_id = a.id and k = any(me.kws)) as overlap
      from public.apps a
      where a.status = 'published' and a.id <> ${appId}
        and a.id not in (select r.related_app_id from public.app_relations r where r.app_id = ${appId})
    )
    select ${cardColumns(db)}
    from candidates cand
    join public.apps a on a.id = cand.id
    where cand.overlap > 0
    order by cand.overlap desc, a.is_featured desc, lower(a.name)
    limit ${limit}
  `;
  return rows.map(toCard);
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

interface CollectionRow {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  category: CategoryRef | null;
  appCount: number;
  publishedAt: Date | null;
  previewApps: Pick<AppCard, 'name' | 'slug' | 'logoUrl'>[] | null;
  status: PublishStatus;
}

function collectionColumns(db: Db, publishedOnly: boolean) {
  return db`
    col.id, col.title, col.slug, col.description, col.cover_image, col.published_at, col.status,
    (select json_build_object('id', c.id, 'name', c.name, 'slug', c.slug)
      from public.categories c where c.id = col.category_id) as category,
    (select count(*)::int from public.collection_apps ca
      join public.apps a on a.id = ca.app_id
      where ca.collection_id = col.id and (${!publishedOnly} or a.status = 'published')) as app_count,
    (select json_agg(json_build_object('name', x.name, 'slug', x.slug, 'logoUrl', x.logo_url))
      from (
        select a.name, a.slug, a.logo_url from public.collection_apps ca
        join public.apps a on a.id = ca.app_id
        where ca.collection_id = col.id and (${!publishedOnly} or a.status = 'published')
        order by ca.position
        limit 4
      ) x) as preview_apps
  `;
}

function toCollectionSummary(row: CollectionRow): CollectionSummary {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    coverImage: row.coverImage,
    category: row.category,
    appCount: row.appCount,
    publishedAt: row.publishedAt,
    previewApps: row.previewApps ?? [],
  };
}

export async function listCollections(
  db: Db,
  options: {
    categoryId?: string;
    containsAppInCategory?: string;
    featuredFirst?: boolean;
    limit?: number;
  } = {},
): Promise<CollectionSummary[]> {
  const rows = await db<CollectionRow[]>`
    select ${collectionColumns(db, true)}
    from public.collections col
    where col.status = 'published'
      and (${options.categoryId ?? null}::uuid is null or col.category_id = ${options.categoryId ?? null}::uuid
        or exists (
          select 1 from public.collection_apps ca
          join public.app_categories ac on ac.app_id = ca.app_id
          join public.apps a on a.id = ca.app_id and a.status = 'published'
          where ca.collection_id = col.id and ac.category_id = ${options.categoryId ?? null}::uuid
        ))
    order by col.is_featured desc, col.published_at desc nulls last
    limit ${options.limit ?? 50}
  `;
  return rows.map(toCollectionSummary).filter((c) => c.appCount > 0);
}

export async function getCollectionBySlug(
  db: Db,
  slug: string,
  options: { publishedOnly?: boolean } = {},
): Promise<CollectionDetail | null> {
  const publishedOnly = options.publishedOnly ?? true;
  const [row] = await db<CollectionRow[]>`
    select ${collectionColumns(db, publishedOnly)}
    from public.collections col
    where col.slug = ${slug} and (${!publishedOnly} or col.status = 'published')
  `;
  if (!row) return null;

  const entries = await db<{ appId: string; editorialNote: string; position: number }[]>`
    select ca.app_id, ca.editorial_note, ca.position
    from public.collection_apps ca
    where ca.collection_id = ${row.id}
    order by ca.position, ca.id
  `;
  const cards = await getAppCardsByIds(
    db,
    entries.map((e) => e.appId),
    { publishedOnly },
  );
  const byId = new Map(cards.map((c) => [c.id, c]));
  const resolved: CollectionEntry[] = entries
    .map((e) => {
      const app = byId.get(e.appId);
      return app ? { app, editorialNote: e.editorialNote, position: e.position } : null;
    })
    .filter((e): e is CollectionEntry => e !== null);

  return { ...toCollectionSummary(row), entries: resolved, status: row.status };
}

export async function listCollectionsContainingApp(db: Db, appId: string, limit = 3) {
  const rows = await db<CollectionRow[]>`
    select ${collectionColumns(db, true)}
    from public.collections col
    join public.collection_apps ca on ca.collection_id = col.id and ca.app_id = ${appId}
    where col.status = 'published'
    order by col.published_at desc nulls last
    limit ${limit}
  `;
  return rows.map(toCollectionSummary);
}

// ---------------------------------------------------------------------------
// Slugs and sitemap
// ---------------------------------------------------------------------------

/** Current slug for a renamed entity, so old URLs can redirect permanently. */
export async function resolveSlugRedirect(
  db: Db,
  entityType: 'app' | 'category' | 'collection',
  oldSlug: string,
): Promise<string | null> {
  const table =
    entityType === 'app'
      ? db`public.apps`
      : entityType === 'category'
        ? db`public.categories`
        : db`public.collections`;
  const [row] = await db<{ slug: string }[]>`
    select t.slug from public.slug_history h
    join ${table} t on t.id = h.entity_id
    where h.entity_type = ${entityType} and h.old_slug = ${oldSlug}
  `;
  return row?.slug ?? null;
}

export async function listSitemapEntries(db: Db) {
  const [apps, categories, collections] = await Promise.all([
    db<{ slug: string; updatedAt: Date }[]>`
      select slug, updated_at from public.apps where status = 'published' order by published_at desc
    `,
    db<{ slug: string; updatedAt: Date }[]>`
      select slug, updated_at from public.categories order by position
    `,
    db<{ slug: string; updatedAt: Date }[]>`
      select slug, updated_at from public.collections where status = 'published' order by published_at desc
    `,
  ]);
  return { apps, categories, collections };
}
