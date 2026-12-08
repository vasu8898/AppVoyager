import Link from 'next/link';
import { CONTENT_STATUSES } from '@/lib/domain';
import { STATUS_LABELS, VERIFICATION_STALE_DAYS } from '@/lib/constants';
import { adminAppListSchema, normalizeSearchParams } from '@/lib/validation';
import { cn, pluralize } from '@/lib/utils';
import { getDb } from '@/server/db/client';
import { listAdminApps } from '@/server/repositories/admin-apps';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { AppTable } from '@/components/admin/app-table';
import { Pagination } from '@/components/common/pagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const PAGE_SIZE = 50;

export default async function AdminAppsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const f = adminAppListSchema.parse(normalizeSearchParams(await searchParams));
  const { items, total } = await listAdminApps(getDb(), {
    status: f.status,
    q: f.q,
    view: f.view,
    staleDays: VERIFICATION_STALE_DAYS,
    limit: PAGE_SIZE,
    offset: (f.page - 1) * PAGE_SIZE,
  });
  const tabs = [
    { value: undefined, label: 'All' },
    ...CONTENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
  ];
  const href = (next: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { status: f.status, q: f.q || undefined, ...next };
    for (const [k, v] of Object.entries(merged))
      if (v !== undefined && v !== '') p.set(k, String(v));
    return `/admin/apps${p.size ? `?${p}` : ''}`;
  };

  return (
    <>
      <AdminPageHeader
        title="Apps"
        description={`${pluralize(total, 'app')}${f.status ? ` with status “${STATUS_LABELS[f.status]}”` : ''}`}
        actions={
          <Button asChild>
            <Link href="/admin/apps/new">Add an app</Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <Link
              key={t.label}
              href={href({ status: t.value, page: undefined })}
              aria-current={f.status === t.value ? 'page' : undefined}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm',
                f.status === t.value ? 'bg-navy text-white' : 'text-ink/70 hover:bg-white',
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <form action="/admin/apps" className="flex gap-2">
          {f.status ? <input type="hidden" name="status" value={f.status} /> : null}
          <label htmlFor="admin-app-search" className="sr-only">
            Search apps
          </label>
          <Input
            id="admin-app-search"
            name="q"
            defaultValue={f.q}
            placeholder="Search by name or slug"
            className="w-56"
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </div>
      <AppTable
        apps={items}
        empty={f.q || f.status ? 'No apps match these filters.' : 'No apps yet. Add the first one.'}
      />
      <Pagination
        page={f.page}
        totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(page) => href({ page })}
      />
    </>
  );
}
