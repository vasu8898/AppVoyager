import { isValidSlug } from '@/lib/utils';
import { api, json, type RouteContext } from '@/server/http/api';
import { notFound } from '@/server/http/errors';
import { getCategory, getCategoryPageData } from '@/server/services/catalog';

export const GET = api(async (_request, { params }: RouteContext<{ slug: string }>) => {
  const { slug } = await params;
  if (!isValidSlug(slug)) throw notFound('Category');
  const category = await getCategory(slug);
  if (!category) throw notFound('Category');
  const { featured, apps, collections } = await getCategoryPageData(category.id);
  return json({ category, featured, apps, collections }, { cache: 'public' });
});
