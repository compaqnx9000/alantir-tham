<template>
  <aside v-if="open" v-draggable-panel class="live-panel" role="dialog" :aria-label="t('liveWebcams.title')">
    <header class="lp-head">
      <div class="lp-title">
        <span class="dot" aria-hidden="true"></span>
        <span>{{ t('liveWebcams.title') }}</span>
      </div>
      <button type="button" class="close" :title="t('liveWebcams.close')" @click="emit('close')">✕</button>
    </header>

    <div class="row">
      <button
        v-for="r in LIVE_WEBCAM_REGIONS"
        :key="r.id"
        type="button"
        class="pill"
        :class="{ active: regionId === r.id }"
        @click="setRegion(r.id)"
      >
        {{ r.label }}
      </button>
    </div>

    <div class="row">
      <button
        v-for="loc in locations"
        :key="loc.id"
        type="button"
        class="pill"
        :class="{ active: locationId === loc.id }"
        @click="setLocation(loc.id)"
      >
        {{ loc.label }}
      </button>
    </div>

    <div class="lp-sub">
      <span class="gotham-mono">// {{ streams.length }} {{ t('liveWebcams.streamsFound') }}</span>
      <span class="live-badge">● {{ t('liveWebcams.live') }}</span>
    </div>

    <div class="player">
      <iframe
        v-if="activeStream && embedUrl"
        :key="activeStream.id"
        class="frame"
        :src="embedUrl"
        title="Live webcam"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
      />
      <div v-else class="empty">{{ t('liveWebcams.empty') }}</div>
    </div>

    <div class="row">
      <button
        v-for="src in sources"
        :key="src.id"
        type="button"
        class="pill"
        :class="{ active: sourceId === src.id }"
        @click="setSource(src.id)"
      >
        {{ src.label }}
      </button>
    </div>

    <div v-if="streams.length > 1" class="row">
      <button
        v-for="s in streams"
        :key="s.id"
        type="button"
        class="pill slim"
        :class="{ active: streamId === s.id }"
        @click="streamId = s.id"
      >
        {{ s.title }}
      </button>
    </div>

    <footer class="lp-foot gotham-mono">{{ activeStream?.title || '—' }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  LIVE_WEBCAM_REGIONS,
  webcamEmbedUrl,
  type WebcamRegionId,
} from '@/data/liveWebcams';
import { useI18n } from '@/composables/useI18n';

defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();
const { t } = useI18n();

const regionId = ref<WebcamRegionId>(LIVE_WEBCAM_REGIONS[0].id);
const locationId = ref(LIVE_WEBCAM_REGIONS[0].locations[0]?.id || '');
const sourceId = ref(LIVE_WEBCAM_REGIONS[0].locations[0]?.sources[0]?.id || '');
const streamId = ref(LIVE_WEBCAM_REGIONS[0].locations[0]?.sources[0]?.streams[0]?.id || '');

const region = computed(() => LIVE_WEBCAM_REGIONS.find((r) => r.id === regionId.value) || LIVE_WEBCAM_REGIONS[0]);
const locations = computed(() => region.value.locations);
const location = computed(() => locations.value.find((l) => l.id === locationId.value) || locations.value[0]);
const sources = computed(() => location.value?.sources || []);
const source = computed(() => sources.value.find((s) => s.id === sourceId.value) || sources.value[0]);
const streams = computed(() => source.value?.streams || []);
const activeStream = computed(() => streams.value.find((s) => s.id === streamId.value) || streams.value[0]);
const embedUrl = computed(() => (activeStream.value ? webcamEmbedUrl(activeStream.value) : ''));

function setRegion(id: WebcamRegionId) {
  regionId.value = id;
  const locs = LIVE_WEBCAM_REGIONS.find((r) => r.id === id)?.locations || [];
  locationId.value = locs[0]?.id || '';
  sourceId.value = locs[0]?.sources[0]?.id || '';
  streamId.value = locs[0]?.sources[0]?.streams[0]?.id || '';
}

function setLocation(id: string) {
  locationId.value = id;
  const loc = locations.value.find((l) => l.id === id);
  sourceId.value = loc?.sources[0]?.id || '';
  streamId.value = loc?.sources[0]?.streams[0]?.id || '';
}

function setSource(id: string) {
  sourceId.value = id;
  const src = sources.value.find((s) => s.id === id);
  streamId.value = src?.streams[0]?.id || '';
}

watch(streams, (list) => {
  if (!list.some((s) => s.id === streamId.value)) {
    streamId.value = list[0]?.id || '';
  }
});
</script>

<style scoped>
.live-panel {
  position: absolute;
  top: 72px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 42;
  width: min(780px, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  background: rgba(10, 12, 16, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);
  color: #e8e8e8;
}

.lp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.lp-title {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 12px;
  letter-spacing: 0.12em;
  font-weight: 700;
  color: #b8c0c8;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #00ff9d;
  box-shadow: 0 0 8px rgba(0, 255, 157, 0.6);
}

.close {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.close:hover {
  color: #e8e8e8;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.pill {
  padding: 0.28rem 0.55rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 3px;
  background: transparent;
  color: #7a8088;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  cursor: pointer;
  max-width: 100%;
}

.pill.slim {
  font-weight: 600;
  text-transform: uppercase;
  font-size: 9px;
}

.pill:hover {
  color: #d0d4d8;
  border-color: rgba(255, 255, 255, 0.22);
}

.pill.active {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.55);
  background: rgba(0, 255, 157, 0.06);
}

.lp-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.06em;
}

.live-badge {
  color: #ff4d4f;
  font-size: 10px;
  letter-spacing: 0.1em;
}

.player {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  overflow: hidden;
}

.frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}

.empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #6a707a;
  font-size: 12px;
}

.lp-foot {
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
