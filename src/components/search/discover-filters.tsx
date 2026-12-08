'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { PLATFORM_LABELS, PRICING_LABELS } from '@/lib/constants';
import { PLATFORMS, PRICING_MODELS, type Category } from '@/lib/domain';
import { Button } from '@/components/ui/button';
import { Checkbox, Label, Select } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const PRICING_OPTIONS = PRICING_MODELS.filter((p) => p !== 'unknown');

/**
 * Filters live in the URL so results are shareable and work without JavaScript
 * (the form is a plain GET form; JS just applies changes instantly).
 */
export function DiscoverFilters({ categories }: { categories: Pick<Category, 'slug' | 'name'>[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const selectedPricing = new Set((params.get('pricing') ?? '').split(',').filter(Boolean));
  const selectedPlatforms = new Set((params.get('platform') ?? '').split(',').filter(Boolean));
  const activeCount =
    (params.get('category') ? 1 : 0) + selectedPricing.size + selectedPlatforms.size;

  function update(mutator: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params.toString());
    mutator(next);
    next.delete('page');
    for (const [key, value] of [...next.entries()]) if (!value) next.delete(key);
    startTransition(() =>
      router.push(`/discover${next.size ? `?${next}` : ''}`, { scroll: false }),
    );
  }

  function toggleList(key: 'pricing' | 'platform', value: string) {
    update((next) => {
      const set = new Set((next.get(key) ?? '').split(',').filter(Boolean));
      if (set.has(value)) set.delete(value);
      else set.add(value);
      next.set(key, [...set].join(','));
    });
  }

  const form = (
    <form action="/discover" method="get" className="space-y-7" aria-busy={pending}>
      {params.get('q') ? <input type="hidden" name="q" value={params.get('q') ?? ''} /> : null}
      <div>
        <Label htmlFor="filter-category">Category</Label>
        <Select
          id="filter-category"
          name="category"
          className="mt-2"
          value={params.get('category') ?? ''}
          onChange={(e) => update((next) => next.set('category', e.target.value))}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-ink">Price</legend>
        <ul className="mt-2 space-y-2">
          {PRICING_OPTIONS.map((p) => (
            <li key={p}>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink/85">
                <Checkbox
                  name="pricing"
                  value={p}
                  checked={selectedPricing.has(p)}
                  onChange={() => toggleList('pricing', p)}
                />
                {PRICING_LABELS[p]}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-ink">Works on</legend>
        <ul className="mt-2 grid grid-cols-2 gap-2">
          {PLATFORMS.map((p) => (
            <li key={p}>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink/85">
                <Checkbox
                  name="platform"
                  value={p}
                  checked={selectedPlatforms.has(p)}
                  onChange={() => toggleList('platform', p)}
                />
                {PLATFORM_LABELS[p]}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <noscript>
        <Button type="submit" variant="secondary">
          Apply filters
        </Button>
      </noscript>

      {activeCount > 0 ? (
        <Button
          variant="link"
          onClick={() =>
            update((next) => {
              next.delete('category');
              next.delete('pricing');
              next.delete('platform');
            })
          }
        >
          Clear filters
        </Button>
      ) : null}
    </form>
  );

  return (
    <>
      <div className="hidden lg:block">{form}</div>
      <div className="lg:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="secondary" size="sm">
              <SlidersHorizontal aria-hidden />
              Filters{activeCount ? ` (${activeCount})` : ''}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" aria-describedby={undefined}>
            <SheetTitle className="mb-6 font-display text-xl font-semibold">Filters</SheetTitle>
            <div className="overflow-y-auto">{form}</div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

export function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="sort" className="text-sm font-normal text-slate">
        Sort by
      </Label>
      <Select
        id="sort"
        value={value}
        className="h-9 w-auto"
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          next.set('sort', e.target.value);
          next.delete('page');
          router.push(`/discover?${next}`, { scroll: false });
        }}
      >
        <option value="relevance">Best match</option>
        <option value="recent">Recently added</option>
        <option value="name">A to Z</option>
      </Select>
    </div>
  );
}
