import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/common/section';
import { Breadcrumbs } from '@/components/seo/breadcrumbs';

export const metadata = pageMetadata({
  title: 'About AppVoyager',
  description:
    'What AppVoyager is, how we choose apps, how we verify information, and our editorial principles.',
  path: '/about',
});

const PRINCIPLES = [
  {
    title: 'Explain why it matters',
    body: 'We never describe a feature without saying what it does for you. If we cannot explain the benefit in plain English, it does not go in.',
  },
  {
    title: 'Official sources first',
    body: 'Facts come from the app’s own website, documentation, pricing pages and store listings. Every published profile lists its sources.',
  },
  {
    title: 'Honest about limits',
    body: 'Every profile includes limitations as well as advantages. No app is right for everyone.',
  },
  {
    title: 'Independent rankings',
    body: 'Search results and recommendations are never sold. If we ever show sponsored placements, they will be clearly labelled.',
  },
];

export default function AboutPage() {
  return (
    <Container className="py-10 sm:py-14">
      <Breadcrumbs items={[{ name: 'About', href: '/about' }]} />
      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_22rem]">
        <article className="prose-av">
          <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
            Most of the apps that could help you, you’ve never heard of.
          </h1>
          <p className="mt-6 text-xl leading-relaxed text-ink/75">
            AppVoyager explains apps in simple, practical language so you can find the ones that
            solve your everyday problems, and understand what they actually do before you install
            anything.
          </p>

          <h2 className="mt-12 text-2xl font-semibold text-ink">Why it exists</h2>
          <p>
            App stores show names, ratings and screenshots. They rarely tell you which problem an
            app solves, who it is for, or what it can’t do. So most people use a handful of apps and
            never find the tool that would have saved them hours.
          </p>
          <p>
            Here you start from what you want to do (“split expenses with friends”, “learn English”)
            and we show you the apps that help, with an explanation you can read in a couple of
            minutes.
          </p>

          <h2 className="mt-12 text-2xl font-semibold text-ink">How apps are selected</h2>
          <p>We add apps that:</p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>solve a clear, everyday problem;</li>
            <li>are available to a meaningful number of people;</li>
            <li>have official documentation or other reliable sources; and</li>
            <li>do something distinct, rather than being one more copy of a popular app.</li>
          </ul>
          <p>We don’t add apps to pad the numbers, and developers cannot pay to be listed.</p>

          <h2 id="how-we-verify" className="mt-12 scroll-mt-24 text-2xl font-semibold text-ink">
            How information is verified
          </h2>
          <p>
            Our editors may use AI to draft a first version of a profile from the app’s official
            pages. That draft is never published as it is. A person checks every claim against the
            sources, fixes what is wrong, marks each source as verified and records the date. A
            second person approves the profile before it goes live.
          </p>
          <p>
            Each profile shows when it was last checked. Apps change their features and prices
            often, so if you spot something out of date, use “Report incorrect information” on the
            app’s page.
          </p>

          <h2 className="mt-12 text-2xl font-semibold text-ink">Editorial principles</h2>
          <dl className="mt-4 space-y-5">
            {PRINCIPLES.map((p) => (
              <div key={p.title}>
                <dt className="font-semibold text-ink">{p.title}</dt>
                <dd className="mt-1">{p.body}</dd>
              </div>
            ))}
          </dl>
        </article>

        <aside className="lg:pt-24">
          <div className="topo-pattern rounded-[var(--radius-panel)] bg-navy p-6 text-white">
            <h2 className="font-display text-xl font-semibold">Start exploring</h2>
            <p className="mt-2 text-sm text-white/75">
              Tell us what you want to do and we’ll show you apps that help.
            </p>
            <Link
              href="/discover"
              className="mt-5 inline-flex h-10 items-center rounded-[var(--radius-control)] bg-white px-4 text-sm font-medium text-navy hover:bg-white/90"
            >
              Discover apps
            </Link>
          </div>
        </aside>
      </div>
    </Container>
  );
}
