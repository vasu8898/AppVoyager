import * as React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

const tones = {
  info: { className: 'border-blue/20 bg-blue-50 text-ink', Icon: Info, iconClass: 'text-blue' },
  success: {
    className: 'border-success/20 bg-success-50 text-ink',
    Icon: CheckCircle2,
    iconClass: 'text-success',
  },
  warning: {
    className: 'border-warning/25 bg-warning-50 text-ink',
    Icon: AlertTriangle,
    iconClass: 'text-warning',
  },
  danger: {
    className: 'border-danger/20 bg-danger-50 text-ink',
    Icon: XCircle,
    iconClass: 'text-danger',
  },
} as const;

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: keyof typeof tones;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { className: toneClass, Icon, iconClass } = tones[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-[var(--radius-surface)] border p-4 text-sm',
        toneClass,
        className,
      )}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', iconClass)} aria-hidden />
      <div className="space-y-1">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className="text-ink/80">{children}</div> : null}
      </div>
    </div>
  );
}
