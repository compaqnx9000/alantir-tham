-- User watchlists: monitor objects / areas / alert rules; record hits on alert fire.

CREATE TABLE IF NOT EXISTS watch_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type VARCHAR(20) NOT NULL
    CHECK (target_type IN ('object', 'area', 'alert_rule')),
  target_id UUID NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_watch_items_user
  ON watch_items(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_watch_items_target
  ON watch_items(target_type, target_id);

CREATE TABLE IF NOT EXISTS watch_hits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  watch_item_id UUID NOT NULL REFERENCES watch_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alert_id UUID REFERENCES alerts(id) ON DELETE SET NULL,
  kind VARCHAR(40) NOT NULL DEFAULT 'alert',
  summary TEXT NOT NULL DEFAULT '',
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_watch_hits_user_time
  ON watch_hits(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_watch_hits_item_time
  ON watch_hits(watch_item_id, created_at DESC);

COMMENT ON TABLE watch_items IS 'Per-user watchlist targets (object / area / alert_rule).';
COMMENT ON TABLE watch_hits IS 'Hits when a watched target matches a fired alert.';
