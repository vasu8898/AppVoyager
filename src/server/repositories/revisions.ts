import 'server-only';
import type { Db } from '@/server/db/client';

export interface RevisionSummary {
  id: string;
  appId: string;
  revisionNumber: number;
  changeSummary: string;
  editorId: string | null;
  editorEmail: string | null;
  createdAt: Date;
}

export interface Revision extends RevisionSummary {
  contentSnapshot: Record<string, unknown>;
}

/** Appends a snapshot. Callers must hold the app row lock (see lockApp). */
export async function createRevision(
  db: Db,
  appId: string,
  snapshot: Record<string, unknown>,
  editorId: string | null,
  changeSummary: string,
): Promise<number> {
  const [row] = await db<{ revisionNumber: number }[]>`
    insert into public.content_revisions (app_id, content_snapshot, editor_id, revision_number, change_summary)
    values (
      ${appId},
      ${db.json(snapshot as Parameters<typeof db.json>[0])},
      ${editorId},
      coalesce((select max(revision_number) from public.content_revisions where app_id = ${appId}), 0) + 1,
      ${changeSummary.slice(0, 300)}
    )
    returning revision_number
  `;
  return row!.revisionNumber;
}

export async function listRevisions(db: Db, appId: string, limit = 50): Promise<RevisionSummary[]> {
  return db<RevisionSummary[]>`
    select r.id, r.app_id, r.revision_number, r.change_summary, r.editor_id, p.email as editor_email, r.created_at
    from public.content_revisions r
    left join public.profiles p on p.id = r.editor_id
    where r.app_id = ${appId}
    order by r.revision_number desc
    limit ${limit}
  `;
}

export async function getRevision(
  db: Db,
  appId: string,
  revisionNumber: number,
): Promise<Revision | null> {
  const [row] = await db<Revision[]>`
    select r.id, r.app_id, r.revision_number, r.change_summary, r.editor_id, p.email as editor_email,
      r.created_at, r.content_snapshot
    from public.content_revisions r
    left join public.profiles p on p.id = r.editor_id
    where r.app_id = ${appId} and r.revision_number = ${revisionNumber}
  `;
  return row ?? null;
}

export async function recentRevisions(db: Db, limit = 10) {
  return db<(RevisionSummary & { appName: string; appSlug: string })[]>`
    select r.id, r.app_id, r.revision_number, r.change_summary, r.editor_id, p.email as editor_email,
      r.created_at, a.name as app_name, a.slug as app_slug
    from public.content_revisions r
    join public.apps a on a.id = r.app_id
    left join public.profiles p on p.id = r.editor_id
    order by r.created_at desc
    limit ${limit}
  `;
}
