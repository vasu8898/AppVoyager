# AppVoyager: implementation plan and architecture

This document covers the "before implementation" steps of PRD §22: analysis, plan, folder structure, schema, external services, risks and milestones. It is kept up to date with what was built.

## 1. PRD analysis: what matters most

| Priority | Requirement                             | How it shaped the build                                                                                                                                   |
| -------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | Problem-based discovery (§4.1, §6)      | Search is a database function with intent-word stripping, synonyms, weighted fields and coverage-based ranking, tested against the PRD's example queries. |
| 2        | Trust: never fabricate (§9.3, §19, §22) | Publishing rules are enforced by a DB trigger. The AI pipeline drops anything unsourced. No real app content is seeded.                                   |
| 3        | Structured profiles A–M (§5.5)          | Relational child tables (features, use cases, platforms, sources, relations) with a single editor and a shared renderer for preview.                      |
| 4        | Admin + workflow (§8)                   | Seven statuses, a role matrix, revisions and a review queue.                                                                                              |
| 5        | SEO + performance (§14, §17)            | ISR public pages, metadata, JSON-LD, sitemap, slug redirects, self-hosted fonts.                                                                          |
| 6        | Security + privacy (§16)                | RLS, server-only DB access, CSRF origin checks, rate limits, no IPs stored, account deletion.                                                             |

## 2. Architecture

```
Browser ──► Next.js (Vercel)
             ├─ Server Components (public pages: ISR, 5 min; admin: dynamic)
             ├─ Route Handlers /api/v1/*  ──► api() wrapper: errors · zod · same-origin · rate limit
             │                                  └─ adminRoute(): requireStaff(permission)
             ├─ proxy.ts (session refresh on per-user routes only)
             └─ services/ ─► repositories/ ─► postgres.js ─► Supabase Postgres (pooler)
                   │                                              ├─ triggers: workflow guard, search vector, slug history
                   │                                              ├─ functions: search_apps, search_suggestions, rate_limit_hit
                   │                                              └─ RLS on every table
                   ├─ ai/ ─► fetch-source (SSRF-safe) ─► official sites
                   │     └─ provider ─► OpenAI-compatible | Anthropic (server-side keys)
                   └─ auth/ ─► Supabase Auth (getUser verification) · Storage (service role)
Analytics: browser ─► /api/v1/events (first-party table) + optional PostHog. Errors: Sentry.
```

**Why direct SQL (postgres.js) instead of supabase-js for data?** The server needs transactions (save an app and its children and a revision atomically, lock rows to serialise concurrent edits), typed results and real integration tests against Postgres. supabase-js/PostgREST cannot do multi-statement transactions. Supabase Auth and Storage are still used through the Supabase SDKs. RLS stays on as defence in depth for anyone holding the public anon key.

**Layering rules**

- `src/lib`: client-safe, pure. Domain types, zod schemas, workflow rules.
- `src/server`: every module imports `server-only`, so secrets can't leak into client bundles.
- Repositories take a `Db` handle (pool or transaction). Services own transactions and permissions.
- Pages and route handlers stay thin and call services.

## 3. Folder structure

See the README for the tree. Notable conventions: `(site)` route group for the public layout, `admin/` with its own shell, `api/v1` mirroring PRD §11 exactly (plus a few documented extensions).

## 4. Data model (supabase/migrations)

| Migration                   | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `…0100_core_schema`         | Enums (statuses, pricing, platforms, roles, source types, resource types), `apps`, `categories`, `app_categories` (with one primary), `app_features`, `app_use_cases`, `app_platforms`, `app_sources` (retrieved/verified timestamps), `app_relations` (alternative / complementary), `collections`, `collection_apps`, `slug_history`, `profiles`, `saved_apps`, `admin_roles`, `content_revisions`, `ai_generation_jobs`, `feedback`, `analytics_events`, `rate_limit_hits` |
| `…0200_workflow_and_search` | Status transition function and guard trigger; search vector built from the app and its children; synonym groups; `search_apps()`; `search_suggestions()`                                                                                                                                                                                                                                                                                                                      |
| `…0300_auth_and_rls`        | Profile creation on sign-up, `is_staff()`, RLS policies for every table, `rate_limit_hit()` (not callable by clients)                                                                                                                                                                                                                                                                                                                                                         |
| `…0400_reference_data`      | The 12 PRD categories, ~40 synonym groups, the `public-assets` storage bucket                                                                                                                                                                                                                                                                                                                                                                                                 |

PRD fields are all present. Additions beyond the PRD, each with a reason:

- `resource_type` makes Phase 5 (AI tools, websites, extensions) a data change, not a redesign.
- `is_featured`, `is_hidden_gem` drive the homepage sections.
- `approved_at`/`approved_by` give accountability for approvals.
- `app_sources.retrieved_at` and `verified_by` implement §9.3's retrieval timestamps and verification.
- `app_relations` covers alternatives (K) and related apps (M).
- `slug_history` keeps old URLs working after "change slugs" (§8.4).
- `analytics_events.app_id` makes trending queries fast.
- `ai_generation_jobs` is the audit log of every AI run.

## 5. API (`/api/v1`)

Public: `GET apps` (filters or `?ids=`), `apps/featured`, `apps/trending`, `apps/:slug`, `search`, `search/suggestions`, `categories`, `categories/:slug`, `collections`, `collections/:slug`; `GET|POST saved-apps`, `DELETE saved-apps/:appId`, `POST saved-apps/merge`; `POST feedback`; `POST events`; `GET|DELETE me`.

Admin (role-checked server-side): `GET|POST admin/apps`, `GET|PATCH|DELETE admin/apps/:id`, `POST admin/apps/:id/{generate-content,approve,publish,archive,transition}`, `POST admin/apps/:id/revisions/:n/restore`, `GET admin/review-queue`, `GET|POST admin/categories`, `PATCH|DELETE admin/categories/:id`, `GET|POST admin/collections`, `PATCH|DELETE admin/collections/:id`, `POST admin/collections/:id/status`, `PATCH admin/feedback/:id`, `POST admin/uploads`.

Errors are always `{ "error": { "code", "message", "fields?" } }` with a matching HTTP status. List endpoints paginate (`page`, `pageSize` ≤ 60).

## 6. Roles

| Action                                          | Super admin | Editor | Reviewer |
| ----------------------------------------------- | :---------: | :----: | :------: |
| Create/edit apps, run AI drafts, verify sources |      ✓      |   ✓    |    ✓     |
| Approve, request changes                        |      ✓      |        |    ✓     |
| Publish / unpublish approved apps               |      ✓      |   ✓    |    ✓     |
| Archive / restore                               |      ✓      |   ✓    |          |
| Delete permanently                              |      ✓      |        |          |
| Manage categories and collections               |      ✓      |   ✓    |          |

Editing an approved (not yet live) app sends it back to review. Edits to a live app are allowed for corrections, but the profile must stay complete, and every save is a revision.

## 7. External services and configuration

| Service           | Needed for                                | Variables                                                                                                                 |
| ----------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Supabase Postgres | everything                                | `DATABASE_URL` (transaction pooler), `MIGRATION_DATABASE_URL` (session/direct)                                            |
| Supabase Auth     | accounts, admin                           | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`; optional Google provider + `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED` |
| Supabase Storage  | logo/icon/cover uploads, account deletion | `SUPABASE_SERVICE_ROLE_KEY`                                                                                               |
| LLM provider      | AI drafts (optional)                      | `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`                                                                    |
| PostHog           | product analytics (optional)              | `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`                                                                     |
| Sentry            | error monitoring (optional)               | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`/`ORG`/`PROJECT`                                               |
| Vercel            | hosting                                   | `NEXT_PUBLIC_SITE_URL`                                                                                                    |

Every optional service degrades gracefully: the site works with only the database configured.

## 8. Security model

- **Secrets:** only on the server (`server-only` modules). The browser gets only the anon key and public URLs.
- **Identity:** `supabase.auth.getUser()` verifies every session with the Auth server; the cookie alone is never trusted.
- **Authorisation:** the proxy redirects anonymous `/admin` visits, the admin layout requires a staff role, and every admin route checks the specific permission again. The UI only hides buttons as a convenience.
- **CSRF:** cookie-authenticated mutations reject foreign `Origin` headers. Supabase cookies are `SameSite=Lax`.
- **RLS:** anon and authenticated clients can read published content and their own bookmarks only. Editorial tables need a staff role. Analytics, feedback and rate-limit tables have no client write policy.
- **Input:** zod on every body and query; slug, URL and enum validation; request-size limits; uploads checked by magic bytes (no SVG).
- **Abuse:** Postgres-backed rate limits that are shared across serverless instances (search, feedback, events, uploads, AI, account deletion). Feedback has a honeypot.
- **AI:** SSRF guard (public IPs only, standard ports, redirects re-checked, size/time caps), untrusted-content framing, output grounding, per-user hourly cap, no publishing rights.
- **Privacy:** no IP addresses stored (rate-limit keys are salted hashes). Do Not Track and Global Privacy Control are honoured. Sentry is told not to collect bodies, cookies or user info. Account deletion cascades.
- **Headers:** HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Admin is marked `noindex`.

## 9. Technical risks and mitigations

| Risk                                  | Mitigation                                                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Serverless connection exhaustion      | Supabase transaction pooler, `prepare: false`, small per-instance pool (`DB_POOL_MAX`).                                                                     |
| Stale public pages after edits        | `revalidatePath('/', 'layout')` on every editorial change; 5-minute ISR as a backstop.                                                                      |
| AI hallucinations or prompt injection | Grounding checks + human verification + DB publish guard; tested.                                                                                           |
| Search quality on natural language    | Synonyms + coverage ranking + tail cutoff; tests for PRD queries; zero-result searches surfaced on the dashboard so editors can add use cases and synonyms. |
| Thin or empty pages hurting SEO       | Empty categories are `noindex`; search result pages are `noindex`; collections need ≥1 published app to publish.                                            |
| Build needs the database              | Documented. CI creates a database for the build.                                                                                                            |
| DNS rebinding on AI fetches           | Admin-only, approved hosts only; accepted residual risk (documented).                                                                                       |

## 10. Milestones (as delivered)

1. **Foundation:** Next.js 16, TS strict, Tailwind v4, lint/format, env validation, test harness. ✅
2. **Database:** schema, workflow guard, search, RLS, reference data; integration tests. ✅
3. **Data layer:** repositories, services, revisions, readiness rules. ✅
4. **Public site + SEO.** ✅
5. **Public API, auth, bookmarks, feedback, analytics.** ✅
6. **Admin CMS.** ✅
7. **AI content assistance.** ✅
8. **Monitoring, docs, CI, e2e and accessibility checks.** ✅

What remains before launch is mostly content and configuration: see [`STATUS.md`](STATUS.md).
