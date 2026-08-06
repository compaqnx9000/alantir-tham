export interface InternetOutageFeature {
  id: string;
  country: string;
  countryCode: string;
  score: number | null;
  bgpScore: number | null;
  ucsdScore: number | null;
  level: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}
