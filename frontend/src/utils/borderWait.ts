import type { BorderWaitFeature } from '@/types/borderWait';
import { publicUrl } from '@/utils/publicUrl';
import { parseDelayMinutes, parseLanesOpen } from '@/types/borderWait';

export const BWT_API_URL = '/bwt/api/waittimes';
export const BORDER_COORDS_URL = publicUrl('data/border-ports-coords.json');

interface PortCoord {
  portNumber: string;
  portName?: string;
  crossingName?: string;
  lat: number;
  lng: number;
}

function laneStatus(lane: any): string {
  return String(lane?.operational_status || '').trim();
}

/** Reject missing / Null Island (0,0) coordinates. */
function isValidCoord(lat: number, lng: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return true;
}

function pickDelay(...lanes: any[]): number | null {
  let best: number | null = null;
  for (const lane of lanes) {
    const d = parseDelayMinutes(lane?.delay_minutes);
    if (d == null) continue;
    if (best == null || d > best) best = d;
  }
  return best;
}

/**
 * Join live CBP Border Wait Times with static port coordinates.
 * Focus: Mexican Border (美墨).
 */
export function buildBorderWaitFeatures(
  waitRows: any[],
  coords: PortCoord[]
): BorderWaitFeature[] {
  const byPort = new Map<string, PortCoord>();
  for (const c of coords) {
    if (!c?.portNumber) continue;
    byPort.set(String(c.portNumber), c);
  }

  const out: BorderWaitFeature[] = [];
  for (const row of waitRows || []) {
    if (String(row?.border || '') !== 'Mexican Border') continue;
    const portNumber = String(row.port_number || '').trim();
    if (!portNumber) continue;
    const loc = byPort.get(portNumber);
    if (!loc || !isValidCoord(loc.lat, loc.lng)) continue;

    const pass = row.passenger_vehicle_lanes?.standard_lanes;
    const ready = row.passenger_vehicle_lanes?.ready_lanes;
    const nexus = row.passenger_vehicle_lanes?.NEXUS_SENTRI_lanes;
    const com = row.commercial_vehicle_lanes?.standard_lanes;
    const ped = row.pedestrian_lanes?.standard_lanes;

    const passengerDelayMin = pickDelay(pass, ready, nexus);
    const commercialDelayMin = parseDelayMinutes(com?.delay_minutes);
    const pedestrianDelayMin = parseDelayMinutes(ped?.delay_minutes);
    const delayMin = pickDelay(
      { delay_minutes: passengerDelayMin },
      { delay_minutes: commercialDelayMin }
    );

    const date = String(row.date || '').trim();
    const time = String(row.time || '').trim();
    const asOf = [date, time].filter(Boolean).join(' ');

    out.push({
      id: portNumber,
      portNumber,
      portName: String(row.port_name || loc.portName || 'Port'),
      crossingName: String(row.crossing_name || loc.crossingName || ''),
      border: String(row.border || 'Mexican Border'),
      portStatus: String(row.port_status || ''),
      hours: String(row.hours || ''),
      asOf,
      passengerDelayMin,
      passengerStatus: laneStatus(pass),
      passengerLanesOpen: parseLanesOpen(pass?.lanes_open),
      commercialDelayMin,
      commercialStatus: laneStatus(com),
      commercialLanesOpen: parseLanesOpen(com?.lanes_open),
      pedestrianDelayMin,
      constructionNotice: String(row.construction_notice || '').trim(),
      delayMin,
      lat: loc.lat,
      lng: loc.lng,
    });
  }
  return out;
}

export function delayStyle(delayMin: number | null, portStatus: string) {
  const closed = /closed/i.test(portStatus || '');
  if (closed) {
    return { fill: '#6a7078', outline: '#8a9098', size: 8 };
  }
  if (delayMin == null) {
    return { fill: '#8ab4ff', outline: '#a8c8ff', size: 9 };
  }
  if (delayMin >= 60) {
    return { fill: '#e85d5d', outline: '#ff6b6b', size: 13 };
  }
  if (delayMin >= 30) {
    return { fill: '#e6a23c', outline: '#f0b85a', size: 11 };
  }
  if (delayMin > 0) {
    return { fill: '#e6c84a', outline: '#f0d86a', size: 10 };
  }
  return { fill: '#5a9e6f', outline: '#6bcf8e', size: 9 };
}
