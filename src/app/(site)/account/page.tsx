import { redirect } from 'next/navigation';
import { Container } from '@/components/common/section';
import { getCurrentUser, getStaffContext } from '@/server/auth/session';
import { AccountActions } from '@/components/auth/account-actions';
import { ROLE_LABELS } from '@/lib/constants';
import Link from 'next/link';

export const metadata = { title: 'Your account', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/account');
  const staff = await getStaffContext();
  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Your account</h1>
        <dl className="mt-8 divide-y divide-line rounded-[var(--radius-surface)] border border-line bg-white text-sm">
          <div className="flex justify-between gap-4 p-4">
            <dt className="text-slate">Email</dt>
            <dd className="font-medium">{user.email}</dd>
          </div>
          {staff ? (
            <div className="flex justify-between gap-4 p-4">
              <dt className="text-slate">Editorial role</dt>
              <dd>
                {ROLE_LABELS[staff.role]}{' '}
                <Link href="/admin" className="ml-2 text-blue underline-offset-4 hover:underline">
                  Open admin
                </Link>
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4 p-4">
            <dt className="text-slate">Saved apps</dt>
            <dd>
              <Link href="/saved" className="text-blue underline-offset-4 hover:underline">
                View saved apps
              </Link>
            </dd>
          </div>
        </dl>
        <AccountActions email={user.email ?? ''} />
      </div>
    </Container>
  );
}
