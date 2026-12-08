import { isValidSlug } from '@/lib/utils';
import { api, json, type RouteContext } from '@/server/http/api';
import { notFound } from '@/server/http/errors';
import { getPublishedApp } from '@/server/services/catalog';

export const GET = api(async (_request, { params }: RouteContext<{ slug: string }>) => {
  const { slug } = await params;
  if (!isValidSlug(slug)) throw notFound('App');
  const app = await getPublishedApp(slug);
  if (!app) throw notFound('App');
  return json({ app }, { cache: 'public' });
});
