// Applies supabase/migrations/*.sql in order, recording them in the same table the
// Supabase CLI uses (supabase_migrations.schema_migrations), so both tools agree.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..', '..');
export const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
export const SHIM_FILE = path.join(ROOT, 'scripts', 'sql', 'supabase-shim.sql');

/** @param {string} file */
function versionOf(file) {
  const match = /^(\d+)_(.+)\.sql$/.exec(file);
  if (!match) throw new Error(`Migration file name must look like <timestamp>_<name>.sql: ${file}`);
  return { version: match[1], name: match[2] };
}

/** @returns {Promise<string[]>} */
export async function listMigrationFiles() {
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql'));
  return files.sort();
}

/**
 * @param {import('postgres').Sql} sql
 * @param {{ shim?: boolean, log?: (msg: string) => void }} [options]
 */
export async function migrate(sql, options = {}) {
  const log = options.log ?? (() => {});
  if (options.shim) {
    await sql.unsafe(await readFile(SHIM_FILE, 'utf8'));
    log('Applied local Supabase shim');
  }

  await sql.unsafe(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (
      version text primary key,
      statements text[],
      name text
    );
  `);

  const applied = new Set(
    (await sql`select version from supabase_migrations.schema_migrations`).map((r) => r.version),
  );

  const appliedNow = [];
  for (const file of await listMigrationFiles()) {
    const { version, name } = versionOf(file);
    if (applied.has(version)) continue;
    const body = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`
        insert into supabase_migrations.schema_migrations (version, statements, name)
        values (${version}, ${[body]}, ${name})
      `;
    });
    appliedNow.push(file);
    log(`Applied ${file}`);
  }
  return appliedNow;
}
