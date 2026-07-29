import client from './client';
import type { Track, TrackPoint } from '@/types/track';

export function getActiveTracks() {
  return client.get<Track[]>('/tracks');
}

export function getTrackPoints(trackId: string) {
  return client.get<TrackPoint[]>(`/tracks/${trackId}/points`);
}
