import { publicUrl } from '@/utils/publicUrl';

/** CelesTrak TLE fetch with rate-limit handling and local cache. */

export const CELESTRAK_ACTIVE_URL =
  '/celestrak/NORAD/elements/gp.php?GROUP=active&FORMAT=tle';

/** Single-sat query — avoids GROUP=active 2h rate-limit lockouts. */
export const CELESTRAK_ISS_URL =
  '/celestrak/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle';

const CACHE_NAME = 'celestrak-tle-v1';
const CACHE_KEY = '/celestrak-cache/active.tle';
const ISS_CACHE_KEY = '/celestrak-cache/iss.tle';
const FALLBACK_URL = publicUrl('data/celestrak-fallback.tle');

const RATE_LIMIT_RE =
  /GP data has not updated since your last successful/i;

export function looksLikeTle(text: string): boolean {
  return /(?:^|\n)1 \d{5}U?\s/m.test(text) && /(?:^|\n)2 \d{5}\s/m.test(text);
}

function isRateLimited(status: number, text: string): boolean {
  return status === 403 || RATE_LIMIT_RE.test(text);
}

async function saveCache(key: string, text: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(
      key,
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

async function loadCache(key: string): Promise<string | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(key);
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

async function fetchText(
  url: string,
  timeoutMs = 8000
): Promise<{ status: number; text: string }> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    ctrl && timeoutMs > 0
      ? window.setTimeout(() => ctrl.abort(), timeoutMs)
      : undefined;
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    return { status: res.status, text: await res.text() };
  } catch {
    return { status: 0, text: '' };
  } finally {
    if (timer != null) window.clearTimeout(timer);
  }
}

/**
 * Fetch ISS TLE (NORAD 25544). Prefer CATNR (not rate-limited like GROUP=active),
 * then cache / bundled fallback. Avoid waiting on the huge GROUP=active dump locally
 * when the CelesTrak proxy is down.
 */
export async function fetchIssTle(): Promise<string> {
  const { status, text } = await fetchText(CELESTRAK_ISS_URL, 5000);
  if (text && !isRateLimited(status, text) && status >= 200 && status < 300 && looksLikeTle(text)) {
    void saveCache(ISS_CACHE_KEY, text);
    return text;
  }

  const cached = await loadCache(ISS_CACHE_KEY);
  if (cached) {
    console.warn('[celestrak] ISS using Cache API TLE');
    return cached;
  }

  const fallback = await loadFallback();
  if (fallback && /(?:^|\n)1 25544/m.test(fallback)) {
    console.warn('[celestrak] ISS using bundled fallback TLE (live CATNR unavailable)');
    return fallback;
  }

  // Last resort: active catalog (slow / often rate-limited).
  try {
    return await fetchCelestrakActiveTle();
  } catch {
    // fall through
  }

  throw new Error(`Failed to load ISS TLE (${status || 'network'})`);
}

/**
 * Fetch active TLEs. CelesTrak returns 403 (or 200 + message) when the same
 * GROUP is re-requested before their 2-hour refresh — use Cache API / bundled
 * fallback in that case.
 */
export async function fetchCelestrakActiveTle(): Promise<string> {
  const { status, text } = await fetchText(CELESTRAK_ACTIVE_URL);

  if (text && !isRateLimited(status, text) && status >= 200 && status < 300 && looksLikeTle(text)) {
    void saveCache(CACHE_KEY, text);
    return text;
  }

  const cached = await loadCache(CACHE_KEY);
  if (cached) {
    console.warn('[celestrak] using cached GROUP=active TLE');
    return cached;
  }

  const fallback = await loadFallback();
  if (fallback) {
    console.warn('[celestrak] using bundled fallback TLE (live GROUP=active unavailable)');
    return fallback;
  }

  if (isRateLimited(status, text)) {
    throw new Error(
      'CelesTrak rate-limited GROUP=active (refresh every 2h). No local cache available yet.'
    );
  }
  throw new Error(`Failed to load CelesTrak satellites (${status || 'network'})`);
}
