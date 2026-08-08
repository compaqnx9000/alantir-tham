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
  area_id?: string | null;
  rule_area_id?: string | null;
  event_lat?: number | null;
  event_lng?: number | null;
  area_object_id?: string | null;
  sla_ack_minutes?: number | null;
  sla_resolve_minutes?: number | null;
  sop_template_id?: string | null;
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
  sop_template_id?: string | null;
  sla_ack_minutes?: number | null;
  sla_resolve_minutes?: number | null;
}
