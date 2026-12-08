import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { idSchema } from '@/lib/validation';
import { diffSnapshots } from '@/lib/revision-diff';
import { formatDate } from '@/lib/utils';
import { getDb } from '@/server/db/client';
import { getRevision, listRevisions } from '@/server/repositories/revisions';
import { getEditableApp } from '@/server/services/admin-apps';
import { RestoreRevisionButton } from '@/components/admin/restore-revision-button';

export default async function RevisionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ r?: string }>;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const db = getDb();
  const [app, revisions] = await Promise.all([getEditableApp(id, db), listRevisions(db, id, 100)]);
  if (!app) notFound();
  const selectedNumber = Number((await searchParams).r) || revisions[0]?.revisionNumber;
  const [selected, previous] = selectedNumber
    ? await Promise.all([
        getRevision(db, id, selectedNumber),
        getRevision(db, id, selectedNumber - 1),
      ])
    : [null, null];
  const changes = selected
    ? diffSnapshots(previous?.contentSnapshot ?? null, selected.contentSnapshot)
    : [];

  return (
    <>
      <Link
        href={`/admin/apps/${id}`}
        className="inline-flex items-center gap-1 text-sm text-slate hover:text-ink"
      >
        <ChevronLeft className="size-4" aria-hidden /> Back to {app.name}
      </Link>
      <h1 className="mt-3 mb-6 text-2xl font-semibold tracking-[-0.02em]">Revision history</h1>
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <nav
          aria-label="Revisions"
          className="rounded-[var(--radius-surface)] border border-line bg-white"
        >
          <ol className="max-h-[70vh] divide-y divide-line overflow-y-auto text-sm">
            {revisions.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/admin/apps/${id}/revisions?r=${r.revisionNumber}`}
                  aria-current={r.revisionNumber === selectedNumber ? 'true' : undefined}
                  className={`block px-4 py-3 hover:bg-mist ${r.revisionNumber === selectedNumber ? 'bg-navy/[0.05]' : ''}`}
                >
                  <span className="font-medium">#{r.revisionNumber}</span>{' '}
                  <span className="text-slate">{formatDate(r.createdAt)}</span>
                  <span className="block truncate text-ink/80">{r.changeSummary}</span>
                  <span className="block truncate text-xs text-slate">
                    {r.editorEmail ?? 'system'}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <section className="min-w-0 rounded-[var(--radius-surface)] border border-line bg-white p-5">
          {selected ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-sans text-base font-semibold">
                    Revision #{selected.revisionNumber}: {selected.changeSummary}
                  </h2>
                  <p className="text-sm text-slate">
                    {selected.editorEmail ?? 'system'},{' '}
                    {selected.createdAt.toLocaleString('en-GB', { timeZone: 'UTC' })} UTC
                  </p>
                </div>
                {selected.revisionNumber !== revisions[0]?.revisionNumber ? (
                  <RestoreRevisionButton appId={id} revision={selected.revisionNumber} />
                ) : null}
              </div>
              {changes.length === 0 ? (
                <p className="mt-6 text-sm text-slate">No content changes in this revision.</p>
              ) : (
                <dl className="mt-6 space-y-5">
                  {changes.map((c) => (
                    <div key={c.key}>
                      <dt className="text-sm font-semibold">{c.label}</dt>
                      <dd className="mt-1.5 grid gap-2 text-sm md:grid-cols-2">
                        <div className="rounded-lg bg-danger-50 p-3 whitespace-pre-wrap text-ink/80">
                          <span className="sr-only">Before: </span>
                          {c.before}
                        </div>
                        <div className="rounded-lg bg-success-50 p-3 whitespace-pre-wrap text-ink">
                          <span className="sr-only">After: </span>
                          {c.after}
                        </div>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          ) : (
            <p className="text-sm text-slate">No revisions yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
