-- Profiles, role helpers, Row Level Security and server-only helpers.
--
-- The Next.js server talks to Postgres through a privileged connection (DATABASE_URL)
-- and enforces roles in its service layer. RLS below is defence in depth: anyone holding
-- the public anon key can only read published content and their own bookmarks.

-- ---------------------------------------------------------------------------
-- New users get a profile row
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, nullif(left(new.raw_user_meta_data ->> 'display_name', 80), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Role helpers (security definer so policies can read admin_roles)
-- ---------------------------------------------------------------------------

create or replace function public.current_admin_role()
returns public.admin_role
language sql
stable
security definer
set search_path = ''
as $$
  select r.role from public.admin_roles r where r.user_id = (select auth.uid());
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_roles r where r.user_id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.apps enable row level security;
alter table public.app_categories enable row level security;
alter table public.app_features enable row level security;
alter table public.app_use_cases enable row level security;
alter table public.app_platforms enable row level security;
alter table public.app_sources enable row level security;
alter table public.app_relations enable row level security;
alter table public.collections enable row level security;
alter table public.collection_apps enable row level security;
alter table public.slug_history enable row level security;
alter table public.profiles enable row level security;
alter table public.saved_apps enable row level security;
alter table public.admin_roles enable row level security;
alter table public.content_revisions enable row level security;
alter table public.ai_generation_jobs enable row level security;
alter table public.feedback enable row level security;
alter table public.analytics_events enable row level security;
alter table public.rate_limit_hits enable row level security;
alter table public.search_synonym_groups enable row level security;

-- ---------------------------------------------------------------------------
-- Public catalogue: readable when published
-- ---------------------------------------------------------------------------

create policy "Categories are public" on public.categories
  for select to anon, authenticated using (true);

create policy "Published apps are public" on public.apps
  for select to anon, authenticated using (status = 'published');

create policy "Children of published apps are public" on public.app_categories
  for select to anon, authenticated
  using (exists (select 1 from public.apps a where a.id = app_id and a.status = 'published'));

create policy "Children of published apps are public" on public.app_features
  for select to anon, authenticated
  using (exists (select 1 from public.apps a where a.id = app_id and a.status = 'published'));

create policy "Children of published apps are public" on public.app_use_cases
  for select to anon, authenticated
  using (exists (select 1 from public.apps a where a.id = app_id and a.status = 'published'));

create policy "Children of published apps are public" on public.app_platforms
  for select to anon, authenticated
  using (exists (select 1 from public.apps a where a.id = app_id and a.status = 'published'));

create policy "Children of published apps are public" on public.app_sources
  for select to anon, authenticated
  using (exists (select 1 from public.apps a where a.id = app_id and a.status = 'published'));

create policy "Relations between published apps are public" on public.app_relations
  for select to anon, authenticated
  using (
    exists (select 1 from public.apps a where a.id = app_id and a.status = 'published')
    and exists (select 1 from public.apps a where a.id = related_app_id and a.status = 'published')
  );

create policy "Published collections are public" on public.collections
  for select to anon, authenticated using (status = 'published');

create policy "Published collection entries are public" on public.collection_apps
  for select to anon, authenticated
  using (
    exists (select 1 from public.collections c where c.id = collection_id and c.status = 'published')
    and exists (select 1 from public.apps a where a.id = app_id and a.status = 'published')
  );

create policy "Slug history is public" on public.slug_history
  for select to anon, authenticated using (true);

create policy "Synonyms are public" on public.search_synonym_groups
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Staff: full access to editorial tables (roles are refined in the service layer)
-- ---------------------------------------------------------------------------

create policy "Staff manage categories" on public.categories
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage apps" on public.apps
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage app categories" on public.app_categories
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage app features" on public.app_features
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage app use cases" on public.app_use_cases
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage app platforms" on public.app_platforms
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage app sources" on public.app_sources
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage app relations" on public.app_relations
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage collections" on public.collections
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage collection apps" on public.collection_apps
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff read revisions" on public.content_revisions
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read AI jobs" on public.ai_generation_jobs
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read feedback" on public.feedback
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read analytics" on public.analytics_events
  for select to authenticated using ((select public.is_staff()));

-- ---------------------------------------------------------------------------
-- Users: their own profile, role and bookmarks
-- ---------------------------------------------------------------------------

create policy "Users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Users update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Users read own role" on public.admin_roles
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Users read own saved apps" on public.saved_apps
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users save published apps" on public.saved_apps
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.apps a where a.id = app_id and a.status = 'published')
  );
create policy "Users remove own saved apps" on public.saved_apps
  for delete to authenticated using (user_id = (select auth.uid()));

-- feedback, analytics_events, rate_limit_hits: no client write policies. The server
-- validates, rate-limits and inserts them.

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window, shared across serverless instances)
-- ---------------------------------------------------------------------------

create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / greatest(p_window_seconds, 1)) * greatest(p_window_seconds, 1));
  v_hits integer;
begin
  insert into public.rate_limit_hits as r (key, window_start, hits)
  values (left(p_key, 200), v_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  -- Opportunistic clean-up keeps the table tiny without a cron job.
  if random() < 0.02 then
    delete from public.rate_limit_hits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_max;
end;
$$;

revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
