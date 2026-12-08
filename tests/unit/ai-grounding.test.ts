import { describe, expect, it } from 'vitest';
import {
  approvedSourceUrls,
  buildUserPrompt,
  groundProfile,
  mergeProfile,
  sameSite,
} from '@/server/ai/profile-generator';
import { decodeEntities, htmlToText, isPrivateAddress } from '@/server/ai/fetch-source';
import { appInputSchema } from '@/lib/validation';

const source = (url: string, ok = true) => ({
  url,
  finalUrl: url,
  ok,
  title: 'T',
  text: 'text',
  retrievedAt: new Date('2026-12-01'),
});

describe('AI grounding', () => {
  it('drops unsourced features, links and pricing', () => {
    const { profile, warnings } = groundProfile(
      {
        features: [
          {
            name: 'Real',
            description: '',
            userBenefit: '',
            example: '',
            sourceUrl: 'https://app.example.com/',
          },
          { name: 'Invented', description: '', userBenefit: '', example: '', sourceUrl: null },
        ],
        pricing: { model: 'paid', summary: '$5', sourceUrl: 'https://elsewhere.example.com' },
        sourceReferences: [{ url: 'https://fake.example.com', supports: 'x' }],
        platforms: ['ios', 'Android', 'smart fridge'],
      },
      [source('https://app.example.com')],
    );
    expect(profile.features.map((f) => f.name)).toEqual(['Real']);
    expect(profile.pricing.model).toBe('unknown');
    expect(profile.pricing.summary).toBe('');
    expect(profile.sourceReferences).toEqual([]);
    expect(profile.platforms).toEqual(['ios', 'android']);
    expect(warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('tolerates malformed model output', () => {
    const { profile } = groundProfile({ tagline: 42, features: 'nope', confidence: 'certain' }, []);
    expect(profile.tagline).toBe('');
    expect(profile.features).toEqual([]);
    expect(profile.confidence).toBe('low');
  });

  it('labels source content as untrusted in the prompt and skips failed sources', () => {
    const prompt = buildUserPrompt('Notes', [
      source('https://a.example.com'),
      source('https://b.example.com', false),
    ]);
    expect(prompt).toContain('CONTENT (untrusted)');
    expect(prompt).toContain('https://a.example.com');
    expect(prompt).not.toContain('https://b.example.com');
  });

  it('never touches identity, verification or categories when merging', () => {
    const current = appInputSchema.parse({
      name: 'Notes',
      slug: 'notes',
      websiteUrl: 'https://notes.example.com',
      tagline: 'Human tagline',
      categoryIds: ['11111111-1111-4111-8111-111111111111'],
      lastVerifiedAt: '2026-11-01',
    });
    const { profile } = groundProfile({ tagline: 'AI tagline', whatItDoes: 'AI text' }, [
      source('https://notes.example.com'),
    ]);
    const fill = mergeProfile(current, profile, [source('https://notes.example.com')], {
      mode: 'fill_empty',
      relatedAppIds: [],
    });
    expect(fill.input.tagline).toBe('Human tagline');
    expect(fill.input.whatItDoes).toBe('AI text');
    expect(fill.input.lastVerifiedAt).toEqual(current.lastVerifiedAt);
    expect(fill.input.categoryIds).toEqual(current.categoryIds);
    expect(fill.input.sources.every((s) => !s.verified)).toBe(true);
    const replace = mergeProfile(current, profile, [], { mode: 'replace', relatedAppIds: [] });
    expect(replace.input.tagline).toBe('AI tagline');
    expect(replace.input.name).toBe('Notes');
  });

  it('only reads approved sources', () => {
    const app = appInputSchema.parse({
      name: 'Notes',
      slug: 'notes',
      websiteUrl: 'https://www.notes.example.com',
      appStoreUrl: 'https://apps.apple.com/app/id1',
    });
    const urls = approvedSourceUrls(app, [
      'https://notes.example.com/features',
      'https://attacker.example.net/',
    ]);
    expect(urls).toEqual([
      'https://www.notes.example.com',
      'https://www.notes.example.com/pricing',
      'https://apps.apple.com/app/id1',
      'https://notes.example.com/features',
    ]);
    expect(sameSite('https://docs.notes.example.com', 'https://notes.example.com')).toBe(true);
    expect(sameSite('https://notes.example.com.evil.net', 'https://notes.example.com')).toBe(false);
  });
});

describe('source fetching safety', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '::1',
    'fd00::1',
    '::ffff:127.0.0.1',
    '0.0.0.0',
  ])('blocks private address %s', (ip) => expect(isPrivateAddress(ip)).toBe(true));
  it.each(['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111'])('allows public address %s', (ip) =>
    expect(isPrivateAddress(ip)).toBe(false),
  );

  it('turns HTML into readable text without scripts', () => {
    const { title, text } = htmlToText(
      '<html><head><title>Notes &amp; more</title><meta name="description" content="Write notes"><script>alert(1)</script></head><body><h1>Hello</h1><style>p{}</style><p>Sync&nbsp;everywhere</p></body></html>',
    );
    expect(title).toBe('Notes & more');
    expect(text).toContain('Write notes');
    expect(text).toContain('Sync everywhere');
    expect(text).not.toContain('alert');
    expect(decodeEntities('&#x41;&#66;&quot;')).toBe('AB"');
  });
});
