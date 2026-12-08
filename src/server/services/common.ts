import 'server-only';
import type { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { fieldErrors } from '@/lib/validation';
import { validationFailed } from '@/server/http/errors';

export function parseOrThrow<S extends z.ZodType>(schema: S, raw: unknown): z.output<S> {
  const result = schema.safeParse(raw);
  if (!result.success) throw validationFailed(fieldErrors(result.error));
  return result.data;
}

/**
 * Public pages are statically cached (ISR). After an editorial change, purge them so
 * visitors see it on their next request. Safe to call outside a request (no-op).
 */
export function revalidatePublicCatalog() {
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Not inside a Next.js request (scripts, tests): nothing to purge.
  }
}
