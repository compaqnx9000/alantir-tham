import client from './client';

export interface AuditEntry {
  id: string;
  createdAt: string;
  actorId: string | null;
  actorUsername: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  investigationId: string | null;
  summary: string;
  detail: Record<string, any>;
  ip: string | null;
  userAgent: string | null;
  success: boolean;
}

export function listAudit(params?: {
  limit?: number;
  action?: string;
  actorId?: string;
  investigationId?: string;
  entityType?: string;
  entityId?: string;
  success?: boolean;
}) {
  return client.get<{ ok: boolean; data: AuditEntry[] }>('/audit', { params });
}
