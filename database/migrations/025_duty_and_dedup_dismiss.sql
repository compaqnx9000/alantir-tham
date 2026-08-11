-- Dedup dismissals (multi-user “not a duplicate”) + duty handoff notes.

CREATE TABLE IF NOT EXISTS object_dedup_dismissals (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  object_a UUID NOT NULL,
  object_b UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, object_a, object_b),
  CONSTRAINT object_dedup_order CHECK (object_a < object_b)
);

CREATE INDEX IF NOT EXISTS idx_dedup_dismiss_obj
  ON object_dedup_dismissals (object_a, object_b);

CREATE TABLE IF NOT EXISTS duty_handoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_username VARCHAR(80),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_duty_handoffs_created
  ON duty_handoffs (created_at DESC);

COMMENT ON TABLE object_dedup_dismissals IS 'Per-user rejected same_as / duplicate suggestions.';
COMMENT ON TABLE duty_handoffs IS 'Shift handoff notes for the duty desk.';
