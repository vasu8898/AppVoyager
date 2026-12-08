import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Mark: a route drawn as a "V" that ends at a brass destination dot. */
export function LogoMark({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden focusable="false">
      <rect width="32" height="32" rx="9" fill={inverted ? '#ffffff' : '#14213D'} />
      <path
        d="M8 9.5 15.2 22a1 1 0 0 0 1.73 0L21.4 14.3"
        fill="none"
        stroke={inverted ? '#14213D' : '#ffffff'}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.6" cy="10.6" r="2.9" fill="#F2B134" />
    </svg>
  );
}

export function Logo({ inverted = false, className }: { inverted?: boolean; className?: string }) {
  return (
    <Link
      href="/"
      className={cn('flex items-center gap-2.5 rounded-md', className)}
      aria-label="AppVoyager home"
    >
      <LogoMark inverted={inverted} />
      <span
        className={cn(
          'font-display text-[1.2rem] font-semibold tracking-[-0.02em]',
          inverted ? 'text-white' : 'text-navy',
        )}
      >
        AppVoyager
      </span>
    </Link>
  );
}
