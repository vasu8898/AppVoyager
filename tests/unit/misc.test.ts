import { describe, expect, it } from 'vitest';
import { diffSnapshots } from '@/lib/revision-diff';
import { sniffImage } from '@/lib/images';
import { mergeSources, publishReadiness } from '@/server/services/admin-apps';
import { appInputSchema } from '@/lib/validation';

describe('revision diffs', () => {
  it('lists only changed fields with readable values', () => {
    const changes = diffSnapshots(
      { tagline: 'Old', features: [{ name: 'Sync', description: '' }], status: 'draft' },
      { tagline: 'New', features: [{ name: 'Sync', description: '' }], status: 'in_review' },
    );
    expect(changes.map((c) => c.key)).toEqual(['status', 'tagline']);
    expect(changes[1]).toMatchObject({ before: 'Old', after: 'New' });
    expect(diffSnapshots(null, { advantages: ['Fast'] })[0]).toMatchObject({
      before: '—',
      after: '• Fast',
    });
  });
});

describe('image sniffing', () => {
  it('recognises real image headers and rejects others', () => {
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))?.type).toBe('image/png');
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.type).toBe('image/jpeg');
    expect(sniffImage(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
  });
});

describe('publish readiness', () => {
  const complete = appInputSchema.parse({
    name: 'X',
    slug: 'x',
    websiteUrl: 'https://x.example.com',
    tagline: 't',
    shortDescription: 's',
    whatItDoes: 'w',
    problemSolved: 'p',
    categoryIds: ['11111111-1111-4111-8111-111111111111'],
    features: [{ name: 'F', userBenefit: 'b' }],
    realLifeExamples: ['e'],
    advantages: ['a'],
    limitations: ['l'],
    sources: [{ sourceName: 'S', sourceUrl: 'https://x.example.com', verified: true }],
    lastVerifiedAt: '2026-12-01',
  });
  it('passes a complete profile', () => expect(publishReadiness(complete).ready).toBe(true));
  it('explains what is missing', () => {
    const r = publishReadiness({ ...complete, sources: [], limitations: [] });
    expect(r.ready).toBe(false);
    expect(r.errors).toEqual(['Verify at least one source.', 'List at least one limitation.']);
  });
});

describe('mergeSources', () => {
  it('keeps the original verification time and clears it when unticked', () => {
    const verifiedAt = new Date('2026-11-01');
    const existing = [
      {
        sourceName: 'S',
        sourceUrl: 'https://s.example.com',
        sourceType: 'other' as const,
        notes: '',
        retrievedAt: null,
        verifiedAt,
        verifiedBy: 'u1',
      },
    ];
    const kept = mergeSources(
      existing,
      [
        {
          sourceName: 'S',
          sourceUrl: 'https://S.example.com',
          sourceType: 'other',
          notes: '',
          verified: true,
        },
      ],
      'u2',
    );
    expect(kept[0]).toMatchObject({ verifiedAt, verifiedBy: 'u1' });
    const cleared = mergeSources(
      existing,
      [
        {
          sourceName: 'S',
          sourceUrl: 'https://s.example.com',
          sourceType: 'other',
          notes: '',
          verified: false,
        },
      ],
      'u2',
    );
    expect(cleared[0]).toMatchObject({ verifiedAt: null, verifiedBy: null });
  });
});
