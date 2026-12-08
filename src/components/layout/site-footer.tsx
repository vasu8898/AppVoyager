import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { SITE } from '@/lib/constants';
import { FeedbackDialog } from '@/components/feedback/feedback-dialog';

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { href: '/discover', label: 'Discover apps' },
      { href: '/categories', label: 'Categories' },
      { href: '/collections', label: 'Collections' },
      { href: '/saved', label: 'Saved apps' },
    ],
  },
  {
    title: 'AppVoyager',
    links: [
      { href: '/about', label: 'About' },
      { href: '/about#how-we-verify', label: 'How we verify apps' },
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of use' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 bg-navy text-white/80">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:px-8">
        <div className="max-w-xs">
          <Logo inverted />
          <p className="mt-4 text-sm leading-relaxed text-white/70">{SITE.tagline}</p>
          <p className="mt-2 text-sm leading-relaxed text-white/60">
            Apps explained in plain English, checked against official sources.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-sans text-sm font-semibold text-white">{col.title}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-white/70 underline-offset-4 hover:text-white hover:underline"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="font-sans text-sm font-semibold text-white">Know a useful app?</h2>
          <p className="mt-3 text-sm text-white/70">
            Tell us about it and our editors will take a look.
          </p>
          <div className="mt-4">
            <FeedbackDialog kind="suggest_app" triggerLabel="Suggest an app" tone="inverted" />
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-white/50 sm:px-6 lg:px-8">
          © {new Date().getFullYear()} {SITE.name}. App names and logos belong to their owners.
          Listings are editorial and never paid.
        </p>
      </div>
    </footer>
  );
}
