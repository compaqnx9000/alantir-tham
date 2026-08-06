-- Ontology Lite: unified objects, relations, observations, aliases.
-- Extends existing platforms/tracks/events without replacing them.

CREATE TABLE IF NOT EXISTS objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(50) NOT NULL CHECK (type IN (
    'vessel', 'facility', 'event', 'area', 'country', 'platform', 'aircraft', 'satellite', 'sensor', 'unknown'
  )),
  name VARCHAR(200) NOT NULL DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'merged', 'archived')),
  props JSONB NOT NULL DEFAULT '{}',
  geom geometry(POINT, 4326),
  first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_objects_type ON objects(type);
CREATE INDEX IF NOT EXISTS idx_objects_status ON objects(status);
CREATE INDEX IF NOT EXISTS idx_objects_last_seen ON objects(last_seen DESC);
CREATE INDEX IF NOT EXISTS idx_objects_name ON objects(name);
CREATE INDEX IF NOT EXISTS idx_objects_props ON objects USING GIN (props);
CREATE INDEX IF NOT EXISTS idx_objects_geom ON objects USING GIST (geom);

CREATE TABLE IF NOT EXISTS object_aliases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  scheme VARCHAR(40) NOT NULL,
  value VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scheme, value)
);

CREATE INDEX IF NOT EXISTS idx_object_aliases_object ON object_aliases(object_id);

CREATE TABLE IF NOT EXISTS object_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  src_id UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  dst_id UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  rel_type VARCHAR(50) NOT NULL,
  confidence REAL NOT NULL DEFAULT 1.0 CHECK (confidence >= 0 AND confidence <= 1),
  valid_from TIMESTAMPTZ,
  valid_to TIMESTAMPTZ,
  props JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (src_id <> dst_id)
);

CREATE INDEX IF NOT EXISTS idx_object_links_src ON object_links(src_id);
CREATE INDEX IF NOT EXISTS idx_object_links_dst ON object_links(dst_id);
CREATE INDEX IF NOT EXISTS idx_object_links_type ON object_links(rel_type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_object_links_unique_active
  ON object_links(src_id, dst_id, rel_type)
  WHERE valid_to IS NULL;

CREATE TABLE IF NOT EXISTS observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  source VARCHAR(80) NOT NULL,
  external_id VARCHAR(120),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  geom geometry(POINT, 4326),
  payload JSONB NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_observations_object_time
  ON observations(object_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_observations_source_time
  ON observations(source, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_observations_geom ON observations USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_observations_external
  ON observations(source, external_id)
  WHERE external_id IS NOT NULL;
