import { publicUrl } from '@/utils/publicUrl';

/** RainViewer Weather Maps API helpers + local JSON fallback. */

export const WEATHER_MAPS_URL =
  'https://api.rainviewer.com/public/weather-maps.json';

/** Snapshot under public/data — use when the live API is down. */
export const WEATHER_MAPS_FALLBACK_URL = publicUrl('data/rainviewer-weather-maps.json');

export interface RadarFrame {
  time: number;
  path: string;
}

export interface WeatherMapsData {
  host: string;
  frames: RadarFrame[];
  fromFallback: boolean;
}

/** Match Gridline: 512px, color scheme 2, smooth + snow. */
export const RADAR_TILE_SIZE = 512;
export const RADAR_COLOR = 2;
export const RADAR_OPTIONS = '1_1';
export const RADAR_MAX_ZOOM = 7;

export function buildRadarTileUrl(host: string, path: string): string {
  const base = host.replace(/\/$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}/${RADAR_TILE_SIZE}/{z}/{x}/{y}/${RADAR_COLOR}/${RADAR_OPTIONS}.png`;
}

function parseWeatherMaps(raw: any): { host: string; frames: RadarFrame[] } | null {
  const host = String(raw?.host || '').trim();
  const past = Array.isArray(raw?.radar?.past) ? raw.radar.past : [];
  const frames = past
    .map((f: any) => ({
      time: Number(f?.time),
      path: String(f?.path || '').trim(),
    }))
    .filter((f: RadarFrame) => f.path && Number.isFinite(f.time));
  if (!host || !frames.length) return null;
  return { host, frames };
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`RainViewer fetch failed (${res.status}): ${url}`);
  return res.json();
}

export async function fetchWeatherMaps(): Promise<WeatherMapsData> {
  try {
    const raw = await fetchJson(WEATHER_MAPS_URL);
    const parsed = parseWeatherMaps(raw);
    if (!parsed) throw new Error('RainViewer weather-maps.json missing host/frames');
    return { ...parsed, fromFallback: false };
  } catch (err) {
    console.warn('[RainViewer] live API unavailable, using local template', err);
    const raw = await fetchJson(WEATHER_MAPS_FALLBACK_URL);
    const parsed = parseWeatherMaps(raw);
    if (!parsed) throw new Error('RainViewer fallback template missing or invalid');
    return { ...parsed, fromFallback: true };
  }
}
