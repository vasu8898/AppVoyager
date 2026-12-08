import Link from 'next/link';
import { notFound } from 'next/navigation';
import { idSchema } from '@/lib/validation';
import { getDb } from '@/server/db/client';
import { getAppDetail, listRelatedAppCards } from '@/server/repositories/catalog';
import { AppProfile } from '@/components/apps/app-profile';
import { StatusBadge } from '@/components/admin/status-badge';

export default async function PreviewAppPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const db = getDb();
  const app = await getAppDetail(db, { id }, { publishedOnly: false });
  if (!app) notFound();
  const related = await listRelatedAppCards(db, app.id, 4);
  return (
    <div className="-mx-4 -my-6 sm:-mx-8 sm:-my-8">
      <div className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-brass/40 bg-brass-50 px-6 py-3 text-sm">
        <strong>Preview</strong>
        <StatusBadge status={app.status} />
        <span className="text-ink/70">
          This is how the profile will look once published. Analytics are off here.
        </span>
        <Link
          href={`/admin/apps/${app.id}`}
          className="ml-auto font-medium text-blue underline-offset-4 hover:underline"
        >
          Back to editor
        </Link>
      </div>
      <div className="bg-mist">
        <AppProfile app={app} related={related} collections={[]} preview />
      </div>
    </div>
  );
}
