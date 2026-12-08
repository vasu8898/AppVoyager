import { expect, it } from 'vitest';
import {
  createApp,
  deleteAppPermanently,
  getEditableAppWithReadiness,
  restoreRevision,
  transitionApp,
  updateApp,
} from '@/server/services/admin-apps';
import { listRevisions } from '@/server/repositories/revisions';
import { categoryId, describeDb, fixtureApp, staff, testDb, useCleanDatabase } from '../helpers/db';

describeDb('admin app service', () => {
  useCleanDatabase();

  async function publishedFixture(overrides = {}) {
    const db = testDb();
    const editor = await staff('editor');
    const reviewer = await staff('reviewer');
    const finance = await categoryId('finance');
    const id = await createApp(editor, fixtureApp({ categoryIds: [finance], ...overrides }), {
      db,
    });
    await transitionApp(editor, id, 'submit_for_review', { db });
    await transitionApp(reviewer, id, 'approve', { db });
    await transitionApp(editor, id, 'publish', { db });
    return { id, editor, reviewer, finance };
  }

  it('creates a draft with children and a first revision', async () => {
    const db = testDb();
    const editor = await staff('editor');
    const id = await createApp(editor, fixtureApp({ categoryIds: [await categoryId('finance')] }), {
      db,
    });
    const result = await getEditableAppWithReadiness(id, db);
    expect(result!.app.status).toBe('draft');
    expect(result!.app.features).toHaveLength(1);
    expect(result!.app.sources[0]!.verified).toBe(true);
    expect(result!.readiness.ready).toBe(true);
    const revs = await listRevisions(db, id);
    expect(revs.map((r) => r.revisionNumber)).toEqual([1]);
  });

  it('runs the full editorial workflow to publication', async () => {
    const { id } = await publishedFixture();
    const [row] = await testDb()<{ status: string; approvedBy: string | null }[]>`
      select status, approved_by from public.apps where id = ${id}
    `;
    expect(row!.status).toBe('published');
    expect(row!.approvedBy).not.toBeNull();
  });

  it('only reviewers and super admins can approve', async () => {
    const db = testDb();
    const editor = await staff('editor');
    const id = await createApp(editor, fixtureApp(), { db });
    await transitionApp(editor, id, 'submit_for_review', { db });
    await expect(transitionApp(editor, id, 'approve', { db })).rejects.toMatchObject({
      code: 'forbidden',
    });
  });

  it('blocks approval of incomplete profiles with a helpful message', async () => {
    const db = testDb();
    const editor = await staff('editor');
    const reviewer = await staff('reviewer');
    const id = await createApp(editor, fixtureApp({ sources: [], lastVerifiedAt: null }), { db });
    await transitionApp(editor, id, 'submit_for_review', { db });
    await expect(transitionApp(reviewer, id, 'approve', { db })).rejects.toMatchObject({
      code: 'validation_failed',
      message: expect.stringMatching(/Verify at least one source/),
    });
  });

  it('refuses invalid transitions', async () => {
    const db = testDb();
    const admin = await staff('super_admin');
    const id = await createApp(admin, fixtureApp(), { db });
    await expect(transitionApp(admin, id, 'publish', { db })).rejects.toMatchObject({
      code: 'conflict',
    });
    await expect(transitionApp(admin, id, 'unpublish', { db })).rejects.toMatchObject({
      code: 'conflict',
    });
  });

  it('editing an approved app sends it back to review', async () => {
    const db = testDb();
    const editor = await staff('editor');
    const reviewer = await staff('reviewer');
    const id = await createApp(editor, fixtureApp({ categoryIds: [await categoryId('finance')] }), {
      db,
    });
    await transitionApp(editor, id, 'submit_for_review', { db });
    await transitionApp(reviewer, id, 'approve', { db });
    const result = await updateApp(
      editor,
      id,
      fixtureApp({ tagline: 'Changed after approval', categoryIds: [await categoryId('finance')] }),
      { db },
    );
    expect(result.status).toBe('in_review');
  });

  it('keeps published profiles complete', async () => {
    const { id, editor, finance } = await publishedFixture();
    await expect(
      updateApp(editor, id, fixtureApp({ categoryIds: [finance], sources: [] }), { db: testDb() }),
    ).rejects.toMatchObject({ code: 'validation_failed' });
    const ok = await updateApp(
      editor,
      id,
      fixtureApp({ categoryIds: [finance], tagline: 'Fixed a typo' }),
      {
        db: testDb(),
      },
    );
    expect(ok.status).toBe('published');
  });

  it('preserves source verification timestamps across saves', async () => {
    const db = testDb();
    const editor = await staff('editor');
    const id = await createApp(editor, fixtureApp(), { db });
    const [before] = await db<
      { verifiedAt: Date }[]
    >`select verified_at from public.app_sources where app_id = ${id}`;
    await new Promise((r) => setTimeout(r, 20));
    await updateApp(editor, id, fixtureApp({ tagline: 'Another edit' }), { db });
    const [after] = await db<
      { verifiedAt: Date }[]
    >`select verified_at from public.app_sources where app_id = ${id}`;
    expect(after!.verifiedAt.getTime()).toBe(before!.verifiedAt.getTime());
  });

  it('rejects duplicate slugs and unknown categories', async () => {
    const db = testDb();
    const editor = await staff('editor');
    await createApp(editor, fixtureApp(), { db });
    await expect(createApp(editor, fixtureApp(), { db })).rejects.toMatchObject({
      code: 'conflict',
      fields: { slug: 'Already in use' },
    });
    await expect(
      createApp(
        editor,
        fixtureApp({ slug: 'other', categoryIds: ['00000000-0000-4000-8000-000000000000'] }),
        { db },
      ),
    ).rejects.toMatchObject({ code: 'validation_failed' });
  });

  it('records revisions and restores an earlier one', async () => {
    const db = testDb();
    const editor = await staff('editor');
    const id = await createApp(editor, fixtureApp({ tagline: 'Version one' }), { db });
    await updateApp(editor, id, fixtureApp({ tagline: 'Version two' }), {
      db,
      changeSummary: 'Second',
    });
    await restoreRevision(editor, id, 1, { db });
    const revs = await listRevisions(db, id);
    expect(revs.map((r) => r.changeSummary)).toEqual(['Restored revision 1', 'Second', 'Created']);
    const [row] = await db<{ tagline: string }[]>`select tagline from public.apps where id = ${id}`;
    expect(row!.tagline).toBe('Version one');
  });

  it('only super admins can delete permanently', async () => {
    const db = testDb();
    const editor = await staff('editor');
    const admin = await staff('super_admin');
    const id = await createApp(editor, fixtureApp(), { db });
    await expect(deleteAppPermanently(editor, id, { db })).rejects.toMatchObject({
      code: 'forbidden',
    });
    await deleteAppPermanently(admin, id, { db });
    const rows = await db`select 1 from public.apps where id = ${id}`;
    expect(rows).toHaveLength(0);
  });
});
