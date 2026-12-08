import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/constants';

/** PWA-ready manifest (PRD: responsive web app, PWA-ready). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: SITE.name,
    description: SITE.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#F8FAFC',
    theme_color: '#14213D',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
