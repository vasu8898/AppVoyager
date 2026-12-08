'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bookmark, LogIn, LayoutDashboard, LogOut, Menu, Search, UserRound } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSavedApps, useSession } from '@/components/saved/session-provider';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/discover', label: 'Discover' },
  { href: '/categories', label: 'Categories' },
  { href: '/collections', label: 'Collections' },
  { href: '/about', label: 'About' },
];

function SavedLink({ className }: { className?: string }) {
  const { savedIds, ready } = useSavedApps();
  const count = savedIds.size;
  return (
    <Link
      href="/saved"
      className={cn(
        'relative inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-ink/80 hover:bg-ink/5 hover:text-ink',
        className,
      )}
    >
      <Bookmark className="size-4" aria-hidden />
      <span>Saved</span>
      {ready && count > 0 ? (
        <span className="grid min-w-5 place-items-center rounded-full bg-brass px-1.5 text-[11px] leading-5 font-semibold text-navy">
          {count}
          <span className="sr-only"> saved apps</span>
        </span>
      ) : null}
    </Link>
  );
}

async function signOut() {
  try {
    await fetch('/auth/signout', { method: 'POST' });
  } finally {
    // Full reload on purpose: cached pages re-read the session from /api/v1/me.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/');
  }
}

function AccountMenu() {
  const session = useSession();
  if (session.status === 'loading' || !session.authEnabled) return null;
  if (session.status === 'signed_out') {
    return (
      <Button asChild variant="ghost" size="sm" className="rounded-full">
        <Link href="/login">
          <LogIn aria-hidden />
          Sign in
        </Link>
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Your account">
          <UserRound aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="truncate">{session.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <UserRound aria-hidden /> Account
          </Link>
        </DropdownMenuItem>
        {session.isStaff ? (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <LayoutDashboard aria-hidden /> Admin
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut aria-hidden /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const session = useSession();
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'rounded-full px-3 py-2 text-sm font-medium transition-colors',
                      active ? 'bg-navy/[0.06] text-navy' : 'text-ink/70 hover:text-ink',
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Button asChild variant="ghost" size="icon-sm" className="rounded-full">
            <Link href="/discover" aria-label="Search apps">
              <Search aria-hidden />
            </Link>
          </Button>
          <SavedLink className="hidden sm:inline-flex" />
          <div className="hidden md:block">
            <AccountMenu />
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="rounded-full md:hidden"
                aria-label="Open menu"
              >
                <Menu aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent aria-describedby={undefined}>
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Logo />
              <nav aria-label="Mobile" className="mt-8">
                <ul className="space-y-1">
                  {[...NAV, { href: '/saved', label: 'Saved apps' }].map((item) => (
                    <li key={item.href}>
                      <SheetClose asChild>
                        <Link
                          href={item.href}
                          className="block rounded-lg px-3 py-3 font-display text-xl font-medium text-ink hover:bg-mist"
                        >
                          {item.label}
                        </Link>
                      </SheetClose>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="mt-auto border-t border-line pt-4 text-sm">
                {session.status === 'signed_in' ? (
                  <div className="space-y-1">
                    <p className="truncate px-3 text-slate">{session.email}</p>
                    <SheetClose asChild>
                      <Link href="/account" className="block rounded-lg px-3 py-2 hover:bg-mist">
                        Account
                      </Link>
                    </SheetClose>
                    {session.isStaff ? (
                      <SheetClose asChild>
                        <Link href="/admin" className="block rounded-lg px-3 py-2 hover:bg-mist">
                          Admin
                        </Link>
                      </SheetClose>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      className="w-full rounded-lg px-3 py-2 text-left hover:bg-mist"
                    >
                      Sign out
                    </button>
                  </div>
                ) : session.authEnabled ? (
                  <SheetClose asChild>
                    <Link
                      href="/login"
                      className="block rounded-lg px-3 py-2 font-medium text-blue hover:bg-mist"
                    >
                      Sign in to sync saved apps
                    </Link>
                  </SheetClose>
                ) : null}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
