import client from './client';

export interface DutyHandoff {
  id: string;
  authorId: string | null;
  authorUsername: string | null;
  body: string;
  createdAt: string;
}

export function listDutyHandoffs(limit = 30) {
  return client.get<{ ok: boolean; data: DutyHandoff[] }>('/duty/handoffs', {
    params: { limit },
  });
}

export function createDutyHandoff(body: string) {
  return client.post<{ ok: boolean; data: DutyHandoff }>('/duty/handoffs', { body });
}
