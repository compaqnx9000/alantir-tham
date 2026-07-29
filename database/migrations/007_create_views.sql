CREATE OR REPLACE VIEW v_track_summary AS
SELECT
  t.id,
  t.platform_id,
  p.name AS platform_name,
  p.type AS platform_type,
  t.status,
  t.start_time,
  t.end_time,
  t.confidence,
  latest.timestamp AS latest_time,
  ST_X(latest.geom) AS latest_lon,
  ST_Y(latest.geom) AS latest_lat,
  latest.altitude AS latest_altitude,
  latest.speed AS latest_speed,
  latest.heading AS latest_heading
FROM tracks t
LEFT JOIN platforms p ON p.id = t.platform_id
LEFT JOIN LATERAL (
  SELECT *
  FROM track_points tp
  WHERE tp.track_id = t.id
  ORDER BY tp.timestamp DESC
  LIMIT 1
) latest ON TRUE;

CREATE OR REPLACE VIEW v_active_targets AS
SELECT
  ts.*
FROM v_track_summary ts
WHERE ts.status = 'active';

CREATE OR REPLACE VIEW v_iot_latest AS
SELECT
  s.id AS sensor_id,
  s.name AS sensor_name,
  s.type AS sensor_type,
  d.id AS latest_data_id,
  d.timestamp,
  d.value_json,
  ST_X(d.geom) AS lon,
  ST_Y(d.geom) AS lat
FROM sensors s
LEFT JOIN LATERAL (
  SELECT *
  FROM iot_data d
  WHERE d.sensor_id = s.id
  ORDER BY d.timestamp DESC
  LIMIT 1
) d ON TRUE
WHERE s.type = 'iot';
