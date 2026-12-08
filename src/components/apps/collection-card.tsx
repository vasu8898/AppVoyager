import Link from 'next/link';
import type { CollectionSummary } from '@/lib/domain';
import { pluralize } from '@/lib/utils';
import { AppLogo } from './app-logo';

export function CollectionCard({ collection }: { collection: CollectionSummary }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-surface)] border border-line bg-white transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-[var(--shadow-lift)]">
      {collection.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- editorial cover from our storage
        <img
          src={collection.coverImage}
          alt=""
          loading="lazy"
          className="aspect-[16/7] w-full object-cover"
        />
      ) : (
        <div className="topo-pattern flex aspect-[16/7] items-end bg-navy p-4" aria-hidden>
          <div className="flex -space-x-2">
            {collection.previewApps.map((app) => (
              <AppLogo
                key={app.slug}
                name={app.name}
                src={app.logoUrl}
                size={40}
                className="ring-2 ring-navy"
              />
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg leading-snug font-semibold text-ink">
          <Link
            href={`/collections/${collection.slug}`}
            className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-blue"
          >
            {collection.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-slate">{collection.description}</p>
        <p className="mt-auto pt-4 text-xs text-slate">
          {pluralize(collection.appCount, 'app')}
          {collection.category ? `, ${collection.category.name}` : ''}
        </p>
      </div>
    </article>
  );
}
