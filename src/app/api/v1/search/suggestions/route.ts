import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { api, json, parseQuery } from '@/server/http/api';
import { getSuggestions } from '@/server/services/search';

const schema = z.object({ q: z.string().max(200).optional().default('') });

export const GET = api(async (request: NextRequest) => {
  const { q } = parseQuery(request, schema);
  return json({ suggestions: await getSuggestions(q) }, { cache: 'public' });
});
