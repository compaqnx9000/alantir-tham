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
          ></textarea>
          <div class="form-actions">
            <button type="submit" class="primary" :disabled="loading">
              {{ loading ? '保存中...' : editingId ? '保存修改' : '创建区域' }}
            </button>
            <button v-if="editingId" type="button" class="ghost-btn" :disabled="loading" @click="cancelEdit">
              取消
            </button>
          </div>
          <p v-if="error" class="error">{{ error }}</p>
        </form>
      </section>

      <section class="col list-col">
        <h2>现有区域 <span class="cnt gotham-mono">{{ store.areas.length }}</span></h2>
        <div class="list-scroll">
          <div v-if="store.loading" class="muted">加载中...</div>
          <div v-else-if="!store.areas.length" class="muted">暂无区域</div>
          <div
            v-for="area in store.areas"
            :key="area.id"
            class="area-card"
            :class="{ editing: area.id === editingId }"
          >
            <div>
              <strong>{{ area.name }}</strong>
              <span class="type gotham-mono">{{ area.type }}</span>
            </div>
            <div class="card-actions">
              <button type="button" class="edit" @click="startEdit(area)">编辑</button>
              <button type="button" class="danger" @click="onDelete(area.id)">删除</button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </WorkspacePage>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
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

onMounted(() => {
  store.fetchAreas();
});

/** Outer ring as [[lon,lat], ...] for the form textarea. */
function ringFromArea(area: Area): number[][] {
  const ring = area.geojson?.coordinates?.[0];
  if (!Array.isArray(ring) || !ring.length) return [];
  // Drop closing duplicate if present — create/update will close the ring.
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
      resetForm();
    } else {
      await store.createArea(payload);
      form.name = '';
      coordsText.value = '';
      form.type = 'aoi';
    }
  } catch (err: any) {
    error.value = err.message || (editingId.value ? '保存失败' : '创建失败');
  } finally {
    loading.value = false;
  }
}

async function onDelete(id: string) {
  if (editingId.value === id) resetForm();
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

.col h2 {
  margin: 0 0 0.65rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gotham-text-muted);
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.cnt {
  color: var(--gotham-accent);
  font-size: 11px;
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
}

.area-card.editing {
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
