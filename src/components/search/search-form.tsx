'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppWindow, LayoutGrid, Search, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SearchSuggestion } from '@/lib/domain';

const KIND_ICON = { app: AppWindow, category: LayoutGrid, use_case: Sparkles } as const;
const KIND_LABEL = { app: 'App', category: 'Category', use_case: 'Problem' } as const;

function hrefFor(s: SearchSuggestion) {
  if (s.kind === 'app') return `/apps/${s.slug}`;
  if (s.kind === 'category') return `/categories/${s.slug}`;
  return `/discover?q=${encodeURIComponent(s.label)}`;
}

/**
 * Pass `key={query}` when the default value can change (e.g. on /discover).
 *
 * Natural-language search box with type-ahead (WAI-ARIA combobox pattern).
 * Submitting always works without JavaScript: it is a plain GET form to /discover.
 */
export function SearchForm({
  variant = 'page',
  defaultValue = '',
  autoFocus = false,
  className,
  label = 'What do you want to accomplish?',
  placeholder = 'e.g. I want to manage my monthly expenses',
  submitLabel = 'Find Apps',
  extraParams,
}: {
  /** Extra query parameters kept on submit (e.g. a category filter). */
  extraParams?: Record<string, string>;
  variant?: 'hero' | 'page' | 'compact';
  defaultValue?: string;
  autoFocus?: boolean;
  className?: string;
  label?: string;
  placeholder?: string;
  submitLabel?: string;
}) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-list`;
  const [value, setValue] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch(`/api/v1/search/suggestions?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { suggestions: SearchSuggestion[] };
          setSuggestions(data.suggestions);
          setActive(-1);
        }
      } catch {}
    }, 180);
    return () => clearTimeout(timer);
  }, [value]);

  const visible = value.trim().length >= 2 ? suggestions : [];
  const showList = open && visible.length > 0;

  function go(s: SearchSuggestion) {
    setOpen(false);
    router.push(hrefFor(s));
  }

  const hero = variant === 'hero';
  const compact = variant === 'compact';

  return (
    <form
      action="/discover"
      method="get"
      role="search"
      className={cn('relative', className)}
      onSubmit={(e) => {
        if (showList && active >= 0 && visible[active]) {
          e.preventDefault();
          go(visible[active]);
          return;
        }
        e.preventDefault();
        setOpen(false);
        const q = value.trim();
        const next = new URLSearchParams(extraParams);
        if (q) next.set('q', q);
        router.push(next.size ? `/discover?${next}` : '/discover');
      }}
    >
      {extraParams
        ? Object.entries(extraParams).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))
        : null}
      <label
        htmlFor={`${id}-input`}
        className={cn(hero ? 'mb-3 block text-base font-medium text-white/85' : 'sr-only')}
      >
        {label}
      </label>
      <div
        className={cn(
          'flex items-center gap-2 border bg-white transition-shadow focus-within:border-blue',
          hero &&
            'flex-wrap rounded-[1.1rem] border-white/0 p-2 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.5)] focus-within:ring-4 focus-within:ring-brass/40 sm:flex-nowrap',
          variant === 'page' &&
            'rounded-[var(--radius-surface)] border-line p-1.5 focus-within:ring-4 focus-within:ring-blue/15',
          compact && 'rounded-full border-line py-1 pr-1 pl-3',
        )}
      >
        <Search
          className={cn('shrink-0 text-slate', hero ? 'ml-3 size-5' : 'ml-1.5 size-4')}
          aria-hidden
        />
        <input
          id={`${id}-input`}
          name="q"
          type="search"
          value={value}
          autoFocus={autoFocus}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={200}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (!showList) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => (a + 1) % visible.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => (a <= 0 ? visible.length - 1 : a - 1));
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          className={cn(
            'min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-slate/75 [&::-webkit-search-cancel-button]:hidden',
            hero ? 'h-12 text-lg' : compact ? 'h-8 text-sm' : 'h-10 text-base',
          )}
        />
        <button
          type="submit"
          className={cn(
            'shrink-0 font-medium text-white transition-colors',
            hero &&
              'h-12 w-full rounded-[0.8rem] bg-blue px-5 text-base hover:bg-blue-700 sm:w-auto sm:px-7',
            variant === 'page' &&
              'h-10 rounded-[var(--radius-control)] bg-blue px-5 text-sm hover:bg-blue-700',
            compact && 'grid size-8 place-items-center rounded-full bg-navy hover:bg-navy-800',
          )}
        >
          {compact ? <Search className="size-4" aria-hidden /> : submitLabel}
          {compact ? <span className="sr-only">{submitLabel}</span> : null}
        </button>
      </div>

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-[var(--radius-surface)] border border-line bg-white p-1 text-left shadow-[var(--shadow-lift)]"
        >
          {visible.map((s, i) => {
            const Icon = KIND_ICON[s.kind];
            return (
              <li
                key={`${s.kind}-${s.slug}-${s.label}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(s);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm',
                  i === active ? 'bg-mist' : '',
                )}
              >
                <Icon className="size-4 text-slate" aria-hidden />
                <span className="flex-1 truncate text-ink">{s.label}</span>
                <span className="text-xs text-slate">{KIND_LABEL[s.kind]}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </form>
  );
}
