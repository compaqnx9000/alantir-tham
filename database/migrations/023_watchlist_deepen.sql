-- Watchlist deepen: notify prefs, last hit, unread hits.

ALTER TABLE watch_items
  ADD COLUMN IF NOT EXISTS notify_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS last_hit_at TIMESTAMPTZ;

ALTER TABLE watch_hits
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_watch_hits_user_unread
  ON watch_hits(user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_watch_items_last_hit
  ON watch_items(user_id, last_hit_at DESC NULLS LAST);
