import { beforeEach, expect, it } from 'vitest';
import { createApp, transitionApp } from '@/server/services/admin-apps';
import { getSuggestions, searchCatalog } from '@/server/services/search';
import { searchParamsSchema } from '@/lib/validation';
import type { AppInputRaw } from '@/lib/validation';
import { categoryId, describeDb, fixtureApp, staff, testDb, useCleanDatabase } from '../helpers/db';

/** Clearly fictional catalogue used only by these tests. */
async function seed() {
  const db = testDb();
  const admin = await staff('super_admin');
  const finance = await categoryId('finance');
  const utilities = await categoryId('utilities');
  const travel = await categoryId('travel');
  const productivity = await categoryId('productivity');

  // Neutral defaults so only the fields under test carry meaning.
  const neutral = {
    realLifeExamples: ['An everyday example scenario.'],
    advantages: ['Simple to start'],
    limitations: ['Needs an account'],
    targetAudience: ['Everyday users'],
  };
  const apps: AppInputRaw[] = [
    fixtureApp({ name: 'Fixture Splitter', categoryIds: [finance] }),
    fixtureApp({
      ...neutral,
      name: 'Fixture Ledger',
      tagline: 'See where your money goes every month',
      shortDescription: 'A personal budget and spending tracker.',
      problemSolved: 'It is hard to know where your salary disappears each month.',
      whatItDoes: 'Logs purchases and groups them into budgets.',
      useCases: [
        { title: 'Track monthly expenses', description: '', keywords: ['budget', 'salary'] },
      ],
      features: [
        {
          name: 'Budgets',
          description: 'Monthly limits per category',
          userBenefit: 'Stop overspending',
          example: '',
        },
      ],
      websiteUrl: 'https://ledger.example.test',
      sources: [
        {
          sourceName: 'Site',
          sourceUrl: 'https://ledger.example.test',
          sourceType: 'official_website',
          verified: true,
        },
      ],
      pricingModel: 'free',
      platforms: ['android'],
      categoryIds: [finance],
    }),
    fixtureApp({
      ...neutral,
      name: 'Fixture Scanner',
      tagline: 'Turn paper into PDFs with your phone camera',
      shortDescription: 'Scans receipts, notes and documents.',
      problemSolved: 'You need a digital copy of a paper document and have no scanner.',
      whatItDoes: 'Uses the camera to capture and clean up pages you can share.',
      useCases: [
        { title: 'Scan documents using my phone', description: '', keywords: ['pdf', 'receipts'] },
      ],
      features: [
        {
          name: 'Edge detection',
          description: 'Crops pages automatically',
          userBenefit: 'Clean scans',
          example: '',
        },
      ],
      websiteUrl: 'https://scanner.example.test',
      sources: [
        {
          sourceName: 'Site',
          sourceUrl: 'https://scanner.example.test',
          sourceType: 'official_website',
          verified: true,
        },
      ],
      pricingModel: 'paid',
      platforms: ['ios', 'android'],
      categoryIds: [utilities],
    }),
    fixtureApp({
      ...neutral,
      name: 'Fixture Fares',
      tagline: 'Compare airfares across airlines',
      shortDescription: 'Finds affordable flights for your dates.',
      problemSolved: 'Flight prices vary a lot between sites.',
      whatItDoes: 'Searches many airlines at once and alerts you when prices drop.',
      useCases: [{ title: 'Find cheap flights', description: '', keywords: ['airfare', 'travel'] }],
      features: [
        {
          name: 'Price alerts',
          description: 'Emails when fares drop',
          userBenefit: 'Book at the right time',
          example: '',
        },
      ],
      websiteUrl: 'https://fares.example.test',
      sources: [
        {
          sourceName: 'Site',
          sourceUrl: 'https://fares.example.test',
          sourceType: 'official_website',
          verified: true,
        },
      ],
      platforms: ['web'],
      categoryIds: [travel],
    }),
    fixtureApp({
      ...neutral,
      name: 'Fixture Planner',
      tagline: 'Organize your day with simple to-do lists',
      shortDescription: 'Tasks, reminders and projects in one place.',
      problemSolved: 'Things slip through the cracks when your to-dos live everywhere.',
      whatItDoes: 'Keeps tasks with due dates and reminders.',
      useCases: [
        { title: 'Organize daily tasks', description: '', keywords: ['todo', 'reminders'] },
      ],
      features: [
        {
          name: 'Reminders',
          description: 'Notifies you',
          userBenefit: 'Never forget',
          example: '',
        },
      ],
      websiteUrl: 'https://planner.example.test',
      sources: [
        {
          sourceName: 'Site',
          sourceUrl: 'https://planner.example.test',
          sourceType: 'official_website',
          verified: true,
        },
      ],
      platforms: ['web', 'windows', 'macos'],
      categoryIds: [productivity],
    }),
  ];

  for (const app of apps) {
    const id = await createApp(admin, app, { db });
    await transitionApp(admin, id, 'submit_for_review', { db });
    await transitionApp(admin, id, 'approve', { db });
    await transitionApp(admin, id, 'publish', { db });
  }
  // An unpublished app that must never show up.
  await createApp(admin, fixtureApp({ name: 'Fixture Hidden Splitter', slug: 'hidden-splitter' }), {
    db,
  });
}

const search = (params: Record<string, unknown>) =>
  searchCatalog(searchParamsSchema.parse(params), testDb());

describeDb('problem-based search', () => {
  useCleanDatabase();
  beforeEach(seed);

  it.each([
    ['I want to split expenses with my friends', 'fixture-splitter'],
    ['track my spending', 'fixture-ledger'],
    ['I want to scan documents using my phone', 'fixture-scanner'],
    ['find cheap flights', 'fixture-fares'],
    ['airfare deals', 'fixture-fares'],
    ['I want to organise my daily tasks', 'fixture-planner'], // British spelling via synonyms
    ['digitise receipts', 'fixture-scanner'],
  ])('"%s" ranks %s first', async (q, expected) => {
    const result = await search({ q });
    expect(result.items[0]?.slug).toBe(expected);
  });

  it('drops apps that share only one incidental word with a multi-word query', async () => {
    // Fixture Scanner mentions "share" (a synonym of "split") but nothing about expenses or friends.
    const result = await search({ q: 'I want to split expenses with my friends' });
    expect(result.items.map((a) => a.slug)).not.toContain('fixture-scanner');
  });

  it('never returns unpublished apps', async () => {
    const result = await search({ q: 'split expenses' });
    expect(result.items.map((a) => a.slug)).not.toContain('hidden-splitter');
  });

  it('finds apps by (misspelled) name', async () => {
    expect((await search({ q: 'fixture scaner' })).items[0]?.slug).toBe('fixture-scanner');
  });

  it('returns nothing for unrelated queries', async () => {
    const result = await search({ q: 'quantum chromodynamics lattice' });
    expect(result.total).toBe(0);
    expect(result.items).toEqual([]);
  });

  it('filters by category, pricing and platform', async () => {
    expect((await search({ category: 'finance' })).items.map((a) => a.slug).sort()).toEqual([
      'fixture-ledger',
      'fixture-splitter',
    ]);
    expect((await search({ pricing: 'paid' })).items.map((a) => a.slug)).toEqual([
      'fixture-scanner',
    ]);
    expect((await search({ platform: 'windows,macos' })).items.map((a) => a.slug)).toEqual([
      'fixture-planner',
    ]);
    expect((await search({ q: 'expenses', pricing: 'free' })).items.map((a) => a.slug)).toEqual([
      'fixture-ledger',
    ]);
  });

  it('sorts alphabetically and paginates', async () => {
    const page1 = await search({ sort: 'name', pageSize: 2, page: 1 });
    const page2 = await search({ sort: 'name', pageSize: 2, page: 2 });
    expect(page1.total).toBe(5);
    expect(page1.totalPages).toBe(3);
    expect([...page1.items, ...page2.items].map((a) => a.name)).toEqual([
      'Fixture Fares',
      'Fixture Ledger',
      'Fixture Planner',
      'Fixture Scanner',
    ]);
    const beyond = await search({ sort: 'name', pageSize: 2, page: 9 });
    expect(beyond.items).toEqual([]);
    expect(beyond.total).toBe(5);
  });

  it('suggests apps, categories and use cases while typing', async () => {
    const suggestions = await getSuggestions('fixture sc', testDb());
    expect(suggestions[0]).toMatchObject({ kind: 'app', slug: 'fixture-scanner' });
    const fin = await getSuggestions('fin', testDb());
    expect(fin.some((s) => s.kind === 'category' && s.slug === 'finance')).toBe(true);
    const useCases = await getSuggestions('cheap', testDb());
    expect(useCases.some((s) => s.kind === 'use_case' && s.label === 'Find cheap flights')).toBe(
      true,
    );
  });
});
