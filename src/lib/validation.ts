import { z } from 'zod';
import {
  ADMIN_ROLES,
  CONTENT_STATUSES,
  PLATFORMS,
  PRICING_MODELS,
  RELATION_TYPES,
  RESOURCE_TYPES,
  SEARCH_SORTS,
  SOURCE_TYPES,
  type Platform,
  type PricingModel,
} from './domain';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './constants';
import { isValidSlug, uniqueStrings } from './utils';

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export const idSchema = z.guid({ message: 'Invalid id' });

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine(isHttpUrl, { message: 'Must be a full http(s) URL' });

/** Optional URL: empty string becomes null. */
export const optionalHttpUrl = z
  .string()
  .trim()
  .max(2000)
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || isHttpUrl(v), { message: 'Must be a full http(s) URL' });

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Slug is required')
  .max(80)
  .refine(isValidSlug, { message: 'Use lowercase letters, numbers and single hyphens' });

const text = (max: number) => z.string().trim().max(max);

const stringList = (maxItems: number, maxLength: number) =>
  z
    .array(z.string().trim().max(maxLength))
    .max(maxItems)
    .transform((items) => uniqueStrings(items));

const isoDateOrNull = z
  .union([z.string().trim(), z.date(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined || v === null || v === '') return null;
    const date = v instanceof Date ? v : new Date(v);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Invalid date' });
      return z.NEVER;
    }
    if (date.getTime() > Date.now() + 86_400_000) {
      ctx.addIssue({ code: 'custom', message: 'Date cannot be in the future' });
      return z.NEVER;
    }
    return date;
  });

// ---------------------------------------------------------------------------
// App editor input
// ---------------------------------------------------------------------------

export const pricingDetailsSchema = z
  .object({
    hasFreePlan: z.boolean().nullable().optional(),
    hasPaidPlan: z.boolean().nullable().optional(),
    summary: text(500).optional(),
    subscriptionInfo: text(1000).optional(),
    limitations: text(1000).optional(),
    pricingUrl: optionalHttpUrl,
  })
  .transform((p) => ({
    hasFreePlan: p.hasFreePlan ?? null,
    hasPaidPlan: p.hasPaidPlan ?? null,
    summary: p.summary ?? '',
    subscriptionInfo: p.subscriptionInfo ?? '',
    limitations: p.limitations ?? '',
    pricingUrl: p.pricingUrl ?? '',
  }));

export const featureInputSchema = z.object({
  name: text(120).min(1, 'Feature name is required'),
  description: text(1000).default(''),
  userBenefit: text(1000).default(''),
  example: text(1000).default(''),
});

export const useCaseInputSchema = z.object({
  title: text(160).min(1, 'Use case title is required'),
  description: text(1000).default(''),
  keywords: stringList(20, 60).default([]),
});

export const sourceInputSchema = z.object({
  sourceName: text(200).min(1, 'Source name is required'),
  sourceUrl: httpUrl,
  sourceType: z.enum(SOURCE_TYPES).default('other'),
  notes: text(1000).default(''),
  verified: z.boolean().default(false),
});

export const relationInputSchema = z.object({
  relatedAppId: idSchema,
  relationType: z.enum(RELATION_TYPES).default('alternative'),
  note: text(500).default(''),
});

export const appInputSchema = z
  .object({
    name: text(120).min(1, 'Name is required'),
    slug: slugSchema,
    resourceType: z.enum(RESOURCE_TYPES).default('app'),
    tagline: text(160).default(''),
    shortDescription: text(400).default(''),
    whatItDoes: text(5000).default(''),
    problemSolved: text(5000).default(''),
    howItHelps: text(5000).default(''),
    targetAudience: stringList(12, 60).default([]),
    advantages: stringList(15, 500).default([]),
    limitations: stringList(15, 500).default([]),
    realLifeExamples: stringList(8, 800).default([]),
    logoUrl: optionalHttpUrl,
    websiteUrl: optionalHttpUrl,
    appStoreUrl: optionalHttpUrl,
    playStoreUrl: optionalHttpUrl,
    pricingModel: z.enum(PRICING_MODELS).default('unknown'),
    pricingDetails: pricingDetailsSchema.default({
      hasFreePlan: null,
      hasPaidPlan: null,
      summary: '',
      subscriptionInfo: '',
      limitations: '',
      pricingUrl: '',
    }),
    isFeatured: z.boolean().default(false),
    isHiddenGem: z.boolean().default(false),
    lastVerifiedAt: isoDateOrNull,
    categoryIds: z.array(idSchema).max(5).default([]),
    primaryCategoryId: idSchema
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    platforms: z.array(z.enum(PLATFORMS)).max(PLATFORMS.length).default([]),
    features: z.array(featureInputSchema).max(20).default([]),
    useCases: z.array(useCaseInputSchema).max(20).default([]),
    sources: z.array(sourceInputSchema).max(30).default([]),
    relations: z.array(relationInputSchema).max(20).default([]),
  })
  .transform((input) => {
    const categoryIds = [...new Set(input.categoryIds)];
    const primaryCategoryId =
      input.primaryCategoryId && categoryIds.includes(input.primaryCategoryId)
        ? input.primaryCategoryId
        : (categoryIds[0] ?? null);
    const seenUrls = new Set<string>();
    const sources = input.sources.filter((s) => {
      const key = s.sourceUrl.toLowerCase();
      if (seenUrls.has(key)) return false;
      seenUrls.add(key);
      return true;
    });
    const seenRelations = new Set<string>();
    const relations = input.relations.filter((r) => {
      const key = `${r.relatedAppId}:${r.relationType}`;
      if (seenRelations.has(key)) return false;
      seenRelations.add(key);
      return true;
    });
    return {
      ...input,
      categoryIds,
      primaryCategoryId,
      platforms: [...new Set(input.platforms)],
      sources,
      relations,
    };
  });

export type AppInput = z.output<typeof appInputSchema>;
export type AppInputRaw = z.input<typeof appInputSchema>;

// ---------------------------------------------------------------------------
// Categories and collections
// ---------------------------------------------------------------------------

export const categoryInputSchema = z.object({
  name: text(80).min(2, 'Name is required'),
  slug: slugSchema,
  description: text(1000).default(''),
  icon: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null)
    .refine((v) => v === null || /^[a-z0-9-]{2,40}$/.test(v) || isHttpUrl(v), {
      message: 'Use a Lucide icon name (e.g. "wallet") or an image URL',
    }),
  position: z.coerce.number().int().min(0).max(10_000).default(0),
});
export type CategoryInput = z.output<typeof categoryInputSchema>;

export const collectionEntryInputSchema = z.object({
  appId: idSchema,
  editorialNote: text(1000).default(''),
});

export const collectionInputSchema = z.object({
  title: text(160).min(2, 'Title is required'),
  slug: slugSchema,
  description: text(2000).default(''),
  coverImage: optionalHttpUrl,
  categoryId: idSchema
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  isFeatured: z.boolean().default(false),
  entries: z
    .array(collectionEntryInputSchema)
    .max(100)
    .default([])
    .transform((entries) => {
      const seen = new Set<string>();
      return entries.filter((e) => (seen.has(e.appId) ? false : (seen.add(e.appId), true)));
    }),
});
export type CollectionInput = z.output<typeof collectionInputSchema>;

// ---------------------------------------------------------------------------
// Public inputs
// ---------------------------------------------------------------------------

function csvOrArray<T extends string>(allowed: readonly T[]) {
  return z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) => {
      if (!value) return [] as T[];
      const parts = (Array.isArray(value) ? value : value.split(','))
        .map((v) => v.trim())
        .filter(Boolean);
      return [...new Set(parts.filter((p): p is T => (allowed as readonly string[]).includes(p)))];
    });
}

export const searchParamsSchema = z.object({
  q: z
    .string()
    .optional()
    .transform((v) => (v ?? '').replace(/\s+/g, ' ').trim().slice(0, 200)),
  category: z
    .string()
    .optional()
    .transform((v) => (v && isValidSlug(v) ? v : null)),
  pricing: csvOrArray<PricingModel>(PRICING_MODELS),
  platform: csvOrArray<Platform>(PLATFORMS),
  sort: z
    .enum(SEARCH_SORTS)
    .optional()
    .catch(undefined)
    .transform((v) => v ?? 'relevance'),
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .catch(undefined)
    .transform((v) => v ?? 1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .optional()
    .catch(undefined)
    .transform((v) => v ?? DEFAULT_PAGE_SIZE),
});
export type SearchParamsInput = z.output<typeof searchParamsSchema>;

/** Next.js searchParams -> plain record suitable for searchParamsSchema. */
export function normalizeSearchParams(
  params: Record<string, string | string[] | undefined> | URLSearchParams,
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  if (params instanceof URLSearchParams) {
    for (const key of new Set(params.keys())) {
      const all = params.getAll(key);
      out[key] = all.length > 1 ? all : (all[0] ?? '');
    }
    return out;
  }
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

export const feedbackInputSchema = z.object({
  kind: z.enum(['incorrect_info', 'suggest_app', 'general']),
  message: text(2000).min(3, 'Please add a few words'),
  email: z
    .string()
    .trim()
    .max(254)
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || z.email().safeParse(v).success, { message: 'Invalid email' }),
  pageUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : null)),
  appId: idSchema
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  // Honeypot: real users never fill this in. Accepted here so the route can drop the
  // submission silently instead of telling bots which field gave them away.
  website: z.string().max(500).optional(),
});

export const saveAppInputSchema = z.object({ appId: idSchema });
export const mergeSavedAppsSchema = z.object({ appIds: z.array(idSchema).max(500) });

export const ANALYTICS_EVENTS = [
  'homepage_viewed',
  'search_performed',
  'search_result_clicked',
  'category_viewed',
  'app_viewed',
  'app_saved',
  'app_unsaved',
  'official_link_clicked',
  'collection_viewed',
  'feedback_submitted',
] as const;
export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export const analyticsEventSchema = z.object({
  event: z.enum(ANALYTICS_EVENTS),
  anonymousId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{8,64}$/)
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  appId: idSchema
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  properties: z
    .record(z.string().max(40), z.union([z.string().max(300), z.number(), z.boolean(), z.null()]))
    .optional()
    .default({})
    .refine((p) => Object.keys(p).length <= 15, { message: 'Too many properties' }),
});

// ---------------------------------------------------------------------------
// Admin misc
// ---------------------------------------------------------------------------

export const statusSchema = z.enum(CONTENT_STATUSES);
export const roleSchema = z.enum(ADMIN_ROLES);

export const adminAppListSchema = z.object({
  status: z.enum(CONTENT_STATUSES).optional().catch(undefined),
  q: z
    .string()
    .optional()
    .transform((v) => (v ?? '').trim().slice(0, 100)),
  view: z
    .enum(['all', 'review', 'stale'])
    .optional()
    .catch(undefined)
    .transform((v) => v ?? 'all'),
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .catch(undefined)
    .transform((v) => v ?? 1),
});

/** Flattens zod issues into { field: message } for forms and API errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
