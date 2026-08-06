export interface LiveVesselFeature {
  mmsi: string;
  name: string;
  lat: number;
  lng: number;
  sog: number | null;
  cog: number | null;
  heading: number | null;
  navStatus: number | null;
  shipType: number | null;
  callSign: string;
  imo: string;
  destination: string;
  draught: number | null;
  updatedAt: string;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

const NAV_STATUS: Record<number, string> = {
  0: 'Under way (engine)',
  1: 'At anchor',
  2: 'Not under command',
  3: 'Restricted manoeuvrability',
  4: 'Constrained by draught',
  5: 'Moored',
  6: 'Aground',
  7: 'Engaged in fishing',
  8: 'Under way (sailing)',
  14: 'AIS-SART / MOB',
  15: 'Undefined',
};

export function formatNavStatus(code: number | null) {
  if (code == null || !Number.isFinite(code)) return '—';
  return NAV_STATUS[code] || `Status ${code}`;
}

export function formatSog(sog: number | null) {
  if (sog == null || !Number.isFinite(sog)) return '—';
  return `${sog.toFixed(1)} kn`;
}

export function formatCog(cog: number | null) {
  if (cog == null || !Number.isFinite(cog) || cog >= 360) return '—';
  return `${cog.toFixed(1)}°`;
}

export function formatHeading(h: number | null) {
  if (h == null || !Number.isFinite(h) || h >= 511) return '—';
  return `${h.toFixed(0)}°`;
}
