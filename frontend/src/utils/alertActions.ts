import { ensureAreaObject } from '@/api/objects';
import type { Alert } from '@/types/alert';
import type { Area } from '@/types/geo';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useGeoAnalysisStore } from '@/stores/geoAnalysis';

export function canLocateAlert(a: Alert) {
  return Boolean(
    a.area_object_id ||
      a.area_id ||
      a.rule_area_id ||
      (a.event_lat != null &&
        a.event_lng != null &&
        Number.isFinite(a.event_lat) &&
        Number.isFinite(a.event_lng))
  );
}

export function canNearAlert(a: Alert) {
  return (
    (a.event_lat != null &&
      a.event_lng != null &&
      Number.isFinite(a.event_lat) &&
      Number.isFinite(a.event_lng)) ||
    Boolean(a.area_object_id || a.area_id || a.rule_area_id)
  );
}

/** Resolve ontology object for alert area (ensure if needed). */
export async function resolveAlertObjectId(
  a: Alert,
  areas: Area[] = []
): Promise<string> {
  let objectId = a.area_object_id || '';
  const areaId = a.area_id || a.rule_area_id || '';
  if (!objectId && areaId) {
    const area = areas.find((x) => x.id === areaId);
    const res = await ensureAreaObject({
      id: areaId,
      name: area?.name,
      type: area?.type,
    });
    objectId = res.data?.data?.id || '';
    if (objectId) a.area_object_id = objectId;
  }
  return objectId;
}

/** Open Object Panel (or fly) for the alert locus. */
export async function locateAlert(
  a: Alert,
  opts: { areas?: Area[]; ensureGlobe?: () => void } = {}
): Promise<{ objectId: string; flew: boolean }> {
  const selectedObject = useSelectedObjectStore();
  opts.ensureGlobe?.();
  const objectId = await resolveAlertObjectId(a, opts.areas || []);
  if (objectId) {
    selectedObject.openById(objectId, {
      title: a.rule_name || a.description,
      lat: a.event_lat,
      lng: a.event_lng,
    });
    return { objectId, flew: false };
  }
  if (
    a.event_lat != null &&
    a.event_lng != null &&
    Number.isFinite(a.event_lat) &&
    Number.isFinite(a.event_lng)
  ) {
    selectedObject.flyTo = { lat: a.event_lat, lng: a.event_lng };
    return { objectId: '', flew: true };
  }
  return { objectId: '', flew: false };
}

function areaCentroid(area: Area | undefined): { lat: number; lng: number } | null {
  const ring = area?.geojson?.coordinates?.[0];
  if (!ring?.length) return null;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const pt of ring) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lng = Number(pt[0]);
    const lat = Number(pt[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    sx += lng;
    sy += lat;
    n += 1;
  }
  if (!n) return null;
  return { lat: sy / n, lng: sx / n };
}

/** Center geo proximity panel on alert (no auto-run). */
export async function openAlertNear(
  a: Alert,
  opts: { areas?: Area[]; ensureGlobe?: () => void } = {}
): Promise<boolean> {
  const geo = useGeoAnalysisStore();
  opts.ensureGlobe?.();
  const areasList = opts.areas || [];
  const objectId = await resolveAlertObjectId(a, areasList);
  let lat = a.event_lat;
  let lng = a.event_lng;

  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    const areaId = a.area_id || a.rule_area_id || '';
    const c = areaCentroid(areasList.find((x) => x.id === areaId));
    if (c) {
      lat = c.lat;
      lng = c.lng;
    }
  }
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return false;
  }

  geo.setCenter({
    lat,
    lng,
    objectId: objectId || undefined,
    name: a.rule_name || a.description,
  });
  geo.ringVisible = true;
  geo.openPanel();
  return true;
}
