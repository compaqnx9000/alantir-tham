export interface SnowIceFeature {
  id: string;
  title: string;
  description: string;
  categories: string[];
  sources: string[];
  sourceUrl: string;
  link: string;
  date: string;
  magnitudeValue: number | null;
  magnitudeUnit: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function formatSnowIceDate(raw?: string | null) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString();
}
