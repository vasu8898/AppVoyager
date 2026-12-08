import type { Metadata } from 'next';
import { SITE } from './constants';
import { absoluteUrl } from './env';

export function pageMetadata({
  title,
  description,
  path,
  image,
  noIndex = false,
  type = 'website',
}: {
  title?: string;
  description: string;
  path: string;
  image?: string | null;
  noIndex?: boolean;
  type?: 'website' | 'article';
}): Metadata {
  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name}: ${SITE.tagline}`;
  return {
    title: title ? { absolute: fullTitle } : { absolute: fullTitle },
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: {
      type,
      url: absoluteUrl(path),
      siteName: SITE.name,
      title: fullTitle,
      description,
      locale: 'en',
      ...(image ? { images: [{ url: image }] } : {}),
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title: fullTitle, description },
    robots: noIndex ? { index: false, follow: false } : undefined,
  };
}
