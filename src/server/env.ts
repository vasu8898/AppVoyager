import 'server-only';
import { z } from 'zod';

// Server-only configuration. Validated lazily so that `next build` and tests can run with
// only the variables they need; each accessor throws a clear error when its value is missing.

const optional = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional();

const schema = z.object({
  DATABASE_URL: optional,
  SUPABASE_SERVICE_ROLE_KEY: optional,
  AI_PROVIDER: z.enum(['openai', 'anthropic', 'none']).optional().catch(undefined),
  AI_API_KEY: optional,
  AI_MODEL: optional,
  AI_BASE_URL: optional,
  AI_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .max(300_000)
    .optional()
    .catch(undefined),
  DB_POOL_MAX: z.coerce.number().int().positive().max(50).optional().catch(undefined),
  SENTRY_DSN: optional,
});

type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (!cached) cached = schema.parse(process.env);
  return cached;
}

/** Test helper: forget the parsed environment. */
export function resetServerEnvCache() {
  cached = null;
}

export class ConfigError extends Error {
  constructor(variable: string, purpose: string) {
    super(`Missing environment variable ${variable} (needed for ${purpose}). See .env.example.`);
    this.name = 'ConfigError';
  }
}

export function requireEnv<K extends keyof ServerEnv>(
  key: K,
  purpose: string,
): NonNullable<ServerEnv[K]> {
  const value = serverEnv()[key];
  if (value === undefined || value === null) throw new ConfigError(String(key), purpose);
  return value as NonNullable<ServerEnv[K]>;
}

export function aiConfig() {
  const env = serverEnv();
  const provider = env.AI_PROVIDER ?? (env.AI_API_KEY ? 'openai' : 'none');
  return {
    provider,
    apiKey: env.AI_API_KEY,
    model: env.AI_MODEL,
    baseUrl: env.AI_BASE_URL,
    timeoutMs: env.AI_REQUEST_TIMEOUT_MS ?? 90_000,
    enabled: provider !== 'none' && Boolean(env.AI_API_KEY),
  } as const;
}
