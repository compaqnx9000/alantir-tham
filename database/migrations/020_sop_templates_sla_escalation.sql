-- Multi SOP templates + task priority / SLA escalation fields.

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_tasks_due_open
  ON tasks(due_at)
  WHERE status IN ('open', 'in_progress') AND due_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);

-- Extra battle-rhythm SOP templates (keep alert_disposition as default).
INSERT INTO sop_templates (code, name, steps, is_default)
VALUES
(
  'geo_intrusion',
  '地理闯入 SOP',
  '[
    {"id":"ack","label":"确认闯入告警 Ack"},
    {"id":"locate","label":"地球定位与区域核验 Locate"},
    {"id":"identify","label":"识别目标身份 / 航迹 Identify"},
    {"id":"notify","label":"通报值班 / 协同 Notify"},
    {"id":"contain","label":"驱离或监控 Contain"},
    {"id":"resolve","label":"办结并归档 Resolve"}
  ]'::jsonb,
  false
),
(
  'vessel_anomaly',
  '船舶异常 SOP',
  '[
    {"id":"ack","label":"确认船舶异常 Ack"},
    {"id":"ais","label":"核对 AIS / 身份 AIS check"},
    {"id":"track","label":"回放轨迹与意图 Track review"},
    {"id":"correlate","label":"关联设施 / 事件 Correlate"},
    {"id":"escalate","label":"升级值守 Escalate"},
    {"id":"resolve","label":"办结 Resolve"}
  ]'::jsonb,
  false
),
(
  'sat_pass',
  '卫星过境 SOP',
  '[
    {"id":"ack","label":"确认过境窗口 Ack"},
    {"id":"cue","label":"任务规划 / 传感器 Cue"},
    {"id":"collect","label":"采集窗口 Collect"},
    {"id":"exploit","label":"判读 Exploit"},
    {"id":"disseminate","label":"分发 Disseminate"},
    {"id":"close","label":"关闭任务 Close"}
  ]'::jsonb,
  false
)
ON CONFLICT (code) DO NOTHING;

-- Allow case activity kind for SLA escalation events.
ALTER TABLE investigation_activity DROP CONSTRAINT IF EXISTS investigation_activity_kind_check;
ALTER TABLE investigation_activity
  ADD CONSTRAINT investigation_activity_kind_check
  CHECK (kind IN (
    'comment', 'pin', 'unpin', 'share', 'unshare',
    'map_save', 'created', 'from_alert', 'update', 'system', 'sla_escalate'
  ));
