-- Case activity feed + server-side shared COP views (multi-user collab).

CREATE TABLE IF NOT EXISTS investigation_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_username VARCHAR(80),
  kind VARCHAR(40) NOT NULL DEFAULT 'comment'
    CHECK (kind IN (
      'comment', 'pin', 'unpin', 'share', 'unshare',
      'map_save', 'created', 'from_alert', 'update', 'system'
    )),
  body TEXT NOT NULL DEFAULT '',
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_activity_case_time
  ON investigation_activity(investigation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inv_activity_actor
  ON investigation_activity(actor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS shared_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  visibility VARCHAR(20) NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'shared', 'org')),
  investigation_id UUID REFERENCES investigations(id) ON DELETE SET NULL,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shared_views_owner ON shared_views(owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_views_visibility ON shared_views(visibility);

CREATE TABLE IF NOT EXISTS shared_view_members (
  view_id UUID NOT NULL REFERENCES shared_views(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (view_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_shared_view_members_user ON shared_view_members(user_id);

COMMENT ON TABLE investigation_activity IS 'Case timeline: comments + operational events.';
COMMENT ON TABLE shared_views IS 'Server COP view presets with ACL (private|shared|org).';
