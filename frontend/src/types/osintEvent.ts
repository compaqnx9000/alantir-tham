export interface OsintEventFeature {
  id: string;
  type: string;
  severity: string;
  headline: string;
  summary: string;
  locationName: string;
  country: string;
  source: string;
  sourceUrl: string;
  timestamp: string;
  sourceCount: number | null;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function formatOsintTime(raw?: string | null) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString();
}
