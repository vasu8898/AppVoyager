/** Fields shown in diffs, in editor order, with human labels. */
export const DIFF_FIELDS: { key: string; label: string }[] = [
  { key: 'status', label: 'Status' },
  { key: 'name', label: 'Name' },
  { key: 'slug', label: 'Slug' },
  { key: 'tagline', label: 'Tagline' },
  { key: 'shortDescription', label: 'Short description' },
  { key: 'whatItDoes', label: 'What it does' },
  { key: 'problemSolved', label: 'Problem solved' },
  { key: 'howItHelps', label: 'How it helps' },
  { key: 'targetAudience', label: 'Audience' },
  { key: 'realLifeExamples', label: 'Real-life examples' },
  { key: 'features', label: 'Features' },
  { key: 'useCases', label: 'Use cases' },
  { key: 'advantages', label: 'Advantages' },
  { key: 'limitations', label: 'Limitations' },
  { key: 'pricingModel', label: 'Pricing model' },
  { key: 'pricingDetails', label: 'Pricing details' },
  { key: 'platforms', label: 'Platforms' },
  { key: 'categoryIds', label: 'Categories' },
  { key: 'websiteUrl', label: 'Website' },
  { key: 'appStoreUrl', label: 'App Store' },
  { key: 'playStoreUrl', label: 'Google Play' },
  { key: 'logoUrl', label: 'Logo' },
  { key: 'sources', label: 'Sources' },
  { key: 'relations', label: 'Related apps' },
  { key: 'lastVerifiedAt', label: 'Last verified' },
  { key: 'isFeatured', label: 'Featured' },
  { key: 'isHiddenGem', label: 'Hidden gem' },
];

export interface FieldChange {
  key: string;
  label: string;
  before: string;
  after: string;
}

function render(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    return value
      .map((item) =>
        typeof item === 'object' && item !== null
          ? Object.entries(item as Record<string, unknown>)
              .filter(([, v]) => v !== '' && v !== null && !(Array.isArray(v) && v.length === 0))
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
              .join('; ')
          : String(item),
      )
      .map((line) => `• ${line}`)
      .join('\n');
  }
  return (
    Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== '' && v !== null && v !== undefined)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join('\n') || '—'
  );
}

/** Field-by-field differences between two content snapshots. */
export function diffSnapshots(
  before: Record<string, unknown> | null,
  after: Record<string, unknown>,
): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const { key, label } of DIFF_FIELDS) {
    const a = render(before?.[key]);
    const b = render(after[key]);
    if (a !== b) changes.push({ key, label, before: a, after: b });
  }
  return changes;
}
