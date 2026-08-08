-- Investigation ownership + sharing (multi-user THAM baseline).
-- Also stamp ontology objects with created_by for ACL hooks.

ALTER TABLE investigations
  ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS visibility VARCHAR(20) NOT NULL DEFAULT 'private';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'investigations_visibility_check'
  ) THEN
    ALTER TABLE investigations
      ADD CONSTRAINT investigations_visibility_check
      CHECK (visibility IN ('private', 'shared', 'org'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS investigation_members (
  investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'viewer'
    CHECK (role IN ('viewer', 'editor', 'owner')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (investigation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_investigation_members_user
  ON investigation_members(user_id);

ALTER TABLE objects
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_objects_created_by ON objects(created_by);

-- Backfill orphan cases to admin so existing demos remain usable.
UPDATE investigations i
SET owner_id = u.id
FROM users u
WHERE i.owner_id IS NULL
  AND u.username = 'admin';

INSERT INTO investigation_members (investigation_id, user_id, role)
SELECT i.id, i.owner_id, 'owner'
FROM investigations i
WHERE i.owner_id IS NOT NULL
ON CONFLICT (investigation_id, user_id) DO NOTHING;

COMMENT ON COLUMN investigations.owner_id IS 'Primary owner; members grant shared access.';
COMMENT ON TABLE investigation_members IS 'Investigation ACL: viewer | editor | owner.';
COMMENT ON COLUMN objects.created_by IS 'User who created the object (null = system/ingest).';
