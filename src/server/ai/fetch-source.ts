import 'server-only';
import { lookup } from 'node:dns/promises';
import net from 'node:net';

/**
 * Fetches a public web page for the AI pipeline, defensively:
 * http(s) on standard ports only, no private/loopback/link-local addresses (SSRF),
 * redirects re-checked hop by hop, size and time limits, HTML reduced to plain text.
 * Fetched text is untrusted data: it is quoted to the model, never obeyed.
 */

export interface FetchedSource {
  url: string;
  finalUrl: string;
  ok: boolean;
  title: string;
  text: string;
  retrievedAt: Date;
  error?: string;
}

const MAX_BYTES = 1_500_000;
const MAX_TEXT = 12_000;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;

export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number) as [number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('::ffff:')) return isPrivateAddress(lower.slice(7));
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(lower);
  }
  return true;
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Invalid URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new Error('Only http(s) URLs are allowed');
  if (url.port && url.port !== '80' && url.port !== '443')
    throw new Error('Non-standard ports are not allowed');
  if (url.username || url.password) throw new Error('URLs with credentials are not allowed');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Local addresses are not allowed');
  }
  const addresses = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error('Private network addresses are not allowed');
  }
  return url;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  copy: '©',
  reg: '®',
  trade: '™',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Reduces an HTML document to readable text (title, meta description, visible text). */
export function htmlToText(html: string): { title: string; text: string } {
  const title = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').trim();
  const meta =
    /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(html)?.[1] ??
    /<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']*)["']/i.exec(html)?.[1] ??
    '';
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|head)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const text = decodeEntities(`${meta}\n${body}`)
    .replace(/[ \t\f\v\r]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
  return { title, text: text.slice(0, MAX_TEXT) };
}

export type SourceFetcher = (url: string) => Promise<FetchedSource>;

export const fetchSource: SourceFetcher = async (rawUrl) => {
  const retrievedAt = new Date();
  const fail = (error: string, finalUrl = rawUrl): FetchedSource => ({
    url: rawUrl,
    finalUrl,
    ok: false,
    title: '',
    text: '',
    retrievedAt,
    error,
  });
  try {
    let current = await assertPublicUrl(rawUrl);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await fetch(current, {
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          'user-agent': 'AppVoyagerBot/1.0 (+https://appvoyager.in/about)',
          accept: 'text/html,text/plain;q=0.9',
          'accept-language': 'en',
        },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location)
          return fail(`Redirect without location (${response.status})`, current.toString());
        current = await assertPublicUrl(new URL(location, current).toString());
        continue;
      }
      if (!response.ok) return fail(`HTTP ${response.status}`, current.toString());
      const type = response.headers.get('content-type') ?? '';
      if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) {
        return fail(`Unsupported content type ${type || 'unknown'}`, current.toString());
      }
      const reader = response.body?.getReader();
      if (!reader) return fail('Empty response', current.toString());
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
      const html = new TextDecoder().decode(Buffer.concat(chunks));
      const { title, text } = /html/i.test(type)
        ? htmlToText(html)
        : { title: '', text: html.slice(0, MAX_TEXT) };
      if (text.length < 50)
        return fail(
          'Page had almost no readable text (it may need JavaScript)',
          current.toString(),
        );
      return { url: rawUrl, finalUrl: current.toString(), ok: true, title, text, retrievedAt };
    }
    return fail('Too many redirects');
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Fetch failed');
  }
};
