import postgres from 'postgres';
// @ts-expect-error -- plain ESM script with JSDoc types
import { migrate } from '../../scripts/lib/migrator.mjs';

/**
 * Creates a fresh test database and applies every migration (plus the local Supabase
 * shim). Needs TEST_DATABASE_URL pointing at a *local* Postgres 15+, e.g.
 *   TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/appvoyager_test
 * The database named in the URL is dropped and recreated on every run.
 */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    console.warn(
      '\n[integration] TEST_DATABASE_URL is not set: integration tests will be skipped.\n',
    );
    return;
  }
  const target = new URL(url);
  const dbName = target.pathname.replace(/^\//, '');
  if (!['localhost', '127.0.0.1'].includes(target.hostname) || !/test/.test(dbName)) {
    throw new Error('TEST_DATABASE_URL must point to a local database whose name contains "test".');
  }

  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  const admin = postgres(adminUrl.toString(), { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists "${dbName}" with (force)`);
  await admin.unsafe(`create database "${dbName}"`);
  await admin.end();

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await migrate(sql, { shim: true });
  await sql.end();
}
