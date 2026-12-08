import { Suspense } from 'react';
import { Container } from '@/components/common/section';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata = { title: 'Choose a new password', robots: { index: false } };

export default function Page() {
  return (
    <Container className="py-16 sm:py-24">
      <Suspense>
        <AuthForm mode="reset" />
      </Suspense>
    </Container>
  );
}
