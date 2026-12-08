import type { MetadataRoute } from 'next';
import { absoluteUrl, publicEnv } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  // Keep preview deployments out of search engines.
  const production = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === 'production' : true;
  return {
    rules: production
      ? [
          {
            userAgent: '*',
            allow: '/',
            disallow: ['/admin', '/api/', '/account', '/saved', '/auth/'],
          },
        ]
      : [{ userAgent: '*', disallow: '/' }],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: publicEnv.siteUrl,
  };
}
