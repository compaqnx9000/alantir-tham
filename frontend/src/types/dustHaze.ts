export interface DustHazeFeature {
  id: string;
  title: string;
  description: string;
  status: 'open' | 'closed';
  closedAt: string;
  date: string;
  sourceId: string;
  sourceUrl: string;
  category: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function formatDustDate(raw?: string | null) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  return d.toISOString().slice(0, 10);
}
