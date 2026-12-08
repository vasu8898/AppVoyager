import 'server-only';
import { VERIFICATION_STALE_DAYS } from '@/lib/constants';
import type { ContentStatus } from '@/lib/domain';
import { appInputSchema, type AppInput } from '@/lib/validation';
import {
  AI_GENERATABLE_STATUSES,
  canTransition,
  hasPermission,
  permissionForAction,
  WORKFLOW_ACTIONS,
  type Permission,
  type WorkflowAction,
} from '@/lib/workflow';
import { getDb, type Db } from '@/server/db/client';
import type { StaffContext } from '@/server/auth/session';
import * as repo from '@/server/repositories/admin-apps';
import * as revisions from '@/server/repositories/revisions';
import {
  AppError,
  conflict,
  forbidden,
  mapDbError,
  notFound,
  validationFailed,
} from '@/server/http/errors';
import { parseOrThrow, revalidatePublicCatalog } from './common';

function requirePermission(staff: StaffContext, permission: Permission) {
  if (!hasPermission(staff.role, permission)) throw forbidden();
}

async function runInTransaction<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  try {
    if ('begin' in db && typeof db.begin === 'function') {
      return (await (db as ReturnType<typeof getDb>).begin((tx) => fn(tx))) as T;
    }
    return await fn(db);
  } catch (error) {
    throw mapDbError(error);
  }
}

// ---------------------------------------------------------------------------
// Readiness: what a profile needs before it can be approved or published (PRD §19)
// ---------------------------------------------------------------------------

export interface Readiness {
  ready: boolean;
  errors: string[];
  warnings: string[];
}

export function publishReadiness(app: AppInput): Readiness {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!app.websiteUrl) errors.push('Add the official website URL.');
  if (!app.lastVerifiedAt) errors.push('Set the "last verified" date after checking the sources.');
  if (!app.sources.some((s) => s.verified)) errors.push('Verify at least one source.');
  if (!app.tagline) errors.push('Add a tagline.');
  if (!app.shortDescription) errors.push('Add a short description.');
  if (!app.whatItDoes) errors.push('Explain what the app does.');
  if (!app.problemSolved) errors.push('Describe the problem it solves.');
  if (app.categoryIds.length === 0) errors.push('Assign at least one category.');
  if (app.features.length === 0) errors.push('Add at least one feature.');
  if (app.realLifeExamples.length === 0) errors.push('Add at least one real-life example.');
  if (app.advantages.length === 0) errors.push('List at least one advantage.');
  if (app.limitations.length === 0) errors.push('List at least one limitation.');

  if (!app.howItHelps) warnings.push('"How it makes life easier" is empty.');
  if (app.platforms.length === 0) warnings.push('No supported platforms selected.');
  if (app.useCases.length === 0)
    warnings.push('No use cases: problem-based search will rarely find this app.');
  if (app.realLifeExamples.length < 3) warnings.push('The PRD asks for 3–5 real-life examples.');
  if (app.pricingModel === 'unknown')
    warnings.push('Pricing model is "unknown"; visitors will be told to check the official site.');
  if (
    app.pricingModel !== 'unknown' &&
    !app.sources.some((s) => s.verified && s.sourceType === 'pricing_page')
  ) {
    warnings.push('Pricing is shown but no verified pricing-page source is attached.');
  }
  if (app.features.some((f) => !f.userBenefit)) {
    warnings.push('Some features do not explain why they matter to the user.');
  }
  if (app.lastVerifiedAt) {
    const age = (Date.now() - app.lastVerifiedAt.getTime()) / 86_400_000;
    if (age > VERIFICATION_STALE_DAYS)
      warnings.push(`Last verification is over ${VERIFICATION_STALE_DAYS} days old.`);
  }
  return { ready: errors.length === 0, errors, warnings };
}

function editableToInput(app: repo.AppEditable): AppInput {
  const {
    id: _id,
    status: _status,
    publishedAt: _p,
    approvedAt: _a,
    createdAt: _c,
    updatedAt: _u,
    sourceMeta: _m,
    ...input
  } = app;
  return input;
}

// ---------------------------------------------------------------------------
// Sources: keep fetch/verification timestamps across saves
// ---------------------------------------------------------------------------

export function mergeSources(
  existing: repo.SourceRow[],
  incoming: AppInput['sources'],
  userId: string | null,
  now = new Date(),
): repo.SourceRow[] {
  const byUrl = new Map(existing.map((s) => [s.sourceUrl.toLowerCase(), s]));
  return incoming.map((s) => {
    const prev = byUrl.get(s.sourceUrl.toLowerCase());
    const stillVerified = s.verified && prev?.verifiedAt;
    return {
      sourceName: s.sourceName,
      sourceUrl: s.sourceUrl,
      sourceType: s.sourceType,
      notes: s.notes,
      retrievedAt: prev?.retrievedAt ?? null,
      verifiedAt: s.verified ? (stillVerified ? prev!.verifiedAt : now) : null,
      verifiedBy: s.verified ? (stillVerified ? prev!.verifiedBy : userId) : null,
    };
  });
}

async function assertReferences(tx: Db, input: AppInput, selfId?: string) {
  const fields: Record<string, string> = {};
  const cats = await repo.existingCategoryIds(tx, input.categoryIds);
  if (cats.length !== input.categoryIds.length) fields.categoryIds = 'Unknown category';
  const relatedIds = input.relations.map((r) => r.relatedAppId);
  const apps = await repo.existingAppIds(tx, relatedIds);
  if (apps.length !== new Set(relatedIds).size) fields.relations = 'Unknown related app';
  if (selfId && relatedIds.includes(selfId))
    fields.relations = 'An app cannot be related to itself';
  if (Object.keys(fields).length) throw validationFailed(fields);
}

async function snapshot(tx: Db, appId: string, editorId: string | null, summary: string) {
  const app = await repo.getAppForEdit(tx, appId);
  if (!app) return;
  const { sourceMeta, ...rest } = app;
  await revisions.createRevision(
    tx,
    appId,
    { ...rest, sourceMeta } as unknown as Record<string, unknown>,
    editorId,
    summary,
  );
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

export async function createApp(
  staff: StaffContext,
  raw: unknown,
  options: { status?: Extract<ContentStatus, 'draft' | 'ai_generated'>; db?: Db } = {},
): Promise<string> {
  requirePermission(staff, 'app.edit');
  const input = parseOrThrow(appInputSchema, raw);
  const db = options.db ?? getDb();
  return runInTransaction(db, async (tx) => {
    if (await repo.slugTaken(tx, 'apps', input.slug)) {
      throw conflict('That slug is already in use', { slug: 'Already in use' });
    }
    await assertReferences(tx, input);
    const id = await repo.insertApp(tx, input, {
      userId: staff.user.id,
      status: options.status ?? 'draft',
    });
    await repo.replaceAppChildren(tx, id, {
      ...input,
      sources: mergeSources([], input.sources, staff.user.id),
    });
    await snapshot(tx, id, staff.user.id, 'Created');
    return id;
  });
}

export interface UpdateResult {
  status: ContentStatus;
  revisionNumber: number | null;
  statusChanged: boolean;
}

export async function updateApp(
  staff: StaffContext,
  id: string,
  raw: unknown,
  options: {
    changeSummary?: string;
    db?: Db;
    sourceRetrievedAt?: Record<string, Date>;
    /** Set by the AI pipeline: the saved content becomes an AI draft needing review. */
    markAiGenerated?: boolean;
  } = {},
): Promise<UpdateResult> {
  requirePermission(staff, 'app.edit');
  const input = parseOrThrow(appInputSchema, raw);
  const db = options.db ?? getDb();
  const result = await runInTransaction(db, async (tx) => {
    const locked = await repo.lockApp(tx, id);
    if (!locked) throw notFound('App');
    if (await repo.slugTaken(tx, 'apps', input.slug, id)) {
      throw conflict('That slug is already in use', { slug: 'Already in use' });
    }
    await assertReferences(tx, input, id);

    if (options.markAiGenerated && !AI_GENERATABLE_STATUSES.includes(locked.status)) {
      throw conflict(
        `AI drafts can only be written to apps that are draft, AI generated or need an update (this one is ${locked.status.replace('_', ' ')}).`,
      );
    }

    if (locked.status === 'published') {
      const readiness = publishReadiness(input);
      if (!readiness.ready) {
        throw new AppError(
          'validation_failed',
          `A published profile must stay complete: ${readiness.errors.join(' ')} Unpublish it first to make bigger changes.`,
        );
      }
    }

    const existingSources = await repo.getSourceRows(tx, id);
    const sources = mergeSources(existingSources, input.sources, staff.user.id).map((s) => ({
      ...s,
      retrievedAt: s.retrievedAt ?? options.sourceRetrievedAt?.[s.sourceUrl] ?? null,
    }));
    await repo.updateAppCore(tx, id, input, staff.user.id);
    await repo.replaceAppChildren(tx, id, { ...input, sources });

    // Approval covers the content that was reviewed. Editing it sends it back to review.
    let status = locked.status;
    if (options.markAiGenerated && status !== 'ai_generated') {
      await repo.setAppStatus(tx, id, 'ai_generated', { userId: staff.user.id });
      status = 'ai_generated';
    } else if (status === 'approved') {
      await repo.setAppStatus(tx, id, 'in_review', { userId: staff.user.id });
      status = 'in_review';
    }

    const summary =
      (options.changeSummary?.trim() || 'Edited') +
      (status !== locked.status && status === 'in_review'
        ? ' (approval reset: back to review)'
        : '');
    const app = await repo.getAppForEdit(tx, id);
    const { sourceMeta, ...rest } = app!;
    const revisionNumber = await revisions.createRevision(
      tx,
      id,
      { ...rest, sourceMeta } as unknown as Record<string, unknown>,
      staff.user.id,
      summary,
    );
    return { status, revisionNumber, statusChanged: status !== locked.status };
  });
  if (result.status === 'published' || result.statusChanged) revalidatePublicCatalog();
  return result;
}

export async function transitionApp(
  staff: StaffContext,
  id: string,
  action: WorkflowAction,
  options: { db?: Db } = {},
): Promise<{ from: ContentStatus; to: ContentStatus }> {
  if (!(action in WORKFLOW_ACTIONS)) throw new AppError('bad_request', 'Unknown action');
  requirePermission(staff, permissionForAction(action));
  const to = WORKFLOW_ACTIONS[action].to;
  const db = options.db ?? getDb();

  const result = await runInTransaction(db, async (tx) => {
    const locked = await repo.lockApp(tx, id);
    if (!locked) throw notFound('App');
    const from = locked.status;

    if (action === 'unpublish' && from !== 'published')
      throw conflict('Only published apps can be unpublished');
    if (action === 'request_changes' && from !== 'in_review' && from !== 'approved') {
      throw conflict('Changes can only be requested on apps in review or approved');
    }
    if (action === 'restore' && from !== 'archived')
      throw conflict('Only archived apps can be restored');
    if (from === to) throw conflict(`App is already ${to.replace('_', ' ')}`);
    if (!canTransition(from, to)) {
      throw conflict(
        `Cannot ${WORKFLOW_ACTIONS[action].label.toLowerCase()} an app that is ${from.replace('_', ' ')}`,
      );
    }

    if (action === 'approve' || action === 'publish') {
      const app = await repo.getAppForEdit(tx, id);
      const readiness = publishReadiness(editableToInput(app!));
      if (!readiness.ready) {
        throw new AppError('validation_failed', `Not ready: ${readiness.errors.join(' ')}`);
      }
    }

    await repo.setAppStatus(tx, id, to, {
      userId: staff.user.id,
      approvedBy: action === 'approve' ? staff.user.id : undefined,
    });
    await snapshot(tx, id, staff.user.id, `Status: ${from} → ${to}`);
    return { from, to };
  });

  if (result.from === 'published' || result.to === 'published') revalidatePublicCatalog();
  return result;
}

export async function deleteAppPermanently(
  staff: StaffContext,
  id: string,
  options: { db?: Db } = {},
) {
  requirePermission(staff, 'app.delete');
  const db = options.db ?? getDb();
  const deleted = await runInTransaction(db, (tx) => repo.deleteApp(tx, id));
  if (!deleted) throw notFound('App');
  revalidatePublicCatalog();
}

export async function restoreRevision(
  staff: StaffContext,
  id: string,
  revisionNumber: number,
  options: { db?: Db } = {},
) {
  requirePermission(staff, 'app.edit');
  const db = options.db ?? getDb();
  const revision = await revisions.getRevision(db, id, revisionNumber);
  if (!revision) throw notFound('Revision');

  const snap = revision.contentSnapshot as Record<string, unknown>;
  // Drop references that no longer exist (deleted categories or apps).
  const [cats, apps] = await Promise.all([
    repo.existingCategoryIds(db, (snap.categoryIds as string[] | undefined) ?? []),
    repo.existingAppIds(
      db,
      ((snap.relations as { relatedAppId: string }[] | undefined) ?? []).map((r) => r.relatedAppId),
    ),
  ]);
  const candidate = {
    ...snap,
    categoryIds: cats,
    primaryCategoryId: cats.includes(snap.primaryCategoryId as string)
      ? snap.primaryCategoryId
      : null,
    relations: ((snap.relations as { relatedAppId: string }[] | undefined) ?? []).filter((r) =>
      apps.includes(r.relatedAppId),
    ),
  };
  return updateApp(staff, id, candidate, {
    db,
    changeSummary: `Restored revision ${revisionNumber}`,
  });
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function getEditableApp(id: string, db: Db = getDb()) {
  return repo.getAppForEdit(db, id);
}

export async function getEditableAppWithReadiness(id: string, db: Db = getDb()) {
  const app = await repo.getAppForEdit(db, id);
  if (!app) return null;
  return { app, readiness: publishReadiness(editableToInput(app)) };
}
