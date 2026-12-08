import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { getDb } from '@/server/db/client';
import { listAdminCategories } from '@/server/repositories/admin-taxonomy';
import { listAppOptions } from '@/server/repositories/admin-apps';
import { AppEditor, EMPTY_EDITOR_STATE } from '@/components/admin/app-editor';

export default async function NewAppPage() {
  const db = getDb();
  const [categories, appOptions] = await Promise.all([listAdminCategories(db), listAppOptions(db)]);
  return (
    <div className="max-w-4xl">
      <Link
        href="/admin/apps"
        className="inline-flex items-center gap-1 text-sm text-slate hover:text-ink"
      >
        <ChevronLeft className="size-4" aria-hidden /> All apps
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em]">Add an app</h1>
      <p className="mt-1 mb-6 text-sm text-slate">
        Start with the name and official website. You can save a draft with just those, then let the
        AI assistant draft the rest from official sources.
      </p>
      <AppEditor
        appId={null}
        initial={EMPTY_EDITOR_STATE}
        status={null}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        appOptions={appOptions}
      />
    </div>
  );
}
