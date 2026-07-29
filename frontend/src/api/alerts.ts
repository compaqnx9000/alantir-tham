import client from './client';
import type { Alert } from '@/types/alert';

export function getAlerts(status?: string) {
  return client.get<Alert[]>('/alerts', { params: { status } });
}

export function ackAlert(id: string) {
  return client.post<Alert>(`/alerts/${id}/ack`);
}

export function resolveAlert(id: string) {
  return client.post<Alert>(`/alerts/${id}/resolve`);
}
