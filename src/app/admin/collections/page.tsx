import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { getDb } from '@/server/db/client';
import { listAdminCollections } from '@/server/repositories/admin-taxonomy';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';

export default async function AdminCollectionsPage() {
  const collections = await listAdminCollections(getDb());
  return (
    <>
      <AdminPageHeader
        title="Collections"
        description="Curated lists of apps with an editorial note for each."
        actions={
          <Button asChild>
            <Link href="/admin/collections/new">New collection</Link>
          </Button>
        }
      />
      {collections.length === 0 ? (
        <p className="rounded-[var(--radius-surface)] border border-dashed border-line-strong bg-white p-8 text-center text-sm text-slate">
          No collections yet.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-[var(--radius-surface)] border border-line bg-white">
          {collections.map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/collections/${c.id}`}
                className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-mist"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{c.title}</span>
                  <span className="block text-sm text-slate">/collections/{c.slug}</span>
                </span>
                <span className="text-sm text-slate">{c.appCount} apps</span>
                <span className="text-sm text-slate">Updated {formatDate(c.updatedAt)}</span>
                <StatusBadge status={c.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
