/**
 * ADS-B Exchange–style altitude → color (feet), orange/low → magenta/high.
 * Stops match the public ALTITUDE (ft) legend keyframes.
 */

export interface AltColorStop {
  ft: number;
  hex: string;
}

/** Keyframe colors along the altitude ramp. */
export const AIRCRAFT_ALT_COLOR_STOPS: AltColorStop[] = [
  { ft: 0, hex: '#e85d2a' },
  { ft: 500, hex: '#f07820' },
  { ft: 1000, hex: '#f5a020' },
  { ft: 2000, hex: '#f0c020' },
  { ft: 4000, hex: '#e8e020' },
  { ft: 6000, hex: '#a0d820' },
  { ft: 8000, hex: '#40c040' },
  { ft: 10000, hex: '#20b0a0' },
  { ft: 20000, hex: '#3090e0' },
  { ft: 30000, hex: '#4060d0' },
  { ft: 40000, hex: '#e040c0' },
];

/** Labels for the settings legend bar (ft). */
export const AIRCRAFT_ALT_LEGEND_FT = [
  0, 500, 1000, 2000, 4000, 6000, 8000, 10000, 20000, 30000, 40000,
] as const;

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Continuous color for altitude in feet (ADSBx-like ramp). */
export function aircraftColorFromAltitudeFt(ft: number | null | undefined): string {
  const stops = AIRCRAFT_ALT_COLOR_STOPS;
  if (ft == null || !Number.isFinite(ft) || ft <= stops[0].ft) return stops[0].hex;
  const last = stops[stops.length - 1];
  if (ft >= last.ft) return last.hex;

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (ft < a.ft || ft > b.ft) continue;
    if (ft === a.ft) return a.hex;
    const t = (ft - a.ft) / (b.ft - a.ft);
    const [ar, ag, ab] = hexToRgb(a.hex);
    const [br, bg, bb] = hexToRgb(b.hex);
    return rgbToHex(lerp(ar, br, t), lerp(ag, bg, t), lerp(ab, bb, t));
  }
  return last.hex;
}

export function aircraftColorFromAltitudeM(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters)) {
    return aircraftColorFromAltitudeFt(0);
  }
  return aircraftColorFromAltitudeFt(meters * 3.28084);
}

/** CSS linear-gradient for the altitude legend bar. */
export function aircraftAltitudeLegendGradient(): string {
  const max = AIRCRAFT_ALT_COLOR_STOPS[AIRCRAFT_ALT_COLOR_STOPS.length - 1].ft;
  const parts = AIRCRAFT_ALT_COLOR_STOPS.map((s) => {
    const pct = (s.ft / max) * 100;
    return `${s.hex} ${pct.toFixed(1)}%`;
  });
  return `linear-gradient(90deg, ${parts.join(', ')})`;
}
