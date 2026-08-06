export interface NuclearFacility {
  id: string;
  name: string;
  country: string;
  status: string;
  reactors?: number | null;
  operator?: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}
