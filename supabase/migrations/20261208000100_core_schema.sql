-- AppVoyager core schema
-- Targets Supabase Postgres (15+). Extensions live in the `extensions` schema, as on Supabase.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.content_status as enum (
  'draft',
  'ai_generated',
  'in_review',
  'approved',
  'published',
  'needs_update',
  'archived'
);

create type public.publish_status as enum ('draft', 'published', 'archived');

-- 'unknown' is the default so that nobody is forced to guess a pricing model.
create type public.pricing_model as enum (
  'free',
  'freemium',
  'free_trial',
  'paid',
  'subscription',
  'unknown'
);

create type public.platform as enum ('web', 'android', 'ios', 'windows', 'macos', 'linux');

-- Lets the catalogue grow beyond apps (PRD §20 phase 5) without a redesign.
create type public.resource_type as enum (
  'app',
  'ai_tool',
  'website',
  'browser_extension',
  'online_service'
);

create type public.admin_role as enum ('super_admin', 'editor', 'reviewer');

create type public.source_type as enum (
  'official_website',
  'official_docs',
  'pricing_page',
  'app_store',
  'play_store',
  'press',
  'other'
);

create type public.app_relation_type as enum ('alternative', 'complementary');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (char_length(description) <= 1000),
  -- Name of a lucide icon (e.g. "wallet") or an absolute URL to an uploaded icon.
  icon text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index categories_position_idx on public.categories (position, name);

create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Apps
-- ---------------------------------------------------------------------------

create table public.apps (
  id uuid primary key default gen_random_uuid(),
  resource_type public.resource_type not null default 'app',
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  tagline text not null default '' check (char_length(tagline) <= 160),
  short_description text not null default '' check (char_length(short_description) <= 400),
  what_it_does text not null default '',
  problem_solved text not null default '',
  how_it_helps text not null default '',
  target_audience text[] not null default '{}',
  advantages text[] not null default '{}',
  limitations text[] not null default '{}',
  real_life_examples text[] not null default '{}',
  logo_url text,
  website_url text,
  app_store_url text,
  play_store_url text,
  pricing_model public.pricing_model not null default 'unknown',
  -- { hasFreePlan, hasPaidPlan, summary, subscriptionInfo, limitations, pricingUrl }
  pricing_details jsonb not null default '{}'::jsonb check (jsonb_typeof(pricing_details) = 'object'),
  is_featured boolean not null default false,
  is_hidden_gem boolean not null default false,
  status public.content_status not null default 'draft',
  published_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references auth.users (id) on delete set null,
  last_verified_at timestamptz,
  search_vector tsvector,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint apps_website_url_https check (website_url is null or website_url ~* '^https?://'),
  constraint apps_app_store_url_https check (app_store_url is null or app_store_url ~* '^https?://'),
  constraint apps_play_store_url_https check (play_store_url is null or play_store_url ~* '^https?://'),
  constraint apps_logo_url_https check (logo_url is null or logo_url ~* '^https?://')
);

create index apps_status_idx on public.apps (status);
create index apps_published_at_idx on public.apps (published_at desc) where status = 'published';
create index apps_name_idx on public.apps (lower(name));
create index apps_search_vector_idx on public.apps using gin (search_vector);
create index apps_name_trgm_idx on public.apps using gin (name extensions.gin_trgm_ops);

create trigger apps_set_updated_at
before update on public.apps
for each row execute function public.set_updated_at();

create table public.app_categories (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  is_primary boolean not null default false,
  unique (app_id, category_id)
);

create index app_categories_category_idx on public.app_categories (category_id);
-- At most one primary category per app.
create unique index app_categories_one_primary_idx on public.app_categories (app_id) where is_primary;

create table public.app_features (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  user_benefit text not null default '',
  example text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index app_features_app_idx on public.app_features (app_id, position);

create table public.app_use_cases (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '',
  keywords text[] not null default '{}',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index app_use_cases_app_idx on public.app_use_cases (app_id, position);

create table public.app_platforms (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  platform public.platform not null,
  unique (app_id, platform)
);

create index app_platforms_platform_idx on public.app_platforms (platform);

create table public.app_sources (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  source_name text not null check (char_length(source_name) between 1 and 200),
  source_url text not null check (source_url ~* '^https?://'),
  source_type public.source_type not null default 'other',
  notes text not null default '',
  -- When the content was fetched (by a person or the AI pipeline).
  retrieved_at timestamptz,
  -- When an editor confirmed the source supports the published content. Null = unverified.
  verified_at timestamptz,
  verified_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (app_id, source_url)
);

create index app_sources_app_idx on public.app_sources (app_id);

create table public.app_relations (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  related_app_id uuid not null references public.apps (id) on delete cascade,
  relation_type public.app_relation_type not null default 'alternative',
  note text not null default '',
  position integer not null default 0,
  unique (app_id, related_app_id, relation_type),
  check (app_id <> related_app_id)
);

create index app_relations_related_idx on public.app_relations (related_app_id);

-- ---------------------------------------------------------------------------
-- Collections
-- ---------------------------------------------------------------------------

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  cover_image text check (cover_image is null or cover_image ~* '^https?://'),
  category_id uuid references public.categories (id) on delete set null,
  is_featured boolean not null default false,
  status public.publish_status not null default 'draft',
  published_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index collections_status_idx on public.collections (status, published_at desc);

create trigger collections_set_updated_at
before update on public.collections
for each row execute function public.set_updated_at();

create table public.collection_apps (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  app_id uuid not null references public.apps (id) on delete cascade,
  position integer not null default 0,
  editorial_note text not null default '',
  unique (collection_id, app_id)
);

create index collection_apps_collection_idx on public.collection_apps (collection_id, position);
create index collection_apps_app_idx on public.collection_apps (app_id);

-- ---------------------------------------------------------------------------
-- Slug history (old URLs keep working after a slug change: good for SEO)
-- ---------------------------------------------------------------------------

create table public.slug_history (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('app', 'category', 'collection')),
  entity_id uuid not null,
  old_slug text not null,
  created_at timestamptz not null default now(),
  unique (entity_type, old_slug)
);

create or replace function public.record_slug_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slug is distinct from old.slug then
    insert into public.slug_history (entity_type, entity_id, old_slug)
    values (tg_argv[0], old.id, old.slug)
    on conflict (entity_type, old_slug)
      do update set entity_id = excluded.entity_id, created_at = now();
    -- A slug that is live again must not redirect elsewhere.
    delete from public.slug_history where entity_type = tg_argv[0] and old_slug = new.slug;
  end if;
  return new;
end;
$$;

create trigger apps_slug_history after update of slug on public.apps
for each row execute function public.record_slug_change('app');
create trigger categories_slug_history after update of slug on public.categories
for each row execute function public.record_slug_change('category');
create trigger collections_slug_history after update of slug on public.collections
for each row execute function public.record_slug_change('collection');

-- ---------------------------------------------------------------------------
-- Users, roles, bookmarks
-- ---------------------------------------------------------------------------

-- Identity (and passwords) live in Supabase Auth. This table holds only what the app needs.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create table public.saved_apps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  app_id uuid not null references public.apps (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, app_id)
);

create index saved_apps_user_idx on public.saved_apps (user_id, created_at desc);

create table public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role public.admin_role not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Editorial history and AI jobs
-- ---------------------------------------------------------------------------

create table public.content_revisions (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  content_snapshot jsonb not null,
  editor_id uuid references auth.users (id) on delete set null,
  revision_number integer not null,
  change_summary text not null default '',
  created_at timestamptz not null default now(),
  unique (app_id, revision_number)
);

create index content_revisions_app_idx on public.content_revisions (app_id, revision_number desc);
create index content_revisions_created_idx on public.content_revisions (created_at desc);

create table public.ai_generation_jobs (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  requested_by uuid references auth.users (id) on delete set null,
  provider text not null,
  model text not null,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  -- Sources used: [{ url, retrievedAt, ok, chars, error }]
  sources jsonb not null default '[]'::jsonb,
  output jsonb,
  warnings text[] not null default '{}',
  missing_fields text[] not null default '{}',
  error text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index ai_generation_jobs_app_idx on public.ai_generation_jobs (app_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Feedback, analytics, rate limiting
-- ---------------------------------------------------------------------------

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  anonymous_id text,
  app_id uuid references public.apps (id) on delete set null,
  kind text not null check (kind in ('incorrect_info', 'suggest_app', 'general')),
  message text not null check (char_length(message) between 3 and 2000),
  email text check (email is null or char_length(email) <= 254),
  page_url text check (page_url is null or char_length(page_url) <= 500),
  status text not null default 'new' check (status in ('new', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

create index feedback_status_idx on public.feedback (status, created_at desc);

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null check (event_name ~ '^[a-z_]{3,64}$'),
  user_id uuid references auth.users (id) on delete set null,
  anonymous_id text check (anonymous_id is null or char_length(anonymous_id) <= 64),
  -- Denormalised for fast "trending" and "most viewed" queries.
  app_id uuid references public.apps (id) on delete set null,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index analytics_events_name_created_idx on public.analytics_events (event_name, created_at desc);
create index analytics_events_app_created_idx on public.analytics_events (app_id, created_at desc)
  where app_id is not null;

create table public.rate_limit_hits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);
