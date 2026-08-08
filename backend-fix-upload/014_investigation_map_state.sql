-- Persist COP camera + layer snapshot on investigations (shared workspace seed).

ALTER TABLE investigations
  ADD COLUMN IF NOT EXISTS map_state JSONB NOT NULL DEFAULT '{}'::jsonb;
