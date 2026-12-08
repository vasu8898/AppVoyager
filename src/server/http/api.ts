import 'server-only';
import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import type { z } from 'zod';
import { fieldErrors } from '@/lib/validation';
import { publicEnv } from '@/lib/env';
import { ConfigError } from '@/server/env';
import { getDb } from '@/server/db/client';
import { rateLimitHit } from '@/server/repositories/rate-limit';
import { AppError, isAppError, validationFailed } from './errors';

export type RouteContext<P = Record<string, string>> = { params: Promise<P> };

type Handler<P> = (request: NextRequest, context: RouteContext<P>) => Promise<Response> | Response;

const MAX_BODY_BYTES = 256 * 1024;

export function errorResponse(error: AppError) {
  return NextResponse.json(
    {
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
      },
    },
    { status: error.status, headers: { 'cache-control': 'no-store' } },
  );
}

/** Wraps a route handler: structured JSON errors, no stack traces leaked, Sentry for the rest. */
export function api<P = Record<string, string>>(handler: Handler<P>): Handler<P> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (isAppError(error)) return errorResponse(error);
      if (error instanceof ConfigError) {
        console.error(error.message);
        return errorResponse(
          new AppError('not_configured', 'This feature is not configured on the server'),
        );
      }
      Sentry.captureException(error);
      console.error(error);
      return errorResponse(
        new AppError('internal_error', 'Something went wrong. Please try again.'),
      );
    }
  };
}

export function json(
  data: unknown,
  init: { status?: number; cache?: 'public' | 'private' | 'none' } = {},
) {
  const cache =
    init.cache === 'public'
      ? 'public, s-maxage=300, stale-while-revalidate=600'
      : init.cache === 'private'
        ? 'private, no-store'
        : 'no-store';
  return NextResponse.json(data, {
    status: init.status ?? 200,
    headers: { 'cache-control': cache },
  });
}

export async function readJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BODY_BYTES) throw new AppError('bad_request', 'Request body is too large');
  let raw: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES)
      throw new AppError('bad_request', 'Request body is too large');
    raw = text ? JSON.parse(text) : {};
  } catch (error) {
    if (isAppError(error)) throw error;
    throw new AppError('bad_request', 'Request body must be valid JSON');
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw validationFailed(fieldErrors(result.error));
  return result.data;
}

export function parseQuery<S extends z.ZodType>(request: NextRequest, schema: S): z.output<S> {
  const params: Record<string, string | string[]> = {};
  for (const key of new Set(request.nextUrl.searchParams.keys())) {
    const all = request.nextUrl.searchParams.getAll(key);
    params[key] = all.length > 1 ? all : (all[0] ?? '');
  }
  const result = schema.safeParse(params);
  if (!result.success) throw validationFailed(fieldErrors(result.error));
  return result.data;
}

/**
 * Cookie-authenticated mutations must come from our own pages. Browsers send Origin on
 * cross-site POST/PATCH/DELETE; a mismatch means CSRF, so refuse it.
 */
export function assertSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin) return; // Same-origin fetch from older browsers, or server-to-server.
  const allowed = new Set([request.nextUrl.origin, publicEnv.siteUrl]);
  if (!allowed.has(origin)) throw new AppError('forbidden', 'Cross-site request refused');
}

/** A stable, non-reversible key for the caller (we never store raw IP addresses). */
export function clientFingerprint(request: NextRequest): string {
  const ip =
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';
  return createHash('sha256').update(`appvoyager:${ip}`).digest('base64url').slice(0, 22);
}

export async function rateLimit(
  request: NextRequest,
  bucket: string,
  options: { windowSeconds: number; max: number; key?: string },
) {
  const key = `${bucket}:${options.key ?? clientFingerprint(request)}`;
  const allowed = await rateLimitHit(getDb(), key, options.windowSeconds, options.max);
  if (!allowed)
    throw new AppError(
      'rate_limited',
      'Too many requests. Please slow down and try again shortly.',
    );
}
