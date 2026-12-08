import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/common/section';

export const metadata = pageMetadata({
  title: 'Privacy policy',
  description: 'What AppVoyager collects, why, and how to delete it.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <Container className="py-10 sm:py-14">
      <article className="prose-av">
        <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink">Privacy policy</h1>
        <p className="mt-2 text-sm text-slate">
          This is a starting template. Have it reviewed for your jurisdiction before launch.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-ink">You don’t need an account</h2>
        <p>
          You can search, read and save apps without signing up. Apps you save while signed out stay
          in your browser’s storage.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-ink">What we collect</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            <strong>Account (optional):</strong> your email address and, if you choose, a display
            name. Passwords are handled by our authentication provider and are never stored by us in
            readable form.
          </li>
          <li>
            <strong>Saved apps:</strong> the list of apps you bookmark, linked to your account if
            you are signed in.
          </li>
          <li>
            <strong>Usage events:</strong> anonymous events such as searches, app pages viewed and
            links clicked, tied to a random identifier kept in your browser. We use them to improve
            search and to see which problems people are trying to solve. We do not store IP
            addresses with these events.
          </li>
          <li>
            <strong>Feedback:</strong> what you write to us, and your email only if you give it.
          </li>
        </ul>
        <p>
          If your browser sends “Do Not Track” or “Global Privacy Control”, we don’t record usage
          events.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-ink">Services we use</h2>
        <p>
          Supabase (database and accounts), Vercel (hosting), PostHog (product analytics, if
          enabled) and Sentry (error monitoring). They process data on our behalf.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-ink">Deleting your data</h2>
        <p>
          You can delete your account at any time from the Account page. This removes your profile
          and saved apps immediately. To clear anonymous usage data, clear this site’s storage in
          your browser.
        </p>

        <h2 className="mt-10 text-2xl font-semibold text-ink">Contact</h2>
        <p>
          Questions about privacy: use the feedback form in the footer, choosing “Send feedback”.
        </p>
      </article>
    </Container>
  );
}
