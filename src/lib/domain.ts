// Domain vocabulary shared by the UI, API, services and database layer.
// Values mirror the Postgres enums in supabase/migrations.

export const CONTENT_STATUSES = [
  'draft',
  'ai_generated',
  'in_review',
  'approved',
  'published',
  'needs_update',
  'archived',
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const PUBLISH_STATUSES = ['draft', 'published', 'archived'] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

export const PRICING_MODELS = [
  'free',
  'freemium',
  'free_trial',
  'paid',
  'subscription',
  'unknown',
] as const;
export type PricingModel = (typeof PRICING_MODELS)[number];

export const PLATFORMS = ['web', 'android', 'ios', 'windows', 'macos', 'linux'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const RESOURCE_TYPES = [
  'app',
  'ai_tool',
  'website',
  'browser_extension',
  'online_service',
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const ADMIN_ROLES = ['super_admin', 'editor', 'reviewer'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const SOURCE_TYPES = [
  'official_website',
  'official_docs',
  'pricing_page',
  'app_store',
  'play_store',
  'press',
  'other',
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const RELATION_TYPES = ['alternative', 'complementary'] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

export const SEARCH_SORTS = ['relevance', 'recent', 'name'] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

export interface PricingDetails {
  hasFreePlan?: boolean | null;
  hasPaidPlan?: boolean | null;
  summary?: string;
  subscriptionInfo?: string;
  limitations?: string;
  pricingUrl?: string;
}

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface Category extends CategoryRef {
  description: string;
  icon: string | null;
  position: number;
  appCount: number;
}

export interface AppCard {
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

export interface AppFeature {
  id?: string;
  name: string;
  description: string;
  userBenefit: string;
  example: string;
}

export interface AppUseCase {
  id?: string;
  title: string;
  description: string;
  keywords: string[];
}

export interface AppSource {
  id?: string;
  sourceName: string;
  sourceUrl: string;
  sourceType: SourceType;
  notes: string;
  retrievedAt: Date | null;
  verifiedAt: Date | null;
}

export interface AppRelation {
  app: AppCard;
  relationType: RelationType;
  note: string;
}

export interface AppDetail extends AppCard {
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
  categories: CategoryRef[];
  features: AppFeature[];
  useCases: AppUseCase[];
  sources: AppSource[];
  alternatives: AppRelation[];
  complementary: AppRelation[];
  isFeatured: boolean;
  isHiddenGem: boolean;
  status: ContentStatus;
  publishedAt: Date | null;
  lastVerifiedAt: Date | null;
  updatedAt: Date;
}

export interface CollectionSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  category: CategoryRef | null;
  appCount: number;
  publishedAt: Date | null;
  previewApps: Pick<AppCard, 'name' | 'slug' | 'logoUrl'>[];
}

export interface CollectionEntry {
  app: AppCard;
  editorialNote: string;
  position: number;
}

export interface CollectionDetail extends CollectionSummary {
  entries: CollectionEntry[];
  status: PublishStatus;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SearchFilters {
  query?: string;
  category?: string;
  pricing?: PricingModel[];
  platforms?: Platform[];
  sort?: SearchSort;
  page?: number;
  pageSize?: number;
}

export interface SearchSuggestion {
  kind: 'app' | 'category' | 'use_case';
  label: string;
  slug: string;
}
