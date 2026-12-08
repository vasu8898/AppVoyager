import { describe, expect, it } from 'vitest';
import {
  appInputSchema,
  feedbackInputSchema,
  fieldErrors,
  searchParamsSchema,
} from '@/lib/validation';
import { slugify, truncate } from '@/lib/utils';
import { safeNextPath } from '@/lib/safe-redirect';

describe('appInputSchema', () => {
  it('normalises and de-duplicates editor input', () => {
    const parsed = appInputSchema.parse({
      name: '  Splitter ',
      slug: 'Splitter',
      targetAudience: ['Students', 'students', ' '],
      websiteUrl: '',
      categoryIds: ['11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111'],
      sources: [
        { sourceName: 'A', sourceUrl: 'https://a.example.com', verified: true },
        { sourceName: 'A again', sourceUrl: 'https://A.example.com' },
      ],
    });
    expect(parsed.name).toBe('Splitter');
    expect(parsed.slug).toBe('splitter');
    expect(parsed.targetAudience).toEqual(['Students']);
    expect(parsed.websiteUrl).toBeNull();
    expect(parsed.categoryIds).toHaveLength(1);
    expect(parsed.primaryCategoryId).toBe('11111111-1111-4111-8111-111111111111');
    expect(parsed.sources).toHaveLength(1);
    expect(parsed.pricingModel).toBe('unknown');
  });

  it('rejects unsafe URLs and bad slugs with field paths', () => {
    const result = appInputSchema.safeParse({
      name: 'X',
      slug: 'bad slug!',
      websiteUrl: 'javascript:alert(1)',
      sources: [{ sourceName: 'S', sourceUrl: 'ftp://files.example.com' }],
    });
    expect(result.success).toBe(false);
    const errors = fieldErrors(result.error!);
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining(['slug', 'websiteUrl', 'sources.0.sourceUrl']),
    );
  });

  it('refuses a verification date in the future', () => {
    const tomorrow = new Date(Date.now() + 3 * 86_400_000).toISOString();
    expect(
      appInputSchema.safeParse({ name: 'X', slug: 'x', lastVerifiedAt: tomorrow }).success,
    ).toBe(false);
  });
});

describe('searchParamsSchema', () => {
  it('accepts comma lists, drops unknown values and clamps paging', () => {
    const p = searchParamsSchema.parse({
      q: '  split   bills ',
      pricing: 'free,bogus,free',
      platform: ['ios', 'nope'],
      page: '-3',
      pageSize: '9999',
      sort: 'weird',
    });
    expect(p).toMatchObject({
      q: 'split bills',
      pricing: ['free'],
      platform: ['ios'],
      page: 1,
      sort: 'relevance',
    });
    expect(p.pageSize).toBe(24);
  });

  it('ignores invalid category slugs', () => {
    expect(searchParamsSchema.parse({ category: "x'; drop table" }).category).toBeNull();
  });
});

describe('feedbackInputSchema', () => {
  it('requires a message and validates optional email', () => {
    expect(feedbackInputSchema.safeParse({ kind: 'general', message: 'hi' }).success).toBe(false);
    expect(
      feedbackInputSchema.safeParse({ kind: 'general', message: 'hello there', email: 'nope' })
        .success,
    ).toBe(false);
    expect(
      feedbackInputSchema.parse({ kind: 'general', message: 'hello there', email: '' }).email,
    ).toBeNull();
  });
});

describe('utils', () => {
  it('slugifies human text', () => {
    expect(slugify('Health & Fitness')).toBe('health-and-fitness');
    expect(slugify('  Café Über-App!! ')).toBe('cafe-uber-app');
  });
  it('truncates on word boundaries', () => {
    expect(truncate('Split bills with friends easily', 20)).toBe('Split bills with…');
  });
  it('only allows same-site redirect targets', () => {
    expect(safeNextPath('/saved')).toBe('/saved');
    expect(safeNextPath('//evil.example')).toBe('/');
    expect(safeNextPath('https://evil.example')).toBe('/');
    expect(safeNextPath('/\\evil.example')).toBe('/');
    expect(safeNextPath(null, '/x')).toBe('/x');
  });
});
