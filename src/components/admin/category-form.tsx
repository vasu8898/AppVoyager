'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CATEGORY_ICON_NAMES, CategoryIcon } from '@/components/common/category-icon';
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
import { slugify } from '@/lib/utils';
import { ImageUploadButton } from './app-editor';

interface CategoryValues {
  name: string;
  slug: string;
  description: string;
  icon: string;
  position: number;
}

export function CategoryForm({
  id,
  initial,
  apps,
  assignedAppIds,
}: {
  id: string | null;
  initial: CategoryValues;
  apps?: { id: string; name: string; status: string }[];
  assignedAppIds?: string[];
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [appIds, setAppIds] = useState<string[]>(assignedAppIds ?? []);
  const [filter, setFilter] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setErrors({});
    setMessage(null);
    const res = await fetch(id ? `/api/v1/admin/categories/${id}` : '/api/v1/admin/categories', {
      method: id ? 'PATCH' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(id ? { category: values, appIds } : values),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      id?: string;
      error?: { message: string; fields?: Record<string, string> };
    } | null;
    setBusy(false);
    if (!res?.ok) {
      setErrors(data?.error?.fields ?? {});
      setMessage({ tone: 'danger', text: data?.error?.message ?? 'Could not save.' });
      return;
    }
    if (!id && data?.id) {
      router.push(`/admin/categories/${data.id}`);
      return;
    }
    setMessage({ tone: 'success', text: 'Saved.' });
    router.refresh();
  }

  async function remove() {
    if (!id || !window.confirm('Delete this category? This cannot be undone.')) return;
    const res = await fetch(`/api/v1/admin/categories/${id}`, { method: 'DELETE' });
    const data = (await res.json().catch(() => null)) as { error?: { message: string } } | null;
    if (!res.ok) {
      setMessage({ tone: 'danger', text: data?.error?.message ?? 'Could not delete.' });
      return;
    }
    router.push('/admin/categories');
  }

  const isUrl = /^https?:\/\//.test(values.icon);
  const visibleApps = (apps ?? []).filter((a) =>
    a.name.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <form
      className="max-w-3xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <div className="grid gap-5 rounded-[var(--radius-surface)] border border-line bg-white p-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="cat-name">Name</Label>
          <Input
            id="cat-name"
            className="mt-1.5"
            value={values.name}
            required
            onChange={(e) =>
              setValues((v) => ({
                ...v,
                name: e.target.value,
                slug: id ? v.slug : slugify(e.target.value),
              }))
            }
          />
          <FieldError message={errors.name} />
        </div>
        <div>
          <Label htmlFor="cat-slug">Slug</Label>
          <Input
            id="cat-slug"
            className="mt-1.5"
            value={values.slug}
            required
            onChange={(e) => setValues((v) => ({ ...v, slug: e.target.value }))}
          />
          {id ? <FieldHint>Changing it keeps old links working (they redirect).</FieldHint> : null}
          <FieldError message={errors.slug} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="cat-description">Description</Label>
          <Textarea
            id="cat-description"
            className="mt-1.5"
            rows={3}
            value={values.description}
            onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
          />
          <FieldError message={errors.description} />
        </div>
        <div>
          <Label htmlFor="cat-icon">Icon</Label>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-navy/[0.06] text-navy">
              <CategoryIcon icon={values.icon || null} className="size-5" />
            </span>
            {isUrl ? (
              <Input
                id="cat-icon"
                value={values.icon}
                onChange={(e) => setValues((v) => ({ ...v, icon: e.target.value }))}
              />
            ) : (
              <Select
                id="cat-icon"
                value={values.icon}
                onChange={(e) => setValues((v) => ({ ...v, icon: e.target.value }))}
              >
                <option value="">Default (compass)</option>
                {CATEGORY_ICON_NAMES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            )}
          </div>
          <div className="mt-2">
            <ImageUploadButton
              folder="category-icons"
              onUploaded={(url) => setValues((v) => ({ ...v, icon: url }))}
            />
          </div>
          <FieldError message={errors.icon} />
        </div>
        <div>
          <Label htmlFor="cat-position">Display order</Label>
          <Input
            id="cat-position"
            type="number"
            min={0}
            className="mt-1.5"
            value={values.position}
            onChange={(e) => setValues((v) => ({ ...v, position: Number(e.target.value) }))}
          />
          <FieldHint>Lower numbers appear first.</FieldHint>
        </div>
      </div>

      {apps ? (
        <fieldset className="rounded-[var(--radius-surface)] border border-line bg-white p-5">
          <legend className="sr-only">Apps in this category</legend>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sans text-sm font-semibold">
              Apps in this category ({appIds.length})
            </h2>
            <Input
              aria-label="Filter apps"
              placeholder="Filter apps"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-56"
            />
          </div>
          <ul className="mt-4 grid max-h-80 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {visibleApps.map((a) => (
              <li key={a.id}>
                <label className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-mist">
                  <Checkbox
                    checked={appIds.includes(a.id)}
                    onChange={() =>
                      setAppIds((ids) =>
                        ids.includes(a.id) ? ids.filter((x) => x !== a.id) : [...ids, a.id],
                      )
                    }
                  />
                  {a.name}
                  {a.status !== 'published' ? (
                    <span className="text-xs text-slate">({a.status.replace('_', ' ')})</span>
                  ) : null}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : id ? 'Save category' : 'Create category'}
        </Button>
        {id ? (
          <Button variant="danger-outline" onClick={() => void remove()}>
            Delete
          </Button>
        ) : null}
      </div>
    </form>
  );
}
