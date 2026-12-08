'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import {
  AUDIENCE_SUGGESTIONS,
  PLATFORM_LABELS,
  PRICING_LABELS,
  RESOURCE_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
} from '@/lib/constants';
import {
  PLATFORMS,
  PRICING_MODELS,
  RELATION_TYPES,
  RESOURCE_TYPES,
  SOURCE_TYPES,
  type ContentStatus,
  type Platform,
  type PricingModel,
  type RelationType,
  type ResourceType,
  type SourceType,
} from '@/lib/domain';
import { cn, formatDate, slugify } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Checkbox,
  FieldError,
  FieldHint,
  Input,
  Label,
  Select,
  Textarea,
} from '@/components/ui/input';

// ---------------------------------------------------------------------------
// Editor state (form-friendly version of AppInput)
// ---------------------------------------------------------------------------

export interface EditorSource {
  sourceName: string;
  sourceUrl: string;
  sourceType: SourceType;
  notes: string;
  verified: boolean;
  retrievedAt?: string | null;
  verifiedAt?: string | null;
}

export interface EditorState {
  name: string;
  slug: string;
  resourceType: ResourceType;
  tagline: string;
  shortDescription: string;
  whatItDoes: string;
  problemSolved: string;
  howItHelps: string;
  targetAudience: string[];
  advantages: string[];
  limitations: string[];
  realLifeExamples: string[];
  logoUrl: string;
  websiteUrl: string;
  appStoreUrl: string;
  playStoreUrl: string;
  pricingModel: PricingModel;
  pricingDetails: {
    hasFreePlan: boolean | null;
    hasPaidPlan: boolean | null;
    summary: string;
    subscriptionInfo: string;
    limitations: string;
    pricingUrl: string;
  };
  isFeatured: boolean;
  isHiddenGem: boolean;
  lastVerifiedAt: string;
  categoryIds: string[];
  primaryCategoryId: string | null;
  platforms: Platform[];
  features: { name: string; description: string; userBenefit: string; example: string }[];
  useCases: { title: string; description: string; keywords: string }[];
  sources: EditorSource[];
  relations: { relatedAppId: string; relationType: RelationType; note: string }[];
}

export const EMPTY_EDITOR_STATE: EditorState = {
  name: '',
  slug: '',
  resourceType: 'app',
  tagline: '',
  shortDescription: '',
  whatItDoes: '',
  problemSolved: '',
  howItHelps: '',
  targetAudience: [],
  advantages: [],
  limitations: [],
  realLifeExamples: [],
  logoUrl: '',
  websiteUrl: '',
  appStoreUrl: '',
  playStoreUrl: '',
  pricingModel: 'unknown',
  pricingDetails: {
    hasFreePlan: null,
    hasPaidPlan: null,
    summary: '',
    subscriptionInfo: '',
    limitations: '',
    pricingUrl: '',
  },
  isFeatured: false,
  isHiddenGem: false,
  lastVerifiedAt: '',
  categoryIds: [],
  primaryCategoryId: null,
  platforms: [],
  features: [],
  useCases: [],
  sources: [],
  relations: [],
};

/** Editor state -> API payload (AppInput). Empty rows are dropped. */
export function toPayload(s: EditorState) {
  return {
    ...s,
    logoUrl: s.logoUrl || null,
    websiteUrl: s.websiteUrl || null,
    appStoreUrl: s.appStoreUrl || null,
    playStoreUrl: s.playStoreUrl || null,
    lastVerifiedAt: s.lastVerifiedAt || null,
    targetAudience: s.targetAudience.filter((x) => x.trim()),
    advantages: s.advantages.filter((x) => x.trim()),
    limitations: s.limitations.filter((x) => x.trim()),
    realLifeExamples: s.realLifeExamples.filter((x) => x.trim()),
    features: s.features.filter((f) => f.name.trim() || f.description.trim()),
    useCases: s.useCases
      .filter((u) => u.title.trim())
      .map((u) => ({
        ...u,
        keywords: u.keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
      })),
    sources: s.sources
      .filter((x) => x.sourceUrl.trim())
      .map(({ retrievedAt: _r, verifiedAt: _v, ...rest }) => ({
        ...rest,
        sourceName: rest.sourceName || rest.sourceUrl,
      })),
    relations: s.relations.filter((r) => r.relatedAppId),
  };
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

function Field({
  id,
  label,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1.5">{children}</div>
      {hint && !error ? <FieldHint id={`${id}-hint`}>{hint}</FieldHint> : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function Panel({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-[var(--radius-surface)] border border-line bg-white p-5 sm:p-6"
    >
      <h2 id={id} className="font-sans text-base font-semibold">
        {title}
      </h2>
      {description ? <p className="mt-1 text-sm text-slate">{description}</p> : null}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function move<T>(list: T[], index: number, delta: number): T[] {
  const next = [...list];
  const target = index + delta;
  if (target < 0 || target >= next.length) return list;
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

function RowControls({
  index,
  count,
  onMove,
  onRemove,
  label,
}: {
  index: number;
  count: number;
  onMove: (d: number) => void;
  onRemove: () => void;
  label: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onMove(-1)}
        disabled={index === 0}
        aria-label={`Move ${label} up`}
      >
        <ArrowUp aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onMove(1)}
        disabled={index === count - 1}
        aria-label={`Move ${label} down`}
      >
        <ArrowDown aria-hidden />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${label}`}>
        <Trash2 className="text-danger" aria-hidden />
      </Button>
    </div>
  );
}

function StringList({
  id,
  label,
  items,
  onChange,
  placeholder,
  multiline = false,
  error,
  hint,
  addLabel,
}: {
  id: string;
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  multiline?: boolean;
  error?: string;
  hint?: string;
  addLabel: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{label}</legend>
      {hint ? <FieldHint>{hint}</FieldHint> : null}
      <ul className="mt-2 space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2">
            {multiline ? (
              <Textarea
                id={`${id}-${i}`}
                aria-label={`${label} ${i + 1}`}
                value={item}
                rows={2}
                className="min-h-0"
                placeholder={placeholder}
                onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ) : (
              <Input
                id={`${id}-${i}`}
                aria-label={`${label} ${i + 1}`}
                value={item}
                placeholder={placeholder}
                onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
              />
            )}
            <RowControls
              index={i}
              count={items.length}
              label={`${label} ${i + 1}`}
              onMove={(d) => onChange(move(items, i, d))}
              onRemove={() => onChange(items.filter((_, j) => j !== i))}
            />
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        size="sm"
        className="mt-2"
        onClick={() => onChange([...items, ''])}
      >
        <Plus aria-hidden /> {addLabel}
      </Button>
      <FieldError message={error} />
    </fieldset>
  );
}

function TriState({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: boolean | null;
  onChange: (v: boolean | null) => void;
}) {
  return (
    <Field id={id} label={label}>
      <Select
        id={id}
        value={value === null ? '' : value ? 'yes' : 'no'}
        onChange={(e) => onChange(e.target.value === '' ? null : e.target.value === 'yes')}
      >
        <option value="">Not verified</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </Select>
    </Field>
  );
}

async function uploadImage(file: File, folder: string): Promise<string> {
  const body = new FormData();
  body.set('file', file);
  body.set('folder', folder);
  const res = await fetch('/api/v1/admin/uploads', { method: 'POST', body });
  const data = (await res.json().catch(() => null)) as {
    url?: string;
    error?: { message: string };
  } | null;
  if (!res.ok || !data?.url) throw new Error(data?.error?.message ?? 'Upload failed');
  return data.url;
}

export function ImageUploadButton({
  folder,
  onUploaded,
}: {
  folder: string;
  onUploaded: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <label
        className={cn(
          'inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-line bg-white px-3 text-sm hover:bg-mist',
          busy && 'opacity-60',
        )}
      >
        <Upload className="size-4" aria-hidden />
        {busy ? 'Uploading…' : 'Upload'}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            setError(null);
            try {
              onUploaded(await uploadImage(file, folder));
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Upload failed');
            } finally {
              setBusy(false);
              e.target.value = '';
            }
          }}
        />
      </label>
      <FieldError message={error ?? undefined} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// The editor
// ---------------------------------------------------------------------------

export function AppEditor({
  appId,
  initial,
  status,
  categories,
  appOptions,
  onDirtyChange,
}: {
  onDirtyChange?: (dirty: boolean) => void;
  appId: string | null;
  initial: EditorState;
  status: ContentStatus | null;
  categories: { id: string; name: string }[];
  appOptions: { id: string; name: string; status: ContentStatus }[];
}) {
  const router = useRouter();
  const [state, setState] = useState<EditorState>(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(appId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{
    tone: 'success' | 'danger' | 'info';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [changeSummary, setChangeSummary] = useState('');
  const initialJson = useMemo(() => JSON.stringify(initial), [initial]);
  const dirty = JSON.stringify(state) !== initialJson;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const set = <K extends keyof EditorState>(key: K, value: EditorState[K]) =>
    setState((s) => ({ ...s, [key]: value }));
  const setPricing = (patch: Partial<EditorState['pricingDetails']>) =>
    setState((s) => ({ ...s, pricingDetails: { ...s.pricingDetails, ...patch } }));
  const err = (key: string) => errors[key];
  const describedBy = (id: string, key: string) => (errors[key] ? `${id}-error` : undefined);

  async function save() {
    setSaving(true);
    setErrors({});
    setMessage(null);
    const payload = toPayload(state);
    try {
      const res = await fetch(appId ? `/api/v1/admin/apps/${appId}` : '/api/v1/admin/apps', {
        method: appId ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          appId ? { app: payload, changeSummary: changeSummary || undefined } : payload,
        ),
      });
      const data = (await res.json().catch(() => null)) as {
        id?: string;
        status?: ContentStatus;
        statusChanged?: boolean;
        error?: { message: string; fields?: Record<string, string> };
      } | null;
      if (!res.ok) {
        setErrors(data?.error?.fields ?? {});
        setMessage({ tone: 'danger', text: data?.error?.message ?? 'Could not save. Try again.' });
        return;
      }
      if (!appId && data?.id) {
        router.push(`/admin/apps/${data.id}?created=1`);
        return;
      }
      setChangeSummary('');
      setMessage({
        tone: 'success',
        text:
          data?.statusChanged && data.status === 'in_review'
            ? 'Saved. Because the content changed, it went back to review.'
            : 'Saved.',
      });
      router.refresh();
    } catch {
      setMessage({
        tone: 'danger',
        text: 'Could not reach the server. Your changes are still here; try again.',
      });
    } finally {
      setSaving(false);
    }
  }

  const relatedChoices = appOptions.filter((a) => a.id !== appId);

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      aria-describedby={message ? 'editor-message' : undefined}
    >
      {message ? (
        <div id="editor-message">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      ) : null}

      <Panel
        id="basics"
        title="Basic information"
        description="What visitors see first. Keep the tagline under about 12 words."
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Field id="name" label="App name" error={err('name')}>
            <Input
              id="name"
              value={state.name}
              required
              aria-invalid={Boolean(err('name'))}
              aria-describedby={describedBy('name', 'name')}
              onChange={(e) => {
                const name = e.target.value;
                setState((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(name) }));
              }}
            />
          </Field>
          <Field
            id="slug"
            label="URL slug"
            error={err('slug')}
            hint={`appvoyager.in/apps/${state.slug || 'your-app'}`}
          >
            <Input
              id="slug"
              value={state.slug}
              required
              aria-invalid={Boolean(err('slug'))}
              aria-describedby={err('slug') ? 'slug-error' : 'slug-hint'}
              onChange={(e) => {
                setSlugTouched(true);
                set('slug', e.target.value.toLowerCase());
              }}
            />
          </Field>
          <Field id="resourceType" label="Type">
            <Select
              id="resourceType"
              value={state.resourceType}
              onChange={(e) => set('resourceType', e.target.value as ResourceType)}
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {RESOURCE_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="tagline" label="Tagline" error={err('tagline')}>
            <Input
              id="tagline"
              value={state.tagline}
              maxLength={160}
              onChange={(e) => set('tagline', e.target.value)}
            />
          </Field>
        </div>
        <Field
          id="shortDescription"
          label="Short description"
          error={err('shortDescription')}
          hint="One or two sentences: what it is and who it is for."
        >
          <Textarea
            id="shortDescription"
            rows={2}
            maxLength={400}
            value={state.shortDescription}
            onChange={(e) => set('shortDescription', e.target.value)}
          />
        </Field>
        <div className="grid items-end gap-3 md:grid-cols-[1fr_auto]">
          <Field
            id="logoUrl"
            label="Logo URL"
            error={err('logoUrl')}
            hint="Upload the official logo or paste a link to it."
          >
            <Input
              id="logoUrl"
              value={state.logoUrl}
              placeholder="https://…"
              onChange={(e) => set('logoUrl', e.target.value)}
            />
          </Field>
          <div className="md:pb-5">
            <ImageUploadButton folder="logos" onUploaded={(url) => set('logoUrl', url)} />
          </div>
        </div>
      </Panel>

      <Panel
        id="links"
        title="Official links"
        description="Only official URLs. The AI assistant reads from these."
      >
        <div className="grid gap-5 md:grid-cols-3">
          <Field id="websiteUrl" label="Official website" error={err('websiteUrl')}>
            <Input
              id="websiteUrl"
              type="url"
              value={state.websiteUrl}
              placeholder="https://"
              onChange={(e) => set('websiteUrl', e.target.value)}
            />
          </Field>
          <Field id="appStoreUrl" label="App Store link" error={err('appStoreUrl')}>
            <Input
              id="appStoreUrl"
              type="url"
              value={state.appStoreUrl}
              placeholder="https://apps.apple.com/…"
              onChange={(e) => set('appStoreUrl', e.target.value)}
            />
          </Field>
          <Field id="playStoreUrl" label="Google Play link" error={err('playStoreUrl')}>
            <Input
              id="playStoreUrl"
              type="url"
              value={state.playStoreUrl}
              placeholder="https://play.google.com/…"
              onChange={(e) => set('playStoreUrl', e.target.value)}
            />
          </Field>
        </div>
      </Panel>

      <Panel
        id="explanation"
        title="Explanation"
        description="Simple English, no marketing language. Always say why something matters."
      >
        <Field id="whatItDoes" label="What does this app do?" error={err('whatItDoes')}>
          <Textarea
            id="whatItDoes"
            rows={4}
            value={state.whatItDoes}
            onChange={(e) => set('whatItDoes', e.target.value)}
          />
        </Field>
        <Field id="problemSolved" label="What problem does it solve?" error={err('problemSolved')}>
          <Textarea
            id="problemSolved"
            rows={3}
            value={state.problemSolved}
            onChange={(e) => set('problemSolved', e.target.value)}
          />
        </Field>
        <Field id="howItHelps" label="How does it make life easier?" error={err('howItHelps')}>
          <Textarea
            id="howItHelps"
            rows={3}
            value={state.howItHelps}
            onChange={(e) => set('howItHelps', e.target.value)}
          />
        </Field>
        <StringList
          id="realLifeExamples"
          label="Real-life examples"
          hint="3–5 realistic scenarios of someone using it."
          items={state.realLifeExamples}
          multiline
          onChange={(v) => set('realLifeExamples', v)}
          error={err('realLifeExamples')}
          addLabel="Add example"
        />
      </Panel>

      <Panel id="audience" title="Audience and classification">
        <fieldset>
          <legend className="text-sm font-medium">Categories</legend>
          <FieldHint>
            Tick up to five. The primary category is used in breadcrumbs and cards.
          </FieldHint>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => {
              const checked = state.categoryIds.includes(c.id);
              return (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2"
                >
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={checked}
                      onChange={() =>
                        setState((s) => {
                          const ids = checked
                            ? s.categoryIds.filter((x) => x !== c.id)
                            : [...s.categoryIds, c.id];
                          const primary = ids.includes(s.primaryCategoryId ?? '')
                            ? s.primaryCategoryId
                            : (ids[0] ?? null);
                          return { ...s, categoryIds: ids, primaryCategoryId: primary };
                        })
                      }
                    />
                    {c.name}
                  </label>
                  {checked ? (
                    <label className="flex items-center gap-1 text-xs text-slate">
                      <input
                        type="radio"
                        name="primaryCategory"
                        className="accent-blue"
                        checked={state.primaryCategoryId === c.id}
                        onChange={() => set('primaryCategoryId', c.id)}
                      />
                      Primary
                    </label>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <FieldError message={err('categoryIds')} />
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium">Supported platforms</legend>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {PLATFORMS.map((p) => (
              <li key={p}>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={state.platforms.includes(p)}
                    onChange={() =>
                      set(
                        'platforms',
                        state.platforms.includes(p)
                          ? state.platforms.filter((x) => x !== p)
                          : [...state.platforms, p],
                      )
                    }
                  />
                  {PLATFORM_LABELS[p]}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <div>
          <StringList
            id="targetAudience"
            label="Who should use it?"
            items={state.targetAudience}
            onChange={(v) => set('targetAudience', v)}
            addLabel="Add audience"
          />
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggested audiences">
            {AUDIENCE_SUGGESTIONS.filter((a) => !state.targetAudience.includes(a)).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => set('targetAudience', [...state.targetAudience, a])}
                className="rounded-full border border-dashed border-line-strong px-2.5 py-0.5 text-xs text-slate hover:border-navy/40 hover:text-ink"
              >
                + {a}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={state.isFeatured}
              onChange={(e) => set('isFeatured', e.target.checked)}
            />
            Feature in “Apps you should know”
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={state.isHiddenGem}
              onChange={(e) => set('isHiddenGem', e.target.checked)}
            />
            Mark as a hidden gem
          </label>
        </div>
      </Panel>

      <Panel
        id="features"
        title="Most useful features"
        description="For each feature: what it does, why it matters, and a practical example."
      >
        <ul className="space-y-4">
          {state.features.map((f, i) => (
            <li key={i} className="rounded-lg border border-line p-4">
              <div className="flex items-start gap-2">
                <Field
                  id={`feature-${i}-name`}
                  label="Feature name"
                  error={err(`features.${i}.name`)}
                  className="flex-1"
                >
                  <Input
                    id={`feature-${i}-name`}
                    value={f.name}
                    onChange={(e) =>
                      set(
                        'features',
                        state.features.map((x, j) =>
                          j === i ? { ...x, name: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </Field>
                <div className="pt-6">
                  <RowControls
                    index={i}
                    count={state.features.length}
                    label={`feature ${f.name || i + 1}`}
                    onMove={(d) => set('features', move(state.features, i, d))}
                    onRemove={() =>
                      set(
                        'features',
                        state.features.filter((_, j) => j !== i),
                      )
                    }
                  />
                </div>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {(['description', 'userBenefit', 'example'] as const).map((key) => (
                  <Field
                    key={key}
                    id={`feature-${i}-${key}`}
                    label={
                      key === 'description'
                        ? 'What it does'
                        : key === 'userBenefit'
                          ? 'Why it matters'
                          : 'Practical example'
                    }
                  >
                    <Textarea
                      id={`feature-${i}-${key}`}
                      rows={3}
                      value={f[key]}
                      onChange={(e) =>
                        set(
                          'features',
                          state.features.map((x, j) =>
                            j === i ? { ...x, [key]: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </Field>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            set('features', [
              ...state.features,
              { name: '', description: '', userBenefit: '', example: '' },
            ])
          }
        >
          <Plus aria-hidden /> Add feature
        </Button>
        <FieldError message={err('features')} />
      </Panel>

      <Panel
        id="use-cases"
        title="Use cases (search)"
        description="Phrase titles like a goal someone would type: “Split expenses with friends”. They drive problem-based search."
      >
        <ul className="space-y-3">
          {state.useCases.map((u, i) => (
            <li
              key={i}
              className="grid gap-3 rounded-lg border border-line p-4 md:grid-cols-[1fr_1fr_auto]"
            >
              <Field id={`usecase-${i}-title`} label="Goal" error={err(`useCases.${i}.title`)}>
                <Input
                  id={`usecase-${i}-title`}
                  value={u.title}
                  onChange={(e) =>
                    set(
                      'useCases',
                      state.useCases.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)),
                    )
                  }
                />
              </Field>
              <Field id={`usecase-${i}-keywords`} label="Keywords (comma separated)">
                <Input
                  id={`usecase-${i}-keywords`}
                  value={u.keywords}
                  placeholder="roommates, trips"
                  onChange={(e) =>
                    set(
                      'useCases',
                      state.useCases.map((x, j) =>
                        j === i ? { ...x, keywords: e.target.value } : x,
                      ),
                    )
                  }
                />
              </Field>
              <div className="md:pt-6">
                <RowControls
                  index={i}
                  count={state.useCases.length}
                  label={`use case ${i + 1}`}
                  onMove={(d) => set('useCases', move(state.useCases, i, d))}
                  onRemove={() =>
                    set(
                      'useCases',
                      state.useCases.filter((_, j) => j !== i),
                    )
                  }
                />
              </div>
              <Field
                id={`usecase-${i}-description`}
                label="Description (optional)"
                className="md:col-span-2"
              >
                <Input
                  id={`usecase-${i}-description`}
                  value={u.description}
                  onChange={(e) =>
                    set(
                      'useCases',
                      state.useCases.map((x, j) =>
                        j === i ? { ...x, description: e.target.value } : x,
                      ),
                    )
                  }
                />
              </Field>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            set('useCases', [...state.useCases, { title: '', description: '', keywords: '' }])
          }
        >
          <Plus aria-hidden /> Add use case
        </Button>
      </Panel>

      <Panel
        id="pricing"
        title="Pricing"
        description="Only from an official pricing page. Leave “Not verified” rather than guessing; prices change."
      >
        <div className="grid gap-5 md:grid-cols-3">
          <Field id="pricingModel" label="Pricing model">
            <Select
              id="pricingModel"
              value={state.pricingModel}
              onChange={(e) => set('pricingModel', e.target.value as PricingModel)}
            >
              {PRICING_MODELS.map((p) => (
                <option key={p} value={p}>
                  {PRICING_LABELS[p]}
                </option>
              ))}
            </Select>
          </Field>
          <TriState
            id="hasFreePlan"
            label="Free plan available?"
            value={state.pricingDetails.hasFreePlan}
            onChange={(v) => setPricing({ hasFreePlan: v })}
          />
          <TriState
            id="hasPaidPlan"
            label="Paid plans available?"
            value={state.pricingDetails.hasPaidPlan}
            onChange={(v) => setPricing({ hasPaidPlan: v })}
          />
        </div>
        <Field
          id="pricingSummary"
          label="Summary"
          hint="Plain words, e.g. “Free for personal use; teams pay per user.” Avoid exact prices unless verified today."
        >
          <Textarea
            id="pricingSummary"
            rows={2}
            value={state.pricingDetails.summary}
            onChange={(e) => setPricing({ summary: e.target.value })}
          />
        </Field>
        <div className="grid gap-5 md:grid-cols-2">
          <Field id="subscriptionInfo" label="Subscription information">
            <Textarea
              id="subscriptionInfo"
              rows={2}
              value={state.pricingDetails.subscriptionInfo}
              onChange={(e) => setPricing({ subscriptionInfo: e.target.value })}
            />
          </Field>
          <Field id="pricingLimitations" label="Important limitations">
            <Textarea
              id="pricingLimitations"
              rows={2}
              value={state.pricingDetails.limitations}
              onChange={(e) => setPricing({ limitations: e.target.value })}
            />
          </Field>
        </div>
        <Field
          id="pricingUrl"
          label="Official pricing page"
          error={err('pricingDetails.pricingUrl')}
        >
          <Input
            id="pricingUrl"
            type="url"
            value={state.pricingDetails.pricingUrl}
            placeholder="https://…/pricing"
            onChange={(e) => setPricing({ pricingUrl: e.target.value })}
          />
        </Field>
      </Panel>

      <Panel
        id="pros-cons"
        title="Advantages and limitations"
        description="Be honest. Every published profile needs at least one of each."
      >
        <div className="grid gap-6 md:grid-cols-2">
          <StringList
            id="advantages"
            label="Advantages"
            items={state.advantages}
            onChange={(v) => set('advantages', v)}
            error={err('advantages')}
            addLabel="Add advantage"
          />
          <StringList
            id="limitations"
            label="Limitations"
            items={state.limitations}
            onChange={(v) => set('limitations', v)}
            error={err('limitations')}
            addLabel="Add limitation"
          />
        </div>
      </Panel>

      <Panel
        id="relations"
        title="Alternatives and complementary apps"
        description="Link other apps in the catalogue and explain the difference."
      >
        <ul className="space-y-3">
          {state.relations.map((r, i) => (
            <li
              key={i}
              className="grid gap-3 rounded-lg border border-line p-4 md:grid-cols-[1fr_12rem_auto]"
            >
              <Field
                id={`relation-${i}-app`}
                label="App"
                error={err(`relations.${i}.relatedAppId`) ?? err('relations')}
              >
                <Select
                  id={`relation-${i}-app`}
                  value={r.relatedAppId}
                  onChange={(e) =>
                    set(
                      'relations',
                      state.relations.map((x, j) =>
                        j === i ? { ...x, relatedAppId: e.target.value } : x,
                      ),
                    )
                  }
                >
                  <option value="">Choose an app…</option>
                  {relatedChoices.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                      {a.status !== 'published' ? ' (not published)' : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id={`relation-${i}-type`} label="Relationship">
                <Select
                  id={`relation-${i}-type`}
                  value={r.relationType}
                  onChange={(e) =>
                    set(
                      'relations',
                      state.relations.map((x, j) =>
                        j === i ? { ...x, relationType: e.target.value as RelationType } : x,
                      ),
                    )
                  }
                >
                  {RELATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t === 'alternative' ? 'Alternative' : 'Works well with'}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="md:pt-6">
                <RowControls
                  index={i}
                  count={state.relations.length}
                  label={`related app ${i + 1}`}
                  onMove={(d) => set('relations', move(state.relations, i, d))}
                  onRemove={() =>
                    set(
                      'relations',
                      state.relations.filter((_, j) => j !== i),
                    )
                  }
                />
              </div>
              <Field id={`relation-${i}-note`} label="How it differs" className="md:col-span-3">
                <Input
                  id={`relation-${i}-note`}
                  value={r.note}
                  onChange={(e) =>
                    set(
                      'relations',
                      state.relations.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)),
                    )
                  }
                />
              </Field>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            set('relations', [
              ...state.relations,
              { relatedAppId: '', relationType: 'alternative', note: '' },
            ])
          }
        >
          <Plus aria-hidden /> Add related app
        </Button>
      </Panel>

      <Panel
        id="sources"
        title="Sources and verification"
        description="Tick “Verified” only after you have checked the profile against that source yourself. Publishing needs at least one verified source and a verified date."
      >
        <ul className="space-y-3">
          {state.sources.map((s, i) => (
            <li
              key={i}
              className={cn(
                'rounded-lg border p-4',
                s.verified ? 'border-success/30 bg-success-50/40' : 'border-line',
              )}
            >
              <div className="grid gap-3 md:grid-cols-[1fr_1.4fr_12rem]">
                <Field id={`source-${i}-name`} label="Name" error={err(`sources.${i}.sourceName`)}>
                  <Input
                    id={`source-${i}-name`}
                    value={s.sourceName}
                    onChange={(e) =>
                      set(
                        'sources',
                        state.sources.map((x, j) =>
                          j === i ? { ...x, sourceName: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </Field>
                <Field id={`source-${i}-url`} label="URL" error={err(`sources.${i}.sourceUrl`)}>
                  <Input
                    id={`source-${i}-url`}
                    type="url"
                    value={s.sourceUrl}
                    onChange={(e) =>
                      set(
                        'sources',
                        state.sources.map((x, j) =>
                          j === i ? { ...x, sourceUrl: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </Field>
                <Field id={`source-${i}-type`} label="Type">
                  <Select
                    id={`source-${i}-type`}
                    value={s.sourceType}
                    onChange={(e) =>
                      set(
                        'sources',
                        state.sources.map((x, j) =>
                          j === i ? { ...x, sourceType: e.target.value as SourceType } : x,
                        ),
                      )
                    }
                  >
                    {SOURCE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {SOURCE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field id={`source-${i}-notes`} label="Notes" className="mt-3">
                <Input
                  id={`source-${i}-notes`}
                  value={s.notes}
                  onChange={(e) =>
                    set(
                      'sources',
                      state.sources.map((x, j) => (j === i ? { ...x, notes: e.target.value } : x)),
                    )
                  }
                />
              </Field>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={s.verified}
                    onChange={(e) =>
                      set(
                        'sources',
                        state.sources.map((x, j) =>
                          j === i ? { ...x, verified: e.target.checked } : x,
                        ),
                      )
                    }
                  />
                  Verified: I checked this profile against this source
                </label>
                <span className="text-xs text-slate">
                  {s.retrievedAt ? `Fetched ${formatDate(s.retrievedAt)}. ` : ''}
                  {s.verifiedAt ? `Verified ${formatDate(s.verifiedAt)}.` : ''}
                </span>
                <RowControls
                  index={i}
                  count={state.sources.length}
                  label={`source ${i + 1}`}
                  onMove={(d) => set('sources', move(state.sources, i, d))}
                  onRemove={() =>
                    set(
                      'sources',
                      state.sources.filter((_, j) => j !== i),
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            set('sources', [
              ...state.sources,
              {
                sourceName: '',
                sourceUrl: '',
                sourceType: 'official_website',
                notes: '',
                verified: false,
              },
            ])
          }
        >
          <Plus aria-hidden /> Add source
        </Button>
        <div className="grid items-end gap-3 border-t border-line pt-5 sm:grid-cols-[14rem_auto]">
          <Field id="lastVerifiedAt" label="Last verified on" error={err('lastVerifiedAt')}>
            <Input
              id="lastVerifiedAt"
              type="date"
              value={state.lastVerifiedAt}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => set('lastVerifiedAt', e.target.value)}
            />
          </Field>
          <div className={err('lastVerifiedAt') ? '' : 'sm:pb-0'}>
            <Button
              variant="secondary"
              onClick={() => set('lastVerifiedAt', new Date().toISOString().slice(0, 10))}
            >
              I verified it today
            </Button>
          </div>
        </div>
      </Panel>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex flex-wrap items-center gap-3">
          {appId ? (
            <>
              <label htmlFor="changeSummary" className="sr-only">
                Change summary
              </label>
              <Input
                id="changeSummary"
                value={changeSummary}
                maxLength={300}
                placeholder="What changed? (shown in revision history)"
                onChange={(e) => setChangeSummary(e.target.value)}
                className="max-w-sm flex-1"
              />
            </>
          ) : null}
          <Button type="submit" disabled={saving || (!dirty && Boolean(appId))}>
            {saving ? 'Saving…' : appId ? 'Save changes' : 'Create draft'}
          </Button>
          {dirty ? (
            <span className="text-sm text-warning">Unsaved changes</span>
          ) : appId ? (
            <span className="text-sm text-slate">All changes saved</span>
          ) : null}
          {status === 'published' ? (
            <span className="text-xs text-slate">
              This app is live: saving updates the public page right away.
            </span>
          ) : null}
        </div>
      </div>
    </form>
  );
}
