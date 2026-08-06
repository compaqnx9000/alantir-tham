export type StormAlertLevel = 'Green' | 'Orange' | 'Red' | string;

export interface StormFeature {
  id: string;
  eventid: number | null;
  name: string;
  eventname: string;
  description: string;
  alertlevel: StormAlertLevel;
  alertscore: number | null;
  country: string;
  iso3: string;
  glide: string;
  source: string;
  fromdate: string;
  todate: string;
  severitytext: string;
  severity: number | null;
  severityunit: string;
  reportUrl: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function formatStormDate(raw?: string | null) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString();
}
