import { vi } from 'vitest';

// Next.js request-scoped APIs are not available in plain Node.
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));
