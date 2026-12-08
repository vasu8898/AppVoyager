import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/common/section';
import { SavedAppsView } from '@/components/saved/saved-apps-view';

export const metadata = pageMetadata({
  title: 'Saved apps',
  description: 'The apps you bookmarked on AppVoyager.',
  path: '/saved',
  noIndex: true,
});

export default function SavedPage() {
  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-4xl font-semibold tracking-[-0.03em]">Saved apps</h1>
      <SavedAppsView />
    </Container>
  );
}
