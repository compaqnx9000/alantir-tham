export interface HeatColdFeature {
  id: string;
  event: string;
  severity: string;
  certainty: string;
  urgency: string;
  areaDesc: string;
  headline: string;
  description: string;
  instruction: string;
  senderName: string;
  onset: string;
  ends: string;
  expires: string;
  status: string;
  web: string;
  kind: 'heat' | 'cold';
  lat: number;
  lng: number;
}

export function dash(v?: string | null) {
  const s = (v ?? '').trim();
  return s || '—';
}

export function formatAlertTime(raw?: string | null) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString();
}

export function classifyHeatCold(event: string): 'heat' | 'cold' {
  const e = event.toLowerCase();
  if (e.includes('heat')) return 'heat';
  return 'cold';
}
