#!/usr/bin/env node
// Usage:
//   DATABASE_URL=postgres://... npm run db:migrate              # apply pending migrations
//   DATABASE_URL=postgres://... npm run db:migrate -- --shim    # plain local Postgres (not Supabase)
//
// On Supabase you can also use the CLI: `supabase db push`.
import postgres from 'postgres';
import { migrate } from './lib/migrator.mjs';

const args = new Set(process.argv.slice(2));
const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error('Set DATABASE_URL (or MIGRATION_DATABASE_URL) first.');
  process.exit(1);
}
if (args.has('--shim') && !/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
  console.error('--shim is only allowed against a local database.');
  process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  const applied = await migrate(sql, { shim: args.has('--shim'), log: (m) => console.log(m) });
  console.log(
    applied.length ? `Done: ${applied.length} migration(s) applied.` : 'Database is up to date.',
  );
} catch (error) {
  console.error('Migration failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await sql.end();
}
