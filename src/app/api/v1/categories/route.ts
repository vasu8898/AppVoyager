import { api, json } from '@/server/http/api';
import { getCategories } from '@/server/services/catalog';

export const GET = api(async () => json({ items: await getCategories() }, { cache: 'public' }));
