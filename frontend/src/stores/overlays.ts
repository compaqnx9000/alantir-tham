import { defineStore } from 'pinia';
import type { DisplaceTypeKey } from '@/utils/displacementData';
import { DISPLACE_TYPE_KEYS } from '@/utils/displacementData';

export type OverlayLayerId = string;
export type { DisplaceTypeKey };
export { DISPLACE_TYPE_KEYS };

export interface BasesLayerSettings {
  color: string;
  pixelSize: number;
  /** Multi-select country codes/names; empty = all. */
  countries: string[];
  /** Multi-select branches; empty = all. */
  branches: string[];
  /** Multi-select facility types; empty = all. */
  facilityTypes: string[];
  search: string;
}

export interface BasesFacets {
  countries: string[];
  branches: string[];
  types: string[];
}

const DEFAULT_BASES: BasesLayerSettings = {
  color: '#e85d5d',
  pixelSize: 8,
  countries: [],
  branches: [],
  facilityTypes: [],
  search: '',
};

export const BASE_COLOR_SWATCHES = [
  '#e85d5d',
  '#e67e22',
  '#f1c40f',
  '#2ecc71',
  '#1abc9c',
  '#3498db',
  '#2980b9',
  '#9b59b6',
  '#e91e63',
  '#ffffff',
  '#95a5a6',
] as const;

/** Magnitude filter keys (empty selection = all). */
export type QuakeMagKey = 'lt25' | 'm25_39' | 'm40_54' | 'm55_plus';
/** Depth filter keys (km). */
export type QuakeDepthKey = 'shallow' | 'intermediate' | 'deep';
/** USGS alert levels + none. */
export type QuakeAlertKey = 'none' | 'green' | 'yellow' | 'red';

export interface QuakesLayerSettings {
  color: string;
  pixelSize: number;
  magnitudes: QuakeMagKey[];
  depths: QuakeDepthKey[];
  alerts: QuakeAlertKey[];
}

const DEFAULT_QUAKES: QuakesLayerSettings = {
  color: '#e85d5d',
  pixelSize: 10,
  magnitudes: [],
  depths: [],
  alerts: [],
};

export const QUAKE_MAG_KEYS: QuakeMagKey[] = ['lt25', 'm25_39', 'm40_54', 'm55_plus'];
export const QUAKE_DEPTH_KEYS: QuakeDepthKey[] = ['shallow', 'intermediate', 'deep'];
export const QUAKE_ALERT_KEYS: QuakeAlertKey[] = ['green', 'none', 'red', 'yellow'];

export function quakeMagKey(mag: number): QuakeMagKey {
  if (mag < 2.5) return 'lt25';
  if (mag < 4.0) return 'm25_39';
  if (mag < 5.5) return 'm40_54';
  return 'm55_plus';
}

export function quakeDepthKey(depthKm: number): QuakeDepthKey {
  if (depthKm < 70) return 'shallow';
  if (depthKm < 300) return 'intermediate';
  return 'deep';
}

export function quakeAlertKey(alert: string | null | undefined): QuakeAlertKey {
  const a = String(alert || '').toLowerCase().trim();
  if (a === 'green' || a === 'yellow' || a === 'red') return a;
  return 'none';
}

export interface VolcanoesLayerSettings {
  color: string;
  pixelSize: number;
}

const DEFAULT_VOLCANOES: VolcanoesLayerSettings = {
  color: '#e67e22',
  pixelSize: 11,
};

export interface ShippingLayerSettings {
  /** When true, Major / Middle / Minor use distinct colors. */
  colorByType: boolean;
  /** Solid color when colorByType is false. */
  color: string;
  /** 0–100 */
  opacity: number;
}

const DEFAULT_SHIPPING: ShippingLayerSettings = {
  colorByType: true,
  color: '#f1c40f',
  opacity: 95,
};

export interface DisplaceLayerSettings {
  /** When true, points use Conflict/Disaster/Development colors. */
  colorByType: boolean;
  /** Solid color when colorByType is false. */
  color: string;
  pixelSize: number;
  types: DisplaceTypeKey[];
  countries: string[];
  years: number[];
}

export interface DisplaceFacets {
  countries: string[];
  years: number[];
}

const DEFAULT_DISPLACE: DisplaceLayerSettings = {
  colorByType: true,
  color: '#e85d5d',
  pixelSize: 11,
  types: [],
  countries: [],
  years: [],
};

export interface OutagesLayerSettings {
  pixelSize: number;
  /** Multi-select outage levels; empty = all. */
  levels: string[];
}

export interface OutagesFacets {
  levels: string[];
}

const DEFAULT_OUTAGES: OutagesLayerSettings = {
  pixelSize: 9,
  levels: [],
};

export interface NuclearLayerSettings {
  color: string;
  pixelSize: number;
  countries: string[];
  statuses: string[];
  /** Reactor counts; empty = all. */
  reactors: number[];
}

export interface NuclearFacets {
  countries: string[];
  statuses: string[];
  reactors: number[];
}

const DEFAULT_NUCLEAR: NuclearLayerSettings = {
  color: '#f1c40f',
  pixelSize: 8,
  countries: [],
  statuses: [],
  reactors: [],
};

export interface CablesLayerSettings {
  /** When true, each cable keeps its own data color. */
  colorByFeature: boolean;
  /** Solid color when colorByFeature is false. */
  color: string;
  /** 0–100 */
  opacity: number;
}

const DEFAULT_CABLES: CablesLayerSettings = {
  colorByFeature: true,
  color: '#5dade2',
  opacity: 90,
};

export interface IssLayerSettings {
  color: string;
  pixelSize: number;
}

const DEFAULT_ISS: IssLayerSettings = {
  color: '#67e8f9',
  pixelSize: 10,
};

export interface DustLayerSettings {
  color: string;
  pixelSize: number;
}

const DEFAULT_DUST: DustLayerSettings = {
  color: '#e67e22',
  pixelSize: 11,
};

export interface HeatLayerSettings {
  color: string;
  pixelSize: number;
}

const DEFAULT_HEAT: HeatLayerSettings = {
  color: '#e85d5d',
  pixelSize: 12,
};

export interface SnowLayerSettings {
  color: string;
  pixelSize: number;
}

const DEFAULT_SNOW: SnowLayerSettings = {
  color: '#ffffff',
  pixelSize: 18,
};

export interface FloodsLayerSettings {
  color: string;
  pixelSize: number;
}

const DEFAULT_FLOODS: FloodsLayerSettings = {
  color: '#3b82f6',
  pixelSize: 10,
};

export interface StormsLayerSettings {
  color: string;
  pixelSize: number;
}

const DEFAULT_STORMS: StormsLayerSettings = {
  color: '#e85d5d',
  pixelSize: 12,
};

/** Orbital altitude class from mean altitude (km). */
export type SatsOrbitKey = 'leo' | 'meo' | 'geo';

export const SATS_ORBIT_KEYS: SatsOrbitKey[] = ['leo', 'meo', 'geo'];

export const SATS_ORBIT_COLORS: Record<SatsOrbitKey, string> = {
  leo: '#67e8f9',
  meo: '#a78bfa',
  geo: '#fbbf24',
};

/** LEO < 2000 km; MEO to ~GEO belt; GEO ≥ 35000 km. */
export function satsOrbitKey(altKm: number | null | undefined): SatsOrbitKey {
  const v = Number(altKm);
  if (!Number.isFinite(v) || v < 2000) return 'leo';
  if (v < 35000) return 'meo';
  return 'geo';
}

export interface SatsLayerSettings {
  color: string;
  pixelSize: number;
  names: string[];
  norads: string[];
  owners: string[];
  objectIds: string[];
  orbits: SatsOrbitKey[];
}

export interface SatsFacets {
  names: string[];
  norads: string[];
  owners: string[];
  objectIds: string[];
}

const DEFAULT_SATS: SatsLayerSettings = {
  color: '#67e8f9',
  pixelSize: 3,
  names: [],
  norads: [],
  owners: [],
  objectIds: [],
  orbits: [],
};

/** Airborne vs on-ground (OpenSky on_ground / slow). */
export type AircraftPhaseKey = 'airborne' | 'ground';

export const AIRCRAFT_PHASE_KEYS: AircraftPhaseKey[] = ['airborne', 'ground'];

/** Altitude bands (m AGL/baro): low <3km, mid <10km, high ≥10km. */
export type AircraftAltitudeKey = 'low' | 'mid' | 'high';

export const AIRCRAFT_ALTITUDE_KEYS: AircraftAltitudeKey[] = ['low', 'mid', 'high'];

export const AIRCRAFT_ALTITUDE_COLORS: Record<AircraftAltitudeKey, string> = {
  low: '#67e8f9',
  mid: '#a78bfa',
  high: '#f472b6',
};

export function aircraftAltitudeKey(
  altM: number | null | undefined,
  onGround?: boolean
): AircraftAltitudeKey {
  if (onGround) return 'low';
  const v = Number(altM);
  if (!Number.isFinite(v) || v < 3000) return 'low';
  if (v < 10000) return 'mid';
  return 'high';
}

export interface AircraftLayerSettings {
  /** When true, tint by altitude (ADSBx-style); else use solid `color`. */
  colorByAltitude: boolean;
  color: string;
  symbolSize: number;
  countries: string[];
  phases: AircraftPhaseKey[];
  altitudes: AircraftAltitudeKey[];
  callsigns: string[];
}

export interface AircraftFacets {
  countries: string[];
  callsigns: string[];
}

const DEFAULT_AIRCRAFT: AircraftLayerSettings = {
  colorByAltitude: true,
  color: '#e879f9',
  symbolSize: 26,
  countries: [],
  phases: [],
  altitudes: [],
  callsigns: [],
};

/** Underway vs anchored/moored/stopped (AIS sleeping symbol). */
export type VesselPhaseKey = 'underway' | 'stopped';

export const VESSEL_PHASE_KEYS: VesselPhaseKey[] = ['underway', 'stopped'];

/** SOG bands (kn). */
export type VesselSpeedKey = 'stopped' | 'slow' | 'medium' | 'fast';

export const VESSEL_SPEED_KEYS: VesselSpeedKey[] = ['stopped', 'slow', 'medium', 'fast'];

export const VESSEL_SPEED_COLORS: Record<VesselSpeedKey, string> = {
  stopped: '#6b7280',
  slow: '#2dd4a0',
  medium: '#00e68a',
  fast: '#fbbf24',
};

export function vesselSpeedKey(sog: number | null | undefined): VesselSpeedKey {
  const v = Number(sog);
  if (!Number.isFinite(v) || v < 0.5) return 'stopped';
  if (v < 5) return 'slow';
  if (v < 15) return 'medium';
  return 'fast';
}

/** AIS ship type → coarse category. */
export type VesselTypeKey = 'cargo' | 'tanker' | 'passenger' | 'fishing' | 'other';

export const VESSEL_TYPE_KEYS: VesselTypeKey[] = [
  'cargo',
  'tanker',
  'passenger',
  'fishing',
  'other',
];

export function vesselTypeKey(shipType: number | null | undefined): VesselTypeKey {
  const t = Number(shipType);
  if (!Number.isFinite(t)) return 'other';
  if (t === 30) return 'fishing';
  if (t >= 60 && t <= 69) return 'passenger';
  if (t >= 70 && t <= 79) return 'cargo';
  if (t >= 80 && t <= 89) return 'tanker';
  return 'other';
}

export function vesselPhaseKey(meta: {
  sog: number | null;
  navStatus: number | null;
  heading: number | null;
  cog: number | null;
}): VesselPhaseKey {
  const status = meta.navStatus;
  if (status === 1 || status === 5 || status === 6) return 'stopped';
  const sog = meta.sog;
  if (sog != null && Number.isFinite(sog) && sog < 0.5) return 'stopped';
  const hasOrient =
    (meta.heading != null && meta.heading < 360) ||
    (meta.cog != null && meta.cog < 360);
  if (!hasOrient && (sog == null || sog < 0.5)) return 'stopped';
  return 'underway';
}

export interface VesselLayerSettings {
  /** When true, tint by SOG band; else use solid `color`. */
  colorBySpeed: boolean;
  color: string;
  symbolSize: number;
  phases: VesselPhaseKey[];
  speeds: VesselSpeedKey[];
  types: VesselTypeKey[];
  destinations: string[];
}

export interface VesselFacets {
  destinations: string[];
}

const DEFAULT_VESSELS: VesselLayerSettings = {
  colorBySpeed: false,
  color: '#00e68a',
  symbolSize: 22,
  phases: [],
  speeds: [],
  types: [],
  destinations: [],
};

/** FIRMS FRP intensity buckets (MW). */
export type FirmsIntensityKey = 'lt5' | 'm5_15' | 'm15_50' | 'm50_plus';
export type FirmsConfidenceKey = 'h' | 'n' | 'l';
export type FirmsDayNightKey = 'D' | 'N';

export const FIRMS_INTENSITY_KEYS: FirmsIntensityKey[] = [
  'lt5',
  'm5_15',
  'm15_50',
  'm50_plus',
];
export const FIRMS_CONFIDENCE_KEYS: FirmsConfidenceKey[] = ['h', 'n', 'l'];
export const FIRMS_DAYNIGHT_KEYS: FirmsDayNightKey[] = ['D', 'N'];

export function firmsIntensityKey(frp: number | null | undefined): FirmsIntensityKey {
  const v = Number(frp);
  if (!Number.isFinite(v) || v < 5) return 'lt5';
  if (v < 15) return 'm5_15';
  if (v < 50) return 'm15_50';
  return 'm50_plus';
}

export function firmsConfidenceKey(raw: string): FirmsConfidenceKey | null {
  const v = (raw || '').toLowerCase().trim();
  if (v === 'h' || v === 'high') return 'h';
  if (v === 'n' || v === 'nominal') return 'n';
  if (v === 'l' || v === 'low') return 'l';
  return null;
}

export function firmsDayNightKey(raw: string): FirmsDayNightKey | null {
  const s = (raw || '').toUpperCase().trim();
  if (s === 'D' || s === 'N') return s;
  return null;
}

export interface FirmsLayerSettings {
  color: string;
  pixelSize: number;
  intensities: FirmsIntensityKey[];
  satellites: string[];
  confidences: FirmsConfidenceKey[];
  daynights: FirmsDayNightKey[];
}

export interface FirmsFacets {
  satellites: string[];
}

const DEFAULT_FIRMS: FirmsLayerSettings = {
  color: '#ff6b35',
  pixelSize: 6,
  intensities: [],
  satellites: [],
  confidences: [],
  daynights: [],
};

export type GpsLevelKey = 'high' | 'medium';

export const GPS_LEVEL_KEYS: GpsLevelKey[] = ['high', 'medium'];

export interface GpsLayerSettings {
  /** Multi-select levels; empty = all. */
  levels: GpsLevelKey[];
}

const DEFAULT_GPS: GpsLayerSettings = {
  levels: [],
};

/** Harbor size codes from ports.json. */
export type PortHarborSizeKey = 'L' | 'M' | 'S' | 'V';

export const PORT_HARBOR_SIZE_KEYS: PortHarborSizeKey[] = ['L', 'M', 'S', 'V'];

/** Legend / by-size palette (Large → Very Small). */
export const PORT_SIZE_COLORS: Record<PortHarborSizeKey, string> = {
  L: '#00ADEF',
  M: '#3F6AD8',
  S: '#8E44AD',
  V: '#707070',
};

export function portHarborSizeKey(raw: string): PortHarborSizeKey | null {
  const s = (raw || '').trim().toUpperCase();
  if (s === 'L' || s === 'M' || s === 'S' || s === 'V') return s;
  return null;
}

export interface PortsLayerSettings {
  /** When true, color by harbor size (legend). */
  colorBySize: boolean;
  /** Solid color when colorBySize is false. */
  color: string;
  pixelSize: number;
  /** Multi-select harbor sizes; empty = all. */
  sizes: PortHarborSizeKey[];
  /** Multi-select country codes; empty = all. */
  countries: string[];
}

export interface PortsFacets {
  countries: string[];
}

const DEFAULT_PORTS: PortsLayerSettings = {
  colorBySize: true,
  color: '#5dade2',
  pixelSize: 9,
  sizes: [],
  countries: [],
};

/** Risk status codes from chokepoints.json (+ CRITICAL for legend). */
export type ChokeRiskStatusKey =
  | 'CRITICAL'
  | 'ELEVATED_RISK'
  | 'HEIGHTENED'
  | 'NORMAL';

export const CHOKE_RISK_STATUS_KEYS: ChokeRiskStatusKey[] = [
  'CRITICAL',
  'ELEVATED_RISK',
  'HEIGHTENED',
  'NORMAL',
];

/** Filter list order matches reference UI (CRITICAL kept for legend/coloring). */
export const CHOKE_RISK_FILTER_KEYS: ChokeRiskStatusKey[] = [
  'ELEVATED_RISK',
  'HEIGHTENED',
  'NORMAL',
];

export const CHOKE_STATUS_COLORS: Record<ChokeRiskStatusKey, string> = {
  CRITICAL: '#ef4444',
  ELEVATED_RISK: '#f39c12',
  HEIGHTENED: '#f1c40f',
  NORMAL: '#2dd4bf',
};

export function chokeRiskStatusKey(raw: string): ChokeRiskStatusKey | null {
  const s = (raw || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (s === 'CRITICAL' || s === 'ELEVATED_RISK' || s === 'HEIGHTENED' || s === 'NORMAL') {
    return s;
  }
  return null;
}

export interface ChokeLayerSettings {
  pixelSize: number;
  /** Multi-select risk statuses; empty = all. */
  statuses: ChokeRiskStatusKey[];
  /** Multi-select regions; empty = all. */
  regions: string[];
}

export interface ChokeFacets {
  regions: string[];
  statuses: ChokeRiskStatusKey[];
}

const DEFAULT_CHOKE: ChokeLayerSettings = {
  pixelSize: 8,
  statuses: [],
  regions: [],
};

export interface HamLayerSettings {
  pixelSize: number;
  /** Multi-select band keys; empty = all. */
  bands: string[];
  /** Multi-select modes; empty = all. */
  modes: string[];
  /** Multi-select statuses; empty = all. */
  statuses: string[];
}

export interface HamFacets {
  bands: string[];
  modes: string[];
  statuses: string[];
}

const DEFAULT_HAM: HamLayerSettings = {
  pixelSize: 4,
  bands: [],
  modes: [],
  statuses: [],
};

export interface MeshLayerSettings {
  pixelSize: number;
  /** Multi-select roles; empty = all. */
  roles: string[];
  /** Multi-select regions; empty = all. */
  regions: string[];
  /** Multi-select Online/Offline; empty = all. */
  statuses: string[];
  /** Multi-select hardware models; empty = all. */
  hardwares: string[];
}

export interface MeshFacets {
  roles: string[];
  regions: string[];
  hardwares: string[];
}

const DEFAULT_MESH: MeshLayerSettings = {
  pixelSize: 4,
  roles: [],
  regions: [],
  statuses: [],
  hardwares: [],
};

export interface PipelinesLayerSettings {
  /** When true, oil/gas keep distinct colors. */
  colorByType: boolean;
  /** Solid color when colorByType is false. */
  color: string;
  /** 0–100 */
  opacity: number;
}

const DEFAULT_PIPELINES: PipelinesLayerSettings = {
  colorByType: true,
  color: '#2e97b7',
  opacity: 90,
};

export interface BorderLayerSettings {
  pixelSize: number;
  /** Multi-select port statuses; empty = all. */
  portStatuses: string[];
  /** Multi-select hours strings; empty = all. */
  hours: string[];
  /** Multi-select passenger wait buckets; empty = all. */
  passengerWaits: string[];
  /** Multi-select passenger statuses; empty = all. */
  passengerStatuses: string[];
  /** Multi-select commercial wait buckets; empty = all. */
  commercialWaits: string[];
}

export interface BorderFacets {
  portStatuses: string[];
  hours: string[];
  passengerStatuses: string[];
}

const DEFAULT_BORDER: BorderLayerSettings = {
  pixelSize: 9,
  portStatuses: [],
  hours: [],
  passengerWaits: [],
  passengerStatuses: [],
  commercialWaits: [],
};

export const useOverlaysStore = defineStore('overlays', {
  state: () => ({
    baseMap: 'BLACKOUT',
    enabled: {
      bases: false,
      quakes: false,
      ports: false,
      choke: false,
      shipping: false,
      ham: false,
      outages: false,
      mesh: false,
      pipelines: false,
      floods: false,
      storms: false,
      snow: false,
      cables: false,
      heat: false,
      osint: false,
      sats: false,
      daynight: false,
      firms: false,
      radar: false,
      vessels: false,
      aircraft: false,
      volcanoes: false,
      nuclear: false,
      iss: false,
      border: false,
      displace: false,
      dust: false,
      gps: false,
    } as Record<string, boolean>,
    /** Which layer's settings drawer is open (null = closed). */
    settingsLayerId: null as string | null,
    basesSettings: { ...DEFAULT_BASES } as BasesLayerSettings,
    basesFacets: {
      countries: [],
      branches: [],
      types: [],
    } as BasesFacets,
    /** Bumps when basesSettings change so layers can react. */
    basesSettingsRevision: 0,
    quakesSettings: { ...DEFAULT_QUAKES } as QuakesLayerSettings,
    quakesSettingsRevision: 0,
    volcanoesSettings: { ...DEFAULT_VOLCANOES } as VolcanoesLayerSettings,
    volcanoesSettingsRevision: 0,
    shippingSettings: { ...DEFAULT_SHIPPING } as ShippingLayerSettings,
    shippingSettingsRevision: 0,
    displaceSettings: { ...DEFAULT_DISPLACE } as DisplaceLayerSettings,
    displaceFacets: {
      countries: [],
      years: [],
    } as DisplaceFacets,
    displaceSettingsRevision: 0,
    outagesSettings: { ...DEFAULT_OUTAGES } as OutagesLayerSettings,
    outagesFacets: {
      levels: [],
    } as OutagesFacets,
    outagesSettingsRevision: 0,
    nuclearSettings: { ...DEFAULT_NUCLEAR } as NuclearLayerSettings,
    nuclearFacets: {
      countries: [],
      statuses: [],
      reactors: [],
    } as NuclearFacets,
    nuclearSettingsRevision: 0,
    cablesSettings: { ...DEFAULT_CABLES } as CablesLayerSettings,
    cablesSettingsRevision: 0,
    issSettings: { ...DEFAULT_ISS } as IssLayerSettings,
    issSettingsRevision: 0,
    dustSettings: { ...DEFAULT_DUST } as DustLayerSettings,
    dustSettingsRevision: 0,
    heatSettings: { ...DEFAULT_HEAT } as HeatLayerSettings,
    heatSettingsRevision: 0,
    snowSettings: { ...DEFAULT_SNOW } as SnowLayerSettings,
    snowSettingsRevision: 0,
    firmsSettings: { ...DEFAULT_FIRMS } as FirmsLayerSettings,
    firmsFacets: {
      satellites: [],
    } as FirmsFacets,
    firmsSettingsRevision: 0,
    gpsSettings: { ...DEFAULT_GPS } as GpsLayerSettings,
    gpsSettingsRevision: 0,
    portsSettings: { ...DEFAULT_PORTS } as PortsLayerSettings,
    portsFacets: {
      countries: [],
    } as PortsFacets,
    portsSettingsRevision: 0,
    chokeSettings: { ...DEFAULT_CHOKE } as ChokeLayerSettings,
    chokeFacets: {
      regions: [],
      statuses: [],
    } as ChokeFacets,
    chokeSettingsRevision: 0,
    hamSettings: { ...DEFAULT_HAM } as HamLayerSettings,
    hamFacets: {
      bands: [],
      modes: [],
      statuses: [],
    } as HamFacets,
    hamSettingsRevision: 0,
    meshSettings: { ...DEFAULT_MESH } as MeshLayerSettings,
    meshFacets: {
      roles: [],
      regions: [],
      hardwares: [],
    } as MeshFacets,
    meshSettingsRevision: 0,
    pipelinesSettings: { ...DEFAULT_PIPELINES } as PipelinesLayerSettings,
    pipelinesSettingsRevision: 0,
    borderSettings: { ...DEFAULT_BORDER } as BorderLayerSettings,
    borderFacets: {
      portStatuses: [],
      hours: [],
      passengerStatuses: [],
    } as BorderFacets,
    borderSettingsRevision: 0,
    floodsSettings: { ...DEFAULT_FLOODS } as FloodsLayerSettings,
    floodsSettingsRevision: 0,
    stormsSettings: { ...DEFAULT_STORMS } as StormsLayerSettings,
    stormsSettingsRevision: 0,
    satsSettings: { ...DEFAULT_SATS } as SatsLayerSettings,
    satsFacets: {
      names: [],
      norads: [],
      owners: [],
      objectIds: [],
    } as SatsFacets,
    satsSettingsRevision: 0,
    aircraftSettings: { ...DEFAULT_AIRCRAFT } as AircraftLayerSettings,
    aircraftFacets: {
      countries: [],
      callsigns: [],
    } as AircraftFacets,
    aircraftSettingsRevision: 0,
    /** Bumped to ask LiveAircraftLayer to run one global OpenSky fetch. */
    aircraftGlobalFetchSeq: 0,
    aircraftGlobalBusy: false,
    /** Hold viewport polling until this epoch ms (0 = normal). */
    aircraftGlobalHoldUntil: 0,
    aircraftGlobalStatus: '' as string,
    vesselSettings: { ...DEFAULT_VESSELS } as VesselLayerSettings,
    vesselFacets: {
      destinations: [],
    } as VesselFacets,
    vesselSettingsRevision: 0,
  }),
  actions: {
    setEnabled(id: string, enabled: boolean) {
      this.enabled[id] = enabled;
    },
    isEnabled(id: string) {
      return Boolean(this.enabled[id]);
    },
    setBaseMap(id: string) {
      this.baseMap = id;
    },
    openSettings(id: string) {
      this.settingsLayerId = id;
    },
    closeSettings() {
      this.settingsLayerId = null;
    },
    patchBasesSettings(patch: Partial<BasesLayerSettings>) {
      this.basesSettings = { ...this.basesSettings, ...patch };
      this.basesSettingsRevision += 1;
    },
    toggleBasesCountry(code: string) {
      const cur = new Set(this.basesSettings.countries);
      if (cur.has(code)) cur.delete(code);
      else cur.add(code);
      this.basesSettings = {
        ...this.basesSettings,
        countries: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.basesSettingsRevision += 1;
    },
    clearBasesCountries() {
      if (!this.basesSettings.countries.length) return;
      this.basesSettings = { ...this.basesSettings, countries: [] };
      this.basesSettingsRevision += 1;
    },
    toggleBasesBranch(code: string) {
      const cur = new Set(this.basesSettings.branches);
      if (cur.has(code)) cur.delete(code);
      else cur.add(code);
      this.basesSettings = {
        ...this.basesSettings,
        branches: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.basesSettingsRevision += 1;
    },
    clearBasesBranches() {
      if (!this.basesSettings.branches.length) return;
      this.basesSettings = { ...this.basesSettings, branches: [] };
      this.basesSettingsRevision += 1;
    },
    toggleBasesFacilityType(code: string) {
      const cur = new Set(this.basesSettings.facilityTypes);
      if (cur.has(code)) cur.delete(code);
      else cur.add(code);
      this.basesSettings = {
        ...this.basesSettings,
        facilityTypes: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.basesSettingsRevision += 1;
    },
    clearBasesFacilityTypes() {
      if (!this.basesSettings.facilityTypes.length) return;
      this.basesSettings = { ...this.basesSettings, facilityTypes: [] };
      this.basesSettingsRevision += 1;
    },
    resetBasesSettings() {
      this.basesSettings = {
        ...DEFAULT_BASES,
        countries: [],
        branches: [],
        facilityTypes: [],
      };
      this.basesSettingsRevision += 1;
    },
    setBasesFacets(facets: BasesFacets) {
      this.basesFacets = facets;
    },

    patchQuakesSettings(patch: Partial<QuakesLayerSettings>) {
      this.quakesSettings = { ...this.quakesSettings, ...patch };
      this.quakesSettingsRevision += 1;
    },
    toggleQuakeFilter<K extends 'magnitudes' | 'depths' | 'alerts'>(
      key: K,
      value: QuakesLayerSettings[K][number]
    ) {
      const cur = new Set(this.quakesSettings[key] as string[]);
      if (cur.has(value as string)) cur.delete(value as string);
      else cur.add(value as string);
      this.quakesSettings = {
        ...this.quakesSettings,
        [key]: [...cur],
      };
      this.quakesSettingsRevision += 1;
    },
    clearQuakeFilter(key: 'magnitudes' | 'depths' | 'alerts') {
      if (!this.quakesSettings[key].length) return;
      this.quakesSettings = { ...this.quakesSettings, [key]: [] };
      this.quakesSettingsRevision += 1;
    },
    resetQuakesSettings() {
      this.quakesSettings = {
        ...DEFAULT_QUAKES,
        magnitudes: [],
        depths: [],
        alerts: [],
      };
      this.quakesSettingsRevision += 1;
    },

    patchVolcanoesSettings(patch: Partial<VolcanoesLayerSettings>) {
      this.volcanoesSettings = { ...this.volcanoesSettings, ...patch };
      this.volcanoesSettingsRevision += 1;
    },
    resetVolcanoesSettings() {
      this.volcanoesSettings = { ...DEFAULT_VOLCANOES };
      this.volcanoesSettingsRevision += 1;
    },

    patchShippingSettings(patch: Partial<ShippingLayerSettings>) {
      this.shippingSettings = { ...this.shippingSettings, ...patch };
      this.shippingSettingsRevision += 1;
    },
    resetShippingSettings() {
      this.shippingSettings = { ...DEFAULT_SHIPPING };
      this.shippingSettingsRevision += 1;
    },

    patchDisplaceSettings(patch: Partial<DisplaceLayerSettings>) {
      this.displaceSettings = { ...this.displaceSettings, ...patch };
      this.displaceSettingsRevision += 1;
    },
    toggleDisplaceType(value: DisplaceTypeKey) {
      const cur = new Set(this.displaceSettings.types);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.displaceSettings = {
        ...this.displaceSettings,
        types: DISPLACE_TYPE_KEYS.filter((k) => cur.has(k)),
      };
      this.displaceSettingsRevision += 1;
    },
    clearDisplaceTypes() {
      if (!this.displaceSettings.types.length) return;
      this.displaceSettings = { ...this.displaceSettings, types: [] };
      this.displaceSettingsRevision += 1;
    },
    toggleDisplaceCountry(value: string) {
      const cur = new Set(this.displaceSettings.countries);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.displaceSettings = {
        ...this.displaceSettings,
        countries: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.displaceSettingsRevision += 1;
    },
    clearDisplaceCountries() {
      if (!this.displaceSettings.countries.length) return;
      this.displaceSettings = { ...this.displaceSettings, countries: [] };
      this.displaceSettingsRevision += 1;
    },
    toggleDisplaceYear(value: number) {
      const cur = new Set(this.displaceSettings.years);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.displaceSettings = {
        ...this.displaceSettings,
        years: [...cur].sort((a, b) => b - a),
      };
      this.displaceSettingsRevision += 1;
    },
    clearDisplaceYears() {
      if (!this.displaceSettings.years.length) return;
      this.displaceSettings = { ...this.displaceSettings, years: [] };
      this.displaceSettingsRevision += 1;
    },
    resetDisplaceSettings() {
      this.displaceSettings = {
        ...DEFAULT_DISPLACE,
        types: [],
        countries: [],
        years: [],
      };
      this.displaceSettingsRevision += 1;
    },
    setDisplaceFacets(facets: DisplaceFacets) {
      this.displaceFacets = facets;
    },

    patchOutagesSettings(patch: Partial<OutagesLayerSettings>) {
      this.outagesSettings = { ...this.outagesSettings, ...patch };
      this.outagesSettingsRevision += 1;
    },
    toggleOutageLevel(value: string) {
      const cur = new Set(this.outagesSettings.levels);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.outagesSettings = {
        ...this.outagesSettings,
        levels: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.outagesSettingsRevision += 1;
    },
    clearOutageLevels() {
      if (!this.outagesSettings.levels.length) return;
      this.outagesSettings = { ...this.outagesSettings, levels: [] };
      this.outagesSettingsRevision += 1;
    },
    resetOutagesSettings() {
      this.outagesSettings = { ...DEFAULT_OUTAGES, levels: [] };
      this.outagesSettingsRevision += 1;
    },
    setOutagesFacets(facets: OutagesFacets) {
      this.outagesFacets = facets;
    },

    patchNuclearSettings(patch: Partial<NuclearLayerSettings>) {
      this.nuclearSettings = { ...this.nuclearSettings, ...patch };
      this.nuclearSettingsRevision += 1;
    },
    toggleNuclearCountry(value: string) {
      const cur = new Set(this.nuclearSettings.countries);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.nuclearSettings = {
        ...this.nuclearSettings,
        countries: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.nuclearSettingsRevision += 1;
    },
    clearNuclearCountries() {
      if (!this.nuclearSettings.countries.length) return;
      this.nuclearSettings = { ...this.nuclearSettings, countries: [] };
      this.nuclearSettingsRevision += 1;
    },
    toggleNuclearStatus(value: string) {
      const cur = new Set(this.nuclearSettings.statuses);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.nuclearSettings = {
        ...this.nuclearSettings,
        statuses: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.nuclearSettingsRevision += 1;
    },
    clearNuclearStatuses() {
      if (!this.nuclearSettings.statuses.length) return;
      this.nuclearSettings = { ...this.nuclearSettings, statuses: [] };
      this.nuclearSettingsRevision += 1;
    },
    toggleNuclearReactor(value: number) {
      const cur = new Set(this.nuclearSettings.reactors);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.nuclearSettings = {
        ...this.nuclearSettings,
        reactors: [...cur].sort((a, b) => a - b),
      };
      this.nuclearSettingsRevision += 1;
    },
    clearNuclearReactors() {
      if (!this.nuclearSettings.reactors.length) return;
      this.nuclearSettings = { ...this.nuclearSettings, reactors: [] };
      this.nuclearSettingsRevision += 1;
    },
    resetNuclearSettings() {
      this.nuclearSettings = {
        ...DEFAULT_NUCLEAR,
        countries: [],
        statuses: [],
        reactors: [],
      };
      this.nuclearSettingsRevision += 1;
    },
    setNuclearFacets(facets: NuclearFacets) {
      this.nuclearFacets = facets;
    },

    patchCablesSettings(patch: Partial<CablesLayerSettings>) {
      this.cablesSettings = { ...this.cablesSettings, ...patch };
      this.cablesSettingsRevision += 1;
    },
    resetCablesSettings() {
      this.cablesSettings = { ...DEFAULT_CABLES };
      this.cablesSettingsRevision += 1;
    },

    patchIssSettings(patch: Partial<IssLayerSettings>) {
      this.issSettings = { ...this.issSettings, ...patch };
      this.issSettingsRevision += 1;
    },
    resetIssSettings() {
      this.issSettings = { ...DEFAULT_ISS };
      this.issSettingsRevision += 1;
    },

    patchDustSettings(patch: Partial<DustLayerSettings>) {
      this.dustSettings = { ...this.dustSettings, ...patch };
      this.dustSettingsRevision += 1;
    },
    resetDustSettings() {
      this.dustSettings = { ...DEFAULT_DUST };
      this.dustSettingsRevision += 1;
    },

    patchHeatSettings(patch: Partial<HeatLayerSettings>) {
      this.heatSettings = { ...this.heatSettings, ...patch };
      this.heatSettingsRevision += 1;
    },
    resetHeatSettings() {
      this.heatSettings = { ...DEFAULT_HEAT };
      this.heatSettingsRevision += 1;
    },

    patchSnowSettings(patch: Partial<SnowLayerSettings>) {
      this.snowSettings = { ...this.snowSettings, ...patch };
      this.snowSettingsRevision += 1;
    },
    resetSnowSettings() {
      this.snowSettings = { ...DEFAULT_SNOW };
      this.snowSettingsRevision += 1;
    },

    patchFirmsSettings(patch: Partial<FirmsLayerSettings>) {
      this.firmsSettings = { ...this.firmsSettings, ...patch };
      this.firmsSettingsRevision += 1;
    },
    toggleFirmsIntensity(value: FirmsIntensityKey) {
      const cur = new Set(this.firmsSettings.intensities);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.firmsSettings = {
        ...this.firmsSettings,
        intensities: FIRMS_INTENSITY_KEYS.filter((k) => cur.has(k)),
      };
      this.firmsSettingsRevision += 1;
    },
    clearFirmsIntensities() {
      if (!this.firmsSettings.intensities.length) return;
      this.firmsSettings = { ...this.firmsSettings, intensities: [] };
      this.firmsSettingsRevision += 1;
    },
    toggleFirmsSatellite(value: string) {
      const cur = new Set(this.firmsSettings.satellites);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.firmsSettings = {
        ...this.firmsSettings,
        satellites: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.firmsSettingsRevision += 1;
    },
    clearFirmsSatellites() {
      if (!this.firmsSettings.satellites.length) return;
      this.firmsSettings = { ...this.firmsSettings, satellites: [] };
      this.firmsSettingsRevision += 1;
    },
    toggleFirmsConfidence(value: FirmsConfidenceKey) {
      const cur = new Set(this.firmsSettings.confidences);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.firmsSettings = {
        ...this.firmsSettings,
        confidences: FIRMS_CONFIDENCE_KEYS.filter((k) => cur.has(k)),
      };
      this.firmsSettingsRevision += 1;
    },
    clearFirmsConfidences() {
      if (!this.firmsSettings.confidences.length) return;
      this.firmsSettings = { ...this.firmsSettings, confidences: [] };
      this.firmsSettingsRevision += 1;
    },
    toggleFirmsDayNight(value: FirmsDayNightKey) {
      const cur = new Set(this.firmsSettings.daynights);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.firmsSettings = {
        ...this.firmsSettings,
        daynights: FIRMS_DAYNIGHT_KEYS.filter((k) => cur.has(k)),
      };
      this.firmsSettingsRevision += 1;
    },
    clearFirmsDayNights() {
      if (!this.firmsSettings.daynights.length) return;
      this.firmsSettings = { ...this.firmsSettings, daynights: [] };
      this.firmsSettingsRevision += 1;
    },
    resetFirmsSettings() {
      this.firmsSettings = {
        ...DEFAULT_FIRMS,
        intensities: [],
        satellites: [],
        confidences: [],
        daynights: [],
      };
      this.firmsSettingsRevision += 1;
    },
    setFirmsFacets(facets: FirmsFacets) {
      this.firmsFacets = facets;
    },

    patchGpsSettings(patch: Partial<GpsLayerSettings>) {
      this.gpsSettings = { ...this.gpsSettings, ...patch };
      this.gpsSettingsRevision += 1;
    },
    toggleGpsLevel(value: GpsLevelKey) {
      const cur = new Set(this.gpsSettings.levels);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.gpsSettings = {
        ...this.gpsSettings,
        levels: GPS_LEVEL_KEYS.filter((k) => cur.has(k)),
      };
      this.gpsSettingsRevision += 1;
    },
    clearGpsLevels() {
      if (!this.gpsSettings.levels.length) return;
      this.gpsSettings = { ...this.gpsSettings, levels: [] };
      this.gpsSettingsRevision += 1;
    },
    resetGpsSettings() {
      this.gpsSettings = { ...DEFAULT_GPS, levels: [] };
      this.gpsSettingsRevision += 1;
    },

    patchPortsSettings(patch: Partial<PortsLayerSettings>) {
      this.portsSettings = { ...this.portsSettings, ...patch };
      this.portsSettingsRevision += 1;
    },
    togglePortsSize(value: PortHarborSizeKey) {
      const cur = new Set(this.portsSettings.sizes);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.portsSettings = {
        ...this.portsSettings,
        sizes: PORT_HARBOR_SIZE_KEYS.filter((k) => cur.has(k)),
      };
      this.portsSettingsRevision += 1;
    },
    clearPortsSizes() {
      if (!this.portsSettings.sizes.length) return;
      this.portsSettings = { ...this.portsSettings, sizes: [] };
      this.portsSettingsRevision += 1;
    },
    togglePortsCountry(value: string) {
      const cur = new Set(this.portsSettings.countries);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.portsSettings = {
        ...this.portsSettings,
        countries: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.portsSettingsRevision += 1;
    },
    clearPortsCountries() {
      if (!this.portsSettings.countries.length) return;
      this.portsSettings = { ...this.portsSettings, countries: [] };
      this.portsSettingsRevision += 1;
    },
    resetPortsSettings() {
      this.portsSettings = {
        ...DEFAULT_PORTS,
        sizes: [],
        countries: [],
      };
      this.portsSettingsRevision += 1;
    },
    setPortsFacets(facets: PortsFacets) {
      this.portsFacets = facets;
    },

    patchChokeSettings(patch: Partial<ChokeLayerSettings>) {
      this.chokeSettings = { ...this.chokeSettings, ...patch };
      this.chokeSettingsRevision += 1;
    },
    toggleChokeStatus(value: ChokeRiskStatusKey) {
      const cur = new Set(this.chokeSettings.statuses);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.chokeSettings = {
        ...this.chokeSettings,
        statuses: CHOKE_RISK_STATUS_KEYS.filter((k) => cur.has(k)),
      };
      this.chokeSettingsRevision += 1;
    },
    clearChokeStatuses() {
      if (!this.chokeSettings.statuses.length) return;
      this.chokeSettings = { ...this.chokeSettings, statuses: [] };
      this.chokeSettingsRevision += 1;
    },
    toggleChokeRegion(value: string) {
      const cur = new Set(this.chokeSettings.regions);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.chokeSettings = {
        ...this.chokeSettings,
        regions: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.chokeSettingsRevision += 1;
    },
    clearChokeRegions() {
      if (!this.chokeSettings.regions.length) return;
      this.chokeSettings = { ...this.chokeSettings, regions: [] };
      this.chokeSettingsRevision += 1;
    },
    resetChokeSettings() {
      this.chokeSettings = {
        ...DEFAULT_CHOKE,
        statuses: [],
        regions: [],
      };
      this.chokeSettingsRevision += 1;
    },
    setChokeFacets(facets: ChokeFacets) {
      this.chokeFacets = facets;
    },

    patchHamSettings(patch: Partial<HamLayerSettings>) {
      this.hamSettings = { ...this.hamSettings, ...patch };
      this.hamSettingsRevision += 1;
    },
    toggleHamBand(value: string) {
      const cur = new Set(this.hamSettings.bands);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.hamSettings = {
        ...this.hamSettings,
        bands: [...cur].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
      };
      this.hamSettingsRevision += 1;
    },
    clearHamBands() {
      if (!this.hamSettings.bands.length) return;
      this.hamSettings = { ...this.hamSettings, bands: [] };
      this.hamSettingsRevision += 1;
    },
    toggleHamMode(value: string) {
      const cur = new Set(this.hamSettings.modes);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.hamSettings = {
        ...this.hamSettings,
        modes: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.hamSettingsRevision += 1;
    },
    clearHamModes() {
      if (!this.hamSettings.modes.length) return;
      this.hamSettings = { ...this.hamSettings, modes: [] };
      this.hamSettingsRevision += 1;
    },
    toggleHamStatus(value: string) {
      const cur = new Set(this.hamSettings.statuses);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.hamSettings = {
        ...this.hamSettings,
        statuses: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.hamSettingsRevision += 1;
    },
    clearHamStatuses() {
      if (!this.hamSettings.statuses.length) return;
      this.hamSettings = { ...this.hamSettings, statuses: [] };
      this.hamSettingsRevision += 1;
    },
    resetHamSettings() {
      this.hamSettings = {
        ...DEFAULT_HAM,
        bands: [],
        modes: [],
        statuses: [],
      };
      this.hamSettingsRevision += 1;
    },
    setHamFacets(facets: HamFacets) {
      this.hamFacets = facets;
    },

    patchMeshSettings(patch: Partial<MeshLayerSettings>) {
      this.meshSettings = { ...this.meshSettings, ...patch };
      this.meshSettingsRevision += 1;
    },
    toggleMeshRole(value: string) {
      const cur = new Set(this.meshSettings.roles);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.meshSettings = {
        ...this.meshSettings,
        roles: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.meshSettingsRevision += 1;
    },
    clearMeshRoles() {
      if (!this.meshSettings.roles.length) return;
      this.meshSettings = { ...this.meshSettings, roles: [] };
      this.meshSettingsRevision += 1;
    },
    toggleMeshRegion(value: string) {
      const cur = new Set(this.meshSettings.regions);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.meshSettings = {
        ...this.meshSettings,
        regions: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.meshSettingsRevision += 1;
    },
    clearMeshRegions() {
      if (!this.meshSettings.regions.length) return;
      this.meshSettings = { ...this.meshSettings, regions: [] };
      this.meshSettingsRevision += 1;
    },
    toggleMeshStatus(value: string) {
      const cur = new Set(this.meshSettings.statuses);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.meshSettings = {
        ...this.meshSettings,
        statuses: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.meshSettingsRevision += 1;
    },
    clearMeshStatuses() {
      if (!this.meshSettings.statuses.length) return;
      this.meshSettings = { ...this.meshSettings, statuses: [] };
      this.meshSettingsRevision += 1;
    },
    toggleMeshHardware(value: string) {
      const cur = new Set(this.meshSettings.hardwares);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.meshSettings = {
        ...this.meshSettings,
        hardwares: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.meshSettingsRevision += 1;
    },
    clearMeshHardwares() {
      if (!this.meshSettings.hardwares.length) return;
      this.meshSettings = { ...this.meshSettings, hardwares: [] };
      this.meshSettingsRevision += 1;
    },
    resetMeshSettings() {
      this.meshSettings = {
        ...DEFAULT_MESH,
        roles: [],
        regions: [],
        statuses: [],
        hardwares: [],
      };
      this.meshSettingsRevision += 1;
    },
    setMeshFacets(facets: MeshFacets) {
      this.meshFacets = facets;
    },

    patchPipelinesSettings(patch: Partial<PipelinesLayerSettings>) {
      this.pipelinesSettings = { ...this.pipelinesSettings, ...patch };
      this.pipelinesSettingsRevision += 1;
    },
    resetPipelinesSettings() {
      this.pipelinesSettings = { ...DEFAULT_PIPELINES };
      this.pipelinesSettingsRevision += 1;
    },

    patchBorderSettings(patch: Partial<BorderLayerSettings>) {
      this.borderSettings = { ...this.borderSettings, ...patch };
      this.borderSettingsRevision += 1;
    },
    toggleBorderPortStatus(value: string) {
      const cur = new Set(this.borderSettings.portStatuses);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.borderSettings = {
        ...this.borderSettings,
        portStatuses: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.borderSettingsRevision += 1;
    },
    clearBorderPortStatuses() {
      if (!this.borderSettings.portStatuses.length) return;
      this.borderSettings = { ...this.borderSettings, portStatuses: [] };
      this.borderSettingsRevision += 1;
    },
    toggleBorderHours(value: string) {
      const cur = new Set(this.borderSettings.hours);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.borderSettings = {
        ...this.borderSettings,
        hours: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.borderSettingsRevision += 1;
    },
    clearBorderHours() {
      if (!this.borderSettings.hours.length) return;
      this.borderSettings = { ...this.borderSettings, hours: [] };
      this.borderSettingsRevision += 1;
    },
    toggleBorderPassengerWait(value: string) {
      const cur = new Set(this.borderSettings.passengerWaits);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.borderSettings = {
        ...this.borderSettings,
        passengerWaits: [...cur],
      };
      this.borderSettingsRevision += 1;
    },
    clearBorderPassengerWaits() {
      if (!this.borderSettings.passengerWaits.length) return;
      this.borderSettings = { ...this.borderSettings, passengerWaits: [] };
      this.borderSettingsRevision += 1;
    },
    toggleBorderPassengerStatus(value: string) {
      const cur = new Set(this.borderSettings.passengerStatuses);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.borderSettings = {
        ...this.borderSettings,
        passengerStatuses: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.borderSettingsRevision += 1;
    },
    clearBorderPassengerStatuses() {
      if (!this.borderSettings.passengerStatuses.length) return;
      this.borderSettings = { ...this.borderSettings, passengerStatuses: [] };
      this.borderSettingsRevision += 1;
    },
    toggleBorderCommercialWait(value: string) {
      const cur = new Set(this.borderSettings.commercialWaits);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.borderSettings = {
        ...this.borderSettings,
        commercialWaits: [...cur],
      };
      this.borderSettingsRevision += 1;
    },
    clearBorderCommercialWaits() {
      if (!this.borderSettings.commercialWaits.length) return;
      this.borderSettings = { ...this.borderSettings, commercialWaits: [] };
      this.borderSettingsRevision += 1;
    },
    resetBorderSettings() {
      this.borderSettings = {
        ...DEFAULT_BORDER,
        portStatuses: [],
        hours: [],
        passengerWaits: [],
        passengerStatuses: [],
        commercialWaits: [],
      };
      this.borderSettingsRevision += 1;
    },
    setBorderFacets(facets: BorderFacets) {
      this.borderFacets = facets;
    },

    patchFloodsSettings(patch: Partial<FloodsLayerSettings>) {
      this.floodsSettings = { ...this.floodsSettings, ...patch };
      this.floodsSettingsRevision += 1;
    },
    resetFloodsSettings() {
      this.floodsSettings = { ...DEFAULT_FLOODS };
      this.floodsSettingsRevision += 1;
    },

    patchStormsSettings(patch: Partial<StormsLayerSettings>) {
      this.stormsSettings = { ...this.stormsSettings, ...patch };
      this.stormsSettingsRevision += 1;
    },
    resetStormsSettings() {
      this.stormsSettings = { ...DEFAULT_STORMS };
      this.stormsSettingsRevision += 1;
    },

    patchSatsSettings(patch: Partial<SatsLayerSettings>) {
      this.satsSettings = { ...this.satsSettings, ...patch };
      this.satsSettingsRevision += 1;
    },
    toggleSatsName(value: string) {
      const cur = new Set(this.satsSettings.names);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.satsSettings = {
        ...this.satsSettings,
        names: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.satsSettingsRevision += 1;
    },
    clearSatsNames() {
      if (!this.satsSettings.names.length) return;
      this.satsSettings = { ...this.satsSettings, names: [] };
      this.satsSettingsRevision += 1;
    },
    toggleSatsNorad(value: string) {
      const cur = new Set(this.satsSettings.norads);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.satsSettings = {
        ...this.satsSettings,
        norads: [...cur].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
      };
      this.satsSettingsRevision += 1;
    },
    clearSatsNorads() {
      if (!this.satsSettings.norads.length) return;
      this.satsSettings = { ...this.satsSettings, norads: [] };
      this.satsSettingsRevision += 1;
    },
    toggleSatsOwner(value: string) {
      const cur = new Set(this.satsSettings.owners);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.satsSettings = {
        ...this.satsSettings,
        owners: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.satsSettingsRevision += 1;
    },
    clearSatsOwners() {
      if (!this.satsSettings.owners.length) return;
      this.satsSettings = { ...this.satsSettings, owners: [] };
      this.satsSettingsRevision += 1;
    },
    toggleSatsObjectId(value: string) {
      const cur = new Set(this.satsSettings.objectIds);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.satsSettings = {
        ...this.satsSettings,
        objectIds: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.satsSettingsRevision += 1;
    },
    clearSatsObjectIds() {
      if (!this.satsSettings.objectIds.length) return;
      this.satsSettings = { ...this.satsSettings, objectIds: [] };
      this.satsSettingsRevision += 1;
    },
    toggleSatsOrbit(value: SatsOrbitKey) {
      const cur = new Set(this.satsSettings.orbits);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.satsSettings = {
        ...this.satsSettings,
        orbits: SATS_ORBIT_KEYS.filter((k) => cur.has(k)),
      };
      this.satsSettingsRevision += 1;
    },
    clearSatsOrbits() {
      if (!this.satsSettings.orbits.length) return;
      this.satsSettings = { ...this.satsSettings, orbits: [] };
      this.satsSettingsRevision += 1;
    },
    resetSatsSettings() {
      this.satsSettings = {
        ...DEFAULT_SATS,
        names: [],
        norads: [],
        owners: [],
        objectIds: [],
        orbits: [],
      };
      this.satsSettingsRevision += 1;
    },
    setSatsFacets(facets: SatsFacets) {
      this.satsFacets = facets;
    },

    patchAircraftSettings(patch: Partial<AircraftLayerSettings>) {
      this.aircraftSettings = { ...this.aircraftSettings, ...patch };
      this.aircraftSettingsRevision += 1;
    },
    toggleAircraftCountry(value: string) {
      const cur = new Set(this.aircraftSettings.countries);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.aircraftSettings = {
        ...this.aircraftSettings,
        countries: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.aircraftSettingsRevision += 1;
    },
    clearAircraftCountries() {
      if (!this.aircraftSettings.countries.length) return;
      this.aircraftSettings = { ...this.aircraftSettings, countries: [] };
      this.aircraftSettingsRevision += 1;
    },
    toggleAircraftPhase(value: AircraftPhaseKey) {
      const cur = new Set(this.aircraftSettings.phases);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.aircraftSettings = {
        ...this.aircraftSettings,
        phases: AIRCRAFT_PHASE_KEYS.filter((k) => cur.has(k)),
      };
      this.aircraftSettingsRevision += 1;
    },
    clearAircraftPhases() {
      if (!this.aircraftSettings.phases.length) return;
      this.aircraftSettings = { ...this.aircraftSettings, phases: [] };
      this.aircraftSettingsRevision += 1;
    },
    toggleAircraftAltitude(value: AircraftAltitudeKey) {
      const cur = new Set(this.aircraftSettings.altitudes);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.aircraftSettings = {
        ...this.aircraftSettings,
        altitudes: AIRCRAFT_ALTITUDE_KEYS.filter((k) => cur.has(k)),
      };
      this.aircraftSettingsRevision += 1;
    },
    clearAircraftAltitudes() {
      if (!this.aircraftSettings.altitudes.length) return;
      this.aircraftSettings = { ...this.aircraftSettings, altitudes: [] };
      this.aircraftSettingsRevision += 1;
    },
    toggleAircraftCallsign(value: string) {
      const cur = new Set(this.aircraftSettings.callsigns);
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      this.aircraftSettings = {
        ...this.aircraftSettings,
        callsigns: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.aircraftSettingsRevision += 1;
    },
    clearAircraftCallsigns() {
      if (!this.aircraftSettings.callsigns.length) return;
      this.aircraftSettings = { ...this.aircraftSettings, callsigns: [] };
      this.aircraftSettingsRevision += 1;
    },
    resetAircraftSettings() {
      this.aircraftSettings = {
        ...DEFAULT_AIRCRAFT,
        countries: [],
        phases: [],
        altitudes: [],
        callsigns: [],
      };
      this.aircraftSettingsRevision += 1;
    },
    setAircraftFacets(facets: AircraftFacets) {
      this.aircraftFacets = facets;
    },
    requestAircraftGlobalFetch() {
      if (this.aircraftGlobalBusy) return;
      this.enabled.aircraft = true;
      this.aircraftGlobalFetchSeq += 1;
    },
    setAircraftGlobalBusy(busy: boolean) {
      this.aircraftGlobalBusy = busy;
    },
    setAircraftGlobalStatus(msg: string) {
      this.aircraftGlobalStatus = msg;
    },
    holdAircraftGlobal(ms = 180_000) {
      this.aircraftGlobalHoldUntil = Date.now() + Math.max(0, ms);
    },
    releaseAircraftGlobalHold() {
      this.aircraftGlobalHoldUntil = 0;
      this.aircraftGlobalStatus = '';
    },
    patchVesselSettings(patch: Partial<VesselLayerSettings>) {
      this.vesselSettings = { ...this.vesselSettings, ...patch };
      this.vesselSettingsRevision += 1;
    },
    toggleVesselPhase(id: VesselPhaseKey) {
      const cur = new Set(this.vesselSettings.phases);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      this.vesselSettings = {
        ...this.vesselSettings,
        phases: [...cur],
      };
      this.vesselSettingsRevision += 1;
    },
    clearVesselPhases() {
      if (!this.vesselSettings.phases.length) return;
      this.vesselSettings = { ...this.vesselSettings, phases: [] };
      this.vesselSettingsRevision += 1;
    },
    toggleVesselSpeed(id: VesselSpeedKey) {
      const cur = new Set(this.vesselSettings.speeds);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      this.vesselSettings = {
        ...this.vesselSettings,
        speeds: [...cur],
      };
      this.vesselSettingsRevision += 1;
    },
    clearVesselSpeeds() {
      if (!this.vesselSettings.speeds.length) return;
      this.vesselSettings = { ...this.vesselSettings, speeds: [] };
      this.vesselSettingsRevision += 1;
    },
    toggleVesselType(id: VesselTypeKey) {
      const cur = new Set(this.vesselSettings.types);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      this.vesselSettings = {
        ...this.vesselSettings,
        types: [...cur],
      };
      this.vesselSettingsRevision += 1;
    },
    clearVesselTypes() {
      if (!this.vesselSettings.types.length) return;
      this.vesselSettings = { ...this.vesselSettings, types: [] };
      this.vesselSettingsRevision += 1;
    },
    toggleVesselDestination(dest: string) {
      const cur = new Set(this.vesselSettings.destinations);
      if (cur.has(dest)) cur.delete(dest);
      else cur.add(dest);
      this.vesselSettings = {
        ...this.vesselSettings,
        destinations: [...cur].sort((a, b) => a.localeCompare(b)),
      };
      this.vesselSettingsRevision += 1;
    },
    clearVesselDestinations() {
      if (!this.vesselSettings.destinations.length) return;
      this.vesselSettings = { ...this.vesselSettings, destinations: [] };
      this.vesselSettingsRevision += 1;
    },
    resetVesselSettings() {
      this.vesselSettings = {
        ...DEFAULT_VESSELS,
        phases: [],
        speeds: [],
        types: [],
        destinations: [],
      };
      this.vesselSettingsRevision += 1;
    },
    setVesselFacets(facets: VesselFacets) {
      this.vesselFacets = facets;
    },
  },
});
