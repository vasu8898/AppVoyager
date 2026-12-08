import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/env';
import { getSitemapEntries } from '@/server/services/catalog';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { apps, categories, collections } = await getSitemapEntries();
  const now = new Date();
  return [
    { url: absoluteUrl('/'), lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/discover'), lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    {
      url: absoluteUrl('/categories'),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/collections'),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    { url: absoluteUrl('/about'), changeFrequency: 'monthly', priority: 0.3 },
    ...categories.map((c) => ({
      url: absoluteUrl(`/categories/${c.slug}`),
      lastModified: c.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...apps.map((a) => ({
      url: absoluteUrl(`/apps/${a.slug}`),
      lastModified: a.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
    ...collections.map((c) => ({
      url: absoluteUrl(`/collections/${c.slug}`),
      lastModified: c.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ];
}
