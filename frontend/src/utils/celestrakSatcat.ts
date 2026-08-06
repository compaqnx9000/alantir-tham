/** CelesTrak SATCAT fetch — NORAD → OWNER (country/org) join for active sats. */

export const CELESTRAK_SATCAT_ACTIVE_URL =
  '/celestrak/satcat/records.php?GROUP=active&FORMAT=CSV';

const CACHE_NAME = 'celestrak-satcat-v1';
const CACHE_KEY = '/celestrak-cache/active-satcat.csv';

export interface SatcatOwnerInfo {
  owner: string;
  objectId: string;
}

export type SatcatOwnerMap = Map<number, SatcatOwnerInfo>;

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseSatcatOwnerCsv(text: string): SatcatOwnerMap {
  const map: SatcatOwnerMap = new Map();
  const lines = text.split(/\r?\n/);
  if (lines.length < 2) return map;

  const header = parseCsvLine(lines[0]).map((h) => h.trim().toUpperCase());
  const noradIdx = header.indexOf('NORAD_CAT_ID');
  const ownerIdx = header.indexOf('OWNER');
  const objectIdIdx = header.indexOf('OBJECT_ID');
  if (noradIdx < 0 || ownerIdx < 0) return map;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = parseCsvLine(line);
    const norad = Number(cols[noradIdx]);
    if (!Number.isFinite(norad) || norad <= 0) continue;
    const owner = (cols[ownerIdx] || '').trim();
    if (!owner) continue;
    map.set(norad, {
      owner,
      objectId: objectIdIdx >= 0 ? (cols[objectIdIdx] || '').trim() : '',
    });
  }
  return map;
}

function looksLikeSatcatCsv(text: string): boolean {
  return /NORAD_CAT_ID/i.test(text) && /OWNER/i.test(text) && text.includes('\n');
}

async function saveCache(text: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(
      CACHE_KEY,
      new Response(text, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'X-Cached-At': new Date().toISOString(),
        },
      })
    );
  } catch {
    // private mode / quota
  }
}

async function loadCache(): Promise<string | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(CACHE_KEY);
    if (!hit) return null;
    const text = await hit.text();
    return looksLikeSatcatCsv(text) ? text : null;
  } catch {
    return null;
  }
}

/**
 * Fetch active SATCAT CSV and return NORAD → OWNER map.
 * Falls back to Cache API when the live request fails or is rate-limited.
 */
export async function fetchCelestrakSatcatOwners(): Promise<SatcatOwnerMap> {
  let status = 0;
  let text = '';

  try {
    const res = await fetch(CELESTRAK_SATCAT_ACTIVE_URL);
    status = res.status;
    text = await res.text();
  } catch {
    // network / proxy — fall through
  }

  if (
    text &&
    status >= 200 &&
    status < 300 &&
    looksLikeSatcatCsv(text) &&
    !/rate.?limit|too many requests/i.test(text)
  ) {
    void saveCache(text);
    return parseSatcatOwnerCsv(text);
  }

  const cached = await loadCache();
  if (cached) return parseSatcatOwnerCsv(cached);

  throw new Error(`Failed to load CelesTrak SATCAT (${status || 'network'})`);
}
