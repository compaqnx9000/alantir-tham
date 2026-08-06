<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="iot-panel"
    role="dialog"
    :aria-label="t('iot.panelTitle')"
  >
    <header class="iot-head">
      <div class="iot-title">
        <span class="pulse" :class="{ on: ws.connected.value }" aria-hidden="true" />
        <span class="gotham-label">{{ t('iot.panelTitle') }}</span>
      </div>
      <div class="iot-head-right">
        <span class="link gotham-mono" :class="ws.connected.value ? 'online' : 'offline'">
          {{ ws.connected.value ? t('iot.linkUp') : t('iot.linkDown') }}
        </span>
        <button type="button" class="close" :title="t('iot.close')" @click="emit('close')">✕</button>
      </div>
    </header>

    <div class="iot-toolbar">
      <input
        v-model="query"
        type="search"
        class="search"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('iot.search')"
      />
      <button type="button" class="ghost" :disabled="store.loading" @click="refresh">
        {{ t('iot.refresh') }}
      </button>
    </div>

    <div class="iot-meta gotham-mono">
      <span>{{ t('iot.feed') }}</span>
      <span>{{ filtered.length }} / {{ store.latest.length }}</span>
    </div>

    <div class="iot-body">
      <div v-if="store.loading && !store.latest.length" class="hint">{{ t('iot.loading') }}</div>
      <div v-else-if="!filtered.length" class="empty">
        <p class="hint">{{ t('iot.empty') }}</p>
        <p class="hint dim">{{ t('iot.emptyHint') }}</p>
      </div>
      <ul v-else class="list">
        <li v-for="item in filtered" :key="item.id">
          <button
            type="button"
            class="row"
            :class="{ geo: hasGeo(item) }"
            :title="hasGeo(item) ? t('iot.flyHint') : t('iot.noGeo')"
            @click="onPick(item)"
          >
            <div class="row-top">
              <strong>{{ item.sensor_name || item.sensor_id }}</strong>
              <time class="gotham-mono">{{ fmtTime(item.timestamp) }}</time>
            </div>
            <div class="row-vals gotham-mono">{{ summary(item) }}</div>
            <div v-if="hasGeo(item)" class="row-geo gotham-mono">
              {{ item.lat!.toFixed(4) }}, {{ item.lon!.toFixed(4) }}
              <span class="goto">→ {{ t('iot.locate') }}</span>
            </div>
          </button>
        </li>
      </ul>
    </div>

    <footer class="iot-foot gotham-mono">{{ t('iot.hint') }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { useIotStore } from '@/stores/iot';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useWebSocket } from '@/composables/useWebSocket';
import { useI18n } from '@/composables/useI18n';
import type { IotData } from '@/types/iot';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const store = useIotStore();
const selectedObject = useSelectedObjectStore();
const ws = useWebSocket();
const query = ref('');

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return store.latest;
  return store.latest.filter((item) => {
    const name = (item.sensor_name || item.sensor_id || '').toLowerCase();
    const payload = JSON.stringify(item.value_json || {}).toLowerCase();
    return name.includes(q) || payload.includes(q);
  });
});

function hasGeo(item: IotData) {
  return item.lat != null && item.lon != null && Number.isFinite(item.lat) && Number.isFinite(item.lon);
}

function fmtTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString();
  } catch {
    return iso;
  }
}

function summary(item: IotData) {
  const v = item.value_json || {};
  const keys = Object.keys(v).slice(0, 4);
  if (!keys.length) return '—';
  return keys
    .map((k) => {
      const val = v[k];
      if (typeof val === 'number') return `${k}:${Number.isInteger(val) ? val : val.toFixed(1)}`;
      if (typeof val === 'string' || typeof val === 'boolean') return `${k}:${val}`;
      return k;
    })
    .join(' · ');
}

function onPick(item: IotData) {
  if (!hasGeo(item)) return;
  selectedObject.flyTo = { lat: item.lat!, lng: item.lon! };
}

async function refresh() {
  await store.fetchLatest(undefined, 40);
}

watch(
  () => props.open,
  async (on) => {
    if (!on) {
      ws.disconnect();
      return;
    }
    ws.connect();
    await refresh();
  },
  { immediate: true }
);

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (!props.open) return;
    if (msg?.type === 'iot:data') {
      store.addRealtime(msg.payload);
    }
  }
);

watch(
  () => ws.connected.value,
  (c) => {
    store.connected = c;
  },
  { immediate: true }
);

onUnmounted(() => {
  ws.disconnect();
});
</script>

<style scoped>
.iot-panel {
  position: absolute;
  top: 48px;
  right: 16px;
  z-index: 28;
  width: min(340px, calc(100vw - 48px));
  max-height: min(620px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  color: #e8e2d2;
}

.iot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #0c0e12;
  cursor: grab;
}

.iot-title {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #5c5863;
}

.pulse.on {
  background: #00ff9d;
  box-shadow: 0 0 8px rgba(0, 255, 157, 0.55);
}

.iot-head-right {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.link {
  font-size: 10px;
  letter-spacing: 0.08em;
}

.online {
  color: #5a9e6f;
}

.offline {
  color: #c45c4a;
}

.close {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: #8b8790;
  cursor: pointer;
  font-size: 14px;
}

.close:hover {
  color: #d4a017;
}

.iot-toolbar {
  display: flex;
  gap: 0.35rem;
  padding: 0.5rem 0.65rem 0.35rem;
}

.search {
  flex: 1;
  min-width: 0;
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 11px;
  padding: 0.25rem 0.45rem;
  cursor: pointer;
}

.ghost:hover:not(:disabled) {
  color: #d4a017;
  border-color: rgba(212, 160, 23, 0.4);
}

.iot-meta {
  display: flex;
  justify-content: space-between;
  padding: 0 0.7rem 0.35rem;
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.iot-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 0.45rem 0.45rem;
}

.hint {
  margin: 0;
  padding: 0.75rem 0.35rem;
  font-size: 11px;
  color: #6a707a;
}

.hint.dim {
  padding-top: 0;
  color: #4a4f58;
}

.empty {
  padding: 0.5rem 0.25rem 1rem;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.row {
  width: 100%;
  text-align: left;
  padding: 0.45rem 0.5rem;
  border: 1px solid transparent;
  border-left: 2px solid rgba(106, 138, 158, 0.55);
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.02);
  color: inherit;
  cursor: default;
}

.row.geo {
  cursor: pointer;
}

.row.geo:hover {
  background: rgba(212, 160, 23, 0.08);
  border-color: rgba(212, 160, 23, 0.25);
  border-left-color: #d4a017;
}

.row-top {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.2rem;
}

.row-top strong {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-top time {
  flex-shrink: 0;
  font-size: 10px;
  color: #6a707a;
}

.row-vals {
  font-size: 10px;
  color: #9a958c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-geo {
  margin-top: 0.25rem;
  font-size: 10px;
  color: #6a8a9e;
  display: flex;
  justify-content: space-between;
  gap: 0.4rem;
}

.goto {
  color: #d4a017;
}

.iot-foot {
  padding: 0.4rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.04em;
}
</style>
