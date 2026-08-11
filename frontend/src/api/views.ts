import client from './client';
import type { CopViewState } from '@/utils/copView';

export type ViewVisibility = 'private' | 'shared' | 'org';

export interface SharedView {
  id: string;
  name: string;
  ownerId: string | null;
  ownerName: string | null;
  visibility: ViewVisibility;
  investigationId: string | null;
  state: CopViewState | Record<string, any>;
  createdAt: string;
  updatedAt: string;
  myAccess: 'owner' | 'member' | 'org' | 'none';
}

export function listSharedViews() {
  return client.get<{ ok: boolean; data: SharedView[] }>('/views');
}

export function getSharedView(id: string) {
  return client.get<{ ok: boolean; data: SharedView }>(`/views/${id}`);
}

export function createSharedView(body: {
  name: string;
  state: CopViewState | Record<string, any>;
  visibility?: ViewVisibility;
  investigationId?: string | null;
}) {
  return client.post<{ ok: boolean; data: SharedView }>('/views', body);
}

export function deleteSharedView(id: string) {
  return client.delete<{ ok: boolean }>(`/views/${id}`);
}

export function shareSharedView(id: string, userId: string) {
  return client.post<{ ok: boolean; data: SharedView }>(`/views/${id}/members`, { userId });
}
