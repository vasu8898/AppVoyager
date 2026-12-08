import { api, json } from '@/server/http/api';
import { getFeatured } from '@/server/services/catalog';

export const GET = api(async () => json({ items: await getFeatured(12) }, { cache: 'public' }));
