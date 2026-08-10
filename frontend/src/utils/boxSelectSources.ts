import type { OntologyObject } from '@/api/objects';
import { ensureMilitaryBaseObject, ensurePortObject } from '@/api/objects';
import type { MilitaryBase } from '@/types/militaryBase';
import { militaryBaseAliasKey } from '@/types/militaryBase';
import { publicUrl } from '@/utils/publicUrl';

export interface ScreenBBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface GeoBBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

let basesCache: MilitaryBase[] | null = null;
let portsCache: Array<{
  id: string;
  name?: string;
  lat: number;
  lng: number;
  country?: string;
  size?: string;
  sizeName?: string;
  type?: string;
  typeName?: string;
  depth?: string;
  maxVessel?: string;
  shelter?: string;
  fuel?: boolean;
  drydock?: boolean;
  repair?: string;
}> | null = null;

async function loadBases() {
  if (basesCache) return basesCache;
  const res = await fetch(publicUrl('data/military-bases-full.json'));
  if (!res.ok) throw new Error(`bases ${res.status}`);
  const raw = (await res.json()) as MilitaryBase[];
  basesCache = raw
    .filter(
      (b) =>
        b &&
        Number.isFinite(b.lat) &&
        Number.isFinite(b.lng) &&
        Math.abs(b.lat) <= 90 &&
        Math.abs(b.lng) <= 180
    )
    .map((b) => ({ ...b, id: militaryBaseAliasKey(b) }));
  return basesCache;
}

async function loadPorts() {
  if (portsCache) return portsCache;
  const res = await fetch(publicUrl('data/ports.json'));
  if (!res.ok) throw new Error(`ports ${res.status}`);
  const raw = (await res.json()) as any[];
  portsCache = raw
    .filter((p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
    .map((p) => ({
      id: String(p.id || p.portId || ''),
      name: p.name,
      lat: Number(p.lat),
      lng: Number(p.lng),
      country: p.country,
      size: p.size,
      sizeName: p.sizeName,
      type: p.type,
      typeName: p.typeName,
      depth: p.depth,
      maxVessel: p.maxVessel,
      shelter: p.shelter,
      fuel: p.fuel,
      drydock: p.drydock,
      repair: p.repair,
    }))
    .filter((p) => p.id);
  return portsCache;
}

/** True if lat/lng projects into the screen rectangle (what the user actually drew). */
export function pointInScreenRect(
  viewer: any,
  Cesium: any,
  lat: number,
  lng: number,
  box: ScreenBBox
): boolean {
  try {
    const cartesian = Cesium.Cartesian3.fromDegrees(lng, lat);
    const win =
      Cesium.SceneTransforms?.wgs84ToWindowCoordinates?.(viewer.scene, cartesian) ||
      Cesium.SceneTransforms?.worldToWindowCoordinates?.(viewer.scene, cartesian);
    if (!win || !Number.isFinite(win.x) || !Number.isFinite(win.y)) return false;
    // Behind camera / occluded-ish: Cesium may still return coords; reject if not on globe face.
    const ell = viewer.camera.pickEllipsoid(
      new Cesium.Cartesian2(win.x, win.y),
      viewer.scene.globe.ellipsoid
    );
    if (!ell) return false;
    return (
      win.x >= box.minX &&
      win.x <= box.maxX &&
      win.y >= box.minY &&
      win.y <= box.maxY
    );
  } catch {
    return false;
  }
}

export async function collectLayerHitsInScreenBox(opts: {
  viewer: any;
  Cesium: any;
  screen: ScreenBBox;
  includeBases: boolean;
  includePorts: boolean;
  limit?: number;
}): Promise<OntologyObject[]> {
  const limit = opts.limit ?? 80;
  const out: OntologyObject[] = [];
  const seen = new Set<string>();

  async function pushEnsured(obj: OntologyObject | null | undefined) {
    if (!obj?.id || seen.has(obj.id)) return;
    seen.add(obj.id);
    out.push(obj);
  }

  if (opts.includeBases) {
    const bases = await loadBases();
    const hits = bases
      .filter((b) => pointInScreenRect(opts.viewer, opts.Cesium, b.lat, b.lng, opts.screen))
      .slice(0, limit);
    const settled = await Promise.all(
      hits.map(async (b) => {
        try {
          const res = await ensureMilitaryBaseObject({
            id: b.id,
            name: b.name,
            lat: b.lat,
            lng: b.lng,
            country: b.country,
            branch: b.branch,
            operator: b.operator,
            facilityType: b.facilityType,
            source: b.source,
          });
          return res.data?.data || null;
        } catch {
          return null;
        }
      })
    );
    for (const obj of settled) await pushEnsured(obj);
  }

  if (opts.includePorts && out.length < limit) {
    const ports = await loadPorts();
    const hits = ports
      .filter((p) => pointInScreenRect(opts.viewer, opts.Cesium, p.lat, p.lng, opts.screen))
      .slice(0, limit - out.length);
    const settled = await Promise.all(
      hits.map(async (p) => {
        try {
          const res = await ensurePortObject(p);
          return res.data?.data || null;
        } catch {
          return null;
        }
      })
    );
    for (const obj of settled) await pushEnsured(obj);
  }

  return out;
}

export function mergeOntologyLists(
  a: OntologyObject[],
  b: OntologyObject[],
  limit = 80
): OntologyObject[] {
  const seen = new Set<string>();
  const out: OntologyObject[] = [];
  for (const row of [...a, ...b]) {
    if (!row?.id || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
    if (out.length >= limit) break;
  }
  return out;
}
