import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { getDb } from '@/server/db/client';
import { listFeedback, type FeedbackStatus as Status } from '@/server/repositories/feedback';
import { AdminPageHeader } from '@/components/admin/admin-shell';
import { FeedbackStatus } from '@/components/admin/feedback-status';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const KIND_LABELS = {
  incorrect_info: 'Incorrect info',
  suggest_app: 'App suggestion',
  general: 'General',
} as const;

export default async function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const raw = (await searchParams).status;
  const status =
    raw === 'new' || raw === 'reviewed' || raw === 'resolved' ? (raw as Status) : undefined;
  const items = await listFeedback(getDb(), { status, limit: 200 });
  return (
    <>
      <AdminPageHeader
        title="Feedback"
        description="Reports of incorrect information, app suggestions and general feedback."
      />
      <nav aria-label="Filter feedback" className="mb-4 flex gap-1">
        {[undefined, 'new', 'reviewed', 'resolved'].map((s) => (
          <Link
            key={s ?? 'all'}
            href={s ? `/admin/feedback?status=${s}` : '/admin/feedback'}
            aria-current={status === s ? 'page' : undefined}
            className={cn(
              'rounded-full px-3 py-1.5 text-sm capitalize',
              status === s ? 'bg-navy text-white' : 'text-ink/70 hover:bg-white',
            )}
          >
            {s ?? 'All'}
          </Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <p className="rounded-[var(--radius-surface)] border border-dashed border-line-strong bg-white p-8 text-center text-sm text-slate">
          Nothing here.
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((f) => (
            <li
              key={f.id}
              className="rounded-[var(--radius-surface)] border border-line bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge
                  tone={
                    f.kind === 'incorrect_info'
                      ? 'warning'
                      : f.kind === 'suggest_app'
                        ? 'blue'
                        : 'neutral'
                  }
                >
                  {KIND_LABELS[f.kind]}
                </Badge>
                {f.appId ? (
                  <Link
                    href={`/admin/apps/${f.appId}`}
                    className="font-medium text-blue underline-offset-4 hover:underline"
                  >
                    {f.appName}
                  </Link>
                ) : null}
                <span className="text-slate">{formatDate(f.createdAt)}</span>
                {f.pageUrl ? (
                  <span className="truncate text-xs text-slate">from {f.pageUrl}</span>
                ) : null}
                <span className="ml-auto">
                  <FeedbackStatus id={f.id} status={f.status} />
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-ink/90">{f.message}</p>
              {f.email ? (
                <p className="mt-2 text-sm">
                  <a
                    href={`mailto:${f.email}`}
                    className="text-blue underline-offset-4 hover:underline"
                  >
                    {f.email}
                  </a>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
