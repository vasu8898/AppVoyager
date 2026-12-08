import type { Metadata } from 'next';
import { requireStaffPage } from '@/server/auth/session';
import { AdminShell } from '@/components/admin/admin-shell';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaffPage('/admin');
  return (
    <AdminShell email={staff.user.email ?? ''} role={staff.role}>
      {children}
    </AdminShell>
  );
}
