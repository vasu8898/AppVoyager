export type ErrorCode =
  | 'bad_request'
  | 'validation_failed'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'not_configured'
  | 'upstream_error'
  | 'internal_error';

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  validation_failed: 422,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  not_configured: 503,
  upstream_error: 502,
  internal_error: 500,
};

/** An error that is safe to show to the caller. Anything else becomes a generic 500. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = STATUS[code];
    this.fields = fields;
  }
}

export const notFound = (what = 'Resource') => new AppError('not_found', `${what} not found`);
export const forbidden = (message = 'You do not have permission to do that') =>
  new AppError('forbidden', message);
export const unauthorized = (message = 'Please sign in first') =>
  new AppError('unauthorized', message);
export const validationFailed = (
  fields: Record<string, string>,
  message = 'Please fix the highlighted fields',
) => new AppError('validation_failed', message, fields);
export const conflict = (message: string, fields?: Record<string, string>) =>
  new AppError('conflict', message, fields);

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Postgres error helpers (postgres.js exposes `code` and `constraint_name`). */
export function pgErrorCode(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : undefined;
}

export function pgConstraint(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'constraint_name' in error
    ? String((error as { constraint_name: unknown }).constraint_name)
    : undefined;
}

/** Turns known database errors (unique slug, workflow guard) into user-facing AppErrors. */
export function mapDbError(error: unknown): unknown {
  const code = pgErrorCode(error);
  if (code === '23505') {
    const constraint = pgConstraint(error) ?? '';
    if (constraint.endsWith('_slug_key'))
      return conflict('That slug is already in use', { slug: 'Already in use' });
    return conflict('That record already exists');
  }
  if (code === '23514' || code === 'P0001') {
    const message = error instanceof Error ? error.message : 'Rule violated';
    return new AppError('conflict', message);
  }
  if (code === '23503') return new AppError('bad_request', 'A referenced record does not exist');
  if (code === '22P02') return new AppError('bad_request', 'Invalid identifier');
  return error;
}
