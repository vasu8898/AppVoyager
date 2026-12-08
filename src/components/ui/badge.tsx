import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3',
  {
    variants: {
      tone: {
        neutral: 'bg-ink/[0.06] text-ink/80',
        blue: 'bg-blue-50 text-blue-700',
        brass: 'bg-brass-50 text-[#7a5200]',
        success: 'bg-success-50 text-success',
        warning: 'bg-warning-50 text-warning',
        danger: 'bg-danger-50 text-danger',
        outline: 'border border-line text-slate',
        navy: 'bg-navy text-white',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
