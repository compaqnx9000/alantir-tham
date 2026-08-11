import { Request, Response, Router } from 'express';
import * as ontology from './ontology.service';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';
import { canAccessObject, canViewAll } from '../acl/acl';
import { auditReq } from '../audit/audit.service';

const router = Router();
router.use(requireAuth);

function parseAsOf(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** GET /api/objects?q=&type=&limit=&west=&south=&east=&north= */
router.get('/', async (req: Request, res: Response) => {
  try {
    const num = (k: string) =>
      req.query[k] != null && req.query[k] !== '' ? Number(req.query[k]) : undefined;
    const result = await ontology.searchObjects({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 50,
      west: num('west'),
      south: num('south'),
      east: num('east'),
      north: num('north'),
      accessUserId: req.user?.id || null,
      viewAll: canViewAll(req.user),
    });
    res.json({ ok: true, data: result.items, facets: result.facets });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/**
 * GET /api/objects/snapshot?asOf=&type=vessel&limit=
 * Time-machine: latest observation ≤ asOf per object.
 */
router.get('/snapshot', async (req: Request, res: Response) => {
  try {
    const asOfRaw = typeof req.query.asOf === 'string' ? req.query.asOf : '';
    if (!asOfRaw) {
      return res.status(400).json({ ok: false, message: 'asOf required (ISO timestamp)' });
    }
    const asOf = new Date(asOfRaw);
    if (Number.isNaN(asOf.getTime())) {
      return res.status(400).json({ ok: false, message: 'Invalid asOf' });
    }
    const type = typeof req.query.type === 'string' ? req.query.type : 'vessel';
    const limit = req.query.limit ? Number(req.query.limit) : 800;
    const data = await ontology.listPositionsAsOf({
      asOf,
      type,
      limit,
      accessUserId: req.user?.id || null,
      viewAll: canViewAll(req.user),
    });
    res.json({
      ok: true,
      data: {
        asOf: asOf.toISOString(),
        type,
        count: data.length,
        positions: data,
      },
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/area — upsert ops area into ontology. */
router.post('/ensure/area', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const objectId = await ontology.ensureAreaObject({
      id: String(body.id || body.areaId || ''),
      name: body.name,
      type: body.type,
    });
    if (!objectId) {
      return res.status(400).json({ ok: false, message: 'Invalid area payload' });
    }
    const obj = await ontology.getObjectById(objectId);
    res.json({ ok: true, data: obj });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** GET /api/objects/by-alias/:scheme/:value */
router.get('/by-alias/:scheme/:value', async (req: Request, res: Response) => {
  try {
    const obj = await ontology.getObjectByAlias(req.params.scheme, req.params.value);
    if (!obj) return res.status(404).json({ ok: false, message: 'Not found' });
    if (!(await canAccessObject(req.user, obj.id))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
    }
    const asOf = parseAsOf(req.query.asOf);
    const [observations, links] = await Promise.all([
      ontology.listObservations(obj.id, 30, asOf),
      ontology.listLinks(obj.id, asOf),
    ]);
    res.json({ ok: true, data: { object: obj, observations, links, asOf: asOf || null } });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/port — upsert port facility into ontology. */
router.post('/ensure/port', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const objectId = await ontology.ensurePortFacility({
      id: String(body.id || ''),
      name: body.name,
      lat: Number(body.lat),
      lng: Number(body.lng),
      country: body.country,
      size: body.size,
      sizeName: body.sizeName,
      type: body.type,
      typeName: body.typeName,
      depth: body.depth,
      maxVessel: body.maxVessel,
      shelter: body.shelter,
      fuel: body.fuel,
      drydock: body.drydock,
      repair: body.repair,
    });
    if (!objectId) {
      return res.status(400).json({ ok: false, message: 'Invalid port payload' });
    }
    const obj = await ontology.getObjectById(objectId);
    res.json({ ok: true, data: obj });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/base — upsert military base facility. */
router.post('/ensure/base', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const objectId = await ontology.ensureMilitaryBase({
      id: body.id,
      name: body.name,
      lat: Number(body.lat),
      lng: Number(body.lng),
      country: body.country,
      branch: body.branch,
      operator: body.operator,
      facilityType: body.facilityType,
      source: body.source,
    });
    if (!objectId) {
      return res.status(400).json({ ok: false, message: 'Invalid base payload' });
    }
    const obj = await ontology.getObjectById(objectId);
    res.json({ ok: true, data: obj });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/fire — upsert FIRMS fire event + detected_near links. */
router.post('/ensure/fire', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const objectId = await ontology.ensureFireEvent({
      id: body.id,
      lat: Number(body.lat),
      lng: Number(body.lng),
      acqDate: body.acqDate,
      acqTime: body.acqTime,
      satellite: body.satellite,
      instrument: body.instrument,
      brightness: body.brightness,
      confidence: body.confidence,
      frp: body.frp,
      daynight: body.daynight,
      version: body.version,
    });
    if (!objectId) {
      return res.status(400).json({ ok: false, message: 'Invalid fire payload' });
    }
    const [obj, links] = await Promise.all([
      ontology.getObjectById(objectId),
      ontology.listLinks(objectId),
    ]);
    res.json({ ok: true, data: { object: obj, links } });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/aircraft — upsert OpenSky ADS-B aircraft by ICAO24. */
router.post('/ensure/aircraft', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const objectId = await ontology.ensureAircraftFromOpensky({
      icao24: body.icao24,
      callsign: body.callsign,
      originCountry: body.originCountry,
      lat: Number(body.lat),
      lng: Number(body.lng),
      baroAltitudeM: body.baroAltitudeM,
      geoAltitudeM: body.geoAltitudeM,
      onGround: body.onGround,
      velocityMs: body.velocityMs,
      trueTrack: body.trueTrack,
      verticalRateMs: body.verticalRateMs,
      squawk: body.squawk,
      updatedAt: body.updatedAt,
    });
    if (!objectId) {
      return res.status(400).json({ ok: false, message: 'Invalid aircraft payload' });
    }
    const obj = await ontology.getObjectById(objectId);
    res.json({ ok: true, data: obj });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/aircraft-batch — batch upsert (LIVE AIRCRAFT poll, like AIS vessel persist). */
router.post('/ensure/aircraft-batch', async (req: Request, res: Response) => {
  try {
    const raw = Array.isArray(req.body?.aircraft)
      ? req.body.aircraft
      : Array.isArray(req.body)
        ? req.body
        : [];
    const list = raw.map((body: any) => ({
      icao24: body.icao24,
      callsign: body.callsign,
      originCountry: body.originCountry,
      lat: Number(body.lat),
      lng: Number(body.lng),
      baroAltitudeM: body.baroAltitudeM,
      geoAltitudeM: body.geoAltitudeM,
      onGround: body.onGround,
      velocityMs: body.velocityMs,
      trueTrack: body.trueTrack,
      verticalRateMs: body.verticalRateMs,
      squawk: body.squawk,
      updatedAt: body.updatedAt,
    }));
    const limit = req.body?.limit != null ? Number(req.body.limit) : 150;
    const writeObservation = Boolean(req.body?.writeObservation);
    const count = await ontology.upsertAircraftBatch(list, limit, { writeObservation });
    res.json({ ok: true, count });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/satellite — upsert CelesTrak satellite by NORAD. */
router.post('/ensure/satellite', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const objectId = await ontology.ensureSatelliteFromCelestrak({
      noradId: body.noradId,
      name: body.name,
      objectId: body.objectId,
      owner: body.owner,
      lat: Number(body.lat),
      lng: Number(body.lng),
      altKm: body.altKm,
      inclination: body.inclination,
      meanMotion: body.meanMotion,
      eccentricity: body.eccentricity,
      periodMin: body.periodMin,
      apogeeKm: body.apogeeKm,
      perigeeKm: body.perigeeKm,
      epoch: body.epoch,
      updatedAt: body.updatedAt,
    });
    if (!objectId) {
      return res.status(400).json({ ok: false, message: 'Invalid satellite payload' });
    }
    const obj = await ontology.getObjectById(objectId);
    res.json({ ok: true, data: obj });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/objects/ensure/satellite-batch — batch upsert (SATELLITES layer catalog). */
router.post('/ensure/satellite-batch', async (req: Request, res: Response) => {
  try {
    const raw = Array.isArray(req.body?.satellites)
      ? req.body.satellites
      : Array.isArray(req.body)
        ? req.body
        : [];
    const list = raw.map((body: any) => ({
      noradId: body.noradId,
      name: body.name,
      objectId: body.objectId,
      owner: body.owner,
      lat: Number(body.lat),
      lng: Number(body.lng),
      altKm: body.altKm,
      inclination: body.inclination,
      meanMotion: body.meanMotion,
      eccentricity: body.eccentricity,
      periodMin: body.periodMin,
      apogeeKm: body.apogeeKm,
      perigeeKm: body.perigeeKm,
      epoch: body.epoch,
      updatedAt: body.updatedAt,
    }));
    const limit = req.body?.limit != null ? Number(req.body.limit) : 200;
    const writeObservation = Boolean(req.body?.writeObservation);
    const count = await ontology.upsertSatelliteBatch(list, limit, { writeObservation });
    res.json({ ok: true, count });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/**
 * GET /api/objects/nearby?lat=&lng=&radius=&type=&limit=
 * or GET /api/objects/nearby?objectId=&radius=&type=&limit=
 */
router.get('/nearby', async (req: Request, res: Response) => {
  try {
    const num = (k: string) =>
      req.query[k] != null && req.query[k] !== '' ? Number(req.query[k]) : undefined;
    if (typeof req.query.objectId === 'string') {
      if (!(await canAccessObject(req.user, req.query.objectId))) {
        return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
      }
    }
    let data = await ontology.findNearbyObjects({
      objectId: typeof req.query.objectId === 'string' ? req.query.objectId : undefined,
      lat: num('lat'),
      lng: num('lng'),
      radiusMeters: num('radius') ?? num('radiusMeters'),
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      limit: num('limit'),
    });
    if (!canViewAll(req.user)) {
      const kept = [];
      for (const row of data) {
        if (await canAccessObject(req.user, row.id)) kept.push(row);
      }
      data = kept;
    }
    res.json({ ok: true, data, count: data.length });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/**
 * POST /api/objects/seed-links
 * Body: { ids: string[], limit? } — batch densify vicinity edges (box-select).
 */
router.post(
  '/seed-links',
  requireAnyPermission('analysis:write', 'view:all'),
  async (req: Request, res: Response) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((x: unknown) => String(x)) : [];
      const limit = req.body?.limit != null ? Number(req.body.limit) : 20;
      const data = await ontology.seedObjectVicinityBatch(ids, limit);
      res.json({ ok: true, data });
    } catch (err: any) {
      res.status(500).json({ ok: false, message: err.message });
    }
  }
);

/**
 * POST /api/objects/links
 * Body: { srcId, dstId, relType? } — create one manual edge (related|near|associated|same_as).
 */
router.post('/links', requireAnyPermission('analysis:write', 'view:all'), async (req: Request, res: Response) => {
  try {
    const srcId = String(req.body?.srcId || req.body?.from || '').trim();
    const dstId = String(req.body?.dstId || req.body?.to || '').trim();
    const relType = String(req.body?.relType || req.body?.rel_type || 'related').trim();
    if (!srcId || !dstId) {
      return res.status(400).json({ ok: false, message: 'srcId and dstId required' });
    }
    const data = await ontology.createObjectLink(srcId, dstId, relType, {
      confidence: req.body?.confidence != null ? Number(req.body.confidence) : undefined,
      props: req.body?.props && typeof req.body.props === 'object' ? req.body.props : undefined,
    });
    res.status(data.created ? 201 : 200).json({ ok: true, data });
  } catch (err: any) {
    const msg = err?.message || 'Create link failed';
    const status = msg === 'Object not found' ? 404 : 400;
    res.status(status).json({ ok: false, message: msg });
  }
});

/**
 * POST /api/objects/links/batch
 * Body: { ids: string[], relType? } — pairwise links among selection (Object Explorer).
 */
router.post(
  '/links/batch',
  requireAnyPermission('analysis:write', 'view:all'),
  async (req: Request, res: Response) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((x: unknown) => String(x)) : [];
      const relType = String(req.body?.relType || req.body?.rel_type || 'related').trim();
      const data = await ontology.linkObjectsAmong(ids, relType);
      res.json({ ok: true, data });
    } catch (err: any) {
      res.status(400).json({ ok: false, message: err.message });
    }
  }
);

/** POST /api/objects/:id/seed-links — densify near / located_in / detected_near for one object. */
router.post(
  '/:id/seed-links',
  requireAnyPermission('analysis:write', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    const obj = await ontology.getObjectById(req.params.id);
    if (!obj) return res.status(404).json({ ok: false, message: 'Not found' });
    if (!(await canAccessObject(req.user, obj.id))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
    }
    const seeded = await ontology.seedObjectVicinity(obj.id);
    const links = await ontology.listLinks(obj.id);
    res.json({
      ok: true,
      data: {
        objectId: obj.id,
        type: seeded.type,
        created: seeded.created,
        links,
      },
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
  }
);

/** GET /api/objects/:id/nearby?radius=&type=&limit= */
router.get('/:id/nearby', async (req: Request, res: Response) => {
  try {
    if (!(await canAccessObject(req.user, req.params.id))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
    }
    const num = (k: string) =>
      req.query[k] != null && req.query[k] !== '' ? Number(req.query[k]) : undefined;
    let data = await ontology.findNearbyObjects({
      objectId: req.params.id,
      radiusMeters: num('radius') ?? num('radiusMeters'),
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      limit: num('limit'),
    });
    if (!canViewAll(req.user)) {
      const kept = [];
      for (const row of data) {
        if (await canAccessObject(req.user, row.id)) kept.push(row);
      }
      data = kept;
    }
    res.json({ ok: true, data, count: data.length });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** GET /api/objects/:id/duplicates — likely duplicate candidates */
router.get('/:id/duplicates', async (req: Request, res: Response) => {
  try {
    if (!(await canAccessObject(req.user, req.params.id))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
    }
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    let data = await ontology.findDuplicateCandidates(req.params.id, limit);
    if (req.user?.id) {
      const { listDismissedOtherIds } = await import('./dedup-dismiss.service');
      const dismissed = await listDismissedOtherIds(req.user.id, req.params.id);
      if (dismissed.size) data = data.filter((d) => !dismissed.has(d.id));
    }
    res.json({ ok: true, data });
  } catch (err: any) {
    const status = err?.message === 'Object not found' ? 404 : 400;
    res.status(status).json({ ok: false, message: err.message });
  }
});

/**
 * POST /api/objects/:id/duplicates/dismiss
 * Body: { otherId } — persist “not a duplicate” for this user.
 */
router.post('/:id/duplicates/dismiss', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const otherId = String(req.body?.otherId || req.body?.id || '').trim();
    if (!otherId) return res.status(400).json({ ok: false, message: 'otherId required' });
    const { dismissDuplicateSuggestion } = await import('./dedup-dismiss.service');
    await dismissDuplicateSuggestion(req.user.id, req.params.id, otherId);
    auditReq(req, {
      action: 'object.dedup_dismiss',
      entityType: 'object',
      entityId: req.params.id,
      summary: `Dismissed duplicate ${req.params.id.slice(0, 8)} ↔ ${otherId.slice(0, 8)}`,
      detail: { otherId },
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/**
 * POST /api/objects/:id/same-as
 * Body: { otherId } — soft identity link (same_as), does not merge.
 */
router.post(
  '/:id/same-as',
  requireAnyPermission('analysis:write', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    const otherId = String(req.body?.otherId || req.body?.id || '').trim();
    if (!otherId) return res.status(400).json({ ok: false, message: 'otherId required' });
    if (!(await canAccessObject(req.user, req.params.id)) || !(await canAccessObject(req.user, otherId))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot link these objects' });
    }
    const data = await ontology.linkSameAs(req.params.id, otherId);
    auditReq(req, {
      action: 'object.same_as',
      entityType: 'object',
      entityId: req.params.id,
      summary: `Linked same_as ${req.params.id.slice(0, 8)} ↔ ${otherId.slice(0, 8)}`,
      detail: { otherId },
    });
    res.json({ ok: true, data });
  } catch (err: any) {
    const msg = err?.message || 'same_as failed';
    const status = msg === 'Object not found' ? 404 : 400;
    res.status(status).json({ ok: false, message: msg });
  }
  }
);

/**
 * POST /api/objects/:id/merge
 * Body: { loserId } — merge loser into :id (winner). Soft-deletes loser as merged.
 */
router.post(
  '/:id/merge',
  requireAnyPermission('analysis:write', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    const loserId = String(req.body?.loserId || req.body?.from || '').trim();
    if (!loserId) return res.status(400).json({ ok: false, message: 'loserId required' });
    if (!(await canAccessObject(req.user, req.params.id)) || !(await canAccessObject(req.user, loserId))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot merge these objects' });
    }
    const data = await ontology.mergeObjects(req.params.id, loserId);
    auditReq(req, {
      action: 'object.merge',
      entityType: 'object',
      entityId: req.params.id,
      summary: `Merged ${loserId.slice(0, 8)} into ${req.params.id.slice(0, 8)}`,
      detail: { winnerId: req.params.id, loserId },
    });
    res.json({ ok: true, data });
  } catch (err: any) {
    const msg = err?.message || 'Merge failed';
    const status =
      msg === 'Object not found' ? 404 : msg.includes('mismatch') || msg.includes('itself') ? 400 : 400;
    res.status(status).json({ ok: false, message: msg });
  }
  }
);

/** GET /api/objects/:id/track — chronological positioned observations (W8). */
router.get('/:id/track', async (req: Request, res: Response) => {
  try {
    const obj = await ontology.getObjectById(req.params.id);
    if (!obj) return res.status(404).json({ ok: false, message: 'Not found' });
    if (!(await canAccessObject(req.user, obj.id))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
    }
    const limit = req.query.limit ? Number(req.query.limit) : 300;
    const asOf = parseAsOf(req.query.asOf);
    const points = await ontology.listObservationTrack(obj.id, limit, asOf);
    res.json({
      ok: true,
      data: {
        objectId: obj.id,
        name: obj.name,
        type: obj.type,
        count: points.length,
        points,
        asOf: asOf || null,
      },
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** GET /api/objects/:id */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    let obj = await ontology.getObjectById(req.params.id);
    if (!obj) return res.status(404).json({ ok: false, message: 'Not found' });
    if (!(await canAccessObject(req.user, obj.id))) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
    }
    // Soft-merge: resolve to surviving object
    if (obj.status === 'merged' && obj.props?.mergedInto) {
      const into = await ontology.getObjectById(String(obj.props.mergedInto));
      if (into) {
        if (!(await canAccessObject(req.user, into.id))) {
          return res.status(403).json({ ok: false, message: 'Forbidden: cannot access object' });
        }
        obj = into;
      }
    }
    const asOf = parseAsOf(req.query.asOf);
    const [observations, links] = await Promise.all([
      ontology.listObservations(obj.id, 50, asOf),
      ontology.listLinks(obj.id, asOf),
    ]);
    res.json({ ok: true, data: { object: obj, observations, links, asOf: asOf || null } });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

export default router;
