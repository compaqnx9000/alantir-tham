export type DisplacementCause = 'Conflict' | 'Disaster' | 'Development' | string;

export interface DisplacementFeature {
  id: string;
  country: string;
  iso3: string;
  displacementType: DisplacementCause;
  figure: number | null;
  eventName: string;
  category: string;
  subcategory: string;
  type: string;
  subtype: string;
  startDate: string;
  endDate: string;
  reportDate: string;
  year: number | null;
  lat: number;
  lng: number;
  source: string;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function formatDisplacementRange(start?: string, end?: string) {
  const a = (start || '').trim().slice(0, 10);
  const b = (end || '').trim().slice(0, 10);
  if (a && b && a !== b) return `${a} – ${b}`;
  return a || b || '—';
}
