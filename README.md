# AppVoyager

**Discover apps. Unlock possibilities.** AppVoyager helps people find apps by the problem they want to solve, and explains each one in plain English: what it does, why it matters, who it is for, what it costs and where it falls short. Every published profile is checked against official sources by a person.

- **Public site:** problem-first search ("I want to split expenses with my friends"), categories, curated collections, detailed app profiles, saved apps (no account needed).
- **Editorial CMS (`/admin`):** role-based editing, an approval workflow enforced in the database, AI-drafted profiles grounded in official sources, source verification, revision history and analytics.

Stack: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui-style components · Supabase (Postgres, Auth, Storage) · Vercel · PostHog · Sentry.

---

## Contents

- [Quick start (local)](#quick-start-local)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Testing](#testing)
- [Deployment](#deployment) (full guide: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md))
- [Further reading](#further-reading)

## Quick start (local)

Requirements: Node 20.9+ (22 recommended) and a Postgres 15+ database. Either a Supabase project or a local Postgres works.

```bash
npm install
cp .env.example .env.local        # then fill in the values you have
```

### Option A: a Supabase project (full features, including sign-in)

1. Create a project at supabase.com and copy the URL, anon key, service-role key and the connection strings into `.env.local` (see comments in `.env.example`).
2. Apply the migrations: `MIGRATION_DATABASE_URL=… npm run db:migrate` (or `supabase link` then `supabase db push`).
3. `npm run dev`, open http://localhost:3000, and create an account at `/signup`.
4. Make yourself a super admin: `DATABASE_URL=… npm run admin:grant -- you@example.com super_admin`.
5. Go to `/admin`.

### Option B: plain local Postgres (catalogue and search, no sign-in)

```bash
createdb appvoyager_dev
DATABASE_URL=postgres://postgres:postgres@localhost:5432/appvoyager_dev npm run db:migrate -- --shim
DATABASE_URL=postgres://postgres:postgres@localhost:5432/appvoyager_dev npm run db:seed:dev   # optional demo data
npm run dev
```

`--shim` adds a minimal stand-in for Supabase's `auth` schema and API roles so the real migrations run on vanilla Postgres. It refuses to run against non-local hosts. `db:seed:dev` inserts clearly fictional "Demo …" apps on `example.com` domains so you can explore the UI. It also refuses non-local databases. Never use it in production.

## Scripts

| Command                                                                    | What it does                                                                                       |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `start`                                          | Next.js development server, production build, production server                                    |
| `npm run lint` / `typecheck` / `format`                                    | ESLint, TypeScript (`tsc --noEmit`), Prettier                                                      |
| `npm test`                                                                 | Unit + integration tests (integration needs `TEST_DATABASE_URL`)                                   |
| `npm run test:e2e`                                                         | Browser end-to-end smoke test of a running build (see [Testing](#testing))                         |
| `npm run db:migrate [-- --shim]`                                           | Applies `supabase/migrations/*.sql` in order (tracked like the Supabase CLI)                       |
| `npm run db:seed:dev`                                                      | Local demo content (local databases only)                                                          |
| `npm run admin:grant -- <email> <super_admin\|editor\|reviewer\|--revoke>` | Grant or remove an editorial role                                                                  |
| `node scripts/import-drafts.mjs apps.csv`                                  | Bulk-create **draft** apps from a CSV your editors prepare (template: `scripts/apps-template.csv`) |
| `npm run check`                                                            | Lint + typecheck + tests                                                                           |

## Project structure

```
src/
  app/
    (site)/            Public pages: home, discover, categories, apps/[slug], collections, saved, about,
                       privacy, terms, login/signup/password reset, account
    admin/             Editorial CMS (server-side role check in layout.tsx)
    api/v1/            Public JSON API (PRD §11)
    api/v1/admin/      Admin JSON API (role-checked per route)
    api/health/        Uptime check
    auth/              Supabase auth callback and sign-out
    sitemap.ts, robots.ts, manifest.ts, icon.svg
  components/          ui/ (shadcn-style primitives), apps/, search/, admin/, saved/, analytics/, seo/ …
  lib/                 Shared, client-safe code: domain types, validation (zod), workflow rules, utils
  server/              Server-only code (imports 'server-only')
    db/                postgres.js client
    repositories/      SQL, one module per area (catalog, search, admin-apps, revisions …)
    services/          Business rules and transactions (workflow, revisions, AI drafting, bookmarks)
    ai/                Provider abstraction, safe source fetching, prompt + grounding checks
    auth/              Supabase clients and session/role helpers
    http/              Route wrapper: errors, validation, same-origin checks, rate limits
  proxy.ts             Session refresh for per-user routes (Next 16 "proxy", formerly middleware)
supabase/migrations/   Schema, workflow triggers, search, RLS, reference data
scripts/               Migration runner, local shim, dev seed, admin grant, draft import
tests/                 unit/ (jsdom), integration/ (real Postgres), e2e/ (real build + browser)
docs/                  Architecture, deployment, decisions, status
```

## How it works

**Layers.** UI (Server Components first) → services (rules, permissions, transactions) → repositories (SQL) → Postgres. API routes and pages both call services; nothing in the browser touches the database or holds a secret.

**Editorial workflow.** `draft → ai_generated → in_review → approved → published`, plus `needs_update` and `archived`. The transition table lives in [`src/lib/workflow.ts`](src/lib/workflow.ts) and in a database trigger, and a test checks they agree. The trigger also refuses to publish anything that wasn't approved or that lacks a website, a verified source and a verification date. AI output can't reach the public site without a human.

**Search.** `public.search_apps()` builds a weighted full-text document per app from its name, tagline, use cases, descriptions, features and categories. It strips intent words ("I want an app to…"), expands synonyms (`split ↔ share`, `organise ↔ organize`), ranks by how many of the query's ideas an app covers, boosts trigram name matches, and drops weak tail matches. No external AI API is needed, and the function signature leaves room for a vector-search stage later.

**AI drafting.** Server-side only, provider-agnostic (OpenAI-compatible or Anthropic, via `fetch`). The pipeline reads only approved sources: the official site, its `/pricing` page, store listings and sources editors attached. Fetching is protected against SSRF. Source text is labelled as untrusted data. The output is validated, and features, pricing or links that don't cite a fetched source are removed. Fetched pages become _unverified_ sources, and every run is logged in `ai_generation_jobs`.

**Caching.** Public pages use ISR (5 minutes). Editorial changes purge them immediately. Who is signed in is resolved in the browser via `/api/v1/me`, so cached pages stay cacheable.

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Testing

```bash
# Unit tests only (no database needed)
npm run test:unit

# Everything: needs a local Postgres. The database named here is DROPPED and recreated each run.
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/appvoyager_test npm test
```

- **Unit:** validation, workflow rules, AI grounding, SSRF guards, revision diffs, image sniffing, components.
- **Integration (real Postgres):** migrations, the workflow trigger, search ranking for the PRD's example queries, RLS as the real `anon`/`authenticated` roles, catalogue reads, bookmarks, the AI pipeline (with a fake provider), and API routes (validation, honeypot, rate limits, role checks).
- **End-to-end:** `tests/e2e/smoke.mjs` drives the production build in Chrome through the full editorial flow and runs axe accessibility checks on admin pages. `tests/e2e/a11y.mjs` audits public pages (WCAG 2.2 AA rules) at desktop and mobile widths. A test-only fake Supabase Auth server (`tests/e2e/fake-supabase-auth.mjs`) stands in for Supabase, so the application code runs unmodified.

```bash
# Build and start against a local DB, with auth pointed at the fake server
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/appvoyager_dev
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=test npm run build
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=test npm start &
E2E_DATABASE_URL=$DATABASE_URL npm run test:e2e
node tests/e2e/a11y.mjs
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, formatting, all unit and integration tests against Postgres 16, and a production build on every push and pull request.

## Deployment

Short version: create a Supabase project → apply migrations → set environment variables on Vercel → deploy → point `appvoyager.in` at Vercel → add the auth redirect URL in Supabase → grant yourself `super_admin`. Step by step, with every setting: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

> The build pre-renders the homepage and catalogue pages, so `DATABASE_URL` must be reachable at build time (it is on Vercel once the variable is set).

## Further reading

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): implementation plan, architecture, data model, API, security model, risks
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md): production setup on Supabase + Vercel + appvoyager.in
- [`docs/DECISIONS.md`](docs/DECISIONS.md): where the PRD was ambiguous and what was chosen
- [`docs/STATUS.md`](docs/STATUS.md): what is done, what is left before launch
