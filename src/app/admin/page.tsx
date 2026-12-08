import Link from 'next/link';
import { VERIFICATION_STALE_DAYS } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { getDb } from '@/server/db/client';
import { dashboardCounts } from '@/server/repositories/admin-apps';
import { recentRevisions } from '@/server/repositories/revisions';
import { topSearches, topViewedApps } from '@/server/repositories/analytics';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { Button } from '@/components/ui/button';

function Stat({
  label,
  value,
  href,
  hint,
}: {
  label: string;
  value: number;
  href?: string;
  hint?: string;
}) {
  const body = (
    <>
      <p className="text-sm text-slate">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate">{hint}</p> : null}
    </>
  );
  return href ? (
    <Link
      href={href}
      className="block rounded-[var(--radius-surface)] border border-line bg-white p-4 hover:border-line-strong"
    >
      {body}
    </Link>
  ) : (
    <div className="rounded-[var(--radius-surface)] border border-line bg-white p-4">{body}</div>
  );
}

function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-surface)] border border-line bg-white">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="font-sans text-sm font-semibold">{title}</h2>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export default async function AdminDashboard() {
  const db = getDb();
  const [counts, revisions, searches, zeroResults, viewed] = await Promise.all([
    dashboardCounts(db, VERIFICATION_STALE_DAYS),
    recentRevisions(db, 8),
    topSearches(db, { days: 30, limit: 8 }),
    topSearches(db, { days: 30, limit: 8, zeroResultsOnly: true }),
    topViewedApps(db, { days: 30, limit: 8 }),
  ]);
  const needsVerification =
    counts.aiGenerated + counts.inReview + counts.needsUpdate + counts.stale;

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Catalogue health and what people are looking for."
        actions={
          <Button asChild>
            <Link href="/admin/apps/new">Add an app</Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Total apps"
          value={counts.totalApps}
          href="/admin/apps"
          hint={`${counts.archived} archived`}
        />
        <Stat label="Published" value={counts.published} href="/admin/apps?status=published" />
        <Stat label="Drafts" value={counts.drafts} href="/admin/apps?status=draft" />
        <Stat
          label="Need verification"
          value={needsVerification}
          href="/admin/review-queue"
          hint={`${counts.aiGenerated} AI drafts, ${counts.inReview} in review, ${counts.needsUpdate + counts.stale} stale`}
        />
        <Stat
          label="Approved, not live"
          value={counts.approved}
          href="/admin/apps?status=approved"
        />
        <Stat label="Categories" value={counts.categories} href="/admin/categories" />
        <Stat
          label="Collections"
          value={counts.collections}
          href="/admin/collections"
          hint={`${counts.publishedCollections} published`}
        />
        <Stat label="New feedback" value={counts.newFeedback} href="/admin/feedback" />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Panel title="Recent content updates">
          {revisions.length === 0 ? (
            <p className="text-sm text-slate">No edits yet.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {revisions.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <Link
                      href={`/admin/apps/${r.appId}`}
                      className="font-medium text-blue underline-offset-4 hover:underline"
                    >
                      {r.appName}
                    </Link>
                    <span className="block truncate text-slate">{r.changeSummary}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-slate">
                    {formatDate(r.createdAt)}
                    <span className="block">{r.editorEmail ?? 'system'}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Most viewed apps (30 days)">
          {viewed.length === 0 ? (
            <p className="text-sm text-slate">No views recorded yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate">
                <tr>
                  <th className="pb-2 font-normal">App</th>
                  <th className="pb-2 text-right font-normal">Views</th>
                  <th className="pb-2 text-right font-normal">Official site clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {viewed.map((v) => (
                  <tr key={v.appId}>
                    <td className="py-1.5">
                      <Link
                        href={`/admin/apps/${v.appId}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {v.name}
                      </Link>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{v.views}</td>
                    <td className="py-1.5 text-right tabular-nums">{v.officialClicks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel title="Top searches (30 days)">
          {searches.length === 0 ? (
            <p className="text-sm text-slate">No searches recorded yet.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {searches.map((s) => (
                <li key={s.query} className="flex justify-between gap-3">
                  <Link
                    href={`/discover?q=${encodeURIComponent(s.query)}`}
                    className="truncate underline-offset-4 hover:underline"
                  >
                    {s.query}
                  </Link>
                  <span className="shrink-0 text-slate tabular-nums">
                    {s.searches}×, {s.avgResults} results
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Searches with no results">
          {zeroResults.length === 0 ? (
            <p className="text-sm text-slate">Every recent search found something.</p>
          ) : (
            <>
              <p className="mb-3 text-xs text-slate">
                Problems people have that the catalogue doesn’t cover yet: good candidates for new
                profiles or use cases.
              </p>
              <ul className="space-y-1.5 text-sm">
                {zeroResults.map((s) => (
                  <li key={s.query} className="flex justify-between gap-3">
                    <span className="truncate">{s.query}</span>
                    <span className="shrink-0 text-slate tabular-nums">{s.searches}×</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
