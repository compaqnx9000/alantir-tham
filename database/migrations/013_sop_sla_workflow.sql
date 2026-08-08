-- SOP templates + SLA on rules + task↔investigation / checklist linkage

CREATE TABLE IF NOT EXISTS sop_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  steps JSONB NOT NULL DEFAULT '[]',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO sop_templates (code, name, steps, is_default)
VALUES (
  'alert_disposition',
  '告警处置 SOP',
  '[
    {"id":"ack","label":"确认告警 Ack"},
    {"id":"locate","label":"地球定位核验 Locate"},
    {"id":"assess","label":"评估态势与关联对象 Assess"},
    {"id":"escalate","label":"升级或遏制 Escalate / contain"},
    {"id":"resolve","label":"办结告警与任务 Resolve & close"}
  ]'::jsonb,
  true
)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE alert_rules
  ADD COLUMN IF NOT EXISTS sop_template_id UUID REFERENCES sop_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sla_ack_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS sla_resolve_minutes INTEGER;

-- Severity-based defaults when rule SLA is null (applied in app code):
-- L5=30m L4=60m L3=120m L2=240m L1=480m

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS investigation_id UUID REFERENCES investigations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sop_template_id UUID REFERENCES sop_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sop_progress JSONB NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_tasks_investigation ON tasks(investigation_id);
CREATE INDEX IF NOT EXISTS idx_alert_rules_sop ON alert_rules(sop_template_id);

-- Point existing rules at default SOP (best-effort)
UPDATE alert_rules
SET sop_template_id = (SELECT id FROM sop_templates WHERE is_default = true LIMIT 1)
WHERE sop_template_id IS NULL;
