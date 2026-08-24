<template>
  <WorkspacePage eyebrow="GEOSPATIAL" title="区域管理">
    <template #actions>
      <button type="button" class="ghost" @click="router.push({ path: '/globe', query: { areas: '1' } })">
        地球列表 →
      </button>
    </template>
    <div class="areas-layout">
      <section class="col form-col">
        <h2>{{ editingId ? '编辑区域' : '创建区域' }}</h2>
        <form class="form" @submit.prevent="onSubmit">
          <input v-model="form.name" placeholder="区域名称" required />
          <select v-model="form.type" required>
            <option value="aoi">关注区 (AOI)</option>
            <option value="no_fly">禁飞区</option>
            <option value="mission">任务区</option>
            <option value="zone">通用区域</option>
          </select>
          <textarea
            v-model="coordsText"
            rows="8"
            placeholder='WGS84 坐标数组，例如：[[116.3,39.85],[116.35,39.85],[116.35,39.9],[116.3,39.9],[116.3,39.85]]'
            required
            @blur="previewFromFormCoords"
          ></textarea>
          <div class="form-actions">
            <button type="submit" class="primary" :disabled="loading">
              {{ loading ? '保存中...' : editingId ? '保存修改' : '创建区域' }}
            </button>
            <button v-if="editingId" type="button" class="ghost-btn" :disabled="loading" @click="cancelEdit">
              取消
            </button>
            <button type="button" class="ghost-btn" :disabled="!coordsText.trim()" @click="previewFromFormCoords">
              预览坐标
            </button>
          </div>
          <p v-if="error" class="error">{{ error }}</p>
        </form>
      </section>

      <section class="col right-col">
        <div class="list-pane">
          <h2>
            现有区域 <span class="cnt gotham-mono">{{ store.areas.length }}</span>
            <span class="hint">点击条目可在下方地图预览</span>
          </h2>
          <div class="list-scroll">
            <div v-if="store.loading" class="muted">加载中...</div>
            <div v-else-if="!store.areas.length" class="muted">暂无区域</div>
            <div
              v-for="area in store.areas"
              :key="area.id"
              class="area-card"
              :class="{ editing: area.id === editingId, previewing: area.id === previewId }"
              @click="focusArea(area)"
            >
              <div>
                <strong>{{ area.name }}</strong>
                <span class="type gotham-mono">{{ area.type }}</span>
              </div>
              <div class="card-actions" @click.stop>
                <button type="button" class="edit" @click="startEdit(area)">编辑</button>
                <button type="button" class="danger" @click="onDelete(area.id)">删除</button>
              </div>
            </div>
          </div>
        </div>

        <div class="map-pane">
          <div class="map-head">
            <h2>地图预览 <span class="cnt gotham-mono">OSM</span></h2>
            <span v-if="previewLabel" class="preview-label gotham-mono">{{ previewLabel }}</span>
            <span v-else class="muted tiny">选择上方区域以定位</span>
          </div>
          <div ref="mapEl" class="map-canvas" />
        </div>
      </section>
    </div>
  </WorkspacePage>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { useRouter } from 'vue-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAreasStore } from '@/stores/areas';
import type { Area } from '@/types/geo';
import WorkspacePage from '@/components/WorkspacePage.vue';

const router = useRouter();
const store = useAreasStore();
const form = reactive({ name: '', type: 'aoi' });
const coordsText = ref('');
const loading = ref(false);
const error = ref('');
const editingId = ref<string | null>(null);
const previewId = ref<string | null>(null);
const previewLabel = ref('');
const mapEl = ref<HTMLElement | null>(null);

let map: L.Map | null = null;
let layerGroup: L.LayerGroup | null = null;

const TYPE_COLOR: Record<string, string> = {
  no_fly: '#c45c4a',
  aoi: '#d4a017',
  mission: '#5b8def',
  zone: '#6bcf8e',
  admin: '#9aa3b2',
};

onMounted(async () => {
  await store.fetchAreas();
  await nextTick();
  initMap();
});

onUnmounted(() => {
  if (map) {
    map.remove();
    map = null;
    layerGroup = null;
  }
});

watch(
  () => store.areas.length,
  async () => {
    await nextTick();
    map?.invalidateSize();
  }
);

function initMap() {
  if (!mapEl.value || map) return;
  map = L.map(mapEl.value, {
    zoomControl: true,
    attributionControl: true,
  }).setView([0, 20], 3);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  layerGroup = L.layerGroup().addTo(map);

  // Fix grey tiles when container was hidden / flex-sized.
  requestAnimationFrame(() => map?.invalidateSize());
  setTimeout(() => map?.invalidateSize(), 120);
}

/** Outer ring as [[lon,lat], ...] for the form textarea. */
function ringFromArea(area: Area): number[][] {
  const ring = area.geojson?.coordinates?.[0];
  if (!Array.isArray(ring) || !ring.length) return [];
  if (ring.length > 1) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) {
      return ring.slice(0, -1).map((c) => [c[0], c[1]]);
    }
  }
  return ring.map((c) => [c[0], c[1]]);
}

function resetForm() {
  form.name = '';
  form.type = 'aoi';
  coordsText.value = '';
  editingId.value = null;
  error.value = '';
}

function startEdit(area: Area) {
  editingId.value = area.id;
  form.name = area.name;
  form.type = area.type || 'aoi';
  const ring = ringFromArea(area);
  coordsText.value = ring.length ? JSON.stringify(ring) : '';
  error.value = '';
  focusArea(area);
}

function cancelEdit() {
  resetForm();
}

function parseCoordinates(): number[][] {
  const coordinates = JSON.parse(coordsText.value);
  if (!Array.isArray(coordinates) || coordinates.length < 3) {
    throw new Error('请至少提供 3 个坐标点');
  }
  return coordinates;
}

function showRingOnMap(ringLonLat: number[][], opts: { name: string; type?: string; id?: string | null }) {
  if (!map || !layerGroup) initMap();
  if (!map || !layerGroup) return;
  if (!ringLonLat.length) return;

  const latlngs: L.LatLngExpression[] = ringLonLat.map(([lon, lat]) => [lat, lon]);
  const color = TYPE_COLOR[opts.type || ''] || '#d4a017';

  layerGroup.clearLayers();
  const poly = L.polygon(latlngs, {
    color,
    weight: 2,
    fillColor: color,
    fillOpacity: 0.22,
  }).addTo(layerGroup);
  poly.bindTooltip(opts.name, { sticky: true });

  const bounds = poly.getBounds();
  if (bounds.isValid()) {
    map.fitBounds(bounds.pad(0.35), { animate: true, maxZoom: 10 });
  }

  previewId.value = opts.id || null;
  previewLabel.value = `${opts.name}${opts.type ? ` · ${opts.type}` : ''}`;
  requestAnimationFrame(() => map?.invalidateSize());
}

function focusArea(area: Area) {
  const ring = ringFromArea(area);
  if (!ring.length) {
    previewLabel.value = `${area.name}（无几何）`;
    previewId.value = area.id;
    return;
  }
  showRingOnMap(ring, { name: area.name, type: area.type, id: area.id });
}

function previewFromFormCoords() {
  try {
    const ring = parseCoordinates();
    const name = form.name.trim() || '草稿区域';
    showRingOnMap(ring, { name, type: form.type, id: editingId.value });
    error.value = '';
  } catch (err: any) {
    if (coordsText.value.trim()) {
      error.value = err?.message || '坐标无法预览';
    }
  }
}

async function onSubmit() {
  loading.value = true;
  error.value = '';
  try {
    const coordinates = parseCoordinates();
    const payload = {
      name: form.name,
      type: form.type,
      coordinates,
    };
    if (editingId.value) {
      await store.updateArea(editingId.value, payload);
      const updated = store.areas.find((a) => a.id === editingId.value);
      resetForm();
      if (updated) focusArea(updated);
      else showRingOnMap(coordinates, { name: payload.name, type: payload.type });
    } else {
      await store.createArea(payload);
      const created = store.areas.find((a) => a.name === payload.name);
      form.name = '';
      coordsText.value = '';
      form.type = 'aoi';
      if (created) focusArea(created);
      else showRingOnMap(coordinates, { name: payload.name, type: payload.type });
    }
  } catch (err: any) {
    error.value = err.message || (editingId.value ? '保存失败' : '创建失败');
  } finally {
    loading.value = false;
  }
}

async function onDelete(id: string) {
  if (editingId.value === id) resetForm();
  if (previewId.value === id) {
    previewId.value = null;
    previewLabel.value = '';
    layerGroup?.clearLayers();
  }
  await store.removeArea(id);
}
</script>

<style scoped>
.ghost {
  border: 1px solid var(--gotham-border);
  background: transparent;
  color: var(--gotham-accent);
  font-size: 11px;
  padding: 0.3rem 0.55rem;
  cursor: pointer;
}

.ghost:hover {
  border-color: rgba(212, 160, 23, 0.45);
}

.areas-layout {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(280px, 380px) 1fr;
  gap: 0.55rem;
}

@media (max-width: 900px) {
  .areas-layout {
    grid-template-columns: 1fr;
    overflow: auto;
  }

  .right-col {
    min-height: 520px;
  }
}

.col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--gotham-border);
  background: #0c0e12;
  padding: 0.65rem 0.75rem;
  overflow: hidden;
}

.right-col {
  padding: 0;
  gap: 0;
  border: none;
  background: transparent;
}

.list-pane,
.map-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--gotham-border);
  background: #0c0e12;
  padding: 0.65rem 0.75rem;
  overflow: hidden;
}

.list-pane {
  flex: 0 1 42%;
  max-height: 42%;
}

.map-pane {
  flex: 1 1 58%;
  margin-top: 0.55rem;
  min-height: 240px;
}

.col h2,
.list-pane h2,
.map-head h2 {
  margin: 0 0 0.65rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gotham-text-muted);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.map-head {
  display: flex;
  align-items: baseline;
  gap: 0.65rem;
  margin-bottom: 0.35rem;
}

.map-head h2 {
  margin: 0;
}

.hint {
  font-size: 10px;
  letter-spacing: 0;
  text-transform: none;
  font-weight: 400;
  color: #6a707a;
}

.preview-label {
  font-size: 11px;
  color: var(--gotham-accent);
}

.tiny {
  font-size: 11px;
}

.cnt {
  color: var(--gotham-accent);
  font-size: 11px;
}

.map-canvas {
  flex: 1;
  min-height: 220px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  background: #080a0d;
  z-index: 0;
}

/* Leaflet default controls on dark UI */
.map-canvas :deep(.leaflet-control-attribution) {
  background: rgba(12, 14, 18, 0.85);
  color: #8b929c;
  font-size: 10px;
}

.map-canvas :deep(.leaflet-control-attribution a) {
  color: #c5cad3;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
  min-height: 0;
}

.form textarea {
  flex: 1;
  min-height: 120px;
  resize: none;
}

.form-actions {
  display: flex;
  gap: 0.45rem;
  align-items: center;
  flex-wrap: wrap;
}

.ghost-btn {
  border: 1px solid var(--gotham-border);
  background: transparent;
  color: var(--gotham-text-muted);
  font-size: 11px;
  padding: 0.35rem 0.55rem;
  cursor: pointer;
}

.ghost-btn:hover:not(:disabled) {
  color: var(--gotham-text);
  border-color: rgba(212, 160, 23, 0.35);
}

.error {
  margin: 0;
  color: var(--gotham-danger);
  font-size: 12px;
}

.list-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.muted {
  color: var(--gotham-text-muted);
  font-size: 12px;
}

.area-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--gotham-border);
  margin-bottom: 0.35rem;
  background: rgba(255, 255, 255, 0.02);
  cursor: pointer;
}

.area-card:hover {
  border-color: rgba(212, 160, 23, 0.28);
  background: rgba(212, 160, 23, 0.04);
}

.area-card.editing,
.area-card.previewing {
  border-color: rgba(212, 160, 23, 0.45);
  background: rgba(212, 160, 23, 0.06);
}

.type {
  margin-left: 0.5rem;
  color: var(--gotham-text-muted);
  font-size: 11px;
}

.card-actions {
  display: flex;
  gap: 0.35rem;
  flex-shrink: 0;
}

.card-actions button {
  font-size: 11px;
  padding: 0.25rem 0.45rem;
}

.card-actions .edit {
  border-color: rgba(212, 160, 23, 0.4);
  color: var(--gotham-accent);
}

.card-actions .danger {
  border-color: rgba(196, 92, 74, 0.5);
  color: var(--gotham-danger);
}
</style>
