import client from './client';

export type CoaStatus = 'draft' | 'candidate' | 'selected' | 'rejected' | 'executed';
export type CoaSource = 'ai' | 'template' | 'manual';

export interface CoaScore {
  risk: number;
  cost: number;
  time: number;
  feasibility: number;
  rationale?: string;
}

export interface CoaStep {
  id: string;
  label: string;
}

export interface CoaPlan {
  id: string;
  investigationId: string;
  alertId: string | null;
  title: string;
  summary: string;
  status: CoaStatus;
  score: CoaScore;
  steps: CoaStep[];
  source: CoaSource;
  sopTemplateId: string | null;
  resultNotes: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export function listCoaPlans(investigationId: string) {
  return client.get<{ ok: boolean; data: CoaPlan[] }>(`/investigations/${investigationId}/coa`);
}

export function generateCoaPlans(
  investigationId: string,
  body?: { alertId?: string; count?: number; useAi?: boolean }
) {
  return client.post<{ ok: boolean; data: CoaPlan[] }>(
    `/investigations/${investigationId}/coa/generate`,
    body || {},
    { timeout: 90_000 }
  );
}

export function selectCoaPlan(investigationId: string, planId: string) {
  return client.post<{ ok: boolean; data: CoaPlan }>(
    `/investigations/${investigationId}/coa/${planId}/select`
  );
}

export function assignCoaPlan(
  investigationId: string,
  planId: string,
  body?: { assignee?: string }
) {
  return client.post<{
    ok: boolean;
    data: { plan: CoaPlan; tasks: { id: string; title: string }[] };
  }>(`/investigations/${investigationId}/coa/${planId}/assign`, body || {});
}

export function writeCoaResult(
  investigationId: string,
  planId: string,
  body: { resultNotes: string; markExecuted?: boolean }
) {
  return client.patch<{ ok: boolean; data: CoaPlan }>(
    `/investigations/${investigationId}/coa/${planId}/result`,
    body
  );
}
