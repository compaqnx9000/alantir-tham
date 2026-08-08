import client from './client';

export type TaskStatus = 'open' | 'in_progress' | 'done' | 'cancelled';

export interface SopStep {
  id: string;
  label: string;
  done: boolean;
  doneAt?: string | null;
}

export interface Task {
  id: string;
  alertId: string | null;
  objectId: string | null;
  investigationId: string | null;
  title: string;
  status: TaskStatus;
  assignee: string | null;
  assigneeName?: string | null;
  dueAt: string | null;
  notes: string;
  sopTemplateId?: string | null;
  sopProgress?: SopStep[];
  createdAt: string;
  updatedAt: string;
  alertRuleName?: string | null;
  objectName?: string | null;
  objectType?: string | null;
  slaState?: 'ok' | 'soon' | 'overdue' | 'none';
}

export interface TaskAssignee {
  id: string;
  username: string;
  displayName: string;
}

export function listTasks(params?: {
  alertId?: string;
  objectId?: string;
  investigationId?: string;
  status?: string;
  limit?: number;
}) {
  return client.get<{ ok: boolean; data: Task[] }>('/tasks', { params });
}

export function listTaskAssignees() {
  return client.get<{ ok: boolean; data: TaskAssignee[] }>('/tasks/assignees');
}

export function createTask(body: {
  title: string;
  alertId?: string;
  objectId?: string;
  investigationId?: string;
  assignee?: string;
  dueAt?: string;
  notes?: string;
  status?: TaskStatus;
}) {
  return client.post<{ ok: boolean; data: Task }>('/tasks', body);
}

export function createTaskFromAlert(
  alertId: string,
  body?: {
    assignee?: string;
    notes?: string;
    objectId?: string;
    investigationId?: string;
  }
) {
  return client.post<{ ok: boolean; data: Task }>(`/tasks/from-alert/${alertId}`, body || {});
}

export function updateTask(
  id: string,
  body: Partial<{
    title: string;
    status: TaskStatus;
    assignee: string | null;
    dueAt: string | null;
    notes: string;
    objectId: string | null;
    investigationId: string | null;
    sopProgress: SopStep[];
  }>
) {
  return client.patch<{ ok: boolean; data: Task }>(`/tasks/${id}`, body);
}

export function toggleTaskSopStep(taskId: string, stepId: string, done?: boolean) {
  return client.patch<{ ok: boolean; data: Task }>(`/tasks/${taskId}/sop/${stepId}`, {
    done,
  });
}
