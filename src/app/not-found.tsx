import Link from 'next/link';
import { Container, EmptyState } from '@/components/common/section';
import { SearchForm } from '@/components/search/search-form';
import { Button } from '@/components/ui/button';

export default function RootNotFound() {
  return (
    <Container className="py-16">
      <EmptyState
        title="We couldn’t find that page"
        action={
          <Button asChild variant="secondary">
            <Link href="/discover">Discover apps</Link>
          </Button>
        }
      >
        <p>
          It may have moved, or the app may no longer be listed. Try searching for what you wanted
          to do:
        </p>
        <SearchForm className="mx-auto mt-6 max-w-lg text-left" />
      </EmptyState>
    </Container>
  );
}
