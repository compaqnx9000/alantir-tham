<template>
  <IssPopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    :track-on="trackOn"
    @close="closeSelected"
    @toggle-track="onToggleTrack"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  degreesLong,
  degreesLat,
} from 'satellite.js';
import { useOverlaysStore } from '@/stores/overlays';
import { useMissionClockStore } from '@/stores/missionClock';
import type { IssFeature } from '@/types/iss';
import { isViewerAlive } from '@/utils/cesium';
import { fetchIssTle } from '@/utils/celestrakTle';
import IssPopup from '@/components/IssPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();
const mission = useMissionClockStore();

const ISS_NORAD = 25544;
const UPDATE_MS = 2000;
const TRACK_MINUTES = 90;

const selected = ref<IssFeature | null>(null);
const trackOn = ref(true);

let satrec: any = null;
let meta: IssFeature | null = null;
let point: any = null;
let collection: any = null;
let trackEntity: any = null;
let loadPromise: Promise<void> | null = null;
let handler: any = null;
let timer: number | undefined;
let loaded = false;
let lastTrackRefreshMs = 0;

function closeSelected() {
  selected.value = null;
}

function onToggleTrack(on: boolean) {
  trackOn.value = on;
  if (!on) {
    clearTrack();
    return;
  }
  showGroundTrack();
}

function stopTimer() {
  if (timer != null) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

function startTimer() {
  stopTimer();
  timer = window.setInterval(() => {
    updatePosition();
  }, UPDATE_MS);
}

function clearTrack() {
  if (!isViewerAlive(props.viewer)) {
    trackEntity = null;
    return;
  }
  if (trackEntity) {
    try {
      props.viewer.entities.remove(trackEntity);
    } catch {
      // ignore
    }
    trackEntity = null;
  }
}

function clearLayer() {
  stopTimer();
  closeSelected();
  clearTrack();
  satrec = null;
  meta = null;
  point = null;
  if (!isViewerAlive(props.viewer)) {
    collection = null;
    return;
  }
  if (collection) {
    try {
      props.viewer.scene.primitives.remove(collection);
    } catch {
      // ignore
    }
    collection = null;
  }
}

function formatTleEpoch(l1: string): string {
  const raw = l1.slice(18, 32).trim();
  if (raw.length < 5) return '';
  const yy = Number(raw.slice(0, 2));
  const day = Number(raw.slice(2));
  if (!Number.isFinite(yy) || !Number.isFinite(day)) return '';
  const year = yy < 57 ? 2000 + yy : 1900 + yy;
  const ms = Date.UTC(year, 0, 1) + (day - 1) * 86400000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function findIssTle(text: string): { name: string; l1: string; l2: string } | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (let i = 0; i < lines.length; ) {
    let name = 'ISS (ZARYA)';
    let l1 = '';
    let l2 = '';

    if (lines[i].startsWith('1 ') && lines[i + 1]?.startsWith('2 ')) {
      l1 = lines[i];
      l2 = lines[i + 1];
      i += 2;
    } else if (lines[i + 1]?.startsWith('1 ') && lines[i + 2]?.startsWith('2 ')) {
      name = lines[i];
      l1 = lines[i + 1];
      l2 = lines[i + 2];
      i += 3;
    } else {
      i += 1;
      continue;
    }

    const norad = Number(l1.slice(2, 7));
    if (norad === ISS_NORAD) return { name, l1, l2 };
  }
  return null;
}

async function ensureData() {
  if (loaded && satrec) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const text = await fetchIssTle();
    const tle = findIssTle(text);
    if (!tle) throw new Error('ISS (NORAD 25544) not found in TLE catalog');
    satrec = twoline2satrec(tle.l1, tle.l2);
    meta = {
      id: String(ISS_NORAD),
      name: tle.name,
      noradId: ISS_NORAD,
      lat: 0,
      lng: 0,
      altKm: 0,
      velocityKmS: null,
      epoch: formatTleEpoch(tle.l1),
    };
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function propagateIss(now: Date) {
  if (!satrec) return null;
  const gmst = gstime(now);
  const pv = propagate(satrec, now);
  const pos = pv?.position as any;
  const vel = pv?.velocity as any;
  if (!pos || typeof pos === 'boolean') return null;
  if (![pos.x, pos.y, pos.z].every((n: number) => Number.isFinite(n))) return null;
  const gd = eciToGeodetic(pos, gmst);
  const lng = degreesLong(gd.longitude);
  const lat = degreesLat(gd.latitude);
  const altKm = gd.height;
  if (![lng, lat, altKm].every(Number.isFinite)) return null;
  let velocityKmS: number | null = null;
  if (vel && [vel.x, vel.y, vel.z].every((n: number) => Number.isFinite(n))) {
    velocityKmS = Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z);
  }
  return { lng, lat, altKm, velocityKmS };
}

function missionDate() {
  return new Date(mission.displayMs);
}

function updatePosition() {
  if (!satrec || !meta || !point || !isViewerAlive(props.viewer)) return;
  const pos = propagateIss(missionDate());
  if (!pos) return;
  meta.lat = pos.lat;
  meta.lng = pos.lng;
  meta.altKm = pos.altKm;
  meta.velocityKmS = pos.velocityKmS;
  point.position = C.Cartesian3.fromDegrees(pos.lng, pos.lat, pos.altKm * 1000);
  if (selected.value) {
    selected.value = { ...meta };
  }
  // Keep the orbital window centered on the live position.
  const now = Date.now();
  if (trackOn.value && now - lastTrackRefreshMs > 60_000) {
    lastTrackRefreshMs = now;
    showGroundTrack();
  }
}

function showGroundTrack() {
  clearTrack();
  if (!trackOn.value || !satrec || !isViewerAlive(props.viewer)) return;

  // Past + future so the live ISS sits on the arc (not only ahead of it).
  const half = Math.floor(TRACK_MINUTES / 2);
  const start = mission.displayMs - half * 60_000;
  const stepMs = 60_000;
  const samples = TRACK_MINUTES;
  const positions: any[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = new Date(start + i * stepMs);
    const pos = propagateIss(t);
    if (!pos) continue;
    // Same altitude as the ISS marker — surface “ground track” looked detached in 3D.
    positions.push(C.Cartesian3.fromDegrees(pos.lng, pos.lat, pos.altKm * 1000));
  }
  if (positions.length < 2) return;

  const trackColor = C.Color.fromCssColorString(overlays.issSettings.color).withAlpha(0.85);
  const failColor = C.Color.fromCssColorString(overlays.issSettings.color).withAlpha(0.28);
  trackEntity = props.viewer.entities.add({
    id: 'iss-ground-track',
    polyline: {
      positions,
      width: 2,
      material: new C.ColorMaterialProperty(trackColor),
      // Far-side arc still visible through the globe (dimmed).
      depthFailMaterial: new C.ColorMaterialProperty(failColor),
      clampToGround: false,
      // NONE: connect orbital ECEF samples; GEODESIC would hug the ellipsoid.
      arcType: C.ArcType.NONE,
    },
  });
}

function applyAppearance() {
  if (!point) return;
  const { color: css, pixelSize } = overlays.issSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 10));
  const fill = C.Color.fromCssColorString(css).withAlpha(0.95);
  const outline = C.Color.fromCssColorString(css);
  point.pixelSize = size;
  point.color = fill;
  point.outlineColor = outline;
  if (trackOn.value && trackEntity?.polyline) {
    const trackColor = fill.withAlpha(0.75);
    const mat = trackEntity.polyline.material;
    if (mat && typeof mat === 'object' && 'color' in mat) {
      try {
        mat.color = trackColor;
      } catch {
        trackEntity.polyline.material = new C.ColorMaterialProperty(trackColor);
      }
    } else {
      trackEntity.polyline.material = new C.ColorMaterialProperty(trackColor);
    }
  }
  if (isViewerAlive(props.viewer)) props.viewer.scene?.requestRender?.();
}

function showPrimitives() {
  if (!isViewerAlive(props.viewer) || !satrec || !meta) return;
  if (collection) {
    try {
      props.viewer.scene.primitives.remove(collection);
    } catch {
      // ignore
    }
    collection = null;
  }

  const { color: css, pixelSize } = overlays.issSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 10));
  const fill = C.Color.fromCssColorString(css).withAlpha(0.95);
  const outline = C.Color.fromCssColorString(css);
  const col = new C.PointPrimitiveCollection();
  const pos = propagateIss(missionDate());
  if (!pos) {
    console.warn('[iss] propagate returned null — check TLE / satellite.js');
    return;
  }
  meta.lat = pos.lat;
  meta.lng = pos.lng;
  meta.altKm = pos.altKm;
  meta.velocityKmS = pos.velocityKmS;

  point = col.add({
    position: C.Cartesian3.fromDegrees(pos.lng, pos.lat, pos.altKm * 1000),
    pixelSize: Math.max(size, 12),
    color: fill,
    outlineColor: outline,
    outlineWidth: 2,
    // Depth-test against the globe so the marker does not float through Earth.
    disableDepthTestDistance: 0,
    id: { overlayType: 'iss', index: 0 },
  });
  collection = props.viewer.scene.primitives.add(col);
  lastTrackRefreshMs = Date.now();
  showGroundTrack();
  startTimer();
  // If ISS is on the far side of the current view, fly there so the layer isn't "empty".
  flyToIssIfOccluded();
}

function flyToIssIfOccluded() {
  if (!meta || !point || !isViewerAlive(props.viewer)) return;
  const scene = props.viewer.scene;
  if (scene.mode !== C.SceneMode.SCENE3D) return;
  try {
    const occluder = new C.EllipsoidalOccluder(
      C.Ellipsoid.WGS84,
      scene.camera.positionWC
    );
    if (occluder.isPointVisible(point.position)) return;
    props.viewer.camera.flyTo({
      destination: C.Cartesian3.fromDegrees(
        meta.lng,
        meta.lat,
        Math.max(1.8e6, meta.altKm * 1000 + 1.2e6)
      ),
      duration: 1.25,
    });
  } catch {
    // ignore camera errors
  }
}

async function syncLayer(on: boolean) {
  if (!on) {
    clearLayer();
    loaded = false;
    return;
  }
  try {
    await ensureData();
    showPrimitives();
  } catch (err) {
    console.warn('[iss] layer failed to load', err);
  }
}

function onLeftClick(click: any) {
  if (!overlays.enabled.iss || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'iss') return;
  if (meta) selected.value = { ...meta };
}

function bindHandler() {
  unbindHandler();
  if (!isViewerAlive(props.viewer)) return;
  handler = new C.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  handler.setInputAction(onLeftClick, C.ScreenSpaceEventType.LEFT_CLICK);
}

function unbindHandler() {
  if (handler && !handler.isDestroyed?.()) handler.destroy();
  handler = null;
}

watch(
  () => overlays.enabled.iss,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.issSettingsRevision,
  () => {
    if (!overlays.enabled.iss || !point) return;
    applyAppearance();
  }
);

watch(
  () => mission.mode,
  () => {
    if (!overlays.enabled.iss || !satrec || !point) return;
    updatePosition();
    if (trackOn.value) showGroundTrack();
  }
);

watch(
  () => mission.displayMs,
  () => {
    if (!overlays.enabled.iss || !satrec || !point) return;
    updatePosition();
    if (mission.isScrubbing && trackOn.value) showGroundTrack();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.iss) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  clearLayer();
  loaded = false;
});
</script>
