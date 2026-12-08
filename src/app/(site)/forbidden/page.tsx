import Link from 'next/link';
import { Container, EmptyState } from '@/components/common/section';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Staff only', robots: { index: false } };

export default function ForbiddenPage() {
  return (
    <Container className="py-16">
      <EmptyState
        title="This area is for AppVoyager staff"
        action={
          <Button asChild variant="secondary">
            <Link href="/">Go to the homepage</Link>
          </Button>
        }
      >
        Your account doesn’t have an editorial role. If you should have access, ask a super admin to
        grant it.
      </EmptyState>
    </Container>
  );
}
