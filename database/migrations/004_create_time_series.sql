CREATE TABLE IF NOT EXISTS tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform_id UUID REFERENCES platforms(id) ON DELETE SET NULL,
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  sources JSONB NOT NULL DEFAULT '[]',
  confidence REAL NOT NULL DEFAULT 0.0,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','lost')),
  attributes JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tracks_platform_id ON tracks(platform_id);
CREATE INDEX IF NOT EXISTS idx_tracks_status ON tracks(status);

CREATE TABLE IF NOT EXISTS track_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  track_id UUID NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  geom geometry(POINT, 4326) NOT NULL,
  altitude REAL,
  speed REAL,
  heading REAL,
  velocity JSONB,
  sensor_id UUID REFERENCES sensors(id) ON DELETE SET NULL,
  confidence REAL NOT NULL DEFAULT 0.0,
  attributes JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_track_points_track_id ON track_points(track_id);
CREATE INDEX IF NOT EXISTS idx_track_points_timestamp ON track_points(timestamp);
CREATE INDEX IF NOT EXISTS idx_track_points_geom ON track_points USING GIST (geom);

CREATE TABLE IF NOT EXISTS iot_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sensor_id UUID NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  geom geometry(POINT, 4326),
  value_json JSONB NOT NULL,
  received_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_iot_data_sensor_id ON iot_data(sensor_id);
CREATE INDEX IF NOT EXISTS idx_iot_data_timestamp ON iot_data(timestamp);
CREATE INDEX IF NOT EXISTS idx_iot_data_geom ON iot_data USING GIST (geom);

CREATE TABLE IF NOT EXISTS satellite_orbits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  satellite_id UUID NOT NULL REFERENCES satellites(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL,
  geom geometry(POINT, 4326) NOT NULL,
  altitude REAL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_satellite_orbits_satellite_id ON satellite_orbits(satellite_id);
CREATE INDEX IF NOT EXISTS idx_satellite_orbits_timestamp ON satellite_orbits(timestamp);
CREATE INDEX IF NOT EXISTS idx_satellite_orbits_geom ON satellite_orbits USING GIST (geom);
