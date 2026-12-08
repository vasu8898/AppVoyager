'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AppWindow,
  ClipboardCheck,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LayoutGrid,
  MessageSquareText,
} from 'lucide-react';
import { LogoMark } from '@/components/brand/logo';
import { ROLE_LABELS } from '@/lib/constants';
import type { AdminRole } from '@/lib/domain';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/admin', label: 'Dashboard', Icon: LayoutDashboard, exact: true },
  { href: '/admin/apps', label: 'Apps', Icon: AppWindow },
  { href: '/admin/review-queue', label: 'Review queue', Icon: ClipboardCheck },
  { href: '/admin/categories', label: 'Categories', Icon: LayoutGrid },
  { href: '/admin/collections', label: 'Collections', Icon: FolderKanban },
  { href: '/admin/feedback', label: 'Feedback', Icon: MessageSquareText },
];

export function AdminShell({
  email,
  role,
  children,
}: {
  email: string;
  role: AdminRole;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center gap-2.5 px-5 py-4">
          <LogoMark className="size-7" />
          <span className="font-display font-semibold text-navy">AppVoyager</span>
          <span className="ml-auto rounded-full bg-navy/[0.06] px-2 py-0.5 text-[11px] font-medium text-navy lg:ml-1">
            Admin
          </span>
        </div>
        <nav aria-label="Admin" className="overflow-x-auto px-3 pb-3 lg:pb-0">
          <ul className="flex gap-1 lg:flex-col">
            {NAV.map(({ href, label, Icon, exact }) => {
              const active = exact ? pathname === href : pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm whitespace-nowrap',
                      active ? 'bg-navy text-white' : 'text-ink/75 hover:bg-mist hover:text-ink',
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="hidden px-5 py-4 text-xs text-slate lg:absolute lg:inset-x-0 lg:bottom-0 lg:block">
          <p className="truncate font-medium text-ink">{email}</p>
          <p>{ROLE_LABELS[role]}</p>
          <Link
            href="/"
            className="mt-3 inline-flex items-center gap-1 text-blue underline-offset-4 hover:underline"
          >
            View site <ExternalLink className="size-3" aria-hidden />
          </Link>
        </div>
      </aside>
      <main id="main" className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        {children}
      </main>
    </div>
  );
}

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
        {description ? <p className="mt-1 text-sm text-slate">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
