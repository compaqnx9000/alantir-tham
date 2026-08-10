-- Course of Action (COA) plans linked to investigations.

CREATE TABLE IF NOT EXISTS coa_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  alert_id UUID REFERENCES alerts(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'candidate'
    CHECK (status IN ('draft', 'candidate', 'selected', 'rejected', 'executed')),
  score JSONB NOT NULL DEFAULT '{}'::jsonb,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  source VARCHAR(20) NOT NULL DEFAULT 'template'
    CHECK (source IN ('ai', 'template', 'manual')),
  sop_template_id UUID REFERENCES sop_templates(id) ON DELETE SET NULL,
  result_notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coa_plans_investigation
  ON coa_plans(investigation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coa_plans_status
  ON coa_plans(investigation_id, status);

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS coa_plan_id UUID REFERENCES coa_plans(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_coa_plan
  ON tasks(coa_plan_id)
  WHERE coa_plan_id IS NOT NULL;

ALTER TABLE investigation_activity DROP CONSTRAINT IF EXISTS investigation_activity_kind_check;
ALTER TABLE investigation_activity
  ADD CONSTRAINT investigation_activity_kind_check
  CHECK (kind IN (
    'comment', 'pin', 'unpin', 'share', 'unshare',
    'map_save', 'created', 'from_alert', 'update', 'system', 'sla_escalate',
    'coa_generate', 'coa_select', 'coa_assign', 'coa_result'
  ));
