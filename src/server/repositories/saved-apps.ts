import 'server-only';
import type { Db } from '@/server/db/client';

export async function listSavedAppIds(db: Db, userId: string): Promise<string[]> {
  const rows = await db<{ appId: string }[]>`
    select s.app_id from public.saved_apps s
    join public.apps a on a.id = s.app_id and a.status = 'published'
    where s.user_id = ${userId}
    order by s.created_at desc
  `;
  return rows.map((r) => r.appId);
}

/** Saves the given apps (published ones only). Returns how many were newly saved. */
export async function saveApps(db: Db, userId: string, appIds: readonly string[]): Promise<number> {
  if (appIds.length === 0) return 0;
  const rows = await db`
    insert into public.saved_apps (user_id, app_id)
    select ${userId}, a.id from public.apps a
    where a.id = any(${appIds as string[]}::uuid[]) and a.status = 'published'
    on conflict (user_id, app_id) do nothing
    returning id
  `;
  return rows.length;
}

export async function unsaveApp(db: Db, userId: string, appId: string): Promise<boolean> {
  const rows = await db`
    delete from public.saved_apps where user_id = ${userId} and app_id = ${appId} returning id
  `;
  return rows.length > 0;
}

/** Ids of the given apps that exist and are published. */
export async function filterPublishedAppIds(db: Db, appIds: readonly string[]): Promise<string[]> {
  if (appIds.length === 0) return [];
  const rows = await db<{ id: string }[]>`
    select id from public.apps where id = any(${appIds as string[]}::uuid[]) and status = 'published'
  `;
  return rows.map((r) => r.id);
}

export async function findPublishedAppIdBySlug(db: Db, slug: string): Promise<string | null> {
  const [row] = await db<{ id: string }[]>`
    select id from public.apps where slug = ${slug} and status = 'published'
  `;
  return row?.id ?? null;
}
