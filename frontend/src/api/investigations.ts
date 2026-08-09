import client from './client';

export type InvestigationStatus = 'open' | 'closed' | 'archived';

export interface Investigation {
  id: string;
  title: string;
  status: InvestigationStatus;
  notes: string;
  mapState?: Record<string, any>;
  ownerId?: string | null;
  visibility?: 'private' | 'shared' | 'org';
  myRole?: string | null;
  createdAt: string;
  updatedAt: string;
  objectCount?: number;
}

export interface InvestigationMember {
  userId: string;
  username: string;
  displayName: string;
  role: 'viewer' | 'editor' | 'owner';
  createdAt: string;
}

export interface InvestigationObject {
  investigationId: string;
  objectId: string;
  note: string;
  pinnedAt: string;
  objectName: string | null;
  objectType: string | null;
  lat: number | null;
  lng: number | null;
}

export interface InvestigationDetail {
  investigation: Investigation;
  objects: InvestigationObject[];
}

export function listInvestigations(limit = 50) {
  return client.get<{ ok: boolean; data: Investigation[] }>('/investigations', {
    params: { limit },
  });
}

export function getInvestigation(id: string) {
  return client.get<{ ok: boolean; data: InvestigationDetail }>(`/investigations/${id}`);
}

export function createInvestigation(body: { title: string; notes?: string }) {
  return client.post<{ ok: boolean; data: Investigation }>('/investigations', body);
}

export function updateInvestigation(
  id: string,
  body: Partial<{
    title: string;
    status: InvestigationStatus;
    notes: string;
    mapState: Record<string, any>;
  }>
) {
  return client.patch<{ ok: boolean; data: Investigation }>(`/investigations/${id}`, body);
}

export function ensureDefaultInvestigation() {
  return client.post<{ ok: boolean; data: Investigation }>('/investigations/ensure-default');
}

export function pinObjectToInvestigation(
  investigationId: string,
  body: { objectId: string; note?: string }
) {
  return client.post<{ ok: boolean; data: InvestigationDetail }>(
    `/investigations/${investigationId}/objects`,
    body
  );
}

export function unpinObjectFromInvestigation(investigationId: string, objectId: string) {
  return client.delete<{ ok: boolean; data: InvestigationDetail }>(
    `/investigations/${investigationId}/objects/${objectId}`
  );
}

export function deleteInvestigation(id: string) {
  return client.delete<{ ok: boolean }>(`/investigations/${id}`);
}

export interface InvestigateFromAlertResult {
  investigation: Investigation;
  objects: InvestigationObject[];
  task: {
    id: string;
    title: string;
    objectId: string | null;
    alertId: string | null;
    notes: string;
    status: string;
    dueAt?: string | null;
    assignee?: string | null;
    assigneeName?: string | null;
    investigationId?: string | null;
    sopProgress?: Array<{ id: string; label: string; done: boolean }>;
    slaState?: string;
  };
  pinned: string[];
  acked: boolean;
  reused?: boolean;
}

/** Closed-loop: task + SOP + case + pin evidence (+ ack). */
export function investigateFromAlert(
  alertId: string,
  body?: { assignee?: string; userId?: string; ack?: boolean; investigationId?: string }
) {
  return client.post<{ ok: boolean; data: InvestigateFromAlertResult }>(
    `/investigations/from-alert/${alertId}`,
    body || {}
  );
}

export function listInvestigationMembers(investigationId: string) {
  return client.get<{ ok: boolean; data: InvestigationMember[] }>(
    `/investigations/${investigationId}/members`
  );
}

export function addInvestigationMember(
  investigationId: string,
  body: { userId: string; role?: 'viewer' | 'editor' | 'owner' }
) {
  return client.post<{ ok: boolean; data: InvestigationMember[] }>(
    `/investigations/${investigationId}/members`,
    body
  );
}

export function removeInvestigationMember(investigationId: string, userId: string) {
  return client.delete<{ ok: boolean; data: InvestigationMember[] }>(
    `/investigations/${investigationId}/members/${userId}`
  );
}

export interface InvestigationActivity {
  id: string;
  investigationId: string;
  actorId: string | null;
  actorUsername: string | null;
  kind: string;
  body: string;
  detail: Record<string, any>;
  createdAt: string;
}

export function listInvestigationActivity(investigationId: string, limit = 50) {
  return client.get<{ ok: boolean; data: InvestigationActivity[] }>(
    `/investigations/${investigationId}/activity`,
    { params: { limit } }
  );
}

export function postInvestigationComment(investigationId: string, body: string) {
  return client.post<{
    ok: boolean;
    data: InvestigationActivity[];
    created?: InvestigationActivity;
  }>(`/investigations/${investigationId}/activity`, { body });
}
