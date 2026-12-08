import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import type { AdminAppListItem } from '@/server/repositories/admin-apps';
import { VERIFICATION_STALE_DAYS } from '@/lib/constants';
import { daysSince, formatDate } from '@/lib/utils';
import { AppLogo } from '@/components/apps/app-logo';
import { StatusBadge } from './status-badge';

export function AppTable({ apps, empty }: { apps: AdminAppListItem[]; empty: string }) {
  if (apps.length === 0) {
    return (
      <p className="rounded-[var(--radius-surface)] border border-dashed border-line-strong bg-white p-8 text-center text-sm text-slate">
        {empty}
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-[var(--radius-surface)] border border-line bg-white">
      <table className="w-full min-w-[44rem] text-sm">
        <thead className="border-b border-line text-left text-xs text-slate">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              App
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Status
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Category
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Sources
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Last verified
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Updated
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {apps.map((app) => {
            const age = daysSince(app.lastVerifiedAt);
            const stale =
              app.status === 'published' && (age === null || age > VERIFICATION_STALE_DAYS);
            return (
              <tr key={app.id} className="hover:bg-mist/60">
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/apps/${app.id}`}
                    className="flex items-center gap-3 font-medium text-ink hover:text-blue"
                  >
                    <AppLogo name={app.name} src={app.logoUrl} size={32} />
                    <span>
                      {app.name}
                      <span className="block text-xs font-normal text-slate">/{app.slug}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={app.status} />
                </td>
                <td className="px-4 py-3 text-slate">{app.primaryCategory?.name ?? '—'}</td>
                <td className="px-4 py-3 tabular-nums">
                  <span className={app.verifiedSourceCount === 0 ? 'text-warning' : 'text-ink'}>
                    {app.verifiedSourceCount}/{app.sourceCount} verified
                  </span>
                </td>
                <td className="px-4 py-3">
                  {stale ? (
                    <span className="inline-flex items-center gap-1 text-warning">
                      <AlertTriangle className="size-3.5" aria-hidden />
                      {app.lastVerifiedAt ? formatDate(app.lastVerifiedAt) : 'Never'}
                    </span>
                  ) : (
                    <span className="text-slate">
                      {app.lastVerifiedAt ? formatDate(app.lastVerifiedAt) : '—'}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate">{formatDate(app.updatedAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
