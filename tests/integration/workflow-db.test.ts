import { expect, it } from 'vitest';
import { CONTENT_STATUSES } from '@/lib/domain';
import { canTransition } from '@/lib/workflow';
import { describeDb, testDb, useCleanDatabase } from '../helpers/db';

describeDb('database workflow guard', () => {
  useCleanDatabase();

  it('agrees with src/lib/workflow.ts on every status pair', async () => {
    const db = testDb();
    const mismatches: string[] = [];
    for (const from of CONTENT_STATUSES) {
      for (const to of CONTENT_STATUSES) {
        const [row] = await db<{ ok: boolean }[]>`
          select public.is_valid_status_transition(${from}::public.content_status, ${to}::public.content_status) as ok
        `;
        if (row!.ok !== canTransition(from, to)) mismatches.push(`${from} -> ${to}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it('refuses to insert an app that is already approved or published', async () => {
    const db = testDb();
    for (const status of ['approved', 'published']) {
      await expect(
        db`insert into public.apps (name, slug, status) values ('X', ${'x-' + status}, ${status})`,
      ).rejects.toThrow(/must start as draft/);
    }
  });

  it('refuses to publish without approval, a verified date and a verified source', async () => {
    const db = testDb();
    const [app] = await db<{ id: string }[]>`
      insert into public.apps (name, slug, website_url, status)
      values ('Guarded', 'guarded', 'https://guarded.example.test', 'in_review') returning id
    `;
    await expect(
      db`update public.apps set status = 'published' where id = ${app!.id}`,
    ).rejects.toThrow(/Invalid status transition/);
    await db`update public.apps set status = 'approved' where id = ${app!.id}`;
    await expect(
      db`update public.apps set status = 'published' where id = ${app!.id}`,
    ).rejects.toThrow(/last verified date/);
    await db`update public.apps set last_verified_at = now() where id = ${app!.id}`;
    await db`
      insert into public.app_sources (app_id, source_name, source_url)
      values (${app!.id}, 'Site', 'https://guarded.example.test')
    `;
    await expect(
      db`update public.apps set status = 'published' where id = ${app!.id}`,
    ).rejects.toThrow(/verified source/);
    await db`update public.app_sources set verified_at = now() where app_id = ${app!.id}`;
    await db`update public.apps set status = 'published' where id = ${app!.id}`;
    const [row] = await db<
      { publishedAt: Date | null }[]
    >`select published_at from public.apps where id = ${app!.id}`;
    expect(row!.publishedAt).toBeInstanceOf(Date);
  });

  it('clears approval when an app is sent back', async () => {
    const db = testDb();
    const [app] = await db<{ id: string }[]>`
      insert into public.apps (name, slug, status) values ('Back', 'back', 'in_review') returning id
    `;
    await db`update public.apps set status = 'approved' where id = ${app!.id}`;
    let [row] = await db<
      { approvedAt: Date | null }[]
    >`select approved_at from public.apps where id = ${app!.id}`;
    expect(row!.approvedAt).not.toBeNull();
    await db`update public.apps set status = 'draft' where id = ${app!.id}`;
    [row] = await db<
      { approvedAt: Date | null }[]
    >`select approved_at from public.apps where id = ${app!.id}`;
    expect(row!.approvedAt).toBeNull();
  });

  it('remembers old slugs so renamed pages can redirect', async () => {
    const db = testDb();
    await db`insert into public.apps (name, slug) values ('Renamed', 'old-name')`;
    await db`update public.apps set slug = 'new-name' where slug = 'old-name'`;
    const [row] = await db<{ entityType: string }[]>`
      select entity_type from public.slug_history where old_slug = 'old-name'
    `;
    expect(row?.entityType).toBe('app');
  });
});
