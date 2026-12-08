'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { PublishStatus } from '@/lib/domain';
import { slugify } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox, FieldError, Input, Label, Select, Textarea } from '@/components/ui/input';
import { ImageUploadButton } from './app-editor';
import { StatusBadge } from './status-badge';

interface Values {
  title: string;
  slug: string;
  description: string;
  coverImage: string;
  categoryId: string;
  isFeatured: boolean;
  entries: { appId: string; editorialNote: string }[];
}

export function CollectionForm({
  id,
  status,
  initial,
  apps,
  categories,
}: {
  id: string | null;
  status: PublishStatus | null;
  initial: Values;
  apps: { id: string; name: string; status: string }[];
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [adding, setAdding] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const appName = (appId: string) => apps.find((a) => a.id === appId);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  async function request(url: string, method: string, body?: unknown) {
    setBusy(true);
    setMessage(null);
    const res = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      id?: string;
      error?: { message: string; fields?: Record<string, string> };
    } | null;
    setBusy(false);
    if (!res?.ok) {
      setErrors(data?.error?.fields ?? {});
      setMessage({ tone: 'danger', text: data?.error?.message ?? 'Request failed' });
      return null;
    }
    setErrors({});
    return data ?? {};
  }

  const payload = () => ({
    ...v,
    coverImage: v.coverImage || null,
    categoryId: v.categoryId || null,
  });

  async function save() {
    const data = await request(
      id ? `/api/v1/admin/collections/${id}` : '/api/v1/admin/collections',
      id ? 'PATCH' : 'POST',
      payload(),
    );
    if (!data) return;
    if (!id && data.id) router.push(`/admin/collections/${data.id}`);
    else {
      setMessage({ tone: 'success', text: 'Saved.' });
      router.refresh();
    }
  }

  async function setStatus(next: PublishStatus) {
    const data = await request(`/api/v1/admin/collections/${id}/status`, 'POST', { status: next });
    if (data) router.refresh();
  }

  async function remove() {
    if (!window.confirm('Delete this collection permanently?')) return;
    const data = await request(`/api/v1/admin/collections/${id}`, 'DELETE');
    if (data) router.push('/admin/collections');
  }

  const move = (i: number, d: number) =>
    setV((s) => {
      const entries = [...s.entries];
      const j = i + d;
      if (j < 0 || j >= entries.length) return s;
      [entries[i], entries[j]] = [entries[j]!, entries[i]!];
      return { ...s, entries };
    });

  return (
    <form
      className="max-w-4xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {id && status ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-surface)] border border-line bg-white p-4">
          <StatusBadge status={status} />
          {dirty ? (
            <span className="text-sm text-warning">Save before changing the status.</span>
          ) : null}
          <div className="ml-auto flex flex-wrap gap-2">
            {status !== 'published' ? (
              <Button
                size="sm"
                disabled={busy || dirty}
                onClick={() => void setStatus('published')}
              >
                Publish
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy || dirty}
                onClick={() => void setStatus('draft')}
              >
                Unpublish
              </Button>
            )}
            {status !== 'archived' ? (
              <Button
                size="sm"
                variant="danger-outline"
                disabled={busy}
                onClick={() => void setStatus('archived')}
              >
                Archive
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              className="text-danger"
              disabled={busy}
              onClick={() => void remove()}
            >
              Delete
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 rounded-[var(--radius-surface)] border border-line bg-white p-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="col-title">Title</Label>
          <Input
            id="col-title"
            className="mt-1.5"
            required
            value={v.title}
            onChange={(e) =>
              setV((s) => ({
                ...s,
                title: e.target.value,
                slug: id ? s.slug : slugify(e.target.value),
              }))
            }
          />
          <FieldError message={errors.title} />
        </div>
        <div>
          <Label htmlFor="col-slug">Slug</Label>
          <Input
            id="col-slug"
            className="mt-1.5"
            required
            value={v.slug}
            onChange={(e) => setV((s) => ({ ...s, slug: e.target.value }))}
          />
          <FieldError message={errors.slug} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="col-description">Introduction</Label>
          <Textarea
            id="col-description"
            className="mt-1.5"
            rows={3}
            value={v.description}
            onChange={(e) => setV((s) => ({ ...s, description: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="col-category">Category (optional)</Label>
          <Select
            id="col-category"
            className="mt-1.5"
            value={v.categoryId}
            onChange={(e) => setV((s) => ({ ...s, categoryId: e.target.value }))}
          >
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="col-cover">Cover image URL</Label>
          <div className="mt-1.5 flex gap-2">
            <Input
              id="col-cover"
              value={v.coverImage}
              onChange={(e) => setV((s) => ({ ...s, coverImage: e.target.value }))}
              placeholder="Optional"
            />
            <ImageUploadButton
              folder="collection-covers"
              onUploaded={(url) => setV((s) => ({ ...s, coverImage: url }))}
            />
          </div>
          <FieldError message={errors.coverImage} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={v.isFeatured}
            onChange={(e) => setV((s) => ({ ...s, isFeatured: e.target.checked }))}
          />
          Show first on the homepage
        </label>
      </div>

      <section
        className="rounded-[var(--radius-surface)] border border-line bg-white p-5"
        aria-labelledby="entries"
      >
        <h2 id="entries" className="font-sans text-sm font-semibold">
          Apps, in order ({v.entries.length})
        </h2>
        <p className="mt-1 text-sm text-slate">
          Say why each app is included. Unpublished apps stay hidden until they go live.
        </p>
        <ol className="mt-4 space-y-3">
          {v.entries.map((entry, i) => {
            const app = appName(entry.appId);
            return (
              <li key={entry.appId} className="rounded-lg border border-line p-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 text-sm text-slate tabular-nums">{i + 1}.</span>
                  <span className="flex-1 font-medium">
                    {app?.name ?? 'Unknown app'}
                    {app && app.status !== 'published' ? (
                      <span className="ml-2 text-xs font-normal text-warning">not published</span>
                    ) : null}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move up"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move down"
                    disabled={i === v.entries.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${app?.name ?? 'app'}`}
                    onClick={() =>
                      setV((s) => ({ ...s, entries: s.entries.filter((_, j) => j !== i) }))
                    }
                  >
                    <Trash2 className="text-danger" aria-hidden />
                  </Button>
                </div>
                <label htmlFor={`note-${i}`} className="sr-only">
                  Why {app?.name} is included
                </label>
                <Textarea
                  id={`note-${i}`}
                  rows={2}
                  className="mt-2 min-h-0"
                  placeholder="Why it’s here"
                  value={entry.editorialNote}
                  onChange={(e) =>
                    setV((s) => ({
                      ...s,
                      entries: s.entries.map((x, j) =>
                        j === i ? { ...x, editorialNote: e.target.value } : x,
                      ),
                    }))
                  }
                />
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex gap-2">
          <label htmlFor="add-app" className="sr-only">
            Add an app
          </label>
          <Select
            id="add-app"
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            className="max-w-sm"
          >
            <option value="">Choose an app to add…</option>
            {apps
              .filter((a) => !v.entries.some((e) => e.appId === a.id))
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                  {a.status !== 'published' ? ' (not published)' : ''}
                </option>
              ))}
          </Select>
          <Button
            variant="secondary"
            disabled={!adding}
            onClick={() => {
              setV((s) => ({
                ...s,
                entries: [...s.entries, { appId: adding, editorialNote: '' }],
              }));
              setAdding('');
            }}
          >
            <Plus aria-hidden /> Add
          </Button>
        </div>
      </section>

      <Button type="submit" disabled={busy || (Boolean(id) && !dirty)}>
        {busy ? 'Saving…' : id ? 'Save collection' : 'Create collection'}
      </Button>
    </form>
  );
}
