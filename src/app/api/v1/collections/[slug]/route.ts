import { isValidSlug } from '@/lib/utils';
import { api, json, type RouteContext } from '@/server/http/api';
import { notFound } from '@/server/http/errors';
import { getPublishedCollection } from '@/server/services/catalog';

export const GET = api(async (_request, { params }: RouteContext<{ slug: string }>) => {
  const { slug } = await params;
  if (!isValidSlug(slug)) throw notFound('Collection');
  const collection = await getPublishedCollection(slug);
  if (!collection) throw notFound('Collection');
  return json({ collection }, { cache: 'public' });
});
