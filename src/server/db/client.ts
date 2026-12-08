import 'server-only';
import postgres from 'postgres';
import { requireEnv, serverEnv } from '@/server/env';

/**
 * Any postgres.js handle: the pool or a transaction. Repositories accept this so that
 * services can compose several of them inside one transaction.
 */
export type Db = postgres.ISql;

declare global {
  var __appvoyagerDb: postgres.Sql | undefined;
}

export function createDb(url: string, options: { max?: number } = {}) {
  return postgres(url, {
    // Supabase's transaction pooler (port 6543) does not support prepared statements.
    prepare: false,
    max: options.max ?? 5,
    idle_timeout: 20,
    connect_timeout: 10,
    transform: { column: { from: postgres.toCamel } },
    onnotice: () => {},
  });
}

/** Shared pool, reused across hot reloads in development. */
export function getDb(): postgres.Sql {
  if (!globalThis.__appvoyagerDb) {
    const url = requireEnv('DATABASE_URL', 'database access');
    globalThis.__appvoyagerDb = createDb(url, { max: serverEnv().DB_POOL_MAX ?? 5 });
  }
  return globalThis.__appvoyagerDb;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(serverEnv().DATABASE_URL);
}
