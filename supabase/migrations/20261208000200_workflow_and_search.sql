-- Editorial workflow guards and full-text search.

-- ---------------------------------------------------------------------------
-- Status workflow
-- Mirrors src/lib/workflow.ts. A test checks both agree on every pair of statuses.
-- ---------------------------------------------------------------------------

create or replace function public.is_valid_status_transition(
  from_status public.content_status,
  to_status public.content_status
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select from_status = to_status
    or (from_status::text, to_status::text) in (
      ('draft', 'ai_generated'), ('draft', 'in_review'), ('draft', 'archived'),
      ('ai_generated', 'draft'), ('ai_generated', 'in_review'), ('ai_generated', 'archived'),
      ('in_review', 'approved'), ('in_review', 'draft'), ('in_review', 'archived'),
      ('approved', 'published'), ('approved', 'in_review'), ('approved', 'draft'), ('approved', 'archived'),
      ('published', 'approved'), ('published', 'needs_update'), ('published', 'archived'),
      ('needs_update', 'draft'), ('needs_update', 'ai_generated'), ('needs_update', 'in_review'),
      ('needs_update', 'archived'),
      ('archived', 'draft')
    );
$$;

-- The database is the final line of defence: nothing (UI, API, AI pipeline or a stray
-- SQL client) can publish an app that skipped human approval or has no verified source.
create or replace function public.guard_app_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status in ('approved', 'published') then
      raise exception 'A new app must start as draft, ai_generated or in_review (got %)', new.status
        using errcode = 'check_violation';
    end if;
  elsif new.status is distinct from old.status then
    if not public.is_valid_status_transition(old.status, new.status) then
      raise exception 'Invalid status transition: % -> %', old.status, new.status
        using errcode = 'check_violation';
    end if;
  end if;

  if new.status = 'approved' and old.status not in ('approved', 'published') then
    new.approved_at := now();
  end if;

  -- Sending an app back (draft, review, needs update...) invalidates its approval.
  if new.status not in ('approved', 'published') then
    new.approved_at := null;
    new.approved_by := null;
  end if;

  if new.status = 'published' and old.status <> 'published' then
    if new.approved_at is null then
      raise exception 'App must be approved before it is published' using errcode = 'check_violation';
    end if;
    if new.website_url is null then
      raise exception 'A published app needs an official website URL' using errcode = 'check_violation';
    end if;
    if new.last_verified_at is null then
      raise exception 'A published app needs a last verified date' using errcode = 'check_violation';
    end if;
    if not exists (
      select 1 from public.app_sources s where s.app_id = new.id and s.verified_at is not null
    ) then
      raise exception 'A published app needs at least one verified source' using errcode = 'check_violation';
    end if;
    new.published_at := coalesce(old.published_at, now());
  end if;

  return new;
end;
$$;

create trigger apps_guard_status
before insert or update on public.apps
for each row execute function public.guard_app_status();

-- ---------------------------------------------------------------------------
-- Search document
-- Weights: A = name, tagline, use cases (the problems people type);
--          B = descriptions, problem solved, category names, feature names;
--          C = longer explanations, audience, feature details; D = advantages, examples.
-- ---------------------------------------------------------------------------

create or replace function public.build_app_search_vector(p_app public.apps)
returns tsvector
language sql
stable
set search_path = ''
as $$
  select
    setweight(to_tsvector('english'::regconfig,
      coalesce(p_app.name, '') || ' ' || coalesce(p_app.tagline, '')), 'A')
    || setweight(to_tsvector('english'::regconfig, coalesce((
      select string_agg(uc.title || ' ' || array_to_string(uc.keywords, ' '), ' ')
      from public.app_use_cases uc where uc.app_id = p_app.id), '')), 'A')
    || setweight(to_tsvector('english'::regconfig,
      coalesce(p_app.short_description, '') || ' ' || coalesce(p_app.problem_solved, '')), 'B')
    || setweight(to_tsvector('english'::regconfig, coalesce((
      select string_agg(c.name, ' ')
      from public.app_categories ac join public.categories c on c.id = ac.category_id
      where ac.app_id = p_app.id), '')), 'B')
    || setweight(to_tsvector('english'::regconfig, coalesce((
      select string_agg(f.name, ' ') from public.app_features f where f.app_id = p_app.id), '')), 'B')
    || setweight(to_tsvector('english'::regconfig,
      coalesce(p_app.what_it_does, '') || ' ' || coalesce(p_app.how_it_helps, '') || ' '
      || array_to_string(p_app.target_audience, ' ')), 'C')
    || setweight(to_tsvector('english'::regconfig,
      coalesce((select string_agg(f.description || ' ' || f.user_benefit, ' ')
        from public.app_features f where f.app_id = p_app.id), '') || ' '
      || coalesce((select string_agg(uc.description, ' ')
        from public.app_use_cases uc where uc.app_id = p_app.id), '')), 'C')
    || setweight(to_tsvector('english'::regconfig,
      array_to_string(p_app.advantages, ' ') || ' ' || array_to_string(p_app.real_life_examples, ' ')), 'D');
$$;

create or replace function public.apps_refresh_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector := public.build_app_search_vector(new);
  return new;
end;
$$;

create trigger apps_search_vector
before insert or update on public.apps
for each row execute function public.apps_refresh_search_vector();

-- Child rows feed the search document, so a change to them re-saves the parent row
-- (which also bumps updated_at, keeping caches honest).
create or replace function public.touch_parent_app()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_app_id uuid;
begin
  if tg_op = 'DELETE' then
    v_app_id := old.app_id;
  else
    v_app_id := new.app_id;
  end if;
  update public.apps set updated_at = now() where id = v_app_id;
  if tg_op = 'UPDATE' and old.app_id is distinct from new.app_id then
    update public.apps set updated_at = now() where id = old.app_id;
  end if;
  return null;
end;
$$;

create trigger app_features_touch_app after insert or update or delete on public.app_features
for each row execute function public.touch_parent_app();
create trigger app_use_cases_touch_app after insert or update or delete on public.app_use_cases
for each row execute function public.touch_parent_app();
create trigger app_categories_touch_app after insert or update or delete on public.app_categories
for each row execute function public.touch_parent_app();

create or replace function public.touch_apps_in_category()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is distinct from old.name then
    update public.apps a set updated_at = now()
    from public.app_categories ac
    where ac.app_id = a.id and ac.category_id = new.id;
  end if;
  return null;
end;
$$;

create trigger categories_touch_apps after update on public.categories
for each row execute function public.touch_apps_in_category();

-- ---------------------------------------------------------------------------
-- Synonyms: groups of interchangeable words ("split", "share", "divide").
-- ---------------------------------------------------------------------------

create table public.search_synonym_groups (
  id uuid primary key default gen_random_uuid(),
  terms text[] not null check (cardinality(terms) between 2 and 20),
  lexemes text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index search_synonym_groups_lexemes_idx on public.search_synonym_groups using gin (lexemes);

create or replace function public.synonym_group_lexemes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.lexemes := tsvector_to_array(to_tsvector('english'::regconfig, array_to_string(new.terms, ' ')));
  return new;
end;
$$;

create trigger search_synonym_groups_lexemes
before insert or update on public.search_synonym_groups
for each row execute function public.synonym_group_lexemes();

-- One lexeme -> tsquery. Prefix-matches longer stems so "expens" also finds "expensive".
create or replace function public.lexeme_tsquery(p_lexeme text)
returns tsquery
language sql
immutable
strict
set search_path = ''
as $$
  select (quote_literal(p_lexeme) || case when char_length(p_lexeme) >= 4 then ':*' else '' end)::tsquery;
$$;

-- Words that carry intent but not meaning ("I want an app to...").
create or replace function public.search_noise_lexemes()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select tsvector_to_array(to_tsvector('english'::regconfig,
    'want wanna need needs help helps app apps application applications find finding look looking '
    || 'best good better great way ways tool tools something thing things like recommend '
    || 'recommendation suggest try trying get getting let lets use using easy easily simple '
    || 'simply please also really someone somebody anything stuff free'));
$$;

-- Turns a natural-language query into groups of alternatives, one group per meaningful word.
create or replace function public.search_query_groups(p_query text)
returns tsquery[]
language plpgsql
stable
set search_path = ''
as $$
declare
  v_noise text[] := public.search_noise_lexemes();
  v_lexemes text[];
  v_lex text;
  v_group tsquery;
  v_syn text;
  v_groups tsquery[] := '{}';
begin
  select array_agg(l)
    into v_lexemes
  from unnest(tsvector_to_array(to_tsvector('english'::regconfig, left(coalesce(p_query, ''), 200)))) as l
  where not (l = any (v_noise));

  if v_lexemes is null then
    return v_groups;
  end if;

  foreach v_lex in array v_lexemes[1:12] loop
    v_group := public.lexeme_tsquery(v_lex);
    for v_syn in
      select distinct s
      from public.search_synonym_groups g, unnest(g.lexemes) as s
      where g.lexemes @> array[v_lex] and s <> v_lex
    loop
      v_group := v_group || public.lexeme_tsquery(v_syn);
    end loop;
    v_groups := v_groups || v_group;
  end loop;

  return v_groups;
end;
$$;

-- Main search entry point. Returns ranked app ids for published apps only.
create or replace function public.search_apps(
  p_query text default null,
  p_category_slug text default null,
  p_pricing public.pricing_model[] default null,
  p_platforms public.platform[] default null,
  p_sort text default 'relevance',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  app_id uuid,
  score double precision,
  matched_terms integer,
  total_terms integer,
  total_count bigint
)
language plpgsql
stable
set search_path = public, extensions, pg_temp
as $$
#variable_conflict use_column
declare
  v_query text := lower(left(trim(coalesce(p_query, '')), 200));
  v_groups tsquery[];
  v_any tsquery;
  v_total integer;
  v_g tsquery;
begin
  p_limit := least(greatest(coalesce(p_limit, 20), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);

  v_groups := public.search_query_groups(v_query);
  v_total := coalesce(cardinality(v_groups), 0);
  foreach v_g in array v_groups loop
    v_any := case when v_any is null then v_g else v_any || v_g end;
  end loop;

  return query
  with filtered as (
    select a.id, a.name, a.published_at, a.search_vector, a.last_verified_at, a.is_featured
    from public.apps a
    where a.status = 'published'
      and (p_category_slug is null or exists (
        select 1 from public.app_categories ac
        join public.categories c on c.id = ac.category_id
        where ac.app_id = a.id and c.slug = p_category_slug))
      and (p_pricing is null or cardinality(p_pricing) = 0 or a.pricing_model = any (p_pricing))
      and (p_platforms is null or cardinality(p_platforms) = 0 or exists (
        select 1 from public.app_platforms ap
        where ap.app_id = a.id and ap.platform = any (p_platforms)))
  ),
  views as (
    select e.app_id, count(*) as n
    from public.analytics_events e
    where e.event_name = 'app_viewed'
      and e.created_at > now() - interval '30 days'
      and e.app_id in (select f.id from filtered f)
    group by e.app_id
  ),
  scored as (
    select
      f.id,
      f.name,
      f.published_at,
      f.is_featured,
      coalesce(v.n, 0) as views,
      (select count(*) from unnest(v_groups) as g where f.search_vector @@ g)::integer as matched,
      case when v_any is null then 0 else ts_rank_cd(f.search_vector, v_any, 32) end as rank,
      case when v_query = '' then 0
        else greatest(similarity(lower(f.name), v_query), word_similarity(lower(f.name), v_query))
      end as name_sim,
      (f.last_verified_at is not null) as verified
    from filtered f
    left join views v on v.app_id = f.id
  ),
  matched as (
    select s.*,
      (
        case when v_total = 0 then 0 else (s.matched::double precision / v_total) * 2 end
        + s.rank
        + case
            when v_query <> '' and lower(s.name) = v_query then 3
            when s.name_sim >= 0.5 then s.name_sim * 1.5
            else 0
          end
        + case when s.verified then 0.05 else 0 end
        + least(ln(1 + s.views) / 50, 0.1)
      ) as total_score
    from scored s
    where v_query = '' or s.matched > 0 or s.name_sim >= 0.5
  ),
  cut as (
    select m.*,
      max(m.total_score) over () as best,
      max(m.matched) over () as best_matched
    from matched m
  )
  select
    c.id as app_id,
    c.total_score as score,
    c.matched as matched_terms,
    v_total as total_terms,
    count(*) over () as total_count
  from cut c
  -- Drop weak tail matches when a query has clearly better answers: a result must cover
  -- most of what the best result covers (e.g. 2 of 3 words) unless its name matched.
  where v_query = ''
    or c.name_sim >= 0.5
    or (c.total_score >= c.best * 0.3 and c.matched >= greatest(1, ceil(c.best_matched * 0.6)))
  order by
    case when p_sort = 'name' then lower(c.name) end asc,
    case when p_sort = 'recent' then c.published_at end desc nulls last,
    case when v_query = '' and p_sort = 'relevance' then c.is_featured::integer end desc,
    case when v_query = '' and p_sort = 'relevance' then c.views end desc,
    case when p_sort = 'relevance' then c.total_score end desc,
    c.published_at desc nulls last,
    lower(c.name) asc
  limit p_limit offset p_offset;
end;
$$;

-- Lightweight type-ahead suggestions.
create or replace function public.search_suggestions(p_prefix text, p_limit integer default 8)
returns table (kind text, label text, slug text)
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  with q as (select lower(left(trim(coalesce(p_prefix, '')), 80)) as v)
  (
    select 'app'::text, a.name, a.slug
    from public.apps a, q
    where q.v <> '' and a.status = 'published'
      and (lower(a.name) like q.v || '%' or word_similarity(q.v, lower(a.name)) >= 0.5)
    order by (lower(a.name) like q.v || '%') desc, similarity(lower(a.name), q.v) desc
    limit greatest(least(coalesce(p_limit, 8), 20), 1)
  )
  union all
  (
    select 'category'::text, c.name, c.slug
    from public.categories c, q
    where char_length(q.v) >= 2 and lower(c.name) like '%' || q.v || '%'
    order by c.position
    limit 3
  )
  union all
  (
    select distinct on (lower(uc.title)) 'use_case'::text, uc.title, a.slug
    from public.app_use_cases uc
    join public.apps a on a.id = uc.app_id and a.status = 'published', q
    where char_length(q.v) >= 3 and lower(uc.title) like '%' || q.v || '%'
    order by lower(uc.title)
    limit 4
  );
$$;
