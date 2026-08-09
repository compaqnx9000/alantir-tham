import client from './client';
import type { Track, TrackPoint } from '@/types/track';

export function getActiveTracks(asOf?: string) {
  return client.get<Track[]>('/tracks', { params: { asOf: asOf || undefined } });
}

export function getTrackPoints(trackId: string, asOf?: string) {
  return client.get<TrackPoint[]>(`/tracks/${trackId}/points`, {
    params: { asOf: asOf || undefined },
  });
}
