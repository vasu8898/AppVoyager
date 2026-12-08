import { getDb } from '@/server/db/client';

export const dynamic = 'force-dynamic';

/** Uptime check (PRD §17: 99.5% availability). 200 when the app can reach the database. */
export async function GET() {
  const started = Date.now();
  try {
    await getDb()`select 1`;
    return Response.json(
      { status: 'ok', db: 'ok', latencyMs: Date.now() - started },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch {
    return Response.json(
      { status: 'degraded', db: 'unreachable' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }
}
