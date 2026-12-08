import { api, json } from '@/server/http/api';
import { getCollections } from '@/server/services/catalog';

export const GET = api(async () => json({ items: await getCollections() }, { cache: 'public' }));
