import 'server-only';
import type { Db } from '@/server/db/client';

/** Records a hit and returns whether the caller is still within the limit. */
export async function rateLimitHit(
  db: Db,
  key: string,
  windowSeconds: number,
  max: number,
): Promise<boolean> {
  const [row] = await db<{ allowed: boolean }[]>`
    select public.rate_limit_hit(${key}, ${windowSeconds}, ${max}) as allowed
  `;
  return Boolean(row?.allowed);
}
