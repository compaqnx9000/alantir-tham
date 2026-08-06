export interface HamRepeaterFeature {
  id: string;
  callsign: string;
  frequency: string;
  city: string;
  mode: string;
  status: string;
  /** Derived band key for filters / coloring (e.g. `2m`, `70cm`, `145.0 MHz`). */
  band: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | null) {
  const s = (v ?? '').trim();
  return s || '—';
}

export function parseHamMhz(frequency: string): number | null {
  const m = String(frequency || '').match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

/** Canonical amateur-band keys used by legend + filters. */
export type HamLegendBandKey = '2m' | '70cm' | '1.25m' | '6m';

export const HAM_LEGEND_BAND_KEYS: HamLegendBandKey[] = ['2m', '70cm', '1.25m', '6m'];

export const HAM_BAND_COLORS: Record<HamLegendBandKey, string> = {
  '2m': '#7dd3fc',
  '70cm': '#fb923c',
  '1.25m': '#a855f7',
  '6m': '#86efac',
};

export const HAM_DEFAULT_COLOR = '#5a9e6f';

export const HAM_STATUS_KEYS = ['On-air', 'Off-air'] as const;
export type HamStatusKey = (typeof HAM_STATUS_KEYS)[number];

export function hamBandKey(frequency: string): string {
  const mhz = parseHamMhz(frequency);
  if (mhz == null) return '—';
  if (mhz >= 50 && mhz < 54) return '6m';
  if (mhz >= 144 && mhz < 148) return '2m';
  if (mhz >= 220 && mhz < 225) return '1.25m';
  if (mhz >= 420 && mhz < 450) return '70cm';
  return `${mhz.toFixed(1)} MHz`;
}

export function hamBandColor(band: string): string {
  if (band === '2m' || band === '70cm' || band === '1.25m' || band === '6m') {
    return HAM_BAND_COLORS[band];
  }
  return HAM_DEFAULT_COLOR;
}

export function hamStatusKey(raw: string): HamStatusKey | null {
  const s = (raw || '').trim();
  if (s === 'On-air' || s === 'Off-air') return s;
  return null;
}
