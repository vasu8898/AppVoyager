'use client';

import { Bookmark, BookmarkCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useSavedApps } from './session-provider';

export function SaveButton({
  appId,
  appName,
  variant = 'button',
  className,
}: {
  appId: string;
  appName: string;
  variant?: 'button' | 'icon';
  className?: string;
}) {
  const { isSaved, toggle, ready } = useSavedApps();
  const saved = isSaved(appId);
  const label = saved ? `Remove ${appName} from saved apps` : `Save ${appName}`;
  const Icon = saved ? BookmarkCheck : Bookmark;

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={() => void toggle(appId)}
        disabled={!ready}
        aria-pressed={saved}
        aria-label={label}
        title={saved ? 'Saved' : 'Save'}
        className={cn(
          'grid size-9 place-items-center rounded-full transition-colors disabled:opacity-40',
          saved ? 'bg-brass-50 text-[#7a5200]' : 'text-slate hover:bg-ink/5 hover:text-ink',
          className,
        )}
      >
        <Icon className="size-[18px]" aria-hidden fill={saved ? 'currentColor' : 'none'} />
      </button>
    );
  }

  return (
    <Button
      variant="secondary"
      onClick={() => void toggle(appId)}
      disabled={!ready}
      aria-pressed={saved}
      className={className}
    >
      <Icon
        aria-hidden
        fill={saved ? 'currentColor' : 'none'}
        className={saved ? 'text-[#a06d00]' : undefined}
      />
      {/* Visible words stay at the start of the accessible name (voice control: "click Save app"). */}
      {saved ? 'Saved' : 'Save app'}
      <span className="sr-only">: {appName}</span>
    </Button>
  );
}
