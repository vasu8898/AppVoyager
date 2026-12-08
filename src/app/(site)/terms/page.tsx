import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/common/section';

export const metadata = pageMetadata({
  title: 'Terms of use',
  description: 'The terms for using AppVoyager.',
  path: '/terms',
});

export default function TermsPage() {
  return (
    <Container className="py-10 sm:py-14">
      <article className="prose-av">
        <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink">Terms of use</h1>
        <p className="mt-2 text-sm text-slate">
          This is a starting template. Have it reviewed for your jurisdiction before launch.
        </p>
        <h2 className="mt-10 text-2xl font-semibold text-ink">Information, not advice</h2>
        <p>
          AppVoyager explains apps to help you decide what to try. We check profiles against
          official sources, but apps change their features, prices and terms without notice. Always
          confirm details with the app’s developer before you buy, subscribe or share personal data.
        </p>
        <h2 className="mt-10 text-2xl font-semibold text-ink">Third-party apps</h2>
        <p>
          We don’t make, sell or support the apps we describe, and we aren’t responsible for them.
          App names, logos and trademarks belong to their owners and are used only to identify the
          apps.
        </p>
        <h2 className="mt-10 text-2xl font-semibold text-ink">Your account</h2>
        <p>
          Keep your sign-in details safe. You can delete your account at any time from the Account
          page.
        </p>
        <h2 className="mt-10 text-2xl font-semibold text-ink">Fair use</h2>
        <p>Don’t scrape the site at scale, try to break it, or submit false or abusive feedback.</p>
      </article>
    </Container>
  );
}
