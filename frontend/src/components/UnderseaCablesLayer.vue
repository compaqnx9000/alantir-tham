<template></template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/cables.json');
const overlays = useOverlaysStore();
const DEFAULT_COLOR = '#5dade2';

interface CableFeature {
  id: string;
  name: string;
  color: string;
  lines: number[][][];
}

let cables: CableFeature[] = [];
let loadPromise: Promise<void> | null = null;
let dataSource: any = null;
let loaded = false;
let appearanceRaf = 0;

function scheduleAppearance() {
  if (appearanceRaf) return;
  appearanceRaf = requestAnimationFrame(() => {
    appearanceRaf = 0;
    if (!overlays.enabled.cables) return;
    if (dataSource) applyAppearance();
    else if (cables.length) showCables();
  });
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load undersea cables (${res.status})`);
    const geo = await res.json();
    const features = (geo?.features || []) as any[];
    cables = features
      .map((f, index) => {
        const geom = f?.geometry;
        if (!geom || geom.type !== 'MultiLineString') return null;
        const coords = geom.coordinates;
        if (!Array.isArray(coords)) return null;
        const props = f.properties || {};
        return {
          id: String(props.id || props.feature_id || `cable-${index}`),
          name: String(props.name || 'Undersea Cable'),
          color: String(props.color || DEFAULT_COLOR),
          lines: coords as number[][][],
        } as CableFeature;
      })
      .filter(Boolean) as CableFeature[];
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function alphaFromSettings() {
  return Math.max(0.1, Math.min(1, (Number(overlays.cablesSettings.opacity) || 90) / 100));
}

function materialForCableColor(cableColor: string) {
  const { color: css, colorByFeature } = overlays.cablesSettings;
  const alpha = alphaFromSettings();
  const useSolid = colorByFeature === false;
  const hex = useSolid ? css : cableColor || DEFAULT_COLOR;
  let base: any;
  try {
    base = C.Color.fromCssColorString(hex);
  } catch {
    base = C.Color.fromCssColorString(DEFAULT_COLOR);
  }
  return base.withAlpha(alpha);
}

function materialPropertyFor(cableColor: string) {
  return new C.ColorMaterialProperty(materialForCableColor(cableColor));
}

function clearCables() {
  if (!isViewerAlive(props.viewer)) {
    dataSource = null;
    return;
  }
  if (dataSource) {
    try {
      props.viewer.dataSources.remove(dataSource, true);
    } catch {
      // ignore
    }
    dataSource = null;
  }
}

function applyAppearance() {
  if (!dataSource || !isViewerAlive(props.viewer)) return;
  const entities = dataSource.entities?.values;
  if (!entities?.length) return;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    const poly = entity?.polyline;
    if (!poly) continue;
    const next = materialForCableColor(String(entity.cableColor || DEFAULT_COLOR));
    // Prefer mutating ColorMaterialProperty so Ground/Entity updaters see the change.
    const mat = poly.material;
    if (mat && typeof mat === 'object' && 'color' in mat) {
      try {
        mat.color = next;
        continue;
      } catch {
        // fall through
      }
    }
    poly.material = new C.ColorMaterialProperty(next);
  }
  props.viewer.scene?.requestRender?.();
}

function showCables() {
  if (!isViewerAlive(props.viewer) || !cables.length) return;
  clearCables();

  const ds = new C.CustomDataSource('undersea-cables');
  for (let c = 0; c < cables.length; c++) {
    const cable = cables[c];
    const material = materialPropertyFor(cable.color);
    for (let i = 0; i < cable.lines.length; i++) {
      const line = cable.lines[i];
      if (!Array.isArray(line) || line.length < 2) continue;
      const flat: number[] = [];
      for (const pt of line) {
        const lng = Number(pt[0]);
        const lat = Number(pt[1]);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
        // Slight height so non-ground polylines don't z-fight the ellipsoid.
        flat.push(lng, lat, 50);
      }
      if (flat.length < 6) continue;

      const entity = ds.entities.add({
        id: `cable-${c}-${i}`,
        name: cable.name,
        polyline: {
          positions: C.Cartesian3.fromDegreesArrayHeights(flat),
          width: 1.5,
          material,
          // Ground polylines ignore / poorly support translucency — keep alpha working.
          clampToGround: false,
          arcType: C.ArcType.GEODESIC,
        },
      });
      entity.overlayType = 'undersea-cable';
      entity.cableColor = cable.color;
    }
  }

  props.viewer.dataSources.add(ds);
  dataSource = ds;
  props.viewer.scene?.requestRender?.();
}

async function syncLayer(on: boolean) {
  if (!on) {
    clearCables();
    return;
  }
  try {
    await ensureData();
    showCables();
  } catch (err) {
    console.warn(err);
  }
}

watch(
  () => overlays.enabled.cables,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.cablesSettingsRevision,
  () => {
    if (!overlays.enabled.cables) return;
    scheduleAppearance();
  }
);

watch(
  () => props.viewer,
  () => {
    if (overlays.enabled.cables) syncLayer(true);
  }
);

onMounted(() => {
  if (overlays.enabled.cables) syncLayer(true);
});

onUnmounted(() => {
  if (appearanceRaf) {
    cancelAnimationFrame(appearanceRaf);
    appearanceRaf = 0;
  }
  clearCables();
  cables = [];
  loaded = false;
});
</script>
