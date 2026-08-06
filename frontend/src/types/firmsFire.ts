export interface FirmsFireFeature {
  /** Stable ontology alias key (firms scheme). */
  id: string;
  lat: number;
  lng: number;
  brightness: number | null;
  brightnessSecondary: number | null;
  scan: number | null;
  track: number | null;
  acqDate: string;
  acqTime: string;
  satellite: string;
  instrument: string;
  confidence: string;
  version: string;
  frp: number | null;
  daynight: string;
}

/** Must match backend `firmsAliasKey`. */
export function firmsAliasKey(f: {
  lat: number;
  lng: number;
  acqDate?: string;
  acqTime?: string;
  satellite?: string;
}) {
  const lat = Number(f.lat).toFixed(4);
  const lng = Number(f.lng).toFixed(4);
  const date = String(f.acqDate || '').trim();
  const time = String(f.acqTime ?? '').trim().padStart(4, '0');
  const sat = String(f.satellite || 'x').trim() || 'x';
  return `${lat},${lng},${date},${time},${sat}`.slice(0, 120);
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

/** acq_time is HHMM as number/string, e.g. "1" → 00:01, "105" → 01:05 */
export function formatAcqTime(acqDate: string, acqTime: string) {
  const date = (acqDate || '').trim();
  const raw = String(acqTime ?? '').trim();
  if (!date && !raw) return '—';
  const padded = raw.padStart(4, '0');
  const hh = padded.slice(0, 2);
  const mm = padded.slice(2, 4);
  if (!date) return `${hh}:${mm} UTC`;
  return `${date} ${hh}:${mm} UTC`;
}

/** Epoch ms for FIRMS acquisition (UTC). Returns 0 if unparseable. */
export function firmsAcqMs(acqDate: string, acqTime: string): number {
  const date = (acqDate || '').trim();
  if (!date) return 0;
  const padded = String(acqTime ?? '').trim().padStart(4, '0');
  const hh = Number(padded.slice(0, 2));
  const mm = Number(padded.slice(2, 4));
  // acq_date is typically YYYY-MM-DD
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) {
    const t = Date.parse(`${date}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`);
    return Number.isFinite(t) ? t : 0;
  }
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (![y, mo, d, hh, mm].every(Number.isFinite)) return 0;
  return Date.UTC(y, mo - 1, d, hh, mm, 0);
}

export function formatConfidence(c: string) {
  const v = (c || '').toLowerCase();
  if (v === 'h' || v === 'high') return 'HIGH';
  if (v === 'n' || v === 'nominal') return 'NOMINAL';
  if (v === 'l' || v === 'low') return 'LOW';
  return dash(c);
}

export function formatDayNight(v: string) {
  const s = (v || '').toUpperCase();
  if (s === 'D') return 'DAY';
  if (s === 'N') return 'NIGHT';
  return dash(v);
}
