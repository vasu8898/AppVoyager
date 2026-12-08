import { afterAll, beforeEach, describe } from 'vitest';
import { createDb } from '@/server/db/client';
import type { StaffContext } from '@/server/auth/session';
import type { AdminRole } from '@/lib/domain';
import type { AppInputRaw } from '@/lib/validation';

export const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);

/** describe() that is skipped when no test database is configured. */
export const describeDb = hasTestDb ? describe : describe.skip;

let pool: ReturnType<typeof createDb> | null = null;

export function testDb() {
  if (!pool) pool = createDb(process.env.TEST_DATABASE_URL!, { max: 4 });
  return pool;
}

/** Truncates everything except reference data (categories, synonyms). */
export function useCleanDatabase() {
  beforeEach(async () => {
    await testDb().unsafe(`
      truncate public.apps, public.collections, public.saved_apps, public.admin_roles,
        public.content_revisions, public.ai_generation_jobs, public.feedback,
        public.analytics_events, public.rate_limit_hits, public.slug_history, public.profiles,
        auth.users cascade;
    `);
  });
  afterAll(async () => {
    await pool?.end();
    pool = null;
  });
}

export async function createUser(email: string, role?: AdminRole): Promise<string> {
  const db = testDb();
  const [user] = await db<
    { id: string }[]
  >`insert into auth.users (email) values (${email}) returning id`;
  if (role) await db`insert into public.admin_roles (user_id, role) values (${user!.id}, ${role})`;
  return user!.id;
}

export async function staff(
  role: AdminRole,
  email = `${role}-${Math.random().toString(36).slice(2)}@test.local`,
): Promise<StaffContext> {
  const id = await createUser(email, role);
  return { user: { id, email }, role };
}

export async function categoryId(slug: string): Promise<string> {
  const [row] = await testDb()<
    { id: string }[]
  >`select id from public.categories where slug = ${slug}`;
  if (!row) throw new Error(`No category ${slug}`);
  return row.id;
}

/**
 * Clearly fictional fixture apps (".test" domains). They exist only in the test database.
 */
export function fixtureApp(overrides: Partial<AppInputRaw> = {}): AppInputRaw {
  const name = overrides.name ?? 'Fixture Splitter';
  return {
    name,
    slug: overrides.slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    tagline: 'Split shared bills with friends',
    shortDescription: 'Keeps track of who owes whom in a group.',
    whatItDoes: 'Records shared expenses and works out balances between people.',
    problemSolved: 'Sharing costs with roommates and on trips gets messy.',
    howItHelps: 'Everyone sees what they owe without awkward maths.',
    targetAudience: ['Students', 'Travellers'],
    advantages: ['Clear balances'],
    limitations: ['Needs everyone to join'],
    realLifeExamples: ['Flatmates splitting rent and groceries.'],
    websiteUrl: 'https://splitter.example.test',
    pricingModel: 'freemium',
    platforms: ['web', 'android', 'ios'],
    features: [
      {
        name: 'Group balances',
        description: 'Shows who owes whom.',
        userBenefit: 'No more spreadsheets.',
        example: '',
      },
    ],
    useCases: [
      { title: 'Split expenses with friends', description: '', keywords: ['roommates', 'trips'] },
    ],
    sources: [
      {
        sourceName: 'Official site',
        sourceUrl: 'https://splitter.example.test',
        sourceType: 'official_website',
        verified: true,
      },
    ],
    lastVerifiedAt: new Date().toISOString(),
    ...overrides,
  };
}
