export interface Alert {
  id: string;
  rule_id: string;
  event_id: string;
  severity: number;
  status: string;
  created_at: string;
  acked_by: string | null;
  acked_at: string | null;
  resolved_at: string | null;
  rule_name: string;
  rule_type: string;
  event_type: string;
  description: string;
}

export interface AlertRule {
  id: string;
  name: string;
  rule_type: string;
  description: string;
  conditions: Record<string, any>;
  severity: number;
  area_id: string | null;
  enabled: boolean;
  created_at: string;
}
