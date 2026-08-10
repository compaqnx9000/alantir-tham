<template>
  <div class="timeline">
    <div class="sec-label">{{ t('timeline.title') }}</div>

    <div
      v-if="store.trackLoading && store.trackPoints.length < 2"
      class="muted"
    >
      {{ t('timeline.loading') }}
    </div>
    <div v-else-if="store.trackError && store.trackPoints.length < 2" class="muted err">
      {{ store.trackError }}
    </div>
    <div v-else-if="store.trackPoints.length < 2" class="muted">
      {{ t('timeline.needPoints') }}
      <span v-if="store.trackPoints.length === 1" class="hint">
        · {{ t('timeline.onePoint') }}
      </span>
    </div>

    <template v-else>
      <div class="controls">
        <button type="button" class="btn" :title="t('timeline.prev')" @click="store.stepTrack(-1)">
          ◀
        </button>
        <button
          type="button"
          class="btn play"
          :title="store.trackPlaying ? t('timeline.pause') : t('timeline.play')"
          @click="store.togglePlayback()"
        >
          {{ store.trackPlaying ? '❚❚' : '▶' }}
        </button>
        <button type="button" class="btn" :title="t('timeline.next')" @click="store.stepTrack(1)">
          ▶
        </button>
        <label class="interp" :title="t('timeline.interpHint')">
          <input v-model="store.trackInterp" type="checkbox" />
          {{ t('timeline.interp') }}
        </label>
        <button
          type="button"
          class="btn multi"
          :disabled="multiBusy"
          :title="t('timeline.multiHint')"
          @click="loadMulti"
        >
          {{ multiBusy ? '…' : t('timeline.multi') }}
        </button>
        <span class="count gotham-mono">
          {{ Math.floor(store.trackIndexFloat) + 1 }} / {{ store.trackPoints.length }}
        </span>
      </div>

      <div class="scrub-wrap">
      <input
        class="scrub"
        type="range"
        min="0"
        :max="store.trackPoints.length - 1"
        :step="store.trackInterp ? 0.05 : 1"
        :value="store.trackIndexFloat"
        @input="onScrub"
      />
        <div v-if="alertTicks.length" class="ticks" aria-hidden="true">
          <button
            v-for="tick in alertTicks"
            :key="tick.id"
            type="button"
            class="tick"
            :class="'sev-' + tick.severity"
            :style="{ left: tick.pct + '%' }"
            :title="tick.title"
            @click="jumpToIndex(tick.index)"
          />
        </div>
      </div>

      <div v-if="cursor" class="cursor">
        <div class="time gotham-mono">{{ fmt(cursor.observedAt) }}</div>
        <div class="pos gotham-mono">
          {{ cursor.lat.toFixed(4) }}, {{ cursor.lng.toFixed(4) }}
          <span v-if="cursor.sog != null"> · {{ cursor.sog }} kn</span>
        </div>
      </div>

      <div v-if="alertTicks.length" class="alert-hint gotham-mono">
        {{ t('timeline.alertTicks').replace('{n}', String(alertTicks.length)) }}
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useInvestigationStore } from '@/stores/investigation';
import { useI18n } from '@/composables/useI18n';
import type { Alert } from '@/types/alert';

const props = defineProps<{
  alerts?: Alert[];
}>();

const store = useSelectedObjectStore();
const investigation = useInvestigationStore();
const { t } = useI18n();
const multiBusy = ref(false);

const cursor = computed(() => store.trackCursor);

async function loadMulti() {
  multiBusy.value = true;
  try {
    const peers = investigation.objects
      .filter((o) => o.objectId !== store.objectId)
      .map((o) => ({ objectId: o.objectId, name: o.objectName || undefined }));
    await store.loadPeerTracks(peers);
  } finally {
    multiBusy.value = false;
  }
}

function fmt(iso: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, 'Z');
}

function onScrub(ev: Event) {
  const v = Number((ev.target as HTMLInputElement).value);
  store.stopPlayback();
  store.setTrackIndex(v);
}

function jumpToIndex(index: number) {
  store.stopPlayback();
  store.setTrackIndex(index, { fly: true });
}

/** Map alert times onto nearest observation index for scrubber ticks. */
const alertTicks = computed(() => {
  const pts = store.trackPoints;
  const alerts = props.alerts || [];
  if (pts.length < 2 || !alerts.length) return [];
  const t0 = new Date(pts[0].observedAt).getTime();
  const t1 = new Date(pts[pts.length - 1].observedAt).getTime();
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 <= t0) return [];

  const out: { id: string; index: number; pct: number; severity: number; title: string }[] = [];
  for (const a of alerts.slice(0, 40)) {
    const at = new Date(a.created_at).getTime();
    if (!Number.isFinite(at) || at < t0 - 60_000 || at > t1 + 60_000) continue;
    let best = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const d = Math.abs(new Date(pts[i].observedAt).getTime() - at);
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    }
    const pct = (best / (pts.length - 1)) * 100;
    out.push({
      id: a.id,
      index: best,
      pct,
      severity: Number(a.severity) || 3,
      title: `${a.rule_name || 'Alert'} · L${a.severity} · ${fmt(a.created_at)}`,
    });
  }
  return out;
});
</script>

<style scoped>
.timeline {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.sec-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #67e8f9;
}

.muted {
  font-size: 12px;
  color: #6a707a;
}

.muted.err {
  color: #c45c4a;
}

.hint {
  color: #8b8790;
}

.controls {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.btn {
  width: 28px;
  height: 28px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(0, 0, 0, 0.35);
  color: #e8e2d2;
  cursor: pointer;
  font-size: 11px;
  border-radius: 3px;
}

.btn.play {
  width: 36px;
  color: #67e8f9;
}

.interp {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  font-size: 10px;
  color: #9aa3b2;
  cursor: pointer;
}

.btn.multi {
  width: auto;
  padding: 0 0.4rem;
  font-size: 10px;
}

.count {
  margin-left: auto;
  font-size: 11px;
  color: #8b93a3;
}

.scrub-wrap {
  position: relative;
  padding-bottom: 10px;
}

.scrub {
  width: 100%;
  accent-color: #67e8f9;
}

.ticks {
  position: absolute;
  left: 0;
  right: 0;
  top: 14px;
  height: 8px;
  pointer-events: none;
}

.tick {
  pointer-events: auto;
  position: absolute;
  top: 0;
  width: 6px;
  height: 8px;
  margin-left: -3px;
  border: 0;
  padding: 0;
  background: #d4a017;
  cursor: pointer;
  border-radius: 1px;
}

.tick.sev-1,
.tick.sev-2 {
  background: #5ec8c8;
}
.tick.sev-4,
.tick.sev-5 {
  background: #c45c4a;
}

.cursor .time {
  font-size: 11px;
  color: #e8e2d2;
}

.cursor .pos {
  font-size: 10px;
  color: #8b93a3;
}

.alert-hint {
  font-size: 10px;
  color: #6a707a;
}
</style>
