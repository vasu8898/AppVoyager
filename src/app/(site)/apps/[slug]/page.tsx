import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';
import { truncate } from '@/lib/utils';
import { findRedirect, getAppPageExtras, getPublishedApp } from '@/server/services/catalog';
import { AppProfile } from '@/components/apps/app-profile';

export const revalidate = 300;
export const dynamicParams = true;
export function generateStaticParams() {
  return []; // Rendered on first request, then cached (ISR).
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const app = await getPublishedApp(slug);
  if (!app) return { title: 'App not found', robots: { index: false } };
  return pageMetadata({
    title: `${app.name}: ${app.tagline || 'what it does and who it is for'}`,
    description: truncate(app.shortDescription || app.whatItDoes, 158),
    path: `/apps/${app.slug}`,
    image: app.logoUrl,
    type: 'article',
  });
}

export default async function AppPage({ params }: Props) {
  const { slug } = await params;
  const app = await getPublishedApp(slug);
  if (!app) {
    const moved = await findRedirect('app', slug);
    if (moved) permanentRedirect(`/apps/${moved}`);
    notFound();
  }
  const { related, collections } = await getAppPageExtras(app.id);
  return <AppProfile app={app} related={related} collections={collections} />;
}
