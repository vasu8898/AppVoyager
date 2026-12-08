# Deploying AppVoyager (Supabase + Vercel + appvoyager.in)

Allow about 45 minutes the first time. Free tiers are enough for the MVP.

## 1. Supabase

1. Create a project at supabase.com. Pick the region closest to most visitors. For a global audience starting in India, `ap-south-1` (Mumbai) is a good default.
2. **Project Settings → API**: copy the Project URL, the anon (or publishable) key, and the service role (or secret) key.
3. **Connect**: copy two connection strings.
   - **Transaction pooler** (port 6543) → `DATABASE_URL` (used by the app).
   - **Session pooler** or direct (port 5432) → `MIGRATION_DATABASE_URL` (used by migrations and scripts).
4. Apply the migrations from your machine:
   ```bash
   MIGRATION_DATABASE_URL='postgres://…:5432/postgres' npm run db:migrate
   ```
   Or with the Supabase CLI: `supabase init` (keeps `supabase/migrations`), `supabase link --project-ref <ref>`, `supabase db push`. Both record migrations in `supabase_migrations.schema_migrations`, so you can switch between them.
5. **Authentication → URL Configuration**
   - Site URL: `https://appvoyager.in`
   - Redirect URLs: `https://appvoyager.in/auth/callback`, plus `http://localhost:3000/auth/callback` for development and your Vercel preview pattern, e.g. `https://*-<team>.vercel.app/auth/callback`.
6. **Authentication → Providers**: Email is on by default. Keep "Confirm email" on. Optionally enable Google (then set `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true`).
7. **Authentication → Emails**: optionally set up custom SMTP so confirmation emails come from your domain. The built-in sender is rate-limited.
8. **Storage**: the migration created the public `public-assets` bucket (2 MB images, no SVG). Nothing else to do.

## 2. Vercel

1. Import the GitHub repository `vasu8898/AppVoyager` into Vercel (framework: Next.js; defaults are fine).
2. Add environment variables for **Production** and **Preview** (see `.env.example`):

   | Variable                                                                                    | Value                                                              |
   | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
   | `NEXT_PUBLIC_SITE_URL`                                                                      | `https://appvoyager.in` (Production), your preview URL for Preview |
   | `DATABASE_URL`                                                                              | transaction pooler URL (6543)                                      |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`                                 | from step 1.2                                                      |
   | `SUPABASE_SERVICE_ROLE_KEY`                                                                 | from step 1.2 (**server only**; never prefix with `NEXT_PUBLIC_`)  |
   | `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`                                                     | optional, for AI drafts                                            |
   | `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`                                       | optional                                                           |
   | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | optional                                                           |

3. Deploy. The build pre-renders catalogue pages, so it connects to the database. A failed build at "Collecting page data" usually means `DATABASE_URL` is missing or wrong.
4. AI drafting can take up to a minute. `generate-content` sets `maxDuration = 120`, which needs a plan whose function limit allows it. On Hobby, lower `AI_REQUEST_TIMEOUT_MS` to fit your limit.

## 3. Domain: appvoyager.in

1. Vercel → Project → **Settings → Domains** → add `appvoyager.in` and `www.appvoyager.in` (redirect `www` to the apex).
2. At your registrar, add the DNS records Vercel shows: an `A` record for the apex and a `CNAME` for `www`. HTTPS is issued automatically.
3. Confirm Supabase's Site URL and redirect URL use the final domain (step 1.5).

## 4. First admin

1. Visit `https://appvoyager.in/signup`, create your account and confirm the email.
2. From your machine:
   ```bash
   MIGRATION_DATABASE_URL='postgres://…:5432/postgres' DATABASE_URL="$MIGRATION_DATABASE_URL" npm run admin:grant -- you@example.com super_admin
   ```
3. Open `https://appvoyager.in/admin`. Invite editors and reviewers the same way (`editor`, `reviewer`) after they sign up.

## 5. After launch

- **Search Console:** add the property and submit `https://appvoyager.in/sitemap.xml`.
- **Uptime:** point a monitor (Better Stack, UptimeRobot…) at `https://appvoyager.in/api/health` (200 = OK, 503 = database unreachable).
- **Sentry:** create a Next.js project and set the DSNs. Errors from pages and API routes are captured with personal data collection off.
- **PostHog:** events listed in PRD §15 are captured, and they also go to the first-party `analytics_events` table, which powers trending apps and the admin dashboard.
- **Backups:** Supabase takes daily backups on paid plans. On the free plan, schedule `pg_dump` of the `public` schema.
- **Migrations later:** add a new file `supabase/migrations/<timestamp>_<name>.sql` and run `npm run db:migrate` (or `supabase db push`). Never edit a migration that has been applied to production.

## Preview deployments

`robots.txt` disallows everything on non-production Vercel environments. Use a separate Supabase project (or branch) for previews if editors test there, so draft content and test accounts stay out of production.
