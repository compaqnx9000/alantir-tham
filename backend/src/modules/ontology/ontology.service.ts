import { pool } from '../../db';
import { appendObjectVisibility } from '../acl/acl';

export type ObjectType =
  | 'vessel'
  | 'facility'
  | 'event'
  | 'area'
  | 'country'
  | 'platform'
  | 'aircraft'
  | 'satellite'
  | 'sensor'
  | 'unknown';

export interface OntologyObject {
  id: string;
  type: ObjectType;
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

export interface ObjectLinkRow {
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

export interface VesselUpsertInput {
  mmsi: string;
  name?: string;
  lat: number;
  lng: number;
  sog?: number | null;
  cog?: number | null;
  heading?: number | null;
  navStatus?: number | null;
  shipType?: number | null;
  callSign?: string;
  imo?: string;
  destination?: string;
  draught?: number | null;
  updatedAt?: string;
}

/** Persist observation cadence for timeline/track replay (W8). */
const OBS_MIN_INTERVAL_MS = 60 * 1000;
const lastObsAt = new Map<string, number>();

function mapObject(row: any): OntologyObject {
  return {
    id: row.id,
    type: row.type,
    name: row.name || '',
    status: row.status,
    props: row.props || {},
    lat: row.lat != null ? Number(row.lat) : null,
    lng: row.lng != null ? Number(row.lng) : null,
    firstSeen: row.first_seen,
    lastSeen: row.last_seen,
    aliases: row.aliases || undefined,
  };
}

function mapObservation(row: any): ObservationRow {
  return {
    id: row.id,
    objectId: row.object_id,
    source: row.source,
    externalId: row.external_id,
    observedAt: row.observed_at,
    ingestedAt: row.ingested_at,
    lat: row.lat != null ? Number(row.lat) : null,
    lng: row.lng != null ? Number(row.lng) : null,
    payload: row.payload || {},
  };
}

function mapLink(row: any): ObjectLinkRow {
  return {
    id: row.id,
    relType: row.rel_type,
    confidence: row.confidence != null ? Number(row.confidence) : 1,
    validFrom: row.valid_from ?? null,
    validTo: row.valid_to ?? null,
    props: row.props || {},
    srcId: row.src_id,
    dstId: row.dst_id,
    srcName: row.src_name || '',
    srcType: row.src_type || 'unknown',
    dstName: row.dst_name || '',
    dstType: row.dst_type || 'unknown',
  };
}

/** Normalize AIS destination strings for place aliases. */
export function normalizeDestination(raw: string | null | undefined): string | null {
  const s = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (s.length < 2) return null;
  if (/^(UNKNOWN|NULL|N\/A|NONE|0|-|NOT AVAILABLE)$/i.test(s)) return null;
  return s.slice(0, 120);
}

/** Upsert a destination place (facility) keyed by destination alias. */
export async function ensureDestinationPlace(destination: string): Promise<string | null> {
  const dest = normalizeDestination(destination);
  if (!dest) return null;

  const aliasRes = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'destination' AND value = $1`,
    [dest]
  );
  if (aliasRes.rows[0]) return aliasRes.rows[0].object_id as string;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ins = await client.query(
      `INSERT INTO objects (type, name, status, props)
       VALUES ('facility', $1, 'active', $2::jsonb)
       RETURNING id`,
      [dest, JSON.stringify({ kind: 'destination', destination: dest, source: 'aisstream' })]
    );
    const id = ins.rows[0].id as string;
    await client.query(
      `INSERT INTO object_aliases (object_id, scheme, value)
       VALUES ($1, 'destination', $2)
       ON CONFLICT (scheme, value) DO NOTHING`,
      [id, dest]
    );
    // Race: another writer may have created the alias; resolve winner.
    const again = await client.query(
      `SELECT object_id FROM object_aliases WHERE scheme = 'destination' AND value = $1`,
      [dest]
    );
    const resolved = (again.rows[0]?.object_id as string) || id;
    if (resolved !== id) {
      await client.query(`DELETE FROM objects WHERE id = $1`, [id]);
    }
    await client.query('COMMIT');
    return resolved;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Insert active link if missing. */
export async function upsertObjectLink(
  srcId: string,
  dstId: string,
  relType: string,
  opts: { confidence?: number; props?: Record<string, any> } = {}
): Promise<boolean> {
  if (!srcId || !dstId || srcId === dstId || !relType) return false;
  const res = await pool.query(
    `INSERT INTO object_links (src_id, dst_id, rel_type, confidence, props)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (src_id, dst_id, rel_type) WHERE valid_to IS NULL DO NOTHING
     RETURNING id`,
    [srcId, dstId, relType, opts.confidence ?? 0.8, JSON.stringify(opts.props || {})]
  );
  return Boolean(res.rows[0]);
}

/** Link vessel → destination place when destination is present. */
export async function linkVesselBoundFor(
  vesselId: string,
  destination: string | null | undefined
): Promise<void> {
  const placeId = await ensureDestinationPlace(String(destination || ''));
  if (!placeId) return;
  await upsertObjectLink(vesselId, placeId, 'bound_for', {
    confidence: 0.7,
    props: { source: 'aisstream' },
  });
}

export interface PortUpsertInput {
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
}

/** Upsert an ops area as ontology area keyed by alias scheme `area`. */
export async function ensureAreaObject(input: {
  id: string;
  name?: string;
  type?: string;
}): Promise<string | null> {
  const areaId = String(input.id || '').trim();
  if (!areaId) return null;
  const name = (input.name || '').trim() || `Area ${areaId}`;
  const props = {
    kind: 'ops_area',
    areaId,
    areaType: input.type || null,
    source: 'areas',
  };

  const aliasRes = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'area' AND value = $1`,
    [areaId]
  );
  if (aliasRes.rows[0]) {
    const objectId = aliasRes.rows[0].object_id as string;
    await pool.query(
      `UPDATE objects
       SET name = $2, props = props || $3::jsonb,
           last_seen = NOW(), updated_at = NOW(), status = 'active'
       WHERE id = $1`,
      [objectId, name, JSON.stringify(props)]
    );
    return objectId;
  }

  const ins = await pool.query(
    `INSERT INTO objects (type, name, status, props)
     VALUES ('area', $1, 'active', $2::jsonb)
     RETURNING id`,
    [name, JSON.stringify(props)]
  );
  const id = ins.rows[0].id as string;
  await pool.query(
    `INSERT INTO object_aliases (object_id, scheme, value)
     VALUES ($1, 'area', $2)
     ON CONFLICT (scheme, value) DO NOTHING`,
    [id, areaId]
  );
  const again = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'area' AND value = $1`,
    [areaId]
  );
  return (again.rows[0]?.object_id as string) || id;
}

/** Upsert a port as ontology facility keyed by alias scheme `port`. */
export async function ensurePortFacility(input: PortUpsertInput): Promise<string | null> {
  const portId = String(input.id || '').trim();
  if (!portId) return null;
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return null;

  const name = (input.name || '').trim() || `Port ${portId}`;
  const props = {
    kind: 'port',
    portId,
    country: input.country || null,
    size: input.size || null,
    sizeName: input.sizeName || null,
    type: input.type || null,
    typeName: input.typeName || null,
    depth: input.depth || null,
    maxVessel: input.maxVessel || null,
    shelter: input.shelter || null,
    fuel: input.fuel ?? null,
    drydock: input.drydock ?? null,
    repair: input.repair || null,
    source: 'ports.json',
  };

  const aliasRes = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'port' AND value = $1`,
    [portId]
  );

  if (aliasRes.rows[0]) {
    const objectId = aliasRes.rows[0].object_id as string;
    await pool.query(
      `UPDATE objects
       SET name = $2,
           props = props || $3::jsonb,
           geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
           last_seen = NOW(),
           updated_at = NOW(),
           status = 'active'
       WHERE id = $1`,
      [objectId, name, JSON.stringify(props), input.lng, input.lat]
    );
    await seedFacilityVicinity(objectId);
    return objectId;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ins = await client.query(
      `INSERT INTO objects (type, name, status, props, geom)
       VALUES ('facility', $1, 'active', $2::jsonb,
               ST_SetSRID(ST_MakePoint($3, $4), 4326))
       RETURNING id`,
      [name, JSON.stringify(props), input.lng, input.lat]
    );
    const id = ins.rows[0].id as string;
    await client.query(
      `INSERT INTO object_aliases (object_id, scheme, value)
       VALUES ($1, 'port', $2)
       ON CONFLICT (scheme, value) DO NOTHING`,
      [id, portId]
    );
    const again = await client.query(
      `SELECT object_id FROM object_aliases WHERE scheme = 'port' AND value = $1`,
      [portId]
    );
    const resolved = (again.rows[0]?.object_id as string) || id;
    if (resolved !== id) {
      await client.query(`DELETE FROM objects WHERE id = $1`, [id]);
      await client.query(
        `UPDATE objects
         SET name = $2, props = props || $3::jsonb,
             geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
             last_seen = NOW(), updated_at = NOW(), status = 'active'
         WHERE id = $1`,
        [resolved, name, JSON.stringify(props), input.lng, input.lat]
      );
    }
    await client.query('COMMIT');
    await seedFacilityVicinity(resolved);
    return resolved;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export interface MilitaryBaseUpsertInput {
  id?: string;
  name?: string;
  lat: number;
  lng: number;
  country?: string;
  branch?: string;
  operator?: string;
  facilityType?: string;
  source?: string;
}

/** Deterministic military-base alias — must match frontend `militaryBaseAliasKey`. */
export function militaryBaseAliasKey(input: {
  name?: string;
  lat: number;
  lng: number;
}): string {
  const name = String(input.name || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  return `${name}|${Number(input.lat).toFixed(4)}|${Number(input.lng).toFixed(4)}`.slice(
    0,
    120
  );
}

/** Upsert military base as ontology facility. */
export async function ensureMilitaryBase(
  input: MilitaryBaseUpsertInput
): Promise<string | null> {
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return null;
  const alias =
    String(input.id || '').trim() ||
    militaryBaseAliasKey({
      name: input.name,
      lat: input.lat,
      lng: input.lng,
    });
  if (!alias) return null;

  const name = (input.name || '').trim() || `Base ${alias.slice(0, 24)}`;
  const props = {
    kind: 'military_base',
    milbaseKey: alias,
    country: input.country || null,
    branch: input.branch || null,
    operator: input.operator || null,
    facilityType: input.facilityType || null,
    source: input.source || 'military-bases',
  };

  const aliasRes = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'milbase' AND value = $1`,
    [alias]
  );

  if (aliasRes.rows[0]) {
    const objectId = aliasRes.rows[0].object_id as string;
    await pool.query(
      `UPDATE objects
       SET name = $2,
           props = props || $3::jsonb,
           geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
           last_seen = NOW(),
           updated_at = NOW(),
           status = 'active'
       WHERE id = $1`,
      [objectId, name, JSON.stringify(props), input.lng, input.lat]
    );
    await seedFacilityVicinity(objectId);
    return objectId;
  }

  const ins = await pool.query(
    `INSERT INTO objects (type, name, status, props, geom)
     VALUES ('facility', $1, 'active', $2::jsonb,
             ST_SetSRID(ST_MakePoint($3, $4), 4326))
     RETURNING id`,
    [name, JSON.stringify(props), input.lng, input.lat]
  );
  const id = ins.rows[0].id as string;
  await pool.query(
    `INSERT INTO object_aliases (object_id, scheme, value)
     VALUES ($1, 'milbase', $2)
     ON CONFLICT (scheme, value) DO NOTHING`,
    [id, alias]
  );
  const again = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'milbase' AND value = $1`,
    [alias]
  );
  const resolved = (again.rows[0]?.object_id as string) || id;
  if (resolved !== id) {
    await pool.query(`DELETE FROM objects WHERE id = $1`, [id]);
    await pool.query(
      `UPDATE objects
       SET name = $2, props = props || $3::jsonb,
           geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
           last_seen = NOW(), updated_at = NOW(), status = 'active'
       WHERE id = $1`,
      [resolved, name, JSON.stringify(props), input.lng, input.lat]
    );
  }
  await seedFacilityVicinity(resolved);
  return resolved;
}

export interface FireUpsertInput {
  /** Stable alias value (or derived server-side). */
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
}

/** Deterministic FIRMS alias — must match frontend `firmsAliasKey`. */
export function firmsAliasKey(input: {
  lat: number;
  lng: number;
  acqDate?: string;
  acqTime?: string;
  satellite?: string;
}): string {
  const lat = Number(input.lat).toFixed(4);
  const lng = Number(input.lng).toFixed(4);
  const date = String(input.acqDate || '').trim();
  const time = String(input.acqTime ?? '').trim().padStart(4, '0');
  const sat = String(input.satellite || 'x').trim() || 'x';
  return `${lat},${lng},${date},${time},${sat}`.slice(0, 120);
}

/** Link fire event → nearby port/facility (detected_near). */
export async function linkFireDetectedNear(
  fireObjectId: string,
  radiusMeters = 10000
): Promise<number> {
  const res = await pool.query(
    `SELECT f.id AS facility_id
     FROM objects fire
     JOIN objects f ON f.type = 'facility' AND f.geom IS NOT NULL AND f.status <> 'archived'
     WHERE fire.id = $1
       AND fire.geom IS NOT NULL
       AND ST_DWithin(
         fire.geom::geography,
         f.geom::geography,
         $2
       )
     LIMIT 20`,
    [fireObjectId, radiusMeters]
  );
  let n = 0;
  for (const row of res.rows) {
    const ok = await upsertObjectLink(fireObjectId, row.facility_id, 'detected_near', {
      confidence: 0.65,
      props: { source: 'firms', radiusMeters },
    });
    if (ok) n += 1;
  }
  return n;
}

export interface NearbyObject extends OntologyObject {
  distanceMeters: number;
}

/**
 * Read-only proximity — geometry-only (GIST index). Avoid geography casts on
 * every AIS row; they freeze the API pool and make the COP feel hung.
 */
export async function findNearbyObjects(opts: {
  objectId?: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  type?: string;
  limit?: number;
}): Promise<NearbyObject[]> {
  // Allow up to 500km — remote terminals (e.g. offshore Angola) need wide vicinity.
  const radius = Math.min(Math.max(opts.radiusMeters ?? 10000, 100), 500_000);
  const limit = Math.min(Math.max(opts.limit ?? 40, 1), 60);
  const typeFilter = opts.type?.trim() || null;
  // Degree radius for indexed ST_DWithin on geometry(Point,4326) ≈ m/111320
  const radiusDeg = Math.min(Math.max(radius / 111_320, 0.002), 4.5);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL statement_timeout = '2500ms'`);

    let res;
    if (opts.objectId) {
      res = await client.query(
        `SELECT peer.id, peer.type, peer.name, peer.status, peer.props,
                peer.first_seen, peer.last_seen,
                ST_Y(peer.geom::geometry) AS lat, ST_X(peer.geom::geometry) AS lng,
                ST_DistanceSphere(self.geom, peer.geom) AS distance_m
         FROM objects self
         JOIN objects peer
           ON peer.id <> self.id
          AND peer.geom IS NOT NULL
          AND peer.status NOT IN ('archived', 'merged')
          AND ($3::text IS NULL OR peer.type = $3)
          AND peer.geom && ST_Expand(self.geom, $2)
          AND ST_DWithin(self.geom, peer.geom, $2)
         WHERE self.id = $1
           AND self.geom IS NOT NULL
           AND self.status NOT IN ('archived', 'merged')
         ORDER BY peer.geom <-> self.geom
         LIMIT $4`,
        [opts.objectId, radiusDeg, typeFilter, limit]
      );
    } else if (
      opts.lat != null &&
      opts.lng != null &&
      Number.isFinite(opts.lat) &&
      Number.isFinite(opts.lng)
    ) {
      res = await client.query(
        `WITH origin AS (
           SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326) AS geom
         )
         SELECT o.id, o.type, o.name, o.status, o.props,
                o.first_seen, o.last_seen,
                ST_Y(o.geom::geometry) AS lat, ST_X(o.geom::geometry) AS lng,
                ST_DistanceSphere(origin.geom, o.geom) AS distance_m
         FROM origin, objects o
         WHERE o.geom IS NOT NULL
           AND o.status NOT IN ('archived', 'merged')
           AND ($4::text IS NULL OR o.type = $4)
           AND o.geom && ST_Expand(origin.geom, $3)
           AND ST_DWithin(origin.geom, o.geom, $3)
         ORDER BY o.geom <-> origin.geom
         LIMIT $5`,
        [opts.lng, opts.lat, radiusDeg, typeFilter, limit]
      );
    } else {
      throw new Error('objectId or lat/lng required');
    }

    await client.query('COMMIT');
    // Keep true meter radius: ST_DWithin used degrees; filter approximate leftovers.
    return res.rows
      .map((row: any) => ({
        ...mapObject(row),
        distanceMeters: Math.round(Number(row.distance_m) || 0),
      }))
      .filter((r: { distanceMeters: number }) => r.distanceMeters <= radius)
      .slice(0, limit);
  } catch (err: any) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore
    }
    if (err?.code === '57014' || /statement timeout/i.test(String(err?.message || ''))) {
      throw new Error('Proximity query timed out — try a smaller radius or filter by type');
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Seed vicinity graph edges for an object (Gotham-style "what's nearby").
 * - peer event → self as `detected_near`
 * - self → vessel/facility as `near` (or custom relType)
 */
export async function linkNearbyObjects(
  objectId: string,
  opts: {
    radiusMeters?: number;
    peerTypes?: string[];
    relType?: string;
    limit?: number;
    source?: string;
  } = {}
): Promise<number> {
  if (!objectId) return 0;
  const radius = opts.radiusMeters ?? 50000;
  const peerTypes = opts.peerTypes?.length
    ? opts.peerTypes
    : ['vessel', 'facility', 'event'];
  const relType = opts.relType || 'near';
  const limit = Math.min(Math.max(opts.limit ?? 25, 1), 80);
  const source = opts.source || 'geo';

  const res = await pool.query(
    `SELECT peer.id AS peer_id, peer.type AS peer_type
     FROM objects self
     JOIN objects peer
       ON peer.id <> self.id
      AND peer.geom IS NOT NULL
      AND peer.status <> 'archived'
      AND peer.type = ANY($3::text[])
     WHERE self.id = $1
       AND self.geom IS NOT NULL
       AND ST_DWithin(self.geom::geography, peer.geom::geography, $2)
     ORDER BY ST_Distance(self.geom::geography, peer.geom::geography)
     LIMIT $4`,
    [objectId, radius, peerTypes, limit]
  );

  let n = 0;
  for (const row of res.rows) {
    const peerType = String(row.peer_type || '');
    const peerId = row.peer_id as string;
    const isEvent = peerType === 'event';
    const src = isEvent ? peerId : objectId;
    const dst = isEvent ? objectId : peerId;
    const rt = isEvent ? 'detected_near' : relType;
    const ok = await upsertObjectLink(src, dst, rt, {
      confidence: isEvent ? 0.65 : 0.6,
      props: { source, radiusMeters: radius },
    });
    if (ok) n += 1;
  }
  return n;
}

/** Ports / bases: vessels + fires in vicinity, plus nearby facilities. */
export async function seedFacilityVicinity(objectId: string): Promise<number> {
  // Offshore / sparse regions often have no peers within 25–50km; use wider rings.
  const a = await linkNearbyObjects(objectId, {
    radiusMeters: 150000,
    peerTypes: ['vessel', 'event', 'platform', 'aircraft'],
    relType: 'near',
    limit: 40,
    source: 'facility_vicinity',
  });
  const b = await linkNearbyObjects(objectId, {
    radiusMeters: 350000,
    peerTypes: ['facility'],
    relType: 'near',
    limit: 20,
    source: 'facility_vicinity',
  });
  return a + b;
}

/**
 * Dense Gotham-style vicinity edges for any object type.
 * Reuses located_in / near / detected_near writers; safe to call repeatedly (upsert).
 */
export async function seedObjectVicinity(
  objectId: string
): Promise<{ created: number; type: string }> {
  const id = String(objectId || '').trim();
  if (!id) return { created: 0, type: '' };

  const obj = await getObjectById(id);
  if (!obj) return { created: 0, type: '' };
  if (obj.status === 'archived' || obj.status === 'merged') {
    return { created: 0, type: obj.type };
  }

  let created = 0;
  const type = obj.type;

  try {
    if (type === 'facility') {
      created += await seedFacilityVicinity(id);
    } else if (type === 'event') {
      created += await linkFireDetectedNear(id, 10000);
      created += await linkNearbyObjects(id, {
        radiusMeters: 25000,
        peerTypes: ['facility', 'vessel'],
        relType: 'near',
        limit: 20,
        source: 'event_vicinity',
      });
    } else if (type === 'vessel' || type === 'platform' || type === 'aircraft' || type === 'satellite') {
      created += await linkNearbyObjects(id, {
        radiusMeters: 30000,
        peerTypes: ['facility'],
        relType: 'near',
        limit: 15,
        source: 'vessel_vicinity',
      });
      if (obj.lng != null && obj.lat != null) {
        created += await linkVesselLocatedIn(id, obj.lng, obj.lat);
      }
    } else if (type === 'area') {
      created += await linkNearbyObjects(id, {
        radiusMeters: 50000,
        peerTypes: ['vessel', 'facility', 'event'],
        relType: 'near',
        limit: 40,
        source: 'area_vicinity',
      });
    } else {
      created += await linkNearbyObjects(id, {
        radiusMeters: 25000,
        peerTypes: ['vessel', 'facility', 'event'],
        relType: 'near',
        limit: 20,
        source: 'object_vicinity',
      });
    }
  } catch (err: any) {
    console.warn('[ontology] seedObjectVicinity failed', id, err?.message);
  }

  return { created, type };
}

/** Batch densify (box-select / explorer). Caps work to keep API snappy. */
export async function seedObjectVicinityBatch(
  ids: string[],
  limit = 20
): Promise<{ totalCreated: number; results: { id: string; created: number; type: string }[] }> {
  const unique = [...new Set(ids.map((x) => String(x || '').trim()).filter(Boolean))].slice(
    0,
    Math.min(Math.max(limit, 1), 40)
  );
  const results: { id: string; created: number; type: string }[] = [];
  let totalCreated = 0;
  for (const id of unique) {
    const r = await seedObjectVicinity(id);
    totalCreated += r.created;
    results.push({ id, created: r.created, type: r.type });
  }
  return { totalCreated, results };
}

/** Upsert FIRMS fire as ontology event + nearby facility links. */
export async function ensureFireEvent(input: FireUpsertInput): Promise<string | null> {
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return null;
  const alias =
    String(input.id || '').trim() ||
    firmsAliasKey({
      lat: input.lat,
      lng: input.lng,
      acqDate: input.acqDate,
      acqTime: input.acqTime,
      satellite: input.satellite,
    });
  if (!alias) return null;

  const frp = input.frp != null && Number.isFinite(Number(input.frp)) ? Number(input.frp) : null;
  const name = frp != null ? `Fire FRP ${frp.toFixed(1)}` : `Fire ${alias.slice(0, 24)}`;
  const props = {
    kind: 'firms_fire',
    firmsKey: alias,
    acqDate: input.acqDate || null,
    acqTime: input.acqTime || null,
    satellite: input.satellite || null,
    instrument: input.instrument || null,
    brightness: input.brightness ?? null,
    confidence: input.confidence || null,
    frp,
    daynight: input.daynight || null,
    version: input.version || null,
    source: 'firms',
  };

  const aliasRes = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'firms' AND value = $1`,
    [alias]
  );

  let objectId: string;
  if (aliasRes.rows[0]) {
    objectId = aliasRes.rows[0].object_id as string;
    await pool.query(
      `UPDATE objects
       SET name = $2,
           props = props || $3::jsonb,
           geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
           last_seen = NOW(),
           updated_at = NOW(),
           status = 'active'
       WHERE id = $1`,
      [objectId, name, JSON.stringify(props), input.lng, input.lat]
    );
  } else {
    const ins = await pool.query(
      `INSERT INTO objects (type, name, status, props, geom)
       VALUES ('event', $1, 'active', $2::jsonb,
               ST_SetSRID(ST_MakePoint($3, $4), 4326))
       RETURNING id`,
      [name, JSON.stringify(props), input.lng, input.lat]
    );
    objectId = ins.rows[0].id as string;
    await pool.query(
      `INSERT INTO object_aliases (object_id, scheme, value)
       VALUES ($1, 'firms', $2)
       ON CONFLICT (scheme, value) DO NOTHING`,
      [objectId, alias]
    );
    const again = await pool.query(
      `SELECT object_id FROM object_aliases WHERE scheme = 'firms' AND value = $1`,
      [alias]
    );
    if (again.rows[0]?.object_id && again.rows[0].object_id !== objectId) {
      await pool.query(`DELETE FROM objects WHERE id = $1`, [objectId]);
      objectId = again.rows[0].object_id;
      await pool.query(
        `UPDATE objects
         SET name = $2, props = props || $3::jsonb,
             geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
             last_seen = NOW(), updated_at = NOW(), status = 'active'
         WHERE id = $1`,
        [objectId, name, JSON.stringify(props), input.lng, input.lat]
      );
    }
  }

  // Observation breadcrumb (skip if same firms key already stored).
  try {
    const acqIso = input.acqDate
      ? `${input.acqDate}T${String(input.acqTime || '0000').padStart(4, '0').slice(0, 2)}:${String(input.acqTime || '0000').padStart(4, '0').slice(2, 4)}:00Z`
      : null;
    await pool.query(
      `INSERT INTO observations (object_id, source, external_id, observed_at, geom, payload)
       SELECT $1, 'firms', $2, COALESCE($3::timestamptz, NOW()),
              ST_SetSRID(ST_MakePoint($4, $5), 4326), $6::jsonb
       WHERE NOT EXISTS (
         SELECT 1 FROM observations
         WHERE object_id = $1 AND source = 'firms' AND external_id = $2
       )`,
      [objectId, alias, acqIso, input.lng, input.lat, JSON.stringify(props)]
    );
  } catch (err: any) {
    console.warn('[ontology] fire observation skipped', err?.message);
  }

  try {
    await linkFireDetectedNear(objectId, 10000);
  } catch (err: any) {
    console.warn('[ontology] detected_near failed', err?.message);
  }

  return objectId;
}

const LOCATED_IN_MIN_MS = 5 * 60 * 1000;
const lastLocatedInAt = new Map<string, number>();
const NEAR_FACILITY_MIN_MS = 20 * 60 * 1000;
const lastNearFacilityAt = new Map<string, number>();

/** Vessel → ops area membership (located_in). */
export async function linkVesselLocatedIn(
  vesselId: string,
  lng: number,
  lat: number,
  source = 'aisstream'
): Promise<number> {
  const now = Date.now();
  const prev = lastLocatedInAt.get(vesselId) || 0;
  if (now - prev < LOCATED_IN_MIN_MS) return 0;
  lastLocatedInAt.set(vesselId, now);

  const { findPointInAreas } = await import('../areas/areas.service');
  const areas = await findPointInAreas(lng, lat);
  const currentIds: string[] = [];

  for (const a of areas) {
    const areaObjId = await ensureAreaObject({
      id: String(a.id),
      name: a.name,
      type: a.type,
    });
    if (!areaObjId) continue;
    currentIds.push(areaObjId);
    await upsertObjectLink(vesselId, areaObjId, 'located_in', {
      confidence: 0.9,
      props: { source },
    });
  }

  // Close stale memberships when vessel leaves.
  if (currentIds.length) {
    await pool.query(
      `UPDATE object_links
       SET valid_to = NOW()
       WHERE src_id = $1
         AND rel_type = 'located_in'
         AND valid_to IS NULL
         AND NOT (dst_id = ANY($2::uuid[]))`,
      [vesselId, currentIds]
    );
  } else {
    await pool.query(
      `UPDATE object_links
       SET valid_to = NOW()
       WHERE src_id = $1
         AND rel_type = 'located_in'
         AND valid_to IS NULL`,
      [vesselId]
    );
  }

  return currentIds.length;
}

/** Throttled vessel/aircraft → nearby facilities as `near`. */
export async function linkPlatformNearFacilities(
  objectId: string,
  opts?: { radiusMeters?: number; limit?: number; source?: string }
): Promise<number> {
  if (!objectId) return 0;
  const now = Date.now();
  const prev = lastNearFacilityAt.get(objectId) || 0;
  if (now - prev < NEAR_FACILITY_MIN_MS) return 0;
  lastNearFacilityAt.set(objectId, now);
  return linkNearbyObjects(objectId, {
    radiusMeters: opts?.radiusMeters ?? 30000,
    peerTypes: ['facility'],
    relType: 'near',
    limit: opts?.limit ?? 5,
    source: opts?.source || 'platform_near',
  });
}

/** Alert as ontology event for related_alert edges. */
export async function ensureAlertEvent(input: {
  id: string;
  title?: string;
  description?: string;
  severity?: number;
}): Promise<string | null> {
  const alertId = String(input.id || '').trim();
  if (!alertId) return null;
  const name = (input.title || '').trim() || `Alert ${alertId.slice(0, 8)}`;
  const props = {
    kind: 'alert',
    alertId,
    severity: input.severity ?? null,
    description: input.description || null,
    source: 'alerts',
  };

  const aliasRes = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'alert' AND value = $1`,
    [alertId]
  );
  if (aliasRes.rows[0]) {
    const objectId = aliasRes.rows[0].object_id as string;
    await pool.query(
      `UPDATE objects
       SET name = $2, props = props || $3::jsonb,
           last_seen = NOW(), updated_at = NOW(), status = 'active'
       WHERE id = $1`,
      [objectId, name, JSON.stringify(props)]
    );
    return objectId;
  }

  const ins = await pool.query(
    `INSERT INTO objects (type, name, status, props)
     VALUES ('event', $1, 'active', $2::jsonb)
     RETURNING id`,
    [name, JSON.stringify(props)]
  );
  const id = ins.rows[0].id as string;
  await pool.query(
    `INSERT INTO object_aliases (object_id, scheme, value)
     VALUES ($1, 'alert', $2)
     ON CONFLICT (scheme, value) DO NOTHING`,
    [id, alertId]
  );
  const again = await pool.query(
    `SELECT object_id FROM object_aliases WHERE scheme = 'alert' AND value = $1`,
    [alertId]
  );
  return (again.rows[0]?.object_id as string) || id;
}

/** Backfill bound_for links for vessels that already have destination props. */
export async function backfillBoundForLinks(limit = 300): Promise<number> {
  const res = await pool.query(
    `SELECT id, props->>'destination' AS dest
     FROM objects
     WHERE type = 'vessel'
       AND COALESCE(props->>'destination', '') <> ''
     ORDER BY last_seen DESC
     LIMIT $1`,
    [Math.min(Math.max(limit, 1), 1000)]
  );
  let n = 0;
  for (const row of res.rows) {
    try {
      const before = await pool.query(
        `SELECT 1 FROM object_links
         WHERE src_id = $1 AND rel_type = 'bound_for' AND valid_to IS NULL
         LIMIT 1`,
        [row.id]
      );
      if (before.rows[0]) continue;
      await linkVesselBoundFor(row.id, row.dest);
      n += 1;
    } catch (err: any) {
      console.warn('[ontology] bound_for backfill failed', row.id, err?.message);
    }
  }
  return n;
}

/** Upsert vessel object by MMSI alias + optional observation (throttled). */
export async function upsertVesselFromAis(
  input: VesselUpsertInput
): Promise<string | null> {
  const mmsi = String(input.mmsi || '').trim();
  if (!mmsi) return null;
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return null;

  const name = (input.name || '').trim() || `MMSI ${mmsi}`;
  const observedAt = input.updatedAt ? new Date(input.updatedAt) : new Date();
  const props = {
    mmsi,
    imo: input.imo || null,
    callSign: input.callSign || null,
    destination: input.destination || null,
    sog: input.sog ?? null,
    cog: input.cog ?? null,
    heading: input.heading ?? null,
    navStatus: input.navStatus ?? null,
    shipType: input.shipType ?? null,
    draught: input.draught ?? null,
    source: 'aisstream',
  };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const aliasRes = await client.query(
      `SELECT object_id FROM object_aliases WHERE scheme = 'mmsi' AND value = $1`,
      [mmsi]
    );

    let objectId: string;
    if (aliasRes.rows[0]) {
      objectId = aliasRes.rows[0].object_id;
      await client.query(
        `UPDATE objects
         SET name = CASE WHEN $2 <> '' AND $2 NOT LIKE 'MMSI %' THEN $2 ELSE name END,
             props = props || $3::jsonb,
             geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
             last_seen = $6,
             updated_at = NOW(),
             status = 'active'
         WHERE id = $1`,
        [objectId, name, JSON.stringify(props), input.lng, input.lat, observedAt.toISOString()]
      );
    } else {
      const ins = await client.query(
        `INSERT INTO objects (type, name, status, props, geom, first_seen, last_seen)
         VALUES ('vessel', $1, 'active', $2::jsonb,
                 ST_SetSRID(ST_MakePoint($3, $4), 4326), $5, $5)
         RETURNING id`,
        [name, JSON.stringify(props), input.lng, input.lat, observedAt.toISOString()]
      );
      objectId = ins.rows[0].id;
      await client.query(
        `INSERT INTO object_aliases (object_id, scheme, value)
         VALUES ($1, 'mmsi', $2)
         ON CONFLICT (scheme, value) DO NOTHING`,
        [objectId, mmsi]
      );
      if (input.imo && String(input.imo).trim()) {
        await client.query(
          `INSERT INTO object_aliases (object_id, scheme, value)
           VALUES ($1, 'imo', $2)
           ON CONFLICT (scheme, value) DO NOTHING`,
          [objectId, String(input.imo).trim()]
        );
      }
    }

    const now = Date.now();
    const prev = lastObsAt.get(mmsi) || 0;
    if (now - prev >= OBS_MIN_INTERVAL_MS) {
      await client.query(
        `INSERT INTO observations (object_id, source, external_id, observed_at, geom, payload)
         VALUES ($1, 'aisstream', $2, $3,
                 ST_SetSRID(ST_MakePoint($4, $5), 4326), $6::jsonb)`,
        [
          objectId,
          mmsi,
          observedAt.toISOString(),
          input.lng,
          input.lat,
          JSON.stringify(props),
        ]
      );
      lastObsAt.set(mmsi, now);
    }

    await client.query('COMMIT');

    // Outside vessel txn: destination + area membership (best-effort).
    if (input.destination) {
      try {
        await linkVesselBoundFor(objectId, input.destination);
      } catch (err: any) {
        console.warn('[ontology] bound_for link failed', mmsi, err?.message);
      }
    }
    try {
      await linkVesselLocatedIn(objectId, input.lng, input.lat);
    } catch (err: any) {
      console.warn('[ontology] located_in link failed', mmsi, err?.message);
    }
    try {
      await linkPlatformNearFacilities(objectId, { source: 'ais_near' });
    } catch (err: any) {
      console.warn('[ontology] near facilities failed', mmsi, err?.message);
    }

    // Geo alert engine (enter/leave/dwell/proximity) — best-effort, throttled inside.
    try {
      const { evaluateObjectGeo } = await import('../alerts/alert-engine.service');
      await evaluateObjectGeo({
        objectId,
        name,
        type: 'vessel',
        lon: input.lng,
        lat: input.lat,
        timestamp: observedAt.toISOString(),
      });
    } catch (err: any) {
      console.warn('[ontology] geo alert eval failed', mmsi, err?.message);
    }

    return objectId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Batch upsert; returns count persisted. Caps work per call. */
export async function upsertVesselBatch(
  vessels: VesselUpsertInput[],
  limit = 150
): Promise<number> {
  let n = 0;
  const slice = vessels.slice(0, limit);
  for (const v of slice) {
    try {
      const id = await upsertVesselFromAis(v);
      if (id) n += 1;
    } catch (err: any) {
      // Table may not exist yet during first boot — log once-ish.
      if (String(err?.message || '').includes('object_aliases')) {
        console.warn('[ontology] tables missing? run migration 008');
        return n;
      }
      console.warn('[ontology] vessel upsert failed', v.mmsi, err?.message);
    }
  }
  return n;
}

export interface AircraftUpsertInput {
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
}

/** Upsert aircraft / ADS-B by ICAO24 alias + observation (throttled). */
export async function ensureAircraftFromOpensky(
  input: AircraftUpsertInput,
  opts?: { writeObservation?: boolean }
): Promise<string | null> {
  const icao24 = String(input.icao24 || '').trim().toLowerCase();
  if (!icao24) return null;
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return null;

  const callsign = String(input.callsign || '').trim();
  const name = callsign || `ICAO ${icao24.toUpperCase()}`;
  const observedAt = input.updatedAt ? new Date(input.updatedAt) : new Date();
  const props = {
    icao24,
    callsign: callsign || null,
    originCountry: input.originCountry || null,
    baroAltitudeM: input.baroAltitudeM ?? null,
    geoAltitudeM: input.geoAltitudeM ?? null,
    onGround: Boolean(input.onGround),
    velocityMs: input.velocityMs ?? null,
    trueTrack: input.trueTrack ?? null,
    verticalRateMs: input.verticalRateMs ?? null,
    squawk: input.squawk || null,
    source: 'opensky',
  };

  const obsKey = `icao24:${icao24}`;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const aliasRes = await client.query(
      `SELECT object_id FROM object_aliases WHERE scheme = 'icao24' AND value = $1`,
      [icao24]
    );

    let objectId: string;
    if (aliasRes.rows[0]) {
      objectId = aliasRes.rows[0].object_id;
      await client.query(
        `UPDATE objects
         SET type = 'aircraft',
             name = CASE
               WHEN $2 <> '' AND $2 NOT LIKE 'ICAO %' THEN $2
               ELSE name
             END,
             props = props || $3::jsonb,
             geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
             last_seen = $6,
             updated_at = NOW(),
             status = 'active'
         WHERE id = $1`,
        [objectId, name, JSON.stringify(props), input.lng, input.lat, observedAt.toISOString()]
      );
    } else {
      const ins = await client.query(
        `INSERT INTO objects (type, name, status, props, geom, first_seen, last_seen)
         VALUES ('aircraft', $1, 'active', $2::jsonb,
                 ST_SetSRID(ST_MakePoint($3, $4), 4326), $5, $5)
         RETURNING id`,
        [name, JSON.stringify(props), input.lng, input.lat, observedAt.toISOString()]
      );
      objectId = ins.rows[0].id;
      await client.query(
        `INSERT INTO object_aliases (object_id, scheme, value)
         VALUES ($1, 'icao24', $2)
         ON CONFLICT (scheme, value) DO NOTHING`,
        [objectId, icao24]
      );
    }

    const now = Date.now();
    const prev = lastObsAt.get(obsKey) || 0;
    const writeObs = opts?.writeObservation !== false;
    if (writeObs && now - prev >= OBS_MIN_INTERVAL_MS) {
      await client.query(
        `INSERT INTO observations (object_id, source, external_id, observed_at, geom, payload)
         VALUES ($1, 'opensky', $2, $3,
                 ST_SetSRID(ST_MakePoint($4, $5), 4326), $6::jsonb)`,
        [
          objectId,
          icao24,
          observedAt.toISOString(),
          input.lng,
          input.lat,
          JSON.stringify(props),
        ]
      );
      lastObsAt.set(obsKey, now);
    }

    await client.query('COMMIT');

    try {
      await linkVesselLocatedIn(objectId, input.lng, input.lat, 'opensky');
    } catch (err: any) {
      console.warn('[ontology] aircraft located_in failed', icao24, err?.message);
    }
    try {
      await linkPlatformNearFacilities(objectId, {
        source: 'opensky_near',
        radiusMeters: 50000,
      });
    } catch (err: any) {
      console.warn('[ontology] aircraft near facilities failed', icao24, err?.message);
    }

    return objectId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Batch upsert OpenSky aircraft (same role as upsertVesselBatch for AIS). */
export async function upsertAircraftBatch(
  aircraft: AircraftUpsertInput[],
  limit = 150,
  opts?: { writeObservation?: boolean }
): Promise<number> {
  let n = 0;
  const slice = aircraft.slice(0, Math.min(Math.max(limit, 1), 500));
  const writeObservation = opts?.writeObservation === true;
  for (const a of slice) {
    try {
      const id = await ensureAircraftFromOpensky(a, { writeObservation });
      if (id) n += 1;
    } catch (err: any) {
      if (String(err?.message || '').includes('object_aliases')) {
        console.warn('[ontology] tables missing? run migration 008');
        return n;
      }
      console.warn('[ontology] aircraft upsert failed', a.icao24, err?.message);
    }
  }
  return n;
}

export interface SatelliteUpsertInput {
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
}

/** Upsert CelesTrak satellite by NORAD alias (optional observation). */
export async function ensureSatelliteFromCelestrak(
  input: SatelliteUpsertInput,
  opts?: { writeObservation?: boolean }
): Promise<string | null> {
  const norad = String(input.noradId ?? '').trim();
  if (!norad) return null;
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return null;

  const name = String(input.name || '').trim() || `NORAD ${norad}`;
  const observedAt = input.updatedAt ? new Date(input.updatedAt) : new Date();
  const props = {
    noradId: norad,
    objectId: input.objectId || null,
    owner: input.owner || null,
    altKm: input.altKm ?? null,
    inclination: input.inclination ?? null,
    meanMotion: input.meanMotion ?? null,
    eccentricity: input.eccentricity ?? null,
    periodMin: input.periodMin ?? null,
    apogeeKm: input.apogeeKm ?? null,
    perigeeKm: input.perigeeKm ?? null,
    epoch: input.epoch || null,
    source: 'celestrak',
  };

  const obsKey = `norad:${norad}`;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const aliasRes = await client.query(
      `SELECT object_id FROM object_aliases WHERE scheme = 'norad' AND value = $1`,
      [norad]
    );

    let objectId: string;
    if (aliasRes.rows[0]) {
      objectId = aliasRes.rows[0].object_id;
      await client.query(
        `UPDATE objects
         SET type = 'satellite',
             name = CASE
               WHEN $2 <> '' AND $2 NOT LIKE 'NORAD %' THEN $2
               ELSE name
             END,
             props = props || $3::jsonb,
             geom = ST_SetSRID(ST_MakePoint($4, $5), 4326),
             last_seen = $6,
             updated_at = NOW(),
             status = 'active'
         WHERE id = $1`,
        [objectId, name, JSON.stringify(props), input.lng, input.lat, observedAt.toISOString()]
      );
    } else {
      const ins = await client.query(
        `INSERT INTO objects (type, name, status, props, geom, first_seen, last_seen)
         VALUES ('satellite', $1, 'active', $2::jsonb,
                 ST_SetSRID(ST_MakePoint($3, $4), 4326), $5, $5)
         RETURNING id`,
        [name, JSON.stringify(props), input.lng, input.lat, observedAt.toISOString()]
      );
      objectId = ins.rows[0].id;
      await client.query(
        `INSERT INTO object_aliases (object_id, scheme, value)
         VALUES ($1, 'norad', $2)
         ON CONFLICT (scheme, value) DO NOTHING`,
        [objectId, norad]
      );
    }

    const now = Date.now();
    const prev = lastObsAt.get(obsKey) || 0;
    const writeObs = opts?.writeObservation === true;
    if (writeObs && now - prev >= OBS_MIN_INTERVAL_MS) {
      await client.query(
        `INSERT INTO observations (object_id, source, external_id, observed_at, geom, payload)
         VALUES ($1, 'celestrak', $2, $3,
                 ST_SetSRID(ST_MakePoint($4, $5), 4326), $6::jsonb)`,
        [
          objectId,
          norad,
          observedAt.toISOString(),
          input.lng,
          input.lat,
          JSON.stringify(props),
        ]
      );
      lastObsAt.set(obsKey, now);
    }

    await client.query('COMMIT');
    return objectId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Batch upsert CelesTrak satellites (catalog load / layer on). */
export async function upsertSatelliteBatch(
  satellites: SatelliteUpsertInput[],
  limit = 200,
  opts?: { writeObservation?: boolean }
): Promise<number> {
  let n = 0;
  const slice = satellites.slice(0, Math.min(Math.max(limit, 1), 500));
  const writeObservation = opts?.writeObservation === true;
  for (const s of slice) {
    try {
      const id = await ensureSatelliteFromCelestrak(s, { writeObservation });
      if (id) n += 1;
    } catch (err: any) {
      if (String(err?.message || '').includes('object_aliases')) {
        console.warn('[ontology] tables missing? run migration 008');
        return n;
      }
      console.warn('[ontology] satellite upsert failed', s.noradId, err?.message);
    }
  }
  return n;
}

export async function getObjectById(id: string): Promise<OntologyObject | null> {
  const res = await pool.query(
    `SELECT o.id, o.type, o.name, o.status, o.props, o.first_seen, o.last_seen,
            ST_Y(o.geom::geometry) AS lat, ST_X(o.geom::geometry) AS lng,
            COALESCE(
              (SELECT json_agg(json_build_object('scheme', a.scheme, 'value', a.value))
               FROM object_aliases a WHERE a.object_id = o.id),
              '[]'::json
            ) AS aliases
     FROM objects o
     WHERE o.id = $1`,
    [id]
  );
  if (!res.rows[0]) return null;
  return mapObject(res.rows[0]);
}

export async function getObjectByAlias(
  scheme: string,
  value: string
): Promise<OntologyObject | null> {
  const res = await pool.query(
    `SELECT o.id, o.status, o.props
     FROM object_aliases a
     JOIN objects o ON o.id = a.object_id
     WHERE a.scheme = $1 AND a.value = $2`,
    [scheme, value]
  );
  if (!res.rows[0]) return null;
  const row = res.rows[0];
  if (row.status === 'merged') {
    const into = row.props?.mergedInto;
    if (into) return getObjectById(String(into));
  }
  return getObjectById(row.id);
}

export interface ObjectSearchFacets {
  types: { type: string; count: number }[];
  statuses?: { status: string; count: number }[];
}

export interface ObjectSearchResult {
  items: OntologyObject[];
  facets: ObjectSearchFacets;
}

function buildObjectSearchWhere(opts: {
  q?: string;
  type?: string;
  west?: number;
  south?: number;
  east?: number;
  north?: number;
}): { where: string[]; params: any[] } {
  const params: any[] = [];
  const where: string[] = [`o.status NOT IN ('archived', 'merged')`];

  if (opts.type) {
    params.push(opts.type);
    where.push(`o.type = $${params.length}`);
  }
  if (opts.q && opts.q.trim()) {
    // Avoid o.props::text ILIKE — full JSON scan freezes search under AIS load.
    const q = opts.q.trim();
    params.push(`%${q}%`);
    const p = params.length;
    where.push(
      `(o.name ILIKE $${p}
        OR COALESCE(o.props->>'mmsi','') ILIKE $${p}
        OR COALESCE(o.props->>'imo','') ILIKE $${p}
        OR COALESCE(o.props->>'icao24','') ILIKE $${p}
        OR COALESCE(o.props->>'callsign','') ILIKE $${p}
        OR COALESCE(o.props->>'callSign','') ILIKE $${p}
        OR COALESCE(o.props->>'noradId','') ILIKE $${p}
        OR COALESCE(o.props->>'owner','') ILIKE $${p}
        OR COALESCE(o.props->>'destination','') ILIKE $${p}
        OR EXISTS (
          SELECT 1 FROM object_aliases a
          WHERE a.object_id = o.id AND a.value ILIKE $${p}
        ))`
    );
  }

  const { west, south, east, north } = opts;
  if (
    west != null &&
    south != null &&
    east != null &&
    north != null &&
    [west, south, east, north].every((n) => Number.isFinite(n))
  ) {
    params.push(west, south, east, north);
    const p = params.length;
    where.push(
      `o.geom IS NOT NULL AND ST_Intersects(
         o.geom,
         ST_MakeEnvelope($${p - 3}, $${p - 2}, $${p - 1}, $${p}, 4326)
       )`
    );
  }

  return { where, params };
}

export async function searchObjects(opts: {
  q?: string;
  type?: string;
  limit?: number;
  west?: number;
  south?: number;
  east?: number;
  north?: number;
  /** When set with viewAll=false, restrict to own / case-pinned objects. */
  accessUserId?: string | null;
  viewAll?: boolean;
}): Promise<ObjectSearchResult> {
  const limit = Math.min(Math.max(opts.limit || 50, 1), 500);
  const { where, params } = buildObjectSearchWhere(opts);
  appendObjectVisibility(where, params, {
    userId: opts.accessUserId,
    viewAll: opts.viewAll,
  });

  const listParams = [...params, limit];
  // Facets ignore type filter so histogram stays useful while drilling a type.
  const facetQ = buildObjectSearchWhere({
    q: opts.q,
    west: opts.west,
    south: opts.south,
    east: opts.east,
    north: opts.north,
  });
  appendObjectVisibility(facetQ.where, facetQ.params, {
    userId: opts.accessUserId,
    viewAll: opts.viewAll,
  });
  const [res, facetRes, statusFacetRes] = await Promise.all([
    pool.query(
      `SELECT o.id, o.type, o.name, o.status, o.props, o.first_seen, o.last_seen,
              ST_Y(o.geom::geometry) AS lat, ST_X(o.geom::geometry) AS lng
       FROM objects o
       WHERE ${where.join(' AND ')}
       ORDER BY o.last_seen DESC
       LIMIT $${listParams.length}`,
      listParams
    ),
    pool.query(
      `SELECT o.type, COUNT(*)::int AS count
       FROM objects o
       WHERE ${facetQ.where.join(' AND ')}
       GROUP BY o.type
       ORDER BY count DESC`,
      facetQ.params
    ),
    pool.query(
      `SELECT COALESCE(
                NULLIF(o.props->>'severity', ''),
                NULLIF(o.props->>'level', ''),
                NULLIF(o.status, ''),
                'unknown'
              ) AS status,
              COUNT(*)::int AS count
       FROM objects o
       WHERE ${facetQ.where.join(' AND ')}
       GROUP BY 1
       ORDER BY count DESC
       LIMIT 12`,
      facetQ.params
    ),
  ]);

  return {
    items: res.rows.map(mapObject),
    facets: {
      types: facetRes.rows.map((r: any) => ({
        type: String(r.type || 'unknown'),
        count: Number(r.count) || 0,
      })),
      statuses: statusFacetRes.rows.map((r: any) => ({
        status: String(r.status || 'unknown'),
        count: Number(r.count) || 0,
      })),
    },
  };
}

/** Resolve optional asOf query to ISO timestamptz (defaults to now). */
export function resolveAsOf(asOf?: Date | string | null): string {
  if (asOf == null || asOf === '') return new Date().toISOString();
  const d = asOf instanceof Date ? asOf : new Date(String(asOf));
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export async function listObservations(
  objectId: string,
  limit = 50,
  asOf?: Date | string | null
): Promise<ObservationRow[]> {
  const cap = Math.min(limit, 200);
  if (asOf == null || asOf === '') {
    const res = await pool.query(
      `SELECT id, object_id, source, external_id, observed_at, ingested_at, payload,
              ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng
       FROM observations
       WHERE object_id = $1
       ORDER BY observed_at DESC
       LIMIT $2`,
      [objectId, cap]
    );
    return res.rows.map(mapObservation);
  }
  const at = resolveAsOf(asOf);
  const res = await pool.query(
    `SELECT id, object_id, source, external_id, observed_at, ingested_at, payload,
            ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng
     FROM observations
     WHERE object_id = $1
       AND observed_at <= $2::timestamptz
     ORDER BY observed_at DESC
     LIMIT $3`,
    [objectId, at, cap]
  );
  return res.rows.map(mapObservation);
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

export interface SnapshotPosition {
  objectId: string;
  type: string;
  name: string;
  mmsi: string | null;
  icao24: string | null;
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
  /** Aircraft kinematics (from observation payload / object props). */
  baroAltitudeM: number | null;
  geoAltitudeM: number | null;
  onGround: boolean;
  velocityMs: number | null;
  trueTrack: number | null;
  verticalRateMs: number | null;
  squawk: string;
  originCountry: string;
  props: Record<string, any>;
}

/**
 * Latest observation ≤ asOf per object (time-machine COP snapshot).
 * Defaults to vessels; used when mission clock is scrubbing.
 */
export async function listPositionsAsOf(opts: {
  asOf: Date | string;
  type?: string;
  limit?: number;
  accessUserId?: string | null;
  viewAll?: boolean;
}): Promise<SnapshotPosition[]> {
  const asOf =
    opts.asOf instanceof Date ? opts.asOf.toISOString() : String(opts.asOf);
  const type = opts.type?.trim() || undefined;
  const cap = Math.min(Math.max(opts.limit ?? 800, 1), 2000);
  const params: any[] = [asOf];
  const whereExtra: string[] = [];
  if (type) {
    params.push(type);
    whereExtra.push(`o.type = $${params.length}`);
  }
  appendObjectVisibility(whereExtra, params, {
    userId: opts.accessUserId,
    viewAll: opts.viewAll,
  });
  const visSql = whereExtra.length ? `AND ${whereExtra.join(' AND ')}` : '';
  params.push(cap);
  const limitIdx = params.length;

  const res = await pool.query(
    `SELECT DISTINCT ON (o.id)
        o.id AS object_id,
        o.type,
        o.name,
        o.props,
        oa_mmsi.value AS mmsi,
        oa_icao.value AS icao24,
        ST_Y(obs.geom::geometry) AS lat,
        ST_X(obs.geom::geometry) AS lng,
        obs.observed_at,
        obs.payload
     FROM observations obs
     JOIN objects o ON o.id = obs.object_id
     LEFT JOIN object_aliases oa_mmsi
       ON oa_mmsi.object_id = o.id AND oa_mmsi.scheme = 'mmsi'
     LEFT JOIN object_aliases oa_icao
       ON oa_icao.object_id = o.id AND oa_icao.scheme = 'icao24'
     WHERE obs.geom IS NOT NULL
       AND obs.observed_at <= $1::timestamptz
       AND o.status NOT IN ('archived', 'merged')
       ${visSql}
     ORDER BY o.id, obs.observed_at DESC
     LIMIT $${limitIdx}`,
    params
  );

  return res.rows
    .map((row: any) => {
      const lat = row.lat != null ? Number(row.lat) : NaN;
      const lng = row.lng != null ? Number(row.lng) : NaN;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const props = row.props || {};
      const payload = row.payload || {};
      const mmsi =
        (row.mmsi && String(row.mmsi)) ||
        (props.mmsi != null ? String(props.mmsi) : null);
      const icao24Raw =
        (row.icao24 && String(row.icao24)) ||
        (payload.icao24 != null ? String(payload.icao24) : null) ||
        (props.icao24 != null ? String(props.icao24) : null);
      const icao24 = icao24Raw ? icao24Raw.trim().toLowerCase() : null;
      const numOrNull = (v: unknown) => {
        if (v == null || v === '') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
      };
      return {
        objectId: row.object_id as string,
        type: row.type as string,
        name: (row.name as string) || '',
        mmsi,
        icao24,
        lat,
        lng,
        observedAt: row.observed_at as string,
        sog: payload.sog ?? props.sog ?? null,
        cog: payload.cog ?? props.cog ?? null,
        heading: payload.heading ?? props.heading ?? null,
        navStatus: payload.navStatus ?? props.navStatus ?? null,
        shipType: payload.shipType ?? props.shipType ?? null,
        callSign: String(payload.callSign ?? props.callSign ?? ''),
        imo: String(payload.imo ?? props.imo ?? ''),
        destination: String(payload.destination ?? props.destination ?? ''),
        draught: payload.draught ?? props.draught ?? null,
        baroAltitudeM: numOrNull(payload.baroAltitudeM ?? props.baroAltitudeM),
        geoAltitudeM: numOrNull(payload.geoAltitudeM ?? props.geoAltitudeM),
        onGround: Boolean(payload.onGround ?? props.onGround),
        velocityMs: numOrNull(payload.velocityMs ?? props.velocityMs),
        trueTrack: numOrNull(payload.trueTrack ?? props.trueTrack ?? payload.heading ?? props.heading),
        verticalRateMs: numOrNull(payload.verticalRateMs ?? props.verticalRateMs),
        squawk: String(payload.squawk ?? props.squawk ?? ''),
        originCountry: String(payload.originCountry ?? props.originCountry ?? ''),
        props,
      } as SnapshotPosition;
    })
    .filter(Boolean) as SnapshotPosition[];
}

/** Chronological positioned observations for timeline playback. */
export async function listObservationTrack(
  objectId: string,
  limit = 300,
  asOf?: Date | string | null
): Promise<TrackPoint[]> {
  const cap = Math.min(Math.max(limit, 1), 1000);
  const at = asOf != null && asOf !== '' ? resolveAsOf(asOf) : null;

  const res = at
    ? await pool.query(
        `SELECT id, source, observed_at, payload,
                ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng
         FROM (
           SELECT id, source, observed_at, payload, geom
           FROM observations
           WHERE object_id = $1
             AND geom IS NOT NULL
             AND observed_at <= $2::timestamptz
           ORDER BY observed_at DESC
           LIMIT $3
         ) t
         ORDER BY observed_at ASC`,
        [objectId, at, cap]
      )
    : await pool.query(
        `SELECT id, source, observed_at, payload,
                ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng
         FROM observations
         WHERE object_id = $1
           AND geom IS NOT NULL
         ORDER BY observed_at ASC
         LIMIT $2`,
        [objectId, cap]
      );

  const points: TrackPoint[] = res.rows
    .map((row: any) => {
      const lat = row.lat != null ? Number(row.lat) : NaN;
      const lng = row.lng != null ? Number(row.lng) : NaN;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const payload = row.payload || {};
      return {
        id: row.id as string,
        observedAt: row.observed_at as string,
        lat,
        lng,
        source: row.source || '',
        sog: payload.sog ?? null,
        cog: payload.cog ?? null,
        heading: payload.heading ?? null,
      } as TrackPoint;
    })
    .filter(Boolean) as TrackPoint[];

  // Append current object position as tip if newer / missing (skip future tip when scrubbing).
  const obj = await getObjectById(objectId);
  if (obj?.lat != null && obj?.lng != null) {
    const last = points[points.length - 1];
    const tipTime = obj.lastSeen || new Date().toISOString();
    if (at && new Date(tipTime).getTime() > new Date(at).getTime()) {
      return points;
    }
    const moved =
      !last ||
      Math.abs(last.lat - obj.lat) > 1e-5 ||
      Math.abs(last.lng - obj.lng) > 1e-5 ||
      new Date(tipTime).getTime() > new Date(last.observedAt).getTime() + 1000;
    if (moved) {
      points.push({
        id: `object-tip:${objectId}`,
        observedAt: tipTime,
        lat: obj.lat,
        lng: obj.lng,
        source: 'object',
        sog: obj.props?.sog ?? null,
        cog: obj.props?.cog ?? null,
        heading: obj.props?.heading ?? null,
      });
    }
  }

  return points;
}

export async function listLinks(
  objectId: string,
  asOf?: Date | string | null
): Promise<ObjectLinkRow[]> {
  const at = resolveAsOf(asOf);
  const res = await pool.query(
    `SELECT l.id, l.rel_type, l.confidence, l.valid_from, l.valid_to, l.props,
            l.src_id, l.dst_id,
            s.name AS src_name, s.type AS src_type,
            d.name AS dst_name, d.type AS dst_type
     FROM object_links l
     JOIN objects s ON s.id = l.src_id
     JOIN objects d ON d.id = l.dst_id
     WHERE (l.src_id = $1 OR l.dst_id = $1)
       AND (l.valid_from IS NULL OR l.valid_from <= $2::timestamptz)
       AND (l.valid_to IS NULL OR l.valid_to > $2::timestamptz)
     ORDER BY l.created_at DESC
     LIMIT 100`,
    [objectId, at]
  );
  return res.rows.map(mapLink);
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

function mergeDupCandidates(
  into: Map<string, DuplicateCandidate>,
  rows: DuplicateCandidate[]
) {
  for (const r of rows) {
    const prev = into.get(r.id);
    if (!prev || r.score > prev.score) {
      into.set(r.id, { ...prev, ...r, alreadySameAs: prev?.alreadySameAs || r.alreadySameAs });
    } else if (r.alreadySameAs) {
      prev.alreadySameAs = true;
    }
  }
}

/** Suggest likely duplicate objects (same type + name/near / shared MMSI·IMO). */
export async function findDuplicateCandidates(
  objectId: string,
  limit = 20
): Promise<DuplicateCandidate[]> {
  const self = await getObjectById(objectId);
  if (!self) throw new Error('Object not found');
  if (self.status === 'merged' || self.status === 'archived') {
    return [];
  }

  const lim = Math.min(Math.max(limit, 1), 40);
  const name = (self.name || '').trim();
  const byId = new Map<string, DuplicateCandidate>();

  const params: any[] = [objectId, self.type];
  const clauses: string[] = [
    `o.id <> $1`,
    `o.type = $2`,
    `o.status NOT IN ('archived', 'merged')`,
  ];

  const orParts: string[] = [];
  if (name.length >= 2) {
    params.push(`%${name}%`);
    orParts.push(`o.name ILIKE $${params.length}`);
  }
  if (self.lat != null && self.lng != null) {
    const meters =
      self.type === 'vessel' ||
      self.type === 'platform' ||
      self.type === 'aircraft' ||
      self.type === 'satellite'
        ? 800
        : 3000;
    params.push(self.lng, self.lat, meters);
    const p = params.length;
    orParts.push(
      `(o.geom IS NOT NULL AND ST_DWithin(
          o.geom::geography,
          ST_SetSRID(ST_MakePoint($${p - 2}, $${p - 1}), 4326)::geography,
          $${p}
        ))`
    );
  }
  if (orParts.length) {
    clauses.push(`(${orParts.join(' OR ')})`);
    params.push(name || '');
    const nameParam = params.length;
    params.push(lim);

    const res = await pool.query(
      `SELECT o.id, o.type, o.name,
              ST_Y(o.geom::geometry) AS lat, ST_X(o.geom::geometry) AS lng,
              CASE
                WHEN lower(trim(o.name)) = lower(trim($${nameParam})) AND length(trim($${nameParam})) > 0 THEN 0.95
                WHEN o.name ILIKE '%' || $${nameParam} || '%' AND length(trim($${nameParam})) >= 2 THEN 0.75
                ELSE 0.55
              END AS score,
              CASE
                WHEN lower(trim(o.name)) = lower(trim($${nameParam})) AND length(trim($${nameParam})) > 0 THEN 'same_name'
                WHEN o.name ILIKE '%' || $${nameParam} || '%' AND length(trim($${nameParam})) >= 2 THEN 'similar_name'
                ELSE 'near_location'
              END AS reason
       FROM objects o
       WHERE ${clauses.join(' AND ')}
       ORDER BY score DESC, o.last_seen DESC
       LIMIT $${params.length}`,
      params
    );

    mergeDupCandidates(
      byId,
      res.rows.map((r: any) => ({
        id: r.id,
        type: r.type,
        name: r.name || '',
        lat: r.lat != null ? Number(r.lat) : null,
        lng: r.lng != null ? Number(r.lng) : null,
        score: Number(r.score) || 0,
        reason: String(r.reason || ''),
      }))
    );
  }

  // Identity keys: shared MMSI / IMO (alias or props) — vessel ↔ platform allowed.
  const idKeys = await pool.query(
    `SELECT scheme, value FROM object_aliases
     WHERE object_id = $1 AND scheme IN ('mmsi', 'imo')`,
    [objectId]
  );
  const props = (self.props || {}) as Record<string, any>;
  const mmsi =
    idKeys.rows.find((r: any) => r.scheme === 'mmsi')?.value ||
    (props.mmsi != null ? String(props.mmsi).trim() : '');
  const imo =
    idKeys.rows.find((r: any) => r.scheme === 'imo')?.value ||
    (props.imo != null ? String(props.imo).trim() : '');

  if (mmsi || imo) {
    const idParams: any[] = [objectId];
    const idOr: string[] = [];
    if (mmsi) {
      idParams.push(mmsi);
      const i = idParams.length;
      idOr.push(
        `(EXISTS (SELECT 1 FROM object_aliases a WHERE a.object_id = o.id AND a.scheme = 'mmsi' AND a.value = $${i})
          OR COALESCE(o.props->>'mmsi','') = $${i})`
      );
    }
    if (imo) {
      idParams.push(imo);
      const i = idParams.length;
      idOr.push(
        `(EXISTS (SELECT 1 FROM object_aliases a WHERE a.object_id = o.id AND a.scheme = 'imo' AND a.value = $${i})
          OR COALESCE(o.props->>'imo','') = $${i})`
      );
    }
    const typeSql =
      self.type === 'vessel' ||
      self.type === 'platform' ||
      self.type === 'aircraft' ||
      self.type === 'satellite'
        ? `o.type IN ('vessel', 'platform', 'aircraft', 'satellite')`
        : `o.type = '${self.type.replace(/'/g, "''")}'`;
    idParams.push(lim);

    const idRes = await pool.query(
      `SELECT o.id, o.type, o.name,
              ST_Y(o.geom::geometry) AS lat, ST_X(o.geom::geometry) AS lng,
              0.99 AS score,
              'same_identity' AS reason
       FROM objects o
       WHERE o.id <> $1
         AND o.status NOT IN ('archived', 'merged')
         AND ${typeSql}
         AND (${idOr.join(' OR ')})
       ORDER BY o.last_seen DESC
       LIMIT $${idParams.length}`,
      idParams
    );

    mergeDupCandidates(
      byId,
      idRes.rows.map((r: any) => ({
        id: r.id,
        type: r.type,
        name: r.name || '',
        lat: r.lat != null ? Number(r.lat) : null,
        lng: r.lng != null ? Number(r.lng) : null,
        score: 0.99,
        reason: 'same_identity',
      }))
    );
  }

  const ids = [...byId.keys()];
  if (ids.length) {
    const sameRes = await pool.query(
      `SELECT CASE WHEN src_id = $1 THEN dst_id ELSE src_id END AS other_id
       FROM object_links
       WHERE rel_type = 'same_as'
         AND valid_to IS NULL
         AND (src_id = $1 OR dst_id = $1)
         AND (src_id = ANY($2::uuid[]) OR dst_id = ANY($2::uuid[]))`,
      [objectId, ids]
    );
    for (const row of sameRes.rows) {
      const c = byId.get(row.other_id);
      if (c) c.alreadySameAs = true;
    }
  }

  return [...byId.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, lim);
}

/** Manual / selection-batch link types (undirected → canonical min→max). */
export const MANUAL_LINK_TYPES = new Set(['related', 'near', 'associated']);

/**
 * Create one object_link. Undirected types use min(id)→max(id).
 */
export async function createObjectLink(
  srcId: string,
  dstId: string,
  relType: string,
  opts: { confidence?: number; props?: Record<string, any> } = {}
): Promise<{ srcId: string; dstId: string; relType: string; created: boolean }> {
  const rt = String(relType || '').trim().toLowerCase();
  if (!MANUAL_LINK_TYPES.has(rt) && rt !== 'same_as') {
    throw new Error(`Unsupported relType: ${relType}`);
  }
  if (!srcId || !dstId) throw new Error('srcId and dstId required');
  if (srcId === dstId) throw new Error('Cannot link object to itself');

  const a = await getObjectById(srcId);
  const b = await getObjectById(dstId);
  if (!a || !b) throw new Error('Object not found');
  if (a.status === 'merged' || a.status === 'archived' || b.status === 'merged' || b.status === 'archived') {
    throw new Error('Cannot link merged or archived objects');
  }

  const undirected = rt === 'same_as' || MANUAL_LINK_TYPES.has(rt);
  const [from, to] = undirected && srcId > dstId ? [dstId, srcId] : [srcId, dstId];
  const created = await upsertObjectLink(from, to, rt, {
    confidence: opts.confidence ?? 0.85,
    props: { source: 'manual', ...(opts.props || {}) },
  });
  return { srcId: from, dstId: to, relType: rt, created };
}

/**
 * Pairwise links among a selection (complete undirected graph, capped).
 * Used by Object Explorer batch "建链接".
 */
export async function linkObjectsAmong(
  ids: string[],
  relType = 'related'
): Promise<{ created: number; attempted: number; relType: string; skipped: number }> {
  const rt = String(relType || 'related').trim().toLowerCase();
  if (!MANUAL_LINK_TYPES.has(rt)) {
    throw new Error(`Unsupported relType for batch: ${relType}`);
  }
  const unique = [...new Set((ids || []).map((x) => String(x || '').trim()).filter(Boolean))].slice(
    0,
    25
  );
  if (unique.length < 2) {
    return { created: 0, attempted: 0, relType: rt, skipped: 0 };
  }

  const rows = await pool.query(
    `SELECT id, status FROM objects WHERE id = ANY($1::uuid[])`,
    [unique]
  );
  const ok = new Set(
    rows.rows
      .filter((r: any) => r.status !== 'merged' && r.status !== 'archived')
      .map((r: any) => String(r.id))
  );
  const live = unique.filter((id) => ok.has(id));
  const skipped = unique.length - live.length;

  let created = 0;
  let attempted = 0;
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      attempted += 1;
      const [from, to] = live[i] < live[j] ? [live[i], live[j]] : [live[j], live[i]];
      const okLink = await upsertObjectLink(from, to, rt, {
        confidence: 0.85,
        props: { source: 'selection_batch' },
      });
      if (okLink) created += 1;
    }
  }
  return { created, attempted, relType: rt, skipped };
}

/**
 * Soft identity link (does not merge / archive). Canonical direction: min(id) → max(id).
 */
export async function linkSameAs(
  objectId: string,
  otherId: string
): Promise<{ srcId: string; dstId: string; created: boolean }> {
  if (!objectId || !otherId) throw new Error('objectId and otherId required');
  if (objectId === otherId) throw new Error('Cannot link object to itself');

  const a = await getObjectById(objectId);
  const b = await getObjectById(otherId);
  if (!a || !b) throw new Error('Object not found');
  if (a.status === 'merged' || a.status === 'archived' || b.status === 'merged' || b.status === 'archived') {
    throw new Error('Cannot link merged or archived objects');
  }

  const [srcId, dstId] = objectId < otherId ? [objectId, otherId] : [otherId, objectId];
  const created = await upsertObjectLink(srcId, dstId, 'same_as', {
    confidence: 0.95,
    props: { source: 'manual_dedup' },
  });
  return { srcId, dstId, created };
}

/**
 * Merge loser into winner (soft-delete loser as status=merged).
 * Moves aliases, observations, links, tasks, investigation pins.
 */
export async function mergeObjects(
  winnerId: string,
  loserId: string
): Promise<{
  winner: OntologyObject;
  loserId: string;
  moved: {
    aliases: number;
    aliasConflicts: number;
    observations: number;
    links: number;
    tasks: number;
    pins: number;
  };
}> {
  if (!winnerId || !loserId) throw new Error('winnerId and loserId required');
  if (winnerId === loserId) throw new Error('Cannot merge object into itself');

  const client = await pool.connect();
  const moved = {
    aliases: 0,
    aliasConflicts: 0,
    observations: 0,
    links: 0,
    tasks: 0,
    pins: 0,
  };
  try {
    await client.query('BEGIN');

    const wRes = await client.query(`SELECT * FROM objects WHERE id = $1 FOR UPDATE`, [
      winnerId,
    ]);
    const lRes = await client.query(`SELECT * FROM objects WHERE id = $1 FOR UPDATE`, [
      loserId,
    ]);
    if (!wRes.rows[0] || !lRes.rows[0]) throw new Error('Object not found');
    const winner = wRes.rows[0];
    const loser = lRes.rows[0];
    if (winner.status === 'merged' || winner.status === 'archived') {
      throw new Error('Winner is not mergeable');
    }
    if (loser.status === 'merged' || loser.status === 'archived') {
      throw new Error('Loser already merged or archived');
    }
    if (winner.type !== loser.type) {
      throw new Error(`Type mismatch (${winner.type} vs ${loser.type})`);
    }

    // Aliases: move unless (scheme,value) already on another object
    const aliasRows = await client.query(
      `SELECT id, scheme, value FROM object_aliases WHERE object_id = $1`,
      [loserId]
    );
    for (const a of aliasRows.rows) {
      const conflict = await client.query(
        `SELECT 1 FROM object_aliases WHERE scheme = $1 AND value = $2 AND object_id <> $3`,
        [a.scheme, a.value, loserId]
      );
      if (conflict.rows[0]) {
        await client.query(`DELETE FROM object_aliases WHERE id = $1`, [a.id]);
        moved.aliasConflicts += 1;
      } else {
        await client.query(`UPDATE object_aliases SET object_id = $1 WHERE id = $2`, [
          winnerId,
          a.id,
        ]);
        moved.aliases += 1;
      }
    }

    const obsRes = await client.query(
      `UPDATE observations SET object_id = $1 WHERE object_id = $2`,
      [winnerId, loserId]
    );
    moved.observations = obsRes.rowCount || 0;

    const linkRows = await client.query(
      `SELECT id, src_id, dst_id, rel_type FROM object_links
       WHERE src_id = $1 OR dst_id = $1`,
      [loserId]
    );
    for (const link of linkRows.rows) {
      const newSrc = link.src_id === loserId ? winnerId : link.src_id;
      const newDst = link.dst_id === loserId ? winnerId : link.dst_id;
      if (newSrc === newDst) {
        await client.query(`DELETE FROM object_links WHERE id = $1`, [link.id]);
        continue;
      }
      const conflict = await client.query(
        `SELECT id FROM object_links
         WHERE src_id = $1 AND dst_id = $2 AND rel_type = $3
           AND valid_to IS NULL AND id <> $4`,
        [newSrc, newDst, link.rel_type, link.id]
      );
      if (conflict.rows[0]) {
        await client.query(`DELETE FROM object_links WHERE id = $1`, [link.id]);
      } else {
        await client.query(
          `UPDATE object_links SET src_id = $1, dst_id = $2 WHERE id = $3`,
          [newSrc, newDst, link.id]
        );
        moved.links += 1;
      }
    }

    const taskRes = await client.query(
      `UPDATE tasks SET object_id = $1 WHERE object_id = $2`,
      [winnerId, loserId]
    );
    moved.tasks = taskRes.rowCount || 0;

    const pinRows = await client.query(
      `SELECT investigation_id, note FROM investigation_objects WHERE object_id = $1`,
      [loserId]
    );
    for (const p of pinRows.rows) {
      await client.query(
        `INSERT INTO investigation_objects (investigation_id, object_id, note)
         VALUES ($1, $2, $3)
         ON CONFLICT (investigation_id, object_id) DO NOTHING`,
        [p.investigation_id, winnerId, p.note || '']
      );
      moved.pins += 1;
    }
    await client.query(`DELETE FROM investigation_objects WHERE object_id = $1`, [loserId]);

    const name =
      String(winner.name || '').trim() || String(loser.name || '').trim() || 'Object';
    const mergedProps = {
      ...(typeof loser.props === 'object' && loser.props ? loser.props : {}),
      ...(typeof winner.props === 'object' && winner.props ? winner.props : {}),
      mergedFrom: loserId,
    };
    await client.query(
      `UPDATE objects SET
         name = $2,
         props = $3::jsonb,
         geom = COALESCE(geom, $4),
         first_seen = LEAST(first_seen, $5::timestamptz),
         last_seen = GREATEST(last_seen, $6::timestamptz),
         updated_at = NOW()
       WHERE id = $1`,
      [winnerId, name.slice(0, 200), JSON.stringify(mergedProps), loser.geom, loser.first_seen, loser.last_seen]
    );

    await client.query(
      `UPDATE objects
       SET status = 'merged',
           props = COALESCE(props, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE id = $1`,
      [loserId, JSON.stringify({ mergedInto: winnerId })]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const winnerObj = await getObjectById(winnerId);
  if (!winnerObj) throw new Error('Winner missing after merge');
  return { winner: winnerObj, loserId, moved };
}
