import { pool } from '../../db';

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
}

export async function buildGraph(): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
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

  // Sensors
  const sensors = await pool.query(
    `SELECT id, name, type, status, lon, lat FROM sensors`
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
     WHERE track_id IN (SELECT id FROM v_track_summary WHERE status = 'active')`
  );
  for (const e of detEdges.rows) {
    edges.push({ id: `det-${e.track_id}-${e.sensor_id}`, source: `track:${e.track_id}`, target: `sensor:${e.sensor_id}`, label: 'detected_by' });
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
     WHERE s.lon IS NOT NULL
       AND s.lat IS NOT NULL
       AND ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint(s.lon, s.lat), 4326))`
  );
  for (const e of sensorAreaEdges.rows) {
    edges.push({ id: `sa-${e.sensor_id}-${e.area_id}`, source: `sensor:${e.sensor_id}`, target: `area:${e.area_id}`, label: 'in' });
  }

  return { nodes, edges };
}

export async function getEntityContext(type: string, id: string) {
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
       AND s.lon IS NOT NULL
       AND s.lat IS NOT NULL
       AND ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint(s.lon, s.lat), 4326))`,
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
  const sensor = await pool.query(`SELECT id, name, type, lon, lat FROM sensors WHERE id = $1`, [sensorId]);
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
