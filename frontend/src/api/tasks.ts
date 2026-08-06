import client from './client';

export type TaskStatus = 'open' | 'in_progress' | 'done' | 'cancelled';

export interface Task {
  id: string;
  alertId: string | null;
  objectId: string | null;
  title: string;
  status: TaskStatus;
  assignee: string | null;
  dueAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  alertRuleName?: string | null;
  objectName?: string | null;
  objectType?: string | null;
}

export function listTasks(params?: {
  alertId?: string;
  objectId?: string;
  status?: string;
  limit?: number;
}) {
  return client.get<{ ok: boolean; data: Task[] }>('/tasks', { params });
}

export function createTask(body: {
  title: string;
  alertId?: string;
  objectId?: string;
  assignee?: string;
  notes?: string;
  status?: TaskStatus;
}) {
  return client.post<{ ok: boolean; data: Task }>('/tasks', body);
}

export function createTaskFromAlert(
  alertId: string,
  body?: { assignee?: string; notes?: string; objectId?: string }
) {
  return client.post<{ ok: boolean; data: Task }>(`/tasks/from-alert/${alertId}`, body || {});
}

export function updateTask(
  id: string,
  body: Partial<{
    title: string;
    status: TaskStatus;
    assignee: string | null;
    notes: string;
    objectId: string | null;
  }>
) {
  return client.patch<{ ok: boolean; data: Task }>(`/tasks/${id}`, body);
}
