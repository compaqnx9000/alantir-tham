export interface BorderWaitFeature {
  id: string;
  portNumber: string;
  portName: string;
  crossingName: string;
  border: string;
  portStatus: string;
  hours: string;
  asOf: string;
  passengerDelayMin: number | null;
  passengerStatus: string;
  passengerLanesOpen: number | null;
  commercialDelayMin: number | null;
  commercialStatus: string;
  commercialLanesOpen: number | null;
  pedestrianDelayMin: number | null;
  constructionNotice: string;
  /** Primary delay used for styling (max of passenger/commercial when known). */
  delayMin: number | null;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function parseDelayMinutes(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s || s.toUpperCase() === 'N/A') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseLanesOpen(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s || s.toUpperCase() === 'N/A') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Wait-time filter buckets (minutes). */
export type BorderWaitBucket = 'none' | 'lt15' | 'm15_30' | 'm30_60' | 'ge60' | 'unknown';

export const BORDER_WAIT_BUCKET_KEYS: BorderWaitBucket[] = [
  'none',
  'lt15',
  'm15_30',
  'm30_60',
  'ge60',
  'unknown',
];

export function borderWaitBucket(min: number | null | undefined): BorderWaitBucket {
  if (min == null || !Number.isFinite(Number(min))) return 'unknown';
  const v = Number(min);
  if (v <= 0) return 'none';
  if (v < 15) return 'lt15';
  if (v < 30) return 'm15_30';
  if (v < 60) return 'm30_60';
  return 'ge60';
}
