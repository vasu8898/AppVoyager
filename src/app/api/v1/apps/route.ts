import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { idSchema, searchParamsSchema } from '@/lib/validation';
import { api, json, parseQuery } from '@/server/http/api';
import { searchCatalog } from '@/server/services/search';
import { getCardsForIds } from '@/server/services/saved-apps';

const idsSchema = z.object({
  ids: z
    .string()
    .transform((v) => v.split(',').filter(Boolean))
    .pipe(z.array(idSchema).max(200)),
});

/** GET /api/v1/apps — published apps (same filters as /discover), or ?ids=a,b for cards by id. */
export const GET = api(async (request: NextRequest) => {
  if (request.nextUrl.searchParams.has('ids')) {
    const { ids } = parseQuery(request, idsSchema);
    return json({ items: await getCardsForIds(ids) }, { cache: 'public' });
  }
  const params = parseQuery(request, searchParamsSchema);
  const { items, total, page, pageSize, totalPages } = await searchCatalog(params);
  return json({ items, total, page, pageSize, totalPages }, { cache: 'public' });
});
