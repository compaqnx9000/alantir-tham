-- 样本传感器
INSERT INTO sensors (name, type, status, location, config, metadata) VALUES
('UAV-Ground-Station-01', 'uav', 'active', ST_SetSRID(ST_MakePoint(116.397, 39.916), 4326), '{"range": 50000}', '{}'),
('IoT-Sensor-01', 'iot', 'active', ST_SetSRID(ST_MakePoint(116.40, 39.92), 4326), '{}', '{"deployed_at": "2026-01-01"}'),
('Coastal-Radar-01', 'radar', 'active', ST_SetSRID(ST_MakePoint(117.30, 38.97), 4326), '{"band": "X"}', '{}')
ON CONFLICT DO NOTHING;

-- 样本平台
INSERT INTO platforms (name, type, attributes) VALUES
('UAV-001', 'uav', '{"model": "MQ-9"}'),
('Vessel-001', 'ship', '{"type": "cargo", "mmsi": "123456789"}')
ON CONFLICT DO NOTHING;

-- 样本区域
INSERT INTO areas (name, type, geom, attributes) VALUES
('Beijing AOI', 'aoi', ST_GeomFromText('POLYGON((116.30 39.85, 116.45 39.85, 116.45 39.98, 116.30 39.98, 116.30 39.85))', 4326), '{}'),
('No-Fly-Zone-01', 'no_fly', ST_GeomFromText('POLYGON((116.35 39.88, 116.40 39.88, 116.40 39.92, 116.35 39.92, 116.35 39.88))', 4326), '{}')
ON CONFLICT DO NOTHING;

-- 样本卫星
INSERT INTO satellites (name, norad_id, tle_line1, tle_line2, attributes) VALUES
('ISS', '25544', '1 25544U 98067A   20148.12345678  .00000000  00000-0  00000-0 0  9992', '2 25544  51.6462  90.0000 0001234  0.0000  0.0000 15.48999999  1234', '{}')
ON CONFLICT DO NOTHING;

-- 样本轨迹
INSERT INTO tracks (platform_id, start_time, end_time, status, confidence)
SELECT id, NOW() - INTERVAL '30 minutes', NULL, 'active', 0.95
FROM platforms
WHERE name = 'UAV-001';

-- 样本轨迹点
INSERT INTO track_points (track_id, timestamp, geom, altitude, speed, heading, sensor_id, confidence)
SELECT
  t.id,
  NOW() - INTERVAL '30 minutes' + (i.minutes || ' minutes')::INTERVAL,
  ST_SetSRID(ST_MakePoint(116.30 + i.lon_offset, 39.85 + i.lat_offset), 4326),
  300,
  80,
  45,
  (SELECT id FROM sensors WHERE name = 'UAV-Ground-Station-01'),
  0.9
FROM tracks t,
     (VALUES
       (0, 0.0, 0.0),
       (5, 0.01, 0.005),
       (10, 0.02, 0.01),
       (15, 0.03, 0.015),
       (20, 0.04, 0.02)
     ) AS i(minutes, lon_offset, lat_offset)
WHERE t.platform_id = (SELECT id FROM platforms WHERE name = 'UAV-001');

-- 样本 IoT 数据
INSERT INTO iot_data (sensor_id, timestamp, geom, value_json)
SELECT id, NOW() - INTERVAL '2 minutes', location, '{"temperature": 25.6, "humidity": 60, "battery": 87}'
FROM sensors WHERE name = 'IoT-Sensor-01';

INSERT INTO iot_data (sensor_id, timestamp, geom, value_json)
SELECT id, NOW() - INTERVAL '5 minutes', location, '{"temperature": 26.1, "humidity": 58, "battery": 85}'
FROM sensors WHERE name = 'IoT-Sensor-01';

-- 样本告警规则
INSERT INTO alert_rules (name, rule_type, conditions, severity, area_id, enabled)
VALUES
('进入禁飞区告警', 'area', '{"type": "enter", "action": "alert"}', 5, (SELECT id FROM areas WHERE name = 'No-Fly-Zone-01'), true),
('IoT温度过高', 'custom', '{"path": "temperature", "operator": ">", "threshold": 80}', 3, NULL, true)
ON CONFLICT DO NOTHING;
