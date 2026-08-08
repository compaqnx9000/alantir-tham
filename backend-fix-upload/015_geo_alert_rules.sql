-- Complex geo alerts: leave / dwell / vessel↔facility approach.
-- Extends rule_type CHECK and adds presence/cooldown latch table.

ALTER TABLE alert_rules DROP CONSTRAINT IF EXISTS alert_rules_rule_type_check;
ALTER TABLE alert_rules ADD CONSTRAINT alert_rules_rule_type_check
  CHECK (rule_type IN ('area', 'speed', 'offline', 'custom', 'proximity'));

-- Presence / latch state for enter-leave-dwell and proximity cooldown.
CREATE TABLE IF NOT EXISTS alert_rule_state (
  rule_id UUID NOT NULL REFERENCES alert_rules(id) ON DELETE CASCADE,
  subject_key TEXT NOT NULL,
  area_id UUID REFERENCES areas(id) ON DELETE CASCADE,
  peer_object_id UUID REFERENCES objects(id) ON DELETE CASCADE,
  inside BOOLEAN NOT NULL DEFAULT false,
  entered_at TIMESTAMPTZ,
  last_fired_at TIMESTAMPTZ,
  props JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (rule_id, subject_key)
);

CREATE INDEX IF NOT EXISTS idx_alert_rule_state_inside
  ON alert_rule_state(rule_id) WHERE inside = true;

CREATE INDEX IF NOT EXISTS idx_alert_rule_state_peer
  ON alert_rule_state(peer_object_id) WHERE peer_object_id IS NOT NULL;

COMMENT ON TABLE alert_rule_state IS
  'Geo alert latches: inside/entered_at for dwell; last_fired_at for proximity cooldown.';
