import { pool } from '../../db';
import * as ontology from '../ontology/ontology.service';

export interface GraphNode {
  id: string;
  type: string;
  label: string;
  data?: Record<string, any>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  /** Link confidence 0–1 when available. */
  confidence?: number;
}

export type GraphSource = 'legacy' | 'ontology' | 'all';

function mergeGraphs(
  a: { nodes: GraphNode[]; edges: GraphEdge[] },
  b: { nodes: GraphNode[]; edges: GraphEdge[] }
) {
  const nodeSet = new Set(a.nodes.map((n) => n.id));
  const edgeSet = new Set(a.edges.map((e) => e.id));
  const nodes = [...a.nodes];
  const edges = [...a.edges];
  for (const n of b.nodes) {
    if (nodeSet.has(n.id)) continue;
    nodeSet.add(n.id);
    nodes.push(n);
  }
  for (const e of b.edges) {
    if (edgeSet.has(e.id)) continue;
    edgeSet.add(e.id);
    edges.push(e);
  }
  return { nodes, edges };
}

/** Ontology graph from objects + object_links. */
export async function buildOntologyGraph(
  limit = 400,
  asOf?: string | Date | null
): Promise<{
  nodes: GraphNode[];
  edges: GraphEdge[];
}> {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeSet = new Set<string>();
  const cap = Math.min(Math.max(limit, 50), 800);
  const at = ontology.resolveAsOf(asOf);

  const addObjectNode = (id: string, type: string, label: string, data?: Record<string, any>) => {
    const key = `object:${id}`;
    if (nodeSet.has(key)) return;
    nodeSet.add(key);
    nodes.push({ id: key, type, label: label || type, data });
  };

  // Prefer linked objects so the graph isn't a cloud of isolates.
  const linked = await pool.query(
    `SELECT o.id, o.type, o.name, o.status, o.props,
            ST_Y(o.geom::geometry) AS lat, ST_X(o.geom::geometry) AS lng
     FROM objects o
     WHERE o.status <> 'archived'
       AND EXISTS (
         SELECT 1 FROM object_links l
         WHERE (l.src_id = o.id OR l.dst_id = o.id)
           AND (l.valid_from IS NULL OR l.valid_from <= $2::timestamptz)
           AND (l.valid_to IS NULL OR l.valid_to > $2::timestamptz)
       )
     ORDER BY o.last_seen DESC
     LIMIT $1`,
    [cap, at]
  );

  for (const row of linked.rows) {
    addObjectNode(row.id, row.type, row.name, {
      status: row.status,
      props: row.props,
      lat: row.lat != null ? Number(row.lat) : null,
      lng: row.lng != null ? Number(row.lng) : null,
    });
  }

  // If few links yet, pad with recent vessels so search/graph still useful.
  if (nodes.length < 40) {
    const recent = await pool.query(
      `SELECT id, type, name, status, props,
              ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng
       FROM objects
       WHERE status <> 'archived'
       ORDER BY last_seen DESC
       LIMIT $1`,
      [80]
    );
    for (const row of recent.rows) {
      addObjectNode(row.id, row.type, row.name, {
        status: row.status,
        props: row.props,
        lat: row.lat != null ? Number(row.lat) : null,
        lng: row.lng != null ? Number(row.lng) : null,
      });
    }
  }

  const ids = [...nodeSet].map((k) => k.slice('object:'.length));
  if (ids.length) {
    const linkRes = await pool.query(
      `SELECT l.id, l.src_id, l.dst_id, l.rel_type, l.confidence,
              s.name AS src_name, s.type AS src_type,
              d.name AS dst_name, d.type AS dst_type
       FROM object_links l
       JOIN objects s ON s.id = l.src_id
       JOIN objects d ON d.id = l.dst_id
       WHERE (l.valid_from IS NULL OR l.valid_from <= $2::timestamptz)
         AND (l.valid_to IS NULL OR l.valid_to > $2::timestamptz)
         AND (l.src_id = ANY($1::uuid[]) OR l.dst_id = ANY($1::uuid[]))
       ORDER BY l.created_at DESC
       LIMIT 1500`,
      [ids, at]
    );
    for (const e of linkRes.rows) {
      addObjectNode(e.src_id, e.src_type, e.src_name);
      addObjectNode(e.dst_id, e.dst_type, e.dst_name);
      edges.push({
        id: `olink:${e.id}`,
        source: `object:${e.src_id}`,
        target: `object:${e.dst_id}`,
        label: e.rel_type,
      });
    }
  }

  return { nodes, edges };
}

const DEFAULT_REL_TYPES = ['near', 'located_in', 'detected_near', 'bound_for', 'related_alert'];

/**
 * Ego subgraph around one ontology object (BFS).
 * Always includes the center node even when it has zero links.
 */
export async function buildOntologyGraphAround(opts: {
  centerId: string;
  depth?: number;
  relTypes?: string[];
  limit?: number;
  asOf?: string | Date | null;
  /** Inclusive floor on COALESCE(confidence, 1). */
  minConfidence?: number;
}): Promise<{ nodes: GraphNode[]; edges: GraphEdge[]; centerId: string }> {
  const centerId = String(opts.centerId || '').trim();
  const depth = Math.min(Math.max(opts.depth ?? 1, 1), 3);
  const limit = Math.min(Math.max(opts.limit ?? 150, 10), 400);
  const at = ontology.resolveAsOf(opts.asOf);
  const minConfidence = Math.min(
    1,
    Math.max(0, Number.isFinite(opts.minConfidence as number) ? Number(opts.minConfidence) : 0)
  );
  const relTypes =
    opts.relTypes?.length && opts.relTypes.some(Boolean)
      ? opts.relTypes.map((r) => String(r).trim()).filter(Boolean)
      : DEFAULT_REL_TYPES;

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeSet = new Set<string>();
  const edgeSet = new Set<string>();

  const addObjectNode = (
    id: string,
    type: string,
    label: string,
    data?: Record<string, any>
  ) => {
    const key = `object:${id}`;
    if (nodeSet.has(key)) return;
    if (nodes.length >= limit && key !== `object:${centerId}`) return;
    nodeSet.add(key);
    nodes.push({ id: key, type, label: label || type, data });
  };

  const center = await ontology.getObjectById(centerId);
  if (!center) {
    return { nodes: [], edges: [], centerId };
  }
  addObjectNode(center.id, center.type, center.name, {
    status: center.status,
    props: center.props,
    lat: center.lat,
    lng: center.lng,
    center: true,
  });

  const visited = new Set<string>([centerId]);
  let frontier = [centerId];
  for (let d = 0; d < depth && frontier.length && nodes.length < limit; d++) {
    // Chunk frontier so a hub center's edges cannot starve outer-hop peers under LIMIT.
    const chunkSize = 40;
    const next: string[] = [];
    for (let i = 0; i < frontier.length; i += chunkSize) {
      if (nodes.length >= limit) break;
      const chunk = frontier.slice(i, i + chunkSize);
      const linkRes = await pool.query(
        `SELECT l.id, l.src_id, l.dst_id, l.rel_type, l.confidence,
                s.name AS src_name, s.type AS src_type, s.status AS src_status, s.props AS src_props,
                ST_Y(s.geom::geometry) AS src_lat, ST_X(s.geom::geometry) AS src_lng,
                d.name AS dst_name, d.type AS dst_type, d.status AS dst_status, d.props AS dst_props,
                ST_Y(d.geom::geometry) AS dst_lat, ST_X(d.geom::geometry) AS dst_lng
         FROM object_links l
         JOIN objects s ON s.id = l.src_id AND s.status NOT IN ('archived', 'merged')
         JOIN objects d ON d.id = l.dst_id AND d.status NOT IN ('archived', 'merged')
         WHERE (l.valid_from IS NULL OR l.valid_from <= $3::timestamptz)
           AND (l.valid_to IS NULL OR l.valid_to > $3::timestamptz)
           AND l.rel_type = ANY($2::text[])
           AND COALESCE(l.confidence, 1) >= $4::float8
           AND (l.src_id = ANY($1::uuid[]) OR l.dst_id = ANY($1::uuid[]))
         ORDER BY COALESCE(l.confidence, 1) DESC, l.created_at DESC
         LIMIT 1200`,
        [chunk, relTypes, at, minConfidence]
      );

      const frontierSet = new Set(chunk);
      for (const e of linkRes.rows) {
        const edgeId = `olink:${e.id}`;

        addObjectNode(e.src_id, e.src_type, e.src_name, {
          status: e.src_status,
          props: e.src_props,
          lat: e.src_lat != null ? Number(e.src_lat) : null,
          lng: e.src_lng != null ? Number(e.src_lng) : null,
        });
        addObjectNode(e.dst_id, e.dst_type, e.dst_name, {
          status: e.dst_status,
          props: e.dst_props,
          lat: e.dst_lat != null ? Number(e.dst_lat) : null,
          lng: e.dst_lng != null ? Number(e.dst_lng) : null,
        });

        // Only add edge if both endpoints made it into the node set (limit may drop peers).
        if (!nodeSet.has(`object:${e.src_id}`) || !nodeSet.has(`object:${e.dst_id}`)) {
          continue;
        }
        if (!edgeSet.has(edgeId)) {
          edgeSet.add(edgeId);
          const conf =
            e.confidence != null && Number.isFinite(Number(e.confidence))
              ? Number(e.confidence)
              : 1;
          edges.push({
            id: edgeId,
            source: `object:${e.src_id}`,
            target: `object:${e.dst_id}`,
            label: e.rel_type,
            confidence: conf,
          });
        }

        // Discover new nodes only from the current frontier (true BFS).
        const endpoints: Array<[string, string]> = [
          [e.src_id, e.dst_id],
          [e.dst_id, e.src_id],
        ];
        for (const [from, to] of endpoints) {
          if (!frontierSet.has(from)) continue;
          if (visited.has(to)) continue;
          if (!nodeSet.has(`object:${to}`)) continue;
          visited.add(to);
          next.push(to);
        }
      }
    }
    frontier = next;
  }

  return { nodes, edges, centerId };
}

export async function buildLegacyGraph(): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeSet = new Set<string>();

  const addNode = (id: string, type: string, label: string, data?: Record<string, any>) => {
    const key = `${type}:${id}`;
    if (nodeSet.has(key)) return;
    nodeSet.add(key);
    nodes.push({ id: key, type, label, data });
  };

  // Tracks
  const tracks = await pool.query(
    `SELECT id, platform_id, platform_name, status, latest_lon, latest_lat
     FROM v_track_summary
     WHERE status = 'active'`
  );
  for (const t of tracks.rows) {
    addNode(t.id, 'track', t.platform_name, t);
  }

  // Sensors (lon/lat derived from PostGIS location)
  const sensors = await pool.query(
    `SELECT id, name, type, status,
            ST_X(location) AS lon,
            ST_Y(location) AS lat
     FROM sensors`
  );
  for (const s of sensors.rows) {
    addNode(s.id, 'sensor', s.name, s);
  }

  // Areas
  const areas = await pool.query(
    `SELECT id, name, type FROM areas`
  );
  for (const a of areas.rows) {
    addNode(a.id, 'area', a.name, a);
  }

  // Alerts
  const alerts = await pool.query(
    `SELECT a.id, r.name AS rule_name, e.platform_id, e.area_id, e.track_id
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     WHERE a.status IN ('new', 'ack')`
  );
  for (const al of alerts.rows) {
    addNode(al.id, 'alert', al.rule_name, al);
  }

  // Edges: track detected by sensor
  const detEdges = await pool.query(
    `SELECT DISTINCT track_id, sensor_id
     FROM track_points
     WHERE sensor_id IS NOT NULL
       AND track_id IN (SELECT id FROM v_track_summary WHERE status = 'active')`
  );
  for (const e of detEdges.rows) {
    edges.push({
      id: `det-${e.track_id}-${e.sensor_id}`,
      source: `track:${e.track_id}`,
      target: `sensor:${e.sensor_id}`,
      label: 'detected_by',
    });
  }

  // Edges: track in area
  const areaEdges = await pool.query(
    `SELECT t.id AS track_id, a.id AS area_id
     FROM v_track_summary t
     CROSS JOIN areas a
     WHERE t.status = 'active'
       AND t.latest_lon IS NOT NULL
       AND t.latest_lat IS NOT NULL
       AND ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint(t.latest_lon, t.latest_lat), 4326))`
  );
  for (const e of areaEdges.rows) {
    edges.push({ id: `in-${e.track_id}-${e.area_id}`, source: `track:${e.track_id}`, target: `area:${e.area_id}`, label: 'in' });
  }

  // Edges: alert related to track
  for (const al of alerts.rows) {
    if (al.track_id) {
      edges.push({ id: `alt-track-${al.id}-${al.track_id}`, source: `alert:${al.id}`, target: `track:${al.track_id}`, label: 'related_to' });
    }
    if (al.area_id) {
      edges.push({ id: `alt-area-${al.id}-${al.area_id}`, source: `alert:${al.id}`, target: `area:${al.area_id}`, label: 'in' });
    }
  }

  // Edges: sensor in area (if location available)
  const sensorAreaEdges = await pool.query(
    `SELECT s.id AS sensor_id, a.id AS area_id
     FROM sensors s
     CROSS JOIN areas a
     WHERE s.location IS NOT NULL
       AND ST_Intersects(a.geom, s.location)`
  );
  for (const e of sensorAreaEdges.rows) {
    edges.push({ id: `sa-${e.sensor_id}-${e.area_id}`, source: `sensor:${e.sensor_id}`, target: `area:${e.area_id}`, label: 'in' });
  }

  return { nodes, edges };
}

/**
 * Shortest path between two ontology objects over object_links (undirected BFS).
 */
export async function findOntologyPath(opts: {
  fromId: string;
  toId: string;
  maxDepth?: number;
  relTypes?: string[];
  asOf?: string | Date | null;
  minConfidence?: number;
}): Promise<{
  found: boolean;
  fromId: string;
  toId: string;
  hops: number;
  path: string[];
  nodes: GraphNode[];
  edges: GraphEdge[];
}> {
  const fromId = String(opts.fromId || '').trim();
  const toId = String(opts.toId || '').trim();
  const maxDepth = Math.min(Math.max(opts.maxDepth ?? 5, 1), 8);
  const at = ontology.resolveAsOf(opts.asOf);
  const minConfidence = Math.min(
    1,
    Math.max(0, Number.isFinite(opts.minConfidence as number) ? Number(opts.minConfidence) : 0)
  );
  const relTypes =
    opts.relTypes?.length && opts.relTypes.some(Boolean)
      ? opts.relTypes.map((r) => String(r).trim()).filter(Boolean)
      : DEFAULT_REL_TYPES;

  if (!fromId || !toId) {
    return { found: false, fromId, toId, hops: 0, path: [], nodes: [], edges: [] };
  }
  if (fromId === toId) {
    const obj = await ontology.getObjectById(fromId);
    if (!obj) {
      return { found: false, fromId, toId, hops: 0, path: [], nodes: [], edges: [] };
    }
    return {
      found: true,
      fromId,
      toId,
      hops: 0,
      path: [fromId],
      nodes: [
        {
          id: `object:${obj.id}`,
          type: obj.type,
          label: obj.name || obj.type,
          data: {
            status: obj.status,
            props: obj.props,
            lat: obj.lat,
            lng: obj.lng,
          },
        },
      ],
      edges: [],
    };
  }

  type ParentEdge = {
    parentId: string;
    linkId: string;
    relType: string;
    srcId: string;
    dstId: string;
    confidence: number;
  };
  const parent = new Map<string, ParentEdge>();
  const visited = new Set<string>([fromId]);
  let frontier = [fromId];
  let found = false;

  for (let d = 0; d < maxDepth && frontier.length && !found; d++) {
    const linkRes = await pool.query(
      `SELECT l.id, l.src_id, l.dst_id, l.rel_type, l.confidence
       FROM object_links l
       JOIN objects s ON s.id = l.src_id AND s.status NOT IN ('archived', 'merged')
       JOIN objects d ON d.id = l.dst_id AND d.status NOT IN ('archived', 'merged')
       WHERE (l.valid_from IS NULL OR l.valid_from <= $3::timestamptz)
         AND (l.valid_to IS NULL OR l.valid_to > $3::timestamptz)
         AND l.rel_type = ANY($2::text[])
         AND COALESCE(l.confidence, 1) >= $4::float8
         AND (l.src_id = ANY($1::uuid[]) OR l.dst_id = ANY($1::uuid[]))
       ORDER BY COALESCE(l.confidence, 1) DESC, l.created_at DESC
       LIMIT 2000`,
      [frontier, relTypes, at, minConfidence]
    );

    const next: string[] = [];
    for (const e of linkRes.rows) {
      const a = e.src_id as string;
      const b = e.dst_id as string;
      const endpoints: Array<{ peer: string; via: string }> = [];
      if (frontier.includes(a) && !visited.has(b)) endpoints.push({ peer: b, via: a });
      if (frontier.includes(b) && !visited.has(a)) endpoints.push({ peer: a, via: b });

      for (const { peer, via } of endpoints) {
        if (visited.has(peer)) continue;
        visited.add(peer);
        parent.set(peer, {
          parentId: via,
          linkId: String(e.id),
          relType: String(e.rel_type),
          srcId: a,
          dstId: b,
          confidence:
            e.confidence != null && Number.isFinite(Number(e.confidence))
              ? Number(e.confidence)
              : 1,
        });
        next.push(peer);
        if (peer === toId) {
          found = true;
          break;
        }
      }
      if (found) break;
    }
    frontier = next;
  }

  if (!found || !parent.has(toId)) {
    return { found: false, fromId, toId, hops: 0, path: [], nodes: [], edges: [] };
  }

  const pathIds: string[] = [toId];
  const pathEdgesMeta: ParentEdge[] = [];
  let cur = toId;
  while (cur !== fromId) {
    const pe = parent.get(cur);
    if (!pe) break;
    pathEdgesMeta.push(pe);
    pathIds.push(pe.parentId);
    cur = pe.parentId;
  }
  pathIds.reverse();
  pathEdgesMeta.reverse();

  const objRes = await pool.query(
    `SELECT id, type, name, status, props,
            ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng
     FROM objects
     WHERE id = ANY($1::uuid[])`,
    [pathIds]
  );
  const byId = new Map(objRes.rows.map((r: any) => [r.id as string, r]));
  const nodes: GraphNode[] = pathIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((r: any) => ({
      id: `object:${r.id}`,
      type: r.type,
      label: r.name || r.type,
      data: {
        status: r.status,
        props: r.props,
        lat: r.lat != null ? Number(r.lat) : null,
        lng: r.lng != null ? Number(r.lng) : null,
      },
    }));

  const edges: GraphEdge[] = pathEdgesMeta.map((pe) => ({
    id: `olink:${pe.linkId}`,
    source: `object:${pe.srcId}`,
    target: `object:${pe.dstId}`,
    label: pe.relType,
    confidence: pe.confidence,
  }));

  return {
    found: true,
    fromId,
    toId,
    hops: Math.max(pathIds.length - 1, 0),
    path: pathIds,
    nodes,
    edges,
  };
}

export async function buildGraph(
  source: GraphSource = 'ontology',
  opts: {
    centerId?: string;
    depth?: number;
    relTypes?: string[];
    limit?: number;
    asOf?: string | Date | null;
    minConfidence?: number;
  } = {}
): Promise<{
  nodes: GraphNode[];
  edges: GraphEdge[];
  source: GraphSource;
  centerId?: string;
}> {
  const centerId = opts.centerId?.trim();
  if (centerId && (source === 'ontology' || source === 'all')) {
    const around = await buildOntologyGraphAround({
      centerId,
      depth: opts.depth,
      relTypes: opts.relTypes,
      limit: opts.limit,
      asOf: opts.asOf,
      minConfidence: opts.minConfidence,
    });
    if (source === 'all') {
      const legacy = await buildLegacyGraph();
      return { ...mergeGraphs(around, legacy), source, centerId };
    }
    return { nodes: around.nodes, edges: around.edges, source: 'ontology', centerId };
  }

  if (source === 'legacy') {
    const legacy = await buildLegacyGraph();
    return { ...legacy, source };
  }
  if (source === 'all') {
    const [ontologyGraph, legacy] = await Promise.all([
      buildOntologyGraph(opts.limit, opts.asOf),
      buildLegacyGraph(),
    ]);
    return { ...mergeGraphs(ontologyGraph, legacy), source };
  }
  const ontologyGraph = await buildOntologyGraph(opts.limit, opts.asOf);
  return { ...ontologyGraph, source: 'ontology' };
}

export async function getEntityContext(
  type: string,
  id: string,
  asOf?: string | Date | null
) {
  // Ontology UUIDs win when present (nodes are object:<uuid>).
  try {
    const obj = await ontology.getObjectById(id);
    if (obj) {
      const [observations, links] = await Promise.all([
        ontology.listObservations(id, 20, asOf),
        ontology.listLinks(id, asOf),
      ]);
      return { object: obj, observations, links, asOf: asOf ? ontology.resolveAsOf(asOf) : null };
    }
  } catch {
    // Tables may be missing on fresh boot — fall through to legacy.
  }

  switch (type) {
    case 'track':
      return getTrackContext(id);
    case 'area':
      return getAreaContext(id);
    case 'sensor':
      return getSensorContext(id);
    case 'alert':
      return getAlertContext(id);
    default:
      throw new Error('Unknown entity type');
  }
}

async function getTrackContext(trackId: string) {
  const track = await pool.query(`SELECT * FROM v_track_summary WHERE id = $1`, [trackId]);
  const points = await pool.query(
    `SELECT timestamp, ST_X(geom) AS lon, ST_Y(geom) AS lat, sensor_id
     FROM track_points WHERE track_id = $1 ORDER BY timestamp DESC LIMIT 10`,
    [trackId]
  );
  const sensors = await pool.query(
    `SELECT DISTINCT s.id, s.name, s.type
     FROM track_points tp
     JOIN sensors s ON s.id = tp.sensor_id
     WHERE tp.track_id = $1`,
    [trackId]
  );
  const areas = await pool.query(
    `SELECT a.id, a.name, a.type
     FROM areas a
     CROSS JOIN v_track_summary t
     WHERE t.id = $1
       AND t.latest_lon IS NOT NULL
       AND t.latest_lat IS NOT NULL
       AND ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint(t.latest_lon, t.latest_lat), 4326))`,
    [trackId]
  );
  const alerts = await pool.query(
    `SELECT a.id, r.name, a.severity, a.status
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     WHERE e.track_id = $1
        OR e.platform_id = (SELECT platform_id FROM v_track_summary WHERE id = $1)`,
    [trackId]
  );
  return { track: track.rows[0], points: points.rows, sensors: sensors.rows, areas: areas.rows, alerts: alerts.rows };
}

async function getAreaContext(areaId: string) {
  const area = await pool.query(`SELECT id, name, type FROM areas WHERE id = $1`, [areaId]);
  const tracks = await pool.query(
    `SELECT t.id, t.platform_name, t.latest_lon, t.latest_lat
     FROM v_track_summary t
     CROSS JOIN areas a
     WHERE a.id = $1
       AND t.status = 'active'
       AND t.latest_lon IS NOT NULL
       AND t.latest_lat IS NOT NULL
       AND ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint(t.latest_lon, t.latest_lat), 4326))`,
    [areaId]
  );
  const sensors = await pool.query(
    `SELECT s.id, s.name
     FROM sensors s
     CROSS JOIN areas a
     WHERE a.id = $1
       AND s.location IS NOT NULL
       AND ST_Intersects(a.geom, s.location)`,
    [areaId]
  );
  const alerts = await pool.query(
    `SELECT a.id, r.name, a.severity, a.status
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     WHERE e.area_id = $1`,
    [areaId]
  );
  return { area: area.rows[0], tracks: tracks.rows, sensors: sensors.rows, alerts: alerts.rows };
}

async function getSensorContext(sensorId: string) {
  const sensor = await pool.query(
    `SELECT id, name, type,
            ST_X(location) AS lon,
            ST_Y(location) AS lat
     FROM sensors WHERE id = $1`,
    [sensorId]
  );
  const iot = await pool.query(
    `SELECT timestamp, value_json, ST_X(geom) AS lon, ST_Y(geom) AS lat
     FROM iot_data
     WHERE sensor_id = $1
     ORDER BY timestamp DESC
     LIMIT 20`,
    [sensorId]
  );
  const tracks = await pool.query(
    `SELECT DISTINCT t.id, t.platform_name
     FROM track_points tp
     JOIN v_track_summary t ON t.id = tp.track_id
     WHERE tp.sensor_id = $1`,
    [sensorId]
  );
  return { sensor: sensor.rows[0], iot: iot.rows, tracks: tracks.rows };
}

async function getAlertContext(alertId: string) {
  const alert = await pool.query(
    `SELECT a.*, r.name AS rule_name, e.event_type, e.description,
            e.platform_id, e.track_id, e.area_id, e.sensor_id
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     WHERE a.id = $1`,
    [alertId]
  );
  return { alert: alert.rows[0] };
}
