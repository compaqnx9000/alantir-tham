export interface MeshtasticNodeFeature {
  id: string;
  longName: string;
  shortName: string;
  hwModel: string;
  role: string;
  fwVersion: string;
  region: string;
  batteryLevel: number | null;
  voltage: number | null;
  chUtil: number | null;
  airUtilTx: number | null;
  altitude: number | null;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  lastSeen: string;
  online: boolean;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

/** Legend role families (map colors). */
export type MeshLegendRoleKey = 'CLIENT' | 'ROUTER' | 'REPEATER' | 'TRACKER' | 'SENSOR';

export const MESH_LEGEND_ROLE_KEYS: MeshLegendRoleKey[] = [
  'CLIENT',
  'ROUTER',
  'REPEATER',
  'TRACKER',
  'SENSOR',
];

export const MESH_ROLE_COLORS: Record<MeshLegendRoleKey, string> = {
  CLIENT: '#67e8f9',
  ROUTER: '#fb923c',
  REPEATER: '#a855f7',
  TRACKER: '#4ade80',
  SENSOR: '#facc15',
};

export const MESH_STATUS_KEYS = ['Online', 'Offline'] as const;
export type MeshStatusKey = (typeof MESH_STATUS_KEYS)[number];

export function meshLegendRoleKey(role: string): MeshLegendRoleKey {
  const r = (role || '').trim().toUpperCase();
  if (r.includes('REPEATER')) return 'REPEATER';
  if (r.includes('ROUTER')) return 'ROUTER';
  if (r === 'TRACKER' || r.includes('TRACKER')) return 'TRACKER';
  if (r === 'SENSOR' || r.includes('SENSOR')) return 'SENSOR';
  return 'CLIENT';
}

export function meshRoleColor(role: string): string {
  return MESH_ROLE_COLORS[meshLegendRoleKey(role)];
}

export function meshStatusKey(online: boolean): MeshStatusKey {
  return online ? 'Online' : 'Offline';
}
