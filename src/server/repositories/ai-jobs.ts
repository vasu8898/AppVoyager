import 'server-only';
import type { Db } from '@/server/db/client';

export interface AiJobSource {
  url: string;
  retrievedAt: string;
  ok: boolean;
  chars: number;
  error?: string;
}

export interface AiJob {
  id: string;
  appId: string;
  provider: string;
  model: string;
  status: 'pending' | 'succeeded' | 'failed';
  sources: AiJobSource[];
  output: Record<string, unknown> | null;
  warnings: string[];
  missingFields: string[];
  error: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

export async function createAiJob(
  db: Db,
  job: { appId: string; requestedBy: string | null; provider: string; model: string },
): Promise<string> {
  const [row] = await db<{ id: string }[]>`
    insert into public.ai_generation_jobs (app_id, requested_by, provider, model)
    values (${job.appId}, ${job.requestedBy}, ${job.provider}, ${job.model})
    returning id
  `;
  return row!.id;
}

export async function completeAiJob(
  db: Db,
  id: string,
  result: {
    status: 'succeeded' | 'failed';
    sources: AiJobSource[];
    output?: Record<string, unknown> | null;
    warnings?: string[];
    missingFields?: string[];
    error?: string | null;
  },
) {
  await db`
    update public.ai_generation_jobs set
      status = ${result.status},
      sources = ${db.json(result.sources as unknown as Parameters<typeof db.json>[0])},
      output = ${result.output ? db.json(result.output as Parameters<typeof db.json>[0]) : null},
      warnings = ${result.warnings ?? []},
      missing_fields = ${result.missingFields ?? []},
      error = ${result.error ? result.error.slice(0, 2000) : null},
      completed_at = now()
    where id = ${id}
  `;
}

export async function listAiJobs(db: Db, appId: string, limit = 10): Promise<AiJob[]> {
  return db<AiJob[]>`
    select id, app_id, provider, model, status, sources, output, warnings, missing_fields, error,
      created_at, completed_at
    from public.ai_generation_jobs where app_id = ${appId}
    order by created_at desc limit ${limit}
  `;
}

/** Number of AI jobs a user started in the last hour (cost control). */
export async function countRecentAiJobs(db: Db, userId: string): Promise<number> {
  const [row] = await db<{ n: number }[]>`
    select count(*)::int as n from public.ai_generation_jobs
    where requested_by = ${userId} and created_at > now() - interval '1 hour'
  `;
  return row?.n ?? 0;
}
