import type { NextRequest } from 'next/server';
import { searchParamsSchema } from '@/lib/validation';
import { api, json, parseQuery, rateLimit } from '@/server/http/api';
import { searchCatalog } from '@/server/services/search';

/** GET /api/v1/search?q=split+expenses&category=finance&pricing=free,freemium&platform=ios&sort=relevance&page=1 */
export const GET = api(async (request: NextRequest) => {
  await rateLimit(request, 'search', { windowSeconds: 60, max: 120 });
  const params = parseQuery(request, searchParamsSchema);
  const result = await searchCatalog(params);
  return json(result, { cache: 'public' });
});
