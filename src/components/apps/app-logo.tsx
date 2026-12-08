import { cn } from '@/lib/utils';

const palette = ['#14213D', '#2563EB', '#24375F', '#1D4ED8', '#334155'];

function initials(name: string) {
  const words = name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .trim()
    .split(/\s+/);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
}

/**
 * App logo with a lettered fallback. Logos are uploaded to our storage (or are
 * official assets); plain <img> keeps arbitrary hosts working without image config.
 */
export function AppLogo({
  name,
  src,
  size = 48,
  className,
}: {
  name: string;
  src: string | null;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  const radius = size >= 64 ? 'rounded-[1.1rem]' : 'rounded-[0.8rem]';
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={`${name} logo`}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={cn('shrink-0 border border-line bg-white object-contain', radius, className)}
        style={style}
      />
    );
  }
  const color = palette[name.length % palette.length];
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center font-display font-semibold text-white',
        radius,
        className,
      )}
      style={{ ...style, backgroundColor: color, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}
