/** CelesTrak TLE fetch with rate-limit handling and local cache. */

export const CELESTRAK_ACTIVE_URL =
  '/celestrak/NORAD/elements/gp.php?GROUP=active&FORMAT=tle';

const CACHE_NAME = 'celestrak-tle-v1';
const CACHE_KEY = '/celestrak-cache/active.tle';
const FALLBACK_URL = '/data/celestrak-fallback.tle';

const RATE_LIMIT_RE =
  /GP data has not updated since your last successful/i;

export function looksLikeTle(text: string): boolean {
  return /(?:^|\n)1 \d{5}U?\s/m.test(text) && /(?:^|\n)2 \d{5}\s/m.test(text);
}

function isRateLimited(status: number, text: string): boolean {
  return status === 403 || RATE_LIMIT_RE.test(text);
}

async function saveCache(text: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(
      CACHE_KEY,
      new Response(text, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Cached-At': new Date().toISOString(),
        },
      })
    );
  } catch {
    // private mode / quota — ignore
  }
}

async function loadCache(): Promise<string | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(CACHE_KEY);
    if (!hit) return null;
    const text = await hit.text();
    return looksLikeTle(text) ? text : null;
  } catch {
    return null;
  }
}

async function loadFallback(): Promise<string | null> {
  try {
    const res = await fetch(FALLBACK_URL);
    if (!res.ok) return null;
    const text = await res.text();
    return looksLikeTle(text) ? text : null;
  } catch {
    return null;
  }
}

/**
 * Fetch active TLEs. CelesTrak returns 403 (or 200 + message) when the same
 * GROUP is re-requested before their 2-hour refresh — use Cache API / bundled
 * fallback in that case.
 */
export async function fetchCelestrakActiveTle(): Promise<string> {
  let status = 0;
  let text = '';

  try {
    const res = await fetch(CELESTRAK_ACTIVE_URL);
    status = res.status;
    text = await res.text();
  } catch {
    // network / proxy down — fall through to cache
  }

  if (text && !isRateLimited(status, text) && status >= 200 && status < 300 && looksLikeTle(text)) {
    void saveCache(text);
    return text;
  }

  const cached = await loadCache();
  if (cached) return cached;

  const fallback = await loadFallback();
  if (fallback) return fallback;

  if (isRateLimited(status, text)) {
    throw new Error(
      'CelesTrak rate-limited GROUP=active (refresh every 2h). No local cache available yet.'
    );
  }
  throw new Error(`Failed to load CelesTrak satellites (${status || 'network'})`);
}
