import { Globe, Laptop, Monitor, Smartphone, TabletSmartphone, Terminal } from 'lucide-react';
import { PLATFORM_LABELS } from '@/lib/constants';
import type { Platform } from '@/lib/domain';
import { cn } from '@/lib/utils';

const ICONS: Record<Platform, typeof Globe> = {
  web: Globe,
  android: Smartphone,
  ios: TabletSmartphone,
  windows: Monitor,
  macos: Laptop,
  linux: Terminal,
};

export function PlatformList({
  platforms,
  compact = false,
  className,
}: {
  platforms: Platform[];
  compact?: boolean;
  className?: string;
}) {
  if (platforms.length === 0) return null;
  if (compact) {
    return (
      <p className={cn('text-xs text-slate', className)}>
        <span className="sr-only">Available on: </span>
        {platforms.map((p) => PLATFORM_LABELS[p]).join(', ')}
      </p>
    );
  }
  return (
    <ul className={cn('flex flex-wrap gap-2', className)} aria-label="Supported platforms">
      {platforms.map((p) => {
        const Icon = ICONS[p];
        return (
          <li
            key={p}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs text-ink/80"
          >
            <Icon className="size-3.5 text-slate" aria-hidden />
            {PLATFORM_LABELS[p]}
          </li>
        );
      })}
    </ul>
  );
}
