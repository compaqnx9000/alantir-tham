import client from './client';

export type WatchTargetType = 'object' | 'area' | 'alert_rule';

export interface WatchItem {
  id: string;
  userId: string;
  targetType: WatchTargetType;
  targetId: string;
  note: string;
  notifyEnabled?: boolean;
  notifyWebhook?: string;
  notifyEmail?: string;
  lastHitAt?: string | null;
  createdAt: string;
  targetName?: string | null;
  targetObjectType?: string | null;
}

export interface WatchHit {
  id: string;
  watchItemId: string;
  userId: string;
  alertId: string | null;
  kind: string;
  summary: string;
  detail: Record<string, any>;
  createdAt: string;
  readAt?: string | null;
  targetType?: WatchTargetType;
  targetId?: string;
  targetName?: string | null;
}

export function listWatchItems() {
  return client.get<{ ok: boolean; data: WatchItem[] }>('/watchlists');
}

export function listWatchHits(limit = 50, watchItemId?: string | null) {
  return client.get<{ ok: boolean; data: WatchHit[] }>('/watchlists/hits', {
    params: {
      limit,
      ...(watchItemId ? { watchItemId } : {}),
    },
  });
}

export function markWatchHitsRead(body: {
  all?: boolean;
  hitIds?: string[];
  watchItemId?: string;
}) {
  return client.post<{ ok: boolean; data: { count: number } }>('/watchlists/hits/read', body);
}

export function checkWatching(targetType: WatchTargetType, targetId: string) {
  return client.get<{ ok: boolean; data: { watching: boolean } }>('/watchlists/check', {
    params: { targetType, targetId },
  });
}

export function addWatch(body: {
  targetType: WatchTargetType;
  targetId: string;
  note?: string;
}) {
  return client.post<{ ok: boolean; data: WatchItem }>('/watchlists', body);
}

export function patchWatch(
  id: string,
  body: {
    note?: string;
    notifyEnabled?: boolean;
    notifyWebhook?: string;
    notifyEmail?: string;
  }
) {
  return client.patch<{ ok: boolean; data: WatchItem }>(`/watchlists/${id}`, body);
}

export function removeWatch(id: string) {
  return client.delete<{ ok: boolean }>(`/watchlists/${id}`);
}

export function removeWatchByTarget(targetType: WatchTargetType, targetId: string) {
  return client.delete<{ ok: boolean }>(
    `/watchlists/by-target/${targetType}/${targetId}`
  );
}
