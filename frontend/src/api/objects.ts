import client from './client';

export interface OntologyObject {
  id: string;
  type: string;
  name: string;
  status: string;
  props: Record<string, any>;
  lat: number | null;
  lng: number | null;
  firstSeen: string;
  lastSeen: string;
  aliases?: { scheme: string; value: string }[];
}

export interface ObservationRow {
  id: string;
  objectId: string;
  source: string;
  externalId: string | null;
  observedAt: string;
  ingestedAt: string;
  lat: number | null;
  lng: number | null;
  payload: Record<string, any>;
}

export interface ObjectLink {
  id: string;
  relType: string;
  confidence: number;
  validFrom: string | null;
  validTo: string | null;
  props: Record<string, any>;
  srcId: string;
  dstId: string;
  srcName: string;
  srcType: string;
  dstName: string;
  dstType: string;
}

export interface ObjectDetail {
  object: OntologyObject;
  observations: ObservationRow[];
  links: ObjectLink[];
}

export interface ObjectSearchFacets {
  types: { type: string; count: number }[];
  statuses?: { status: string; count: number }[];
}

export function searchObjects(params: {
  q?: string;
  type?: string;
  limit?: number;
  west?: number;
  south?: number;
  east?: number;
  north?: number;
}) {
  return client.get<{
    ok: boolean;
    data: OntologyObject[];
    facets?: ObjectSearchFacets;
  }>('/objects', { params });
}

export function ensureAreaObject(body: { id: string; name?: string; type?: string }) {
  return client.post<{ ok: boolean; data: OntologyObject }>('/objects/ensure/area', body);
}

export function getObject(id: string, opts?: { asOf?: string }) {
  return client.get<{ ok: boolean; data: ObjectDetail }>(`/objects/${id}`, {
    params: { asOf: opts?.asOf || undefined },
  });
}

export function getObjectByAlias(
  scheme: string,
  value: string,
  opts?: { asOf?: string }
) {
  return client.get<{ ok: boolean; data: ObjectDetail }>(
    `/objects/by-alias/${encodeURIComponent(scheme)}/${encodeURIComponent(value)}`,
    { params: { asOf: opts?.asOf || undefined } }
  );
}

export interface TrackPoint {
  id: string;
  observedAt: string;
  lat: number;
  lng: number;
  source: string;
  sog?: number | null;
  cog?: number | null;
  heading?: number | null;
}

export interface ObjectTrack {
  objectId: string;
  name: string;
  type: string;
  count: number;
  points: TrackPoint[];
}

export function getObjectTrack(id: string, limit = 300, asOf?: string) {
  return client.get<{ ok: boolean; data: ObjectTrack }>(`/objects/${id}/track`, {
    params: { limit, asOf: asOf || undefined },
  });
}

export interface SnapshotPosition {
  objectId: string;
  type: string;
  name: string;
  mmsi: string | null;
  icao24?: string | null;
  lat: number;
  lng: number;
  observedAt: string;
  sog: number | null;
  cog: number | null;
  heading: number | null;
  navStatus: number | null;
  shipType: number | null;
  callSign: string;
  imo: string;
  destination: string;
  draught: number | null;
  baroAltitudeM?: number | null;
  geoAltitudeM?: number | null;
  onGround?: boolean;
  velocityMs?: number | null;
  trueTrack?: number | null;
  verticalRateMs?: number | null;
  squawk?: string;
  originCountry?: string;
  props: Record<string, any>;
}

/** Time-machine: latest observation ≤ asOf per object. */
export function getObjectSnapshot(params: {
  asOf: string;
  type?: string;
  limit?: number;
}) {
  return client.get<{
    ok: boolean;
    data: {
      asOf: string;
      type: string;
      count: number;
      positions: SnapshotPosition[];
    };
  }>('/objects/snapshot', { params });
}

export interface DuplicateCandidate {
  id: string;
  type: string;
  name: string;
  lat: number | null;
  lng: number | null;
  score: number;
  reason: string;
  alreadySameAs?: boolean;
}

export function findObjectDuplicates(id: string, limit = 20) {
  return client.get<{ ok: boolean; data: DuplicateCandidate[] }>(`/objects/${id}/duplicates`, {
    params: { limit },
  });
}

export function dismissObjectDuplicate(objectId: string, otherId: string) {
  return client.post<{ ok: boolean }>(`/objects/${objectId}/duplicates/dismiss`, { otherId });
}

export function linkSameAs(objectId: string, otherId: string) {
  return client.post<{
    ok: boolean;
    data: { srcId: string; dstId: string; created: boolean };
  }>(`/objects/${objectId}/same-as`, { otherId });
}

export interface NearbyObject extends OntologyObject {
  distanceMeters: number;
}

export function findNearbyObjects(
  params: {
    objectId?: string;
    lat?: number;
    lng?: number;
    radius?: number;
    type?: string;
    limit?: number;
  },
  config?: { signal?: AbortSignal; timeout?: number }
) {
  return client.get<{ ok: boolean; data: NearbyObject[]; count: number }>('/objects/nearby', {
    params,
    signal: config?.signal,
    timeout: config?.timeout,
  });
}

export function findNearbyByObjectId(
  id: string,
  params?: { radius?: number; type?: string; limit?: number },
  config?: { signal?: AbortSignal; timeout?: number }
) {
  return client.get<{ ok: boolean; data: NearbyObject[]; count: number }>(
    `/objects/${id}/nearby`,
    {
      params,
      signal: config?.signal,
      timeout: config?.timeout,
    }
  );
}

export function mergeObjects(winnerId: string, loserId: string) {
  return client.post<{
    ok: boolean;
    data: {
      winner: OntologyObject;
      loserId: string;
      moved: {
        aliases: number;
        aliasConflicts?: number;
        observations: number;
        links: number;
        tasks: number;
        pins: number;
      };
    };
  }>(`/objects/${winnerId}/merge`, { loserId });
}

export function ensurePortObject(port: {
  id: string;
  name?: string;
  lat: number;
  lng: number;
  country?: string;
  size?: string;
  sizeName?: string;
  type?: string;
  typeName?: string;
  depth?: string;
  maxVessel?: string;
  shelter?: string;
  fuel?: boolean;
  drydock?: boolean;
  repair?: string;
}) {
  return client.post<{ ok: boolean; data: OntologyObject }>('/objects/ensure/port', port);
}

export function ensureMilitaryBaseObject(base: {
  id?: string;
  name?: string;
  lat: number;
  lng: number;
  country?: string;
  branch?: string;
  operator?: string;
  facilityType?: string;
  source?: string;
}) {
  return client.post<{ ok: boolean; data: OntologyObject }>('/objects/ensure/base', base);
}

export function ensureFireObject(fire: {
  id?: string;
  lat: number;
  lng: number;
  acqDate?: string;
  acqTime?: string;
  satellite?: string;
  instrument?: string;
  brightness?: number | null;
  confidence?: string;
  frp?: number | null;
  daynight?: string;
  version?: string;
}) {
  return client.post<{
    ok: boolean;
    data: { object: OntologyObject; links: ObjectLink[] };
  }>('/objects/ensure/fire', fire);
}

export function ensureAircraftObject(aircraft: {
  icao24: string;
  callsign?: string;
  originCountry?: string;
  lat: number;
  lng: number;
  baroAltitudeM?: number | null;
  geoAltitudeM?: number | null;
  onGround?: boolean;
  velocityMs?: number | null;
  trueTrack?: number | null;
  verticalRateMs?: number | null;
  squawk?: string;
  updatedAt?: string;
}) {
  return client.post<{ ok: boolean; data: OntologyObject }>('/objects/ensure/aircraft', aircraft);
}

/** Batch upsert from LIVE AIRCRAFT poll (mirrors AIS vessel auto-persist). */
export function ensureAircraftBatch(
  aircraft: {
    icao24: string;
    callsign?: string;
    originCountry?: string;
    lat: number;
    lng: number;
    baroAltitudeM?: number | null;
    geoAltitudeM?: number | null;
    onGround?: boolean;
    velocityMs?: number | null;
    trueTrack?: number | null;
    verticalRateMs?: number | null;
    squawk?: string;
    updatedAt?: string;
  }[],
  limit = 150,
  opts?: { writeObservation?: boolean }
) {
  return client.post<{ ok: boolean; count: number }>(
    '/objects/ensure/aircraft-batch',
    {
      aircraft,
      limit,
      writeObservation: Boolean(opts?.writeObservation),
    },
    { timeout: 120_000 }
  );
}

export function ensureSatelliteObject(sat: {
  noradId: string | number;
  name?: string;
  objectId?: string;
  owner?: string;
  lat: number;
  lng: number;
  altKm?: number | null;
  inclination?: number | null;
  meanMotion?: number | null;
  eccentricity?: number | null;
  periodMin?: number | null;
  apogeeKm?: number | null;
  perigeeKm?: number | null;
  epoch?: string;
  updatedAt?: string;
}) {
  return client.post<{ ok: boolean; data: OntologyObject }>('/objects/ensure/satellite', sat);
}

/** Batch upsert from SATELLITES layer catalog (mirrors vessel/aircraft persist). */
export function ensureSatelliteBatch(
  satellites: {
    noradId: string | number;
    name?: string;
    objectId?: string;
    owner?: string;
    lat: number;
    lng: number;
    altKm?: number | null;
    inclination?: number | null;
    meanMotion?: number | null;
    eccentricity?: number | null;
    periodMin?: number | null;
    apogeeKm?: number | null;
    perigeeKm?: number | null;
    epoch?: string;
    updatedAt?: string;
  }[],
  limit = 200
) {
  return client.post<{ ok: boolean; count: number }>(
    '/objects/ensure/satellite-batch',
    { satellites, limit, writeObservation: false },
    { timeout: 120_000 }
  );
}

/** Densify near / located_in / detected_near for one object. */
export function seedObjectLinks(objectId: string) {
  return client.post<{
    ok: boolean;
    data: {
      objectId: string;
      type: string;
      created: number;
      links: ObjectLink[];
    };
  }>(`/objects/${encodeURIComponent(objectId)}/seed-links`);
}

/** Batch densify (box-select). */
export function seedObjectLinksBatch(ids: string[], limit = 20) {
  return client.post<{
    ok: boolean;
    data: {
      totalCreated: number;
      results: { id: string; created: number; type: string }[];
    };
  }>('/objects/seed-links', { ids, limit });
}

/** Create one manual edge (related | near | associated | same_as). */
export function createObjectLink(body: {
  srcId: string;
  dstId: string;
  relType?: string;
  confidence?: number;
}) {
  return client.post<{
    ok: boolean;
    data: { srcId: string; dstId: string; relType: string; created: boolean };
  }>('/objects/links', body);
}

/** Pairwise links among a selection (Object Explorer batch). */
export function linkObjectsAmong(ids: string[], relType = 'related') {
  return client.post<{
    ok: boolean;
    data: { created: number; attempted: number; relType: string; skipped: number };
  }>('/objects/links/batch', { ids, relType });
}
