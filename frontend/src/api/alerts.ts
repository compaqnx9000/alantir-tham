import client from './client';
import type { Alert } from '@/types/alert';

export function getAlerts(status?: string, before?: string, objectId?: string) {
  return client.get<Alert[]>('/alerts', { params: { status, before, objectId } });
}

export function getAlertsForObject(objectId: string, status?: string) {
  return client.get<Alert[]>('/alerts', { params: { objectId, status } });
}

export function getAlert(id: string) {
  return client.get<Alert>(`/alerts/${id}`);
}

export function ackAlert(id: string) {
  return client.post<Alert>(`/alerts/${id}/ack`);
}

export function resolveAlert(id: string) {
  return client.post<Alert>(`/alerts/${id}/resolve`);
}

export function triggerAreaEntry() {
  return client.post<{ ok: boolean; area: string; platform: string; message: string }>(
    '/simulation/trigger-entry'
  );
}
