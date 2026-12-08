import type {
  AdminRole,
  ContentStatus,
  Platform,
  PricingModel,
  ResourceType,
  SourceType,
} from './domain';

export const SITE = {
  name: 'AppVoyager',
  tagline: 'Discover apps. Unlock possibilities.',
  description:
    'Discover useful apps, understand what they do, and find digital tools that make everyday life easier.',
  defaultUrl: 'https://appvoyager.in',
  locale: 'en',
} as const;

export const PRICING_LABELS: Record<PricingModel, string> = {
  free: 'Free',
  freemium: 'Free + paid plans',
  free_trial: 'Free trial',
  paid: 'Paid',
  subscription: 'Subscription',
  unknown: 'Pricing not verified',
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  web: 'Web',
  android: 'Android',
  ios: 'iOS',
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
};

export const STATUS_LABELS: Record<ContentStatus, string> = {
  draft: 'Draft',
  ai_generated: 'AI generated',
  in_review: 'In review',
  approved: 'Approved',
  published: 'Published',
  needs_update: 'Needs update',
  archived: 'Archived',
};

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super admin',
  editor: 'Editor',
  reviewer: 'Reviewer',
};

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  official_website: 'Official website',
  official_docs: 'Official documentation',
  pricing_page: 'Official pricing page',
  app_store: 'App Store listing',
  play_store: 'Google Play listing',
  press: 'Press / news',
  other: 'Other reference',
};

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  app: 'App',
  ai_tool: 'AI tool',
  website: 'Website',
  browser_extension: 'Browser extension',
  online_service: 'Online service',
};

/** Suggested audiences in the editor. Editors can type others. */
export const AUDIENCE_SUGGESTIONS = [
  'Students',
  'Working professionals',
  'Travellers',
  'Business owners',
  'Freelancers',
  'Families',
  'Creators',
  'Everyday users',
] as const;

/**
 * Editorial starter prompts shown on the homepage and empty states.
 * These are example problems, not claims about any app.
 */
export const POPULAR_SEARCHES = [
  'Split expenses with friends',
  'Track my monthly expenses',
  'Learn English',
  'Scan documents with my phone',
  'Organise my daily tasks',
  'Edit videos without professional software',
  'Find cheap flights',
  'Monitor my screen time',
  'Manage passwords securely',
] as const;

/** How old a verification can get before the admin flags it as stale. */
export const VERIFICATION_STALE_DAYS = 180;

export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 60;

/** Name of the browser storage key / cookie holding the anonymous analytics id. */
export const ANON_ID_KEY = 'av_anon_id';
export const LOCAL_SAVED_APPS_KEY = 'av_saved_apps';
