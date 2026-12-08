import 'server-only';
import type { Db } from '@/server/db/client';

export type FeedbackKind = 'incorrect_info' | 'suggest_app' | 'general';
export type FeedbackStatus = 'new' | 'reviewed' | 'resolved';

export interface FeedbackInput {
  kind: FeedbackKind;
  message: string;
  email?: string | null;
  pageUrl?: string | null;
  appId?: string | null;
  userId?: string | null;
  anonymousId?: string | null;
}

export interface FeedbackRow {
  id: string;
  kind: FeedbackKind;
  message: string;
  email: string | null;
  pageUrl: string | null;
  appId: string | null;
  appName: string | null;
  appSlug: string | null;
  status: FeedbackStatus;
  createdAt: Date;
}

export async function insertFeedback(db: Db, f: FeedbackInput): Promise<string> {
  const [row] = await db<{ id: string }[]>`
    insert into public.feedback (kind, message, email, page_url, app_id, user_id, anonymous_id)
    values (
      ${f.kind}, ${f.message}, ${f.email ?? null}, ${f.pageUrl ?? null},
      (select id from public.apps where id = ${f.appId ?? null}::uuid),
      ${f.userId ?? null}, ${f.anonymousId ?? null}
    )
    returning id
  `;
  return row!.id;
}

export async function listFeedback(
  db: Db,
  options: { status?: FeedbackStatus; limit?: number } = {},
) {
  return db<FeedbackRow[]>`
    select f.id, f.kind, f.message, f.email, f.page_url, f.app_id, a.name as app_name,
      a.slug as app_slug, f.status, f.created_at
    from public.feedback f
    left join public.apps a on a.id = f.app_id
    where (${options.status ?? null}::text is null or f.status = ${options.status ?? null})
    order by f.created_at desc
    limit ${options.limit ?? 100}
  `;
}

export async function setFeedbackStatus(
  db: Db,
  id: string,
  status: FeedbackStatus,
): Promise<boolean> {
  const rows =
    await db`update public.feedback set status = ${status} where id = ${id} returning id`;
  return rows.length > 0;
}
