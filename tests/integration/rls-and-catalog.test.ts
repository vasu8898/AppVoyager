import { beforeEach, expect, it } from 'vitest';
import { createApp, transitionApp, updateApp } from '@/server/services/admin-apps';
import {
  getAppDetail,
  getCollectionBySlug,
  listCategories,
  listRelatedAppCards,
  listTrendingAppCards,
  resolveSlugRedirect,
} from '@/server/repositories/catalog';
import { insertCollection, setCollectionStatus } from '@/server/repositories/admin-taxonomy';
import { insertEvent } from '@/server/repositories/analytics';
import {
  listSavedApps,
  mergeLocalSavedApps,
  saveApp,
  unsaveApp,
} from '@/server/services/saved-apps';
import {
  categoryId,
  createUser,
  describeDb,
  fixtureApp,
  staff,
  testDb,
  useCleanDatabase,
} from '../helpers/db';

let publishedId: string;
let draftId: string;
let otherPublishedId: string;

async function seed() {
  const db = testDb();
  const admin = await staff('super_admin');
  const finance = await categoryId('finance');
  publishedId = await createApp(admin, fixtureApp({ categoryIds: [finance] }), { db });
  otherPublishedId = await createApp(
    admin,
    fixtureApp({
      name: 'Fixture Ledger',
      websiteUrl: 'https://ledger.example.test',
      categoryIds: [finance],
    }),
    { db },
  );
  for (const id of [publishedId, otherPublishedId]) {
    await transitionApp(admin, id, 'submit_for_review', { db });
    await transitionApp(admin, id, 'approve', { db });
    await transitionApp(admin, id, 'publish', { db });
  }
  draftId = await createApp(admin, fixtureApp({ name: 'Fixture Draft', categoryIds: [finance] }), {
    db,
  });
}

/** Runs `fn` as Supabase's anon or authenticated role, like a client holding the anon key. */
async function asRole<T>(
  role: 'anon' | 'authenticated',
  userId: string | null,
  fn: (tx: ReturnType<typeof testDb>) => Promise<T>,
) {
  return testDb().begin(async (tx) => {
    await tx.unsafe(`set local role ${role}`);
    if (userId) await tx`select set_config('request.jwt.claim.sub', ${userId}, true)`;
    return fn(tx as unknown as ReturnType<typeof testDb>);
  }) as Promise<T>;
}

describeDb('row level security', () => {
  useCleanDatabase();
  beforeEach(seed);

  it('anon sees only published apps and their children', async () => {
    const rows = await asRole(
      'anon',
      null,
      (tx) => tx<{ name: string }[]>`select name from public.apps order by name`,
    );
    expect(rows.map((r) => r.name)).toEqual(['Fixture Ledger', 'Fixture Splitter']);
    const features = await asRole(
      'anon',
      null,
      (tx) => tx`select 1 from public.app_features where app_id = ${draftId}`,
    );
    expect(features).toHaveLength(0);
  });

  it('anon cannot read editorial or private tables', async () => {
    for (const table of [
      'content_revisions',
      'ai_generation_jobs',
      'feedback',
      'analytics_events',
      'admin_roles',
      'saved_apps',
    ]) {
      const rows = await asRole('anon', null, (tx) => tx.unsafe(`select 1 from public.${table}`));
      expect(rows, table).toHaveLength(0);
    }
  });

  it('anon cannot write to the catalogue', async () => {
    await expect(
      asRole(
        'anon',
        null,
        (tx) => tx`update public.apps set name = 'Hacked' where id = ${publishedId} returning id`,
      ),
    ).resolves.toHaveLength(0);
    await expect(
      asRole('anon', null, (tx) => tx`insert into public.apps (name, slug) values ('x', 'x')`),
    ).rejects.toThrow(/row-level security/);
  });

  it('users manage only their own bookmarks, and only for published apps', async () => {
    const alice = await createUser('alice@test.local');
    const bob = await createUser('bob@test.local');
    await asRole(
      'authenticated',
      alice,
      (tx) => tx`insert into public.saved_apps (user_id, app_id) values (${alice}, ${publishedId})`,
    );
    await expect(
      asRole(
        'authenticated',
        alice,
        (tx) => tx`insert into public.saved_apps (user_id, app_id) values (${bob}, ${publishedId})`,
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asRole(
        'authenticated',
        alice,
        (tx) => tx`insert into public.saved_apps (user_id, app_id) values (${alice}, ${draftId})`,
      ),
    ).rejects.toThrow(/row-level security/);
    const bobSees = await asRole('authenticated', bob, (tx) => tx`select 1 from public.saved_apps`);
    expect(bobSees).toHaveLength(0);
  });

  it('staff can read drafts through RLS', async () => {
    const editor = await createUser('ed@test.local', 'editor');
    const rows = await asRole(
      'authenticated',
      editor,
      (tx) => tx`select 1 from public.apps where id = ${draftId}`,
    );
    expect(rows).toHaveLength(1);
  });

  it('the rate limiter is not callable by clients', async () => {
    await expect(
      asRole('anon', null, (tx) => tx`select public.rate_limit_hit('k', 60, 10)`),
    ).rejects.toThrow(/permission denied/);
  });
});

describeDb('catalogue reads', () => {
  useCleanDatabase();
  beforeEach(seed);

  it('returns a full published profile and hides drafts', async () => {
    const db = testDb();
    const app = await getAppDetail(db, { slug: 'fixture-splitter' });
    expect(app?.features[0]?.name).toBe('Group balances');
    expect(app?.primaryCategory?.slug).toBe('finance');
    expect(app?.platforms).toEqual(['web', 'android', 'ios']);
    expect(app?.primaryUseCase).toBe('Split expenses with friends');
    expect(await getAppDetail(db, { slug: 'fixture-draft' })).toBeNull();
    expect(
      await getAppDetail(db, { slug: 'fixture-draft' }, { publishedOnly: false }),
    ).not.toBeNull();
  });

  it('counts only published apps per category', async () => {
    const categories = await listCategories(testDb());
    expect(categories).toHaveLength(12);
    expect(categories.find((c) => c.slug === 'finance')?.appCount).toBe(2);
  });

  it('suggests related apps from shared categories', async () => {
    const related = await listRelatedAppCards(testDb(), publishedId);
    expect(related.map((a) => a.slug)).toEqual(['fixture-ledger']);
  });

  it('ranks trending apps by recent views', async () => {
    const db = testDb();
    for (let i = 0; i < 3; i++)
      await insertEvent(db, { eventName: 'app_viewed', appId: otherPublishedId });
    const trending = await listTrendingAppCards(db, 5);
    expect(trending[0]?.id).toBe(otherPublishedId);
  });

  it('collections show only published apps', async () => {
    const db = testDb();
    const collectionId = await insertCollection(
      db,
      {
        title: 'Fixture money apps',
        slug: 'fixture-money',
        description: '',
        coverImage: null,
        categoryId: null,
        isFeatured: false,
        entries: [
          { appId: draftId, editorialNote: 'draft' },
          { appId: publishedId, editorialNote: 'Great for flatmates' },
        ],
      },
      null,
    );
    expect(await getCollectionBySlug(db, 'fixture-money')).toBeNull();
    await setCollectionStatus(db, collectionId, 'published');
    const collection = await getCollectionBySlug(db, 'fixture-money');
    expect(collection?.entries.map((e) => e.app.slug)).toEqual(['fixture-splitter']);
    expect(collection?.appCount).toBe(1);
  });

  it('redirects renamed apps', async () => {
    const db = testDb();
    const editor = await staff('editor');
    await updateApp(
      editor,
      publishedId,
      fixtureApp({ slug: 'fixture-splitter-2', categoryIds: [await categoryId('finance')] }),
      { db },
    );
    expect(await resolveSlugRedirect(db, 'app', 'fixture-splitter')).toBe('fixture-splitter-2');
  });
});

describeDb('saved apps', () => {
  useCleanDatabase();
  beforeEach(seed);

  it('saves, lists, merges and removes bookmarks', async () => {
    const db = testDb();
    const user = await createUser('saver@test.local');
    await saveApp(user, publishedId, db);
    await saveApp(user, publishedId, db); // idempotent
    await expect(saveApp(user, draftId, db)).rejects.toMatchObject({ code: 'not_found' });
    const merged = await mergeLocalSavedApps(user, [otherPublishedId, draftId], db);
    expect(merged.added).toBe(1);
    expect((await listSavedApps(user, db)).map((a) => a.id).sort()).toEqual(
      [publishedId, otherPublishedId].sort(),
    );
    await unsaveApp(user, publishedId, db);
    expect((await listSavedApps(user, db)).map((a) => a.id)).toEqual([otherPublishedId]);
  });
});
