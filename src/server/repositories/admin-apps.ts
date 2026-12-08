import 'server-only';
import type {
  CategoryRef,
  ContentStatus,
  Platform,
  PricingDetails,
  PricingModel,
  RelationType,
  ResourceType,
  SourceType,
} from '@/lib/domain';
import type { AppInput } from '@/lib/validation';
import type { Db } from '@/server/db/client';

export interface AdminAppListItem {
  id: string;
  name: string;
  slug: string;
  status: ContentStatus;
  logoUrl: string | null;
  primaryCategory: CategoryRef | null;
  updatedAt: Date;
  publishedAt: Date | null;
  lastVerifiedAt: Date | null;
  sourceCount: number;
  verifiedSourceCount: number;
}

export interface AdminAppListFilters {
  status?: ContentStatus;
  q?: string;
  view?: 'all' | 'review' | 'stale';
  staleDays: number;
  limit: number;
  offset: number;
}

export async function listAdminApps(db: Db, f: AdminAppListFilters) {
  const q = f.q?.trim() ? `%${f.q.trim().toLowerCase()}%` : null;
  const rows = await db<(AdminAppListItem & { totalCount: string })[]>`
    select a.id, a.name, a.slug, a.status, a.logo_url, a.updated_at, a.published_at, a.last_verified_at,
      (select json_build_object('id', c.id, 'name', c.name, 'slug', c.slug)
        from public.app_categories ac join public.categories c on c.id = ac.category_id
        where ac.app_id = a.id order by ac.is_primary desc limit 1) as primary_category,
      (select count(*)::int from public.app_sources s where s.app_id = a.id) as source_count,
      (select count(*)::int from public.app_sources s where s.app_id = a.id and s.verified_at is not null)
        as verified_source_count,
      count(*) over () as total_count
    from public.apps a
    where (${f.status ?? null}::public.content_status is null or a.status = ${f.status ?? null}::public.content_status)
      and (${q}::text is null or lower(a.name) like ${q} or a.slug like ${q})
      and (${f.view !== 'review'} or a.status in ('ai_generated', 'in_review', 'needs_update'))
      and (${f.view !== 'stale'} or (a.status = 'published'
        and (a.last_verified_at is null or a.last_verified_at < now() - make_interval(days => ${f.staleDays}))))
    order by a.updated_at desc
    limit ${f.limit} offset ${f.offset}
  `;
  return {
    items: rows.map(({ totalCount: _t, ...rest }) => rest as AdminAppListItem),
    total: rows[0] ? Number(rows[0].totalCount) : 0,
  };
}

export interface AppEditable extends AppInput {
  id: string;
  status: ContentStatus;
  publishedAt: Date | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  sourceMeta: Record<string, { retrievedAt: Date | null; verifiedAt: Date | null }>;
}

interface AppCoreRow {
  id: string;
  name: string;
  slug: string;
  resourceType: ResourceType;
  tagline: string;
  shortDescription: string;
  whatItDoes: string;
  problemSolved: string;
  howItHelps: string;
  targetAudience: string[];
  advantages: string[];
  limitations: string[];
  realLifeExamples: string[];
  logoUrl: string | null;
  websiteUrl: string | null;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
  pricingModel: PricingModel;
  pricingDetails: PricingDetails;
  isFeatured: boolean;
  isHiddenGem: boolean;
  lastVerifiedAt: Date | null;
  status: ContentStatus;
  publishedAt: Date | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Locks the app row for the rest of the transaction (serialises concurrent saves). */
export async function lockApp(db: Db, id: string): Promise<{ status: ContentStatus } | null> {
  const [row] = await db<{ status: ContentStatus }[]>`
    select status from public.apps where id = ${id} for update
  `;
  return row ?? null;
}

export async function getAppForEdit(db: Db, id: string): Promise<AppEditable | null> {
  const [row] = await db<AppCoreRow[]>`
    select id, name, slug, resource_type, tagline, short_description, what_it_does, problem_solved,
      how_it_helps, target_audience, advantages, limitations, real_life_examples, logo_url,
      website_url, app_store_url, play_store_url, pricing_model, pricing_details, is_featured,
      is_hidden_gem, last_verified_at, status, published_at, approved_at, created_at, updated_at
    from public.apps where id = ${id}
  `;
  if (!row) return null;

  const [categories, platforms, features, useCases, sources, relations] = await Promise.all([
    db<{ categoryId: string; isPrimary: boolean }[]>`
      select category_id, is_primary from public.app_categories where app_id = ${id}
      order by is_primary desc
    `,
    db<
      { platform: Platform }[]
    >`select p.platform::text as platform from public.app_platforms p where p.app_id = ${id} order by p.platform`,
    db<{ name: string; description: string; userBenefit: string; example: string }[]>`
      select name, description, user_benefit, example from public.app_features
      where app_id = ${id} order by position, created_at
    `,
    db<{ title: string; description: string; keywords: string[] }[]>`
      select title, description, keywords from public.app_use_cases
      where app_id = ${id} order by position, created_at
    `,
    db<
      {
        sourceName: string;
        sourceUrl: string;
        sourceType: SourceType;
        notes: string;
        retrievedAt: Date | null;
        verifiedAt: Date | null;
      }[]
    >`
      select source_name, source_url, source_type, notes, retrieved_at, verified_at
      from public.app_sources where app_id = ${id} order by created_at
    `,
    db<{ relatedAppId: string; relationType: RelationType; note: string }[]>`
      select related_app_id, relation_type, note from public.app_relations
      where app_id = ${id} order by relation_type, position
    `,
  ]);

  const primary =
    categories.find((c) => c.isPrimary)?.categoryId ?? categories[0]?.categoryId ?? null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    resourceType: row.resourceType,
    tagline: row.tagline,
    shortDescription: row.shortDescription,
    whatItDoes: row.whatItDoes,
    problemSolved: row.problemSolved,
    howItHelps: row.howItHelps,
    targetAudience: row.targetAudience,
    advantages: row.advantages,
    limitations: row.limitations,
    realLifeExamples: row.realLifeExamples,
    logoUrl: row.logoUrl,
    websiteUrl: row.websiteUrl,
    appStoreUrl: row.appStoreUrl,
    playStoreUrl: row.playStoreUrl,
    pricingModel: row.pricingModel,
    pricingDetails: {
      hasFreePlan: row.pricingDetails?.hasFreePlan ?? null,
      hasPaidPlan: row.pricingDetails?.hasPaidPlan ?? null,
      summary: row.pricingDetails?.summary ?? '',
      subscriptionInfo: row.pricingDetails?.subscriptionInfo ?? '',
      limitations: row.pricingDetails?.limitations ?? '',
      pricingUrl: row.pricingDetails?.pricingUrl ?? '',
    },
    isFeatured: row.isFeatured,
    isHiddenGem: row.isHiddenGem,
    lastVerifiedAt: row.lastVerifiedAt,
    categoryIds: categories.map((c) => c.categoryId),
    primaryCategoryId: primary,
    platforms: platforms.map((p) => p.platform),
    features,
    useCases,
    sources: sources.map((s) => ({
      sourceName: s.sourceName,
      sourceUrl: s.sourceUrl,
      sourceType: s.sourceType,
      notes: s.notes,
      verified: s.verifiedAt !== null,
    })),
    sourceMeta: Object.fromEntries(
      sources.map((s) => [s.sourceUrl, { retrievedAt: s.retrievedAt, verifiedAt: s.verifiedAt }]),
    ),
    relations,
    status: row.status,
    publishedAt: row.publishedAt,
    approvedAt: row.approvedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function coreValues(input: AppInput) {
  return {
    name: input.name,
    slug: input.slug,
    resource_type: input.resourceType,
    tagline: input.tagline,
    short_description: input.shortDescription,
    what_it_does: input.whatItDoes,
    problem_solved: input.problemSolved,
    how_it_helps: input.howItHelps,
    target_audience: input.targetAudience,
    advantages: input.advantages,
    limitations: input.limitations,
    real_life_examples: input.realLifeExamples,
    logo_url: input.logoUrl,
    website_url: input.websiteUrl,
    app_store_url: input.appStoreUrl,
    play_store_url: input.playStoreUrl,
    pricing_model: input.pricingModel,
    is_featured: input.isFeatured,
    is_hidden_gem: input.isHiddenGem,
    last_verified_at: input.lastVerifiedAt,
  };
}

export async function insertApp(
  db: Db,
  input: AppInput,
  options: { userId: string | null; status: ContentStatus },
): Promise<string> {
  const values = {
    ...coreValues(input),
    status: options.status,
    created_by: options.userId,
    updated_by: options.userId,
  };
  const [row] = await db<{ id: string }[]>`
    insert into public.apps ${db(values)}
    returning id
  `;
  await db`update public.apps set pricing_details = ${db.json(input.pricingDetails)} where id = ${row!.id}`;
  return row!.id;
}

export async function updateAppCore(db: Db, id: string, input: AppInput, userId: string | null) {
  const values = coreValues(input);
  await db`
    update public.apps set ${db(values)},
      pricing_details = ${db.json(input.pricingDetails)},
      updated_by = ${userId}
    where id = ${id}
  `;
}

export interface SourceRow {
  sourceName: string;
  sourceUrl: string;
  sourceType: SourceType;
  notes: string;
  retrievedAt: Date | null;
  verifiedAt: Date | null;
  verifiedBy: string | null;
}

export async function getSourceRows(db: Db, appId: string): Promise<SourceRow[]> {
  return db<SourceRow[]>`
    select source_name, source_url, source_type, notes, retrieved_at, verified_at, verified_by
    from public.app_sources where app_id = ${appId}
  `;
}

/** Replaces every child collection of an app with the given values. */
export async function replaceAppChildren(
  db: Db,
  appId: string,
  input: Pick<
    AppInput,
    'categoryIds' | 'primaryCategoryId' | 'platforms' | 'features' | 'useCases' | 'relations'
  > & { sources: SourceRow[] },
) {
  await db`delete from public.app_categories where app_id = ${appId}`;
  if (input.categoryIds.length) {
    const rows = input.categoryIds.map((categoryId) => ({
      app_id: appId,
      category_id: categoryId,
      is_primary: categoryId === input.primaryCategoryId,
    }));
    await db`insert into public.app_categories ${db(rows)}`;
  }

  await db`delete from public.app_platforms where app_id = ${appId}`;
  if (input.platforms.length) {
    await db`
      insert into public.app_platforms ${db(input.platforms.map((platform) => ({ app_id: appId, platform })))}
    `;
  }

  await db`delete from public.app_features where app_id = ${appId}`;
  if (input.features.length) {
    await db`
      insert into public.app_features ${db(
        input.features.map((f, position) => ({
          app_id: appId,
          name: f.name,
          description: f.description,
          user_benefit: f.userBenefit,
          example: f.example,
          position,
        })),
      )}
    `;
  }

  await db`delete from public.app_use_cases where app_id = ${appId}`;
  if (input.useCases.length) {
    await db`
      insert into public.app_use_cases ${db(
        input.useCases.map((u, position) => ({
          app_id: appId,
          title: u.title,
          description: u.description,
          keywords: u.keywords,
          position,
        })),
      )}
    `;
  }

  await db`delete from public.app_sources where app_id = ${appId}`;
  if (input.sources.length) {
    await db`
      insert into public.app_sources ${db(
        input.sources.map((s) => ({
          app_id: appId,
          source_name: s.sourceName,
          source_url: s.sourceUrl,
          source_type: s.sourceType,
          notes: s.notes,
          retrieved_at: s.retrievedAt,
          verified_at: s.verifiedAt,
          verified_by: s.verifiedBy,
        })),
      )}
    `;
  }

  await db`delete from public.app_relations where app_id = ${appId}`;
  const relations = input.relations.filter((r) => r.relatedAppId !== appId);
  if (relations.length) {
    await db`
      insert into public.app_relations ${db(
        relations.map((r, position) => ({
          app_id: appId,
          related_app_id: r.relatedAppId,
          relation_type: r.relationType,
          note: r.note,
          position,
        })),
      )}
    `;
  }
}

export async function setAppStatus(
  db: Db,
  id: string,
  status: ContentStatus,
  options: { userId: string | null; approvedBy?: string | null },
) {
  await db`
    update public.apps set
      status = ${status},
      approved_by = case when ${status} = 'approved' then ${options.approvedBy ?? null}::uuid else approved_by end,
      updated_by = ${options.userId}
    where id = ${id}
  `;
}

export async function deleteApp(db: Db, id: string): Promise<boolean> {
  const rows = await db`delete from public.apps where id = ${id} returning id`;
  return rows.length > 0;
}

export async function slugTaken(
  db: Db,
  table: 'apps' | 'categories' | 'collections',
  slug: string,
  excludeId?: string,
): Promise<boolean> {
  const [row] = await db<{ taken: boolean }[]>`
    select exists (
      select 1 from ${db('public.' + table)} t
      where t.slug = ${slug} and (${excludeId ?? null}::uuid is null or t.id <> ${excludeId ?? null}::uuid)
    ) as taken
  `;
  return Boolean(row?.taken);
}

export async function listAppOptions(db: Db) {
  return db<{ id: string; name: string; slug: string; status: ContentStatus }[]>`
    select id, name, slug, status from public.apps where status <> 'archived' order by lower(name)
  `;
}

export async function existingCategoryIds(db: Db, ids: readonly string[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await db<{ id: string }[]>`
    select id from public.categories where id = any(${ids as string[]}::uuid[])
  `;
  return rows.map((r) => r.id);
}

export async function existingAppIds(db: Db, ids: readonly string[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await db<{ id: string }[]>`
    select id from public.apps where id = any(${ids as string[]}::uuid[])
  `;
  return rows.map((r) => r.id);
}

export async function dashboardCounts(db: Db, staleDays: number) {
  const [row] = await db<
    {
      totalApps: number;
      published: number;
      drafts: number;
      aiGenerated: number;
      inReview: number;
      approved: number;
      needsUpdate: number;
      archived: number;
      stale: number;
      categories: number;
      collections: number;
      publishedCollections: number;
      newFeedback: number;
    }[]
  >`
    select
      (select count(*)::int from public.apps where status <> 'archived') as total_apps,
      (select count(*)::int from public.apps where status = 'published') as published,
      (select count(*)::int from public.apps where status = 'draft') as drafts,
      (select count(*)::int from public.apps where status = 'ai_generated') as ai_generated,
      (select count(*)::int from public.apps where status = 'in_review') as in_review,
      (select count(*)::int from public.apps where status = 'approved') as approved,
      (select count(*)::int from public.apps where status = 'needs_update') as needs_update,
      (select count(*)::int from public.apps where status = 'archived') as archived,
      (select count(*)::int from public.apps where status = 'published'
        and (last_verified_at is null or last_verified_at < now() - make_interval(days => ${staleDays}))) as stale,
      (select count(*)::int from public.categories) as categories,
      (select count(*)::int from public.collections where status <> 'archived') as collections,
      (select count(*)::int from public.collections where status = 'published') as published_collections,
      (select count(*)::int from public.feedback where status = 'new') as new_feedback
  `;
  return row!;
}
