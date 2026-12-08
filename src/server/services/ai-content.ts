import 'server-only';
import type { AppInput } from '@/lib/validation';
import { AI_GENERATABLE_STATUSES, hasPermission } from '@/lib/workflow';
import { getDb, type Db } from '@/server/db/client';
import type { StaffContext } from '@/server/auth/session';
import { getAiProvider } from '@/server/ai/provider';
import { fetchSource as defaultFetcher, type SourceFetcher } from '@/server/ai/fetch-source';
import {
  approvedSourceUrls,
  generateProfile,
  mergeProfile,
  missingFields,
  type MergeMode,
} from '@/server/ai/profile-generator';
import * as jobs from '@/server/repositories/ai-jobs';
import { getAppForEdit, listAppOptions } from '@/server/repositories/admin-apps';
import { AppError, conflict, forbidden, notFound, validationFailed } from '@/server/http/errors';
import { updateApp } from './admin-apps';

const MAX_JOBS_PER_HOUR = 20;

export interface GenerateOptions {
  mode?: MergeMode;
  extraUrls?: string[];
  db?: Db;
  fetcher?: SourceFetcher;
}

export interface GenerateResult {
  jobId: string;
  appliedFields: string[];
  warnings: string[];
  missingFields: string[];
  sources: jobs.AiJobSource[];
  confidence: string;
}

/**
 * PRD §9.1: gather approved sources → AI drafts a structured profile → grounding checks →
 * saved as an "AI generated" draft with unverified sources. Publishing still requires a
 * human to verify sources, set the verified date, submit for review and approve.
 */
export async function generateAppContent(
  staff: StaffContext,
  appId: string,
  options: GenerateOptions = {},
): Promise<GenerateResult> {
  if (!hasPermission(staff.role, 'app.ai_generate')) throw forbidden();
  const db = options.db ?? getDb();
  const fetcher = options.fetcher ?? defaultFetcher;

  const app = await getAppForEdit(db, appId);
  if (!app) throw notFound('App');
  if (!AI_GENERATABLE_STATUSES.includes(app.status)) {
    throw conflict(
      'AI drafts can only be generated for draft, AI generated or "needs update" apps.',
    );
  }
  const current: AppInput = app;
  const urls = approvedSourceUrls(current, options.extraUrls ?? []);
  if (!current.websiteUrl && urls.length === 0) {
    throw validationFailed({ websiteUrl: 'Add the official website (or a store link) first' });
  }

  if ((await jobs.countRecentAiJobs(db, staff.user.id)) >= MAX_JOBS_PER_HOUR) {
    throw new AppError('rate_limited', 'AI generation limit reached. Try again in an hour.');
  }

  const provider = getAiProvider();
  const jobId = await jobs.createAiJob(db, {
    appId,
    requestedBy: staff.user.id,
    provider: provider.name,
    model: provider.model,
  });

  const fetched = await Promise.all(urls.map((url) => fetcher(url)));
  const sourceLog: jobs.AiJobSource[] = fetched.map((s) => ({
    url: s.url,
    retrievedAt: s.retrievedAt.toISOString(),
    ok: s.ok,
    chars: s.text.length,
    ...(s.error ? { error: s.error } : {}),
  }));

  try {
    if (!fetched.some((s) => s.ok)) {
      throw new AppError(
        'upstream_error',
        'None of the approved sources could be read, so nothing was generated. Check the official URLs.',
      );
    }

    const { profile, warnings } = await generateProfile(provider, current.name, fetched);

    // Alternatives become relation suggestions only when the app is already in our catalogue.
    const catalogue = await listAppOptions(db);
    const byName = new Map(catalogue.map((a) => [a.name.toLowerCase(), a]));
    const related = profile.alternatives
      .map((alt) => ({ alt, match: byName.get(alt.name.toLowerCase()) }))
      .filter((x) => x.match && x.match.id !== appId);
    const unmatched = profile.alternatives.filter((alt) => !byName.has(alt.name.toLowerCase()));
    if (unmatched.length) {
      warnings.push(
        `Alternatives mentioned but not in the catalogue: ${unmatched.map((a) => a.name).join(', ')}.`,
      );
    }

    const merged = mergeProfile(current, profile, fetched, {
      mode: options.mode ?? 'fill_empty',
      relatedAppIds: related.map((r) => ({ id: r.match!.id, reason: r.alt.reason })),
    });

    await updateApp(staff, appId, merged.input, {
      db,
      markAiGenerated: true,
      sourceRetrievedAt: merged.retrievedAt,
      changeSummary: `AI draft (${provider.name}/${provider.model}, ${options.mode ?? 'fill_empty'}): ${merged.appliedFields.join(', ') || 'no fields changed'}`,
    });

    const missing = [...new Set([...missingFields(merged.input), ...profile.missingInformation])];
    const result: GenerateResult = {
      jobId,
      appliedFields: merged.appliedFields,
      warnings,
      missingFields: missing,
      sources: sourceLog,
      confidence: profile.confidence,
    };
    await jobs.completeAiJob(db, jobId, {
      status: 'succeeded',
      sources: sourceLog,
      output: profile as unknown as Record<string, unknown>,
      warnings,
      missingFields: missing,
    });
    return result;
  } catch (error) {
    await jobs.completeAiJob(db, jobId, {
      status: 'failed',
      sources: sourceLog,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}
