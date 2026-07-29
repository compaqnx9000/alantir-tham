import client from './client';
import type { AlertRule } from '@/types/alert';

export function getRules() {
  return client.get<AlertRule[]>('/alert-rules');
}

export function createRule(rule: Partial<AlertRule>) {
  return client.post<AlertRule>('/alert-rules', rule);
}

export function deleteRule(id: string) {
  return client.delete(`/alert-rules/${id}`);
}
