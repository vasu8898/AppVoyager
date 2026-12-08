import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { idSchema } from '@/lib/validation';
import { toEditorState } from '@/lib/editor-state';
import { getDb } from '@/server/db/client';
import { requireStaffPage } from '@/server/auth/session';
import { listAdminCategories } from '@/server/repositories/admin-taxonomy';
import { listAppOptions } from '@/server/repositories/admin-apps';
import { listAiJobs } from '@/server/repositories/ai-jobs';
import { getEditableAppWithReadiness } from '@/server/services/admin-apps';
import { isAiAvailable } from '@/server/ai/provider';
import { AppWorkspace } from '@/components/admin/app-workspace';
import { Alert } from '@/components/ui/alert';

export default async function EditAppPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const staff = await requireStaffPage(`/admin/apps/${id}`);
  if (!idSchema.safeParse(id).success) notFound();
  const db = getDb();
  const [result, categories, appOptions, jobs] = await Promise.all([
    getEditableAppWithReadiness(id, db),
    listAdminCategories(db),
    listAppOptions(db),
    listAiJobs(db, id, 1),
  ]);
  if (!result) notFound();
  const { app, readiness } = result;
  const job = jobs[0];
  const created = (await searchParams).created === '1';

  return (
    <>
      <Link
        href="/admin/apps"
        className="inline-flex items-center gap-1 text-sm text-slate hover:text-ink"
      >
        <ChevronLeft className="size-4" aria-hidden /> All apps
      </Link>
      <h1 className="mt-3 mb-6 text-2xl font-semibold tracking-[-0.02em]">{app.name}</h1>
      {created ? (
        <Alert tone="success" className="mb-6" title="Draft created">
          Fill in the profile yourself, or use the AI draft assistant to start from the official
          website.
        </Alert>
      ) : null}
      <AppWorkspace
        appId={app.id}
        slug={app.slug}
        status={app.status}
        role={staff.role}
        readiness={readiness}
        initial={toEditorState(app)}
        version={app.updatedAt.toISOString()}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        appOptions={appOptions}
        aiEnabled={isAiAvailable()}
        publishedAt={app.publishedAt?.toISOString() ?? null}
        lastJob={
          job
            ? {
                id: job.id,
                status: job.status,
                provider: job.provider,
                model: job.model,
                warnings: job.warnings,
                missingFields: job.missingFields,
                sources: job.sources,
                error: job.error,
                createdAt: job.createdAt.toISOString(),
              }
            : null
        }
      />
    </>
  );
}
