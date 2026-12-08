'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, CheckCircle2, CircleAlert, Eye, History, Sparkles, Trash2 } from 'lucide-react';
import type { AdminRole, ContentStatus } from '@/lib/domain';
import {
  WORKFLOW_ACTIONS,
  availableActions,
  hasPermission,
  type WorkflowAction,
} from '@/lib/workflow';
import { formatDate } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label, Textarea } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/sheet';
import { AppEditor, type EditorState } from './app-editor';
import { StatusBadge } from './status-badge';

interface Readiness {
  ready: boolean;
  errors: string[];
  warnings: string[];
}

export interface AiJobSummary {
  id: string;
  status: 'pending' | 'succeeded' | 'failed';
  provider: string;
  model: string;
  warnings: string[];
  missingFields: string[];
  sources: { url: string; ok: boolean; error?: string; retrievedAt: string }[];
  error: string | null;
  createdAt: string;
}

const DESTRUCTIVE: WorkflowAction[] = ['archive'];

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const data = (await res.json().catch(() => null)) as { error?: { message: string } } & Record<
    string,
    unknown
  >;
  if (!res.ok) throw new Error(data?.error?.message ?? 'Request failed');
  return data;
}

function WorkflowPanel({
  appId,
  slug,
  status,
  role,
  readiness,
  dirty,
  publishedAt,
}: {
  appId: string;
  slug: string;
  status: ContentStatus;
  role: AdminRole;
  readiness: Readiness;
  dirty: boolean;
  publishedAt: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<WorkflowAction | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actions = availableActions(status, role);

  async function run(action: WorkflowAction) {
    setBusy(action);
    setError(null);
    try {
      await postJson(`/api/v1/admin/apps/${appId}/transition`, { action });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy('delete');
    try {
      const res = await fetch(`/api/v1/admin/apps/${appId}`, { method: 'DELETE' });
      if (!res.ok)
        throw new Error(
          ((await res.json().catch(() => null)) as { error?: { message: string } })?.error
            ?.message ?? 'Delete failed',
        );
      router.push('/admin/apps');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed');
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="workflow"
      className="rounded-[var(--radius-surface)] border border-line bg-white p-5"
    >
      <div className="flex items-center justify-between">
        <h2 id="workflow" className="font-sans text-sm font-semibold">
          Status
        </h2>
        <StatusBadge status={status} />
      </div>
      {status === 'published' && publishedAt ? (
        <p className="mt-2 text-xs text-slate">
          Live since {formatDate(publishedAt)}.{' '}
          <a
            href={`/apps/${slug}`}
            target="_blank"
            rel="noreferrer"
            className="text-blue underline underline-offset-4"
          >
            View public page
          </a>
        </p>
      ) : null}
      {status === 'ai_generated' ? (
        <p className="mt-2 text-xs text-slate">
          Written by the AI assistant. Check every claim against the sources before submitting for
          review.
        </p>
      ) : null}

      <div className="mt-4">
        <h3 className="text-xs font-medium text-slate">Ready to publish?</h3>
        {readiness.errors.length === 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-success">
            <CheckCircle2 className="size-4" aria-hidden /> All required items are in place.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-sm">
            {readiness.errors.map((e) => (
              <li key={e} className="flex gap-1.5 text-ink/85">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                {e}
              </li>
            ))}
          </ul>
        )}
        {readiness.warnings.length > 0 ? (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-slate">
              {readiness.warnings.length} suggestion(s)
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-ink/75">
              {readiness.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      {error ? (
        <Alert tone="danger" className="mt-4">
          {error}
        </Alert>
      ) : null}
      {dirty ? (
        <p className="mt-4 text-xs text-warning">Save your changes before changing the status.</p>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        {actions.map((action) => (
          <Button
            key={action}
            variant={
              action === 'publish' || action === 'approve'
                ? 'primary'
                : DESTRUCTIVE.includes(action)
                  ? 'danger-outline'
                  : 'secondary'
            }
            disabled={dirty || busy !== null}
            onClick={() => void run(action)}
          >
            {busy === action ? 'Working…' : WORKFLOW_ACTIONS[action].label}
          </Button>
        ))}
        {actions.length === 0 ? (
          <p className="text-xs text-slate">No status changes available for your role.</p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-4 text-sm">
        <Link
          href={`/admin/apps/${appId}/preview`}
          className="inline-flex items-center gap-1.5 text-blue underline-offset-4 hover:underline"
        >
          <Eye className="size-4" aria-hidden /> Preview
        </Link>
        <Link
          href={`/admin/apps/${appId}/revisions`}
          className="inline-flex items-center gap-1.5 text-blue underline-offset-4 hover:underline"
        >
          <History className="size-4" aria-hidden /> Revision history
        </Link>
      </div>

      {hasPermission(role, 'app.delete') ? (
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="mt-3 text-danger">
              <Trash2 aria-hidden /> Delete permanently
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle className="font-display text-xl font-semibold">
              Delete this app permanently?
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm text-slate">
              This removes the profile, its revisions and bookmarks to it. Archiving is usually
              better: it hides the app but keeps the history.
            </DialogDescription>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="danger" disabled={busy !== null} onClick={() => void remove()}>
                {busy === 'delete' ? 'Deleting…' : 'Delete permanently'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

function AiPanel({
  appId,
  status,
  enabled,
  dirty,
  lastJob,
  hasWebsite,
}: {
  appId: string;
  status: ContentStatus;
  enabled: boolean;
  dirty: boolean;
  lastJob: AiJobSummary | null;
  hasWebsite: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'fill_empty' | 'replace'>('fill_empty');
  const [urls, setUrls] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    appliedFields: string[];
    warnings: string[];
    missingFields: string[];
    confidence: string;
  } | null>(null);
  const allowed = ['draft', 'ai_generated', 'needs_update'].includes(status);

  async function generate() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const extraUrls = urls
        .split(/\s+/)
        .map((u) => u.trim())
        .filter(Boolean);
      const data = (await postJson(`/api/v1/admin/apps/${appId}/generate-content`, {
        mode,
        extraUrls,
      })) as unknown as {
        appliedFields: string[];
        warnings: string[];
        missingFields: string[];
        confidence: string;
      };
      setResult(data);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Generation failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="ai"
      className="rounded-[var(--radius-surface)] border border-line bg-white p-5"
    >
      <h2 id="ai" className="flex items-center gap-2 font-sans text-sm font-semibold">
        <Bot className="size-4 text-navy" aria-hidden /> AI draft assistant
      </h2>
      <p className="mt-2 text-xs leading-relaxed text-slate">
        Reads the official website, its /pricing page, store listings and attached sources, then
        drafts the profile. It never publishes, never verifies sources, and drops anything it can’t
        tie to a source.
      </p>
      {!enabled ? (
        <Alert tone="info" className="mt-4">
          Set AI_PROVIDER and AI_API_KEY on the server to turn this on.
        </Alert>
      ) : !allowed ? (
        <p className="mt-4 text-sm text-slate">
          Available for drafts, AI drafts and apps marked “needs update”.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <fieldset>
            <legend className="text-xs font-medium text-slate">Existing content</legend>
            <div className="mt-1.5 space-y-1.5 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="ai-mode"
                  className="accent-blue"
                  checked={mode === 'fill_empty'}
                  onChange={() => setMode('fill_empty')}
                />
                Fill empty fields only
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="ai-mode"
                  className="accent-blue"
                  checked={mode === 'replace'}
                  onChange={() => setMode('replace')}
                />
                Replace written content
              </label>
            </div>
          </fieldset>
          <div>
            <Label htmlFor="ai-urls" className="text-xs text-slate">
              Extra pages on the official site (optional, one per line)
            </Label>
            <Textarea
              id="ai-urls"
              rows={2}
              value={urls}
              onChange={(e) => setUrls(e.target.value)}
              className="mt-1 min-h-0 text-xs"
              placeholder="https://example.com/features"
            />
          </div>
          {dirty ? <p className="text-xs text-warning">Save your changes first.</p> : null}
          {!hasWebsite ? (
            <p className="text-xs text-warning">Add and save the official website first.</p>
          ) : null}
          <Button
            className="w-full"
            variant="navy"
            disabled={busy || dirty || !hasWebsite}
            onClick={() => void generate()}
          >
            <Sparkles aria-hidden />
            {busy ? 'Reading sources and drafting… (up to a minute)' : 'Generate draft'}
          </Button>
        </div>
      )}
      {error ? (
        <Alert tone="danger" className="mt-4">
          {error}
        </Alert>
      ) : null}
      {result ? (
        <div className="mt-4 space-y-2 text-sm">
          <Alert tone="success" title="Draft written">
            Updated: {result.appliedFields.join(', ') || 'nothing (all fields already had content)'}
            . Confidence: {result.confidence}.
          </Alert>
          {result.missingFields.length ? (
            <p className="text-xs text-slate">Still missing: {result.missingFields.join(', ')}</p>
          ) : null}
          {result.warnings.length ? (
            <ul className="list-disc space-y-1 pl-5 text-xs text-warning">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : lastJob ? (
        <details className="mt-4 text-xs">
          <summary className="cursor-pointer text-slate">
            Last run {formatDate(lastJob.createdAt)}:{' '}
            <Badge
              tone={
                lastJob.status === 'succeeded'
                  ? 'success'
                  : lastJob.status === 'failed'
                    ? 'danger'
                    : 'neutral'
              }
            >
              {lastJob.status}
            </Badge>
          </summary>
          <div className="mt-2 space-y-2">
            <p className="text-slate">
              {lastJob.provider} / {lastJob.model}
            </p>
            {lastJob.error ? <p className="text-danger">{lastJob.error}</p> : null}
            <ul className="space-y-1">
              {lastJob.sources.map((s) => (
                <li key={s.url} className="truncate">
                  <span className={s.ok ? 'text-success' : 'text-danger'}>
                    {s.ok ? 'read' : 'failed'}
                  </span>{' '}
                  {s.url}
                  {s.error ? <span className="text-slate">: {s.error}</span> : null}
                </li>
              ))}
            </ul>
            {lastJob.warnings.length ? (
              <ul className="list-disc pl-5 text-warning">
                {lastJob.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      ) : null}
    </section>
  );
}

export function AppWorkspace({
  appId,
  slug,
  status,
  role,
  readiness,
  initial,
  version,
  categories,
  appOptions,
  aiEnabled,
  lastJob,
  publishedAt,
}: {
  appId: string;
  slug: string;
  status: ContentStatus;
  role: AdminRole;
  readiness: Readiness;
  initial: EditorState;
  version: string;
  categories: { id: string; name: string }[];
  appOptions: { id: string; name: string; status: ContentStatus }[];
  aiEnabled: boolean;
  lastJob: AiJobSummary | null;
  publishedAt: string | null;
}) {
  const [dirty, setDirty] = useState(false);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        <AppEditor
          key={version}
          appId={appId}
          initial={initial}
          status={status}
          categories={categories}
          appOptions={appOptions}
          onDirtyChange={setDirty}
        />
      </div>
      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <WorkflowPanel
          appId={appId}
          slug={slug}
          status={status}
          role={role}
          readiness={readiness}
          dirty={dirty}
          publishedAt={publishedAt}
        />
        <AiPanel
          appId={appId}
          status={status}
          enabled={aiEnabled}
          dirty={dirty}
          lastJob={lastJob}
          hasWebsite={Boolean(initial.websiteUrl)}
        />
      </aside>
    </div>
  );
}
