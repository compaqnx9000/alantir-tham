<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="brief-root"
      role="presentation"
      @keydown.esc.prevent="emit('close')"
    >
      <div class="brief-backdrop" @click="emit('close')" />
      <div
        class="brief-box"
        v-draggable-panel
        role="dialog"
        aria-modal="true"
        :aria-label="t('briefing.title')"
      >
        <header class="brief-head">
          <div>
            <span class="gotham-label">{{ t('briefing.title') }}</span>
            <strong>{{ caseTitle }}</strong>
          </div>
          <button type="button" class="close" :title="t('briefing.close')" @click="emit('close')">
            ✕
          </button>
        </header>

        <div class="brief-body">
          <div v-if="loading" class="muted">{{ loadingHint || t('briefing.loading') }}</div>
          <div v-else-if="error" class="muted err">{{ error }}</div>
          <template v-else>
            <p v-if="aiStatus" class="ai-status" :class="{ warn: aiDegraded }">{{ aiStatus }}</p>
            <p v-if="mapStatus" class="map-status" :class="{ warn: !mapImage }">{{ mapStatus }}</p>
            <figure v-if="mapImage" class="map-preview">
              <img :src="mapImage" :alt="t('briefing.mapSection')" />
            </figure>
            <pre class="preview gotham-mono">{{ markdown }}</pre>
          </template>
        </div>

        <footer class="brief-foot">
          <button
            type="button"
            class="ghost accent"
            :disabled="loading || !investigation.active?.id"
            :title="t('briefing.aiHint')"
            @click="rebuild({ withAi: true })"
          >
            {{ t('briefing.aiRegen') }}
          </button>
          <button type="button" class="ghost" :disabled="loading || !markdown" @click="printBrief">
            {{ t('briefing.print') }}
          </button>
          <button type="button" class="ghost" :disabled="loading || !markdown" @click="dlMd">
            {{ t('briefing.downloadMd') }}
          </button>
          <button type="button" class="ghost" :disabled="loading || !markdown" @click="dlHtml">
            {{ t('briefing.downloadHtml') }}
          </button>
          <button type="button" class="ghost primary" :disabled="!shareUrl" @click="copyLink">
            {{ copied ? t('briefing.copied') : t('briefing.copyLink') }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { useInvestigationStore } from '@/stores/investigation';
import { useAuthStore } from '@/stores/auth';
import { useViewPresetsStore } from '@/stores/viewPresets';
import { analyzeInvestigation } from '@/api/ai';
import { getAlertsForObject } from '@/api/alerts';
import { listCoaPlans, type CoaPlan } from '@/api/coa';
import { findNearbyByObjectId } from '@/api/objects';
import { listTasks } from '@/api/tasks';
import { listWatchHits, type WatchHit } from '@/api/watchlists';
import {
  listInvestigationActivity,
  type InvestigationActivity,
} from '@/api/investigations';
import type { Alert } from '@/types/alert';
import type { Task } from '@/api/tasks';
import {
  briefingFilename,
  buildBriefingHtml,
  buildBriefingMarkdown,
  buildInvestigationAiContext,
  type BriefingCameraSummary,
  type BriefingLabels,
  type BriefingNearbyItem,
} from '@/utils/buildBriefing';
import { captureCamera } from '@/utils/copView';
import { downloadDataUrl, downloadText } from '@/utils/downloadText';
import { captureGlobeScreenshot } from '@/utils/globeScreenshot';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const investigation = useInvestigationStore();
const auth = useAuthStore();
const viewPresets = useViewPresetsStore();

const loading = ref(false);
const loadingHint = ref('');
const error = ref('');
const markdown = ref('');
const html = ref('');
const shareUrl = ref('');
const copied = ref(false);
const aiStatus = ref('');
const aiDegraded = ref(false);
const mapImage = ref<string | null>(null);
const mapStatus = ref('');
const cameraSummary = ref<BriefingCameraSummary | null>(null);

const caseTitle = computed(() => investigation.active?.title || '—');

function labels(): BriefingLabels {
  void locale.value;
  return {
    product: t('app.product'),
    heading: t('briefing.heading'),
    generatedAt: t('briefing.generatedAt'),
    caseSection: t('briefing.caseSection'),
    title: t('briefing.fieldTitle'),
    status: t('briefing.fieldStatus'),
    notes: t('briefing.fieldNotes'),
    aiSection: t('briefing.aiSection'),
    mapSection: t('briefing.mapSection'),
    mapMissing: t('briefing.mapMissing'),
    mapNote: t('briefing.mapNote'),
    cameraLine: t('briefing.cameraLine'),
    pinsSection: t('briefing.pinsSection'),
    nearbySection: t('briefing.nearbySection'),
    alertsSection: t('briefing.alertsSection'),
    tasksSection: t('briefing.tasksSection'),
    coaSection: t('briefing.coaSection'),
    watchHitsSection: t('briefing.watchHitsSection'),
    activitySection: t('briefing.activitySection'),
    none: t('briefing.none'),
    shareLink: t('briefing.shareLink'),
    openTasks: t('briefing.openTasks'),
    openAlerts: t('briefing.openAlerts'),
    coaSelected: t('briefing.coaSelected'),
    coaScoreLine: t('briefing.coaScoreLine'),
  };
}

function typeLabel(type: string | null | undefined) {
  if (!type) return '—';
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

function taskStatusLabel(status: string) {
  const map: Record<string, string> = {
    open: t('tasksPanel.statusOpen'),
    in_progress: t('tasksPanel.statusProgress'),
    done: t('tasksPanel.statusDone'),
    cancelled: t('tasksPanel.statusCancelled'),
  };
  return map[status] || status;
}

function alertStatusLabel(status: string) {
  const map: Record<string, string> = {
    new: t('alertsFeed.new'),
    ack: t('alertsFeed.ack'),
    resolved: t('alertsFeed.resolved'),
  };
  return map[status] || status;
}

function coaStatusLabel(status: string) {
  return t(`coa.status.${status}`, status);
}

function buildShareUrl(caseId: string) {
  const u = new URL(window.location.origin + '/globe');
  u.searchParams.set('case', '1');
  u.searchParams.set('caseId', caseId);
  return u.toString();
}

/** Alerts/tasks tied to pinned objects only (not the global queue). */
async function loadCaseScopedEvidence(pinnedIds: string[]): Promise<{
  alerts: Alert[];
  tasks: Task[];
}> {
  const ids = pinnedIds.slice(0, 24);
  if (!ids.length) return { alerts: [], tasks: [] };

  const [alertParts, taskParts] = await Promise.all([
    Promise.all(
      ids.map((id) =>
        getAlertsForObject(id)
          .then((r) => (Array.isArray(r.data) ? r.data : []))
          .catch(() => [] as Alert[])
      )
    ),
    Promise.all(
      ids.map((id) =>
        listTasks({ objectId: id, limit: 30 })
          .then((r) => r.data?.data || [])
          .catch(() => [] as Task[])
      )
    ),
  ]);

  const alertMap = new Map<string, Alert>();
  for (const list of alertParts) {
    for (const a of list) {
      if (a?.id) alertMap.set(a.id, a);
    }
  }
  const taskMap = new Map<string, Task>();
  for (const list of taskParts) {
    for (const task of list) {
      if (task?.id) taskMap.set(task.id, task);
    }
  }

  const alerts = [...alertMap.values()].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const tasks = [...taskMap.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return { alerts, tasks };
}

/** Nearby peers around pinned objects with coordinates. */
async function loadNearbyAroundPins(
  pins: { objectId: string; objectName: string | null; lat: number | null; lng: number | null }[]
): Promise<BriefingNearbyItem[]> {
  const withGeom = pins
    .filter((p) => p.lat != null && p.lng != null)
    .slice(0, 8);
  if (!withGeom.length) return [];

  const pinIds = new Set(pins.map((p) => p.objectId));
  const parts = await Promise.all(
    withGeom.map((p) =>
      findNearbyByObjectId(p.objectId, { radius: 12000, limit: 8 })
        .then((r) => ({ pin: p, rows: r.data?.data || [] }))
        .catch(() => ({ pin: p, rows: [] as any[] }))
    )
  );

  const byId = new Map<string, BriefingNearbyItem>();
  for (const { pin, rows } of parts) {
    const pinName = pin.objectName || pin.objectId.slice(0, 8);
    for (const row of rows) {
      if (!row?.id || pinIds.has(row.id)) continue;
      const dist = Number(row.distanceMeters);
      const prev = byId.get(row.id);
      if (prev && prev.distanceMeters <= dist) continue;
      byId.set(row.id, {
        id: row.id,
        name: row.name || row.id.slice(0, 8),
        type: row.type || 'unknown',
        distanceMeters: Number.isFinite(dist) ? dist : 0,
        nearPinName: pinName,
        lat: row.lat,
        lng: row.lng,
      });
    }
  }

  return [...byId.values()]
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 28);
}

async function rebuild(opts?: { withAi?: boolean }) {
  const inv = investigation.active;
  if (!inv?.id) {
    error.value = t('briefing.noCase');
    markdown.value = '';
    html.value = '';
    shareUrl.value = '';
    mapImage.value = null;
    mapStatus.value = '';
    cameraSummary.value = null;
    return;
  }
  loading.value = true;
  loadingHint.value = t('briefing.loadingContext');
  error.value = '';
  copied.value = false;
  aiStatus.value = '';
  aiDegraded.value = false;
  mapStatus.value = '';
  try {
    if (!investigation.objects.length) {
      await investigation.refresh();
    }
    const objects = investigation.objects;
    const pinnedIds = objects.map((o) => o.objectId);

    loadingHint.value = t('briefing.loadingEvidence');
    const [{ alerts, tasks }, nearby, activity, coaPlans, watchHits] = await Promise.all([
      loadCaseScopedEvidence(pinnedIds),
      loadNearbyAroundPins(objects),
      listInvestigationActivity(inv.id, 60)
        .then((r) => r.data?.data || [])
        .catch(() => [] as InvestigationActivity[]),
      listCoaPlans(inv.id)
        .then((r) => r.data?.data || [])
        .catch(() => [] as CoaPlan[]),
      listWatchHits(40)
        .then((r) => r.data?.data || [])
        .catch(() => [] as WatchHit[]),
    ]);

    loadingHint.value = t('briefing.loadingMap');
    const viewer = viewPresets.viewer;
    const cam = viewer ? captureCamera(viewer) : null;
    cameraSummary.value = cam
      ? {
          lon: cam.lon,
          lat: cam.lat,
          heightKm: Math.max(0, cam.height / 1000),
        }
      : null;
    mapImage.value = viewer ? await captureGlobeScreenshot(viewer) : null;
    mapStatus.value = mapImage.value
      ? t('briefing.mapCaptured')
      : t('briefing.mapMissing');

    shareUrl.value = buildShareUrl(inv.id);

    let aiNarrative = '';
    if (opts?.withAi !== false) {
      loadingHint.value = t('briefing.loadingAi');
      try {
        const ctx = buildInvestigationAiContext({
          investigation: inv,
          objects,
          nearby,
          alerts,
          tasks,
          activity,
          coaPlans,
          watchHits,
        });
        const res = await analyzeInvestigation(ctx);
        aiNarrative = String(res.data?.result || '').trim();
        if (aiNarrative) {
          aiStatus.value = t('briefing.aiOk');
          aiDegraded.value = false;
        } else {
          aiStatus.value = t('briefing.aiEmpty');
          aiDegraded.value = true;
        }
      } catch (e: any) {
        aiStatus.value =
          e?.response?.data?.message || e?.message || t('briefing.aiFail');
        aiDegraded.value = true;
      }
    }

    const input = {
      investigation: inv,
      objects,
      alerts,
      tasks,
      nearby,
      activity,
      coaPlans,
      watchHits,
      mapImageDataUrl: mapImage.value,
      camera: cameraSummary.value,
      aiNarrative: aiNarrative || undefined,
      shareUrl: shareUrl.value,
      operator: auth.user?.displayName || auth.user?.username || undefined,
      typeLabel,
      taskStatusLabel,
      alertStatusLabel,
      coaStatusLabel,
    };
    const L = labels();
    markdown.value = buildBriefingMarkdown(input, L);
    html.value = buildBriefingHtml(input, L);
  } catch (e: any) {
    error.value = e?.response?.data?.message || e?.message || t('briefing.fail');
    markdown.value = '';
    html.value = '';
  } finally {
    loading.value = false;
    loadingHint.value = '';
  }
}

function printBrief() {
  if (!html.value) return;
  const w = window.open('', '_blank', 'noopener,noreferrer,width=900,height=700');
  if (!w) {
    error.value = t('briefing.popupBlocked');
    return;
  }
  w.document.open();
  w.document.write(html.value);
  w.document.close();
  w.focus();
  window.setTimeout(() => {
    try {
      w.print();
    } catch {
      /* ignore */
    }
  }, 300);
}

function dlMd() {
  if (!markdown.value || !investigation.active) return;
  downloadText(
    briefingFilename(investigation.active.title, 'md'),
    markdown.value,
    'text/markdown;charset=utf-8'
  );
  if (mapImage.value) {
    downloadDataUrl(briefingFilename(investigation.active.title, 'jpg'), mapImage.value);
  }
}

function dlHtml() {
  if (!html.value || !investigation.active) return;
  downloadText(
    briefingFilename(investigation.active.title, 'html'),
    html.value,
    'text/html;charset=utf-8'
  );
}

async function copyLink() {
  if (!shareUrl.value) return;
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copied.value = true;
    window.setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    error.value = t('briefing.copyFail');
  }
}

watch(
  () => props.open,
  (on) => {
    if (on) void rebuild({ withAi: true });
  }
);
</script>

<style scoped>
.brief-root {
  position: fixed;
  inset: 0;
  z-index: 2100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
}

.brief-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
}

.brief-box {
  position: relative;
  z-index: 1;
  width: min(640px, 100%);
  max-height: min(80vh, 720px);
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(0, 255, 157, 0.28);
  border-radius: 8px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65);
  overflow: hidden;
}

.brief-head {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem 0.9rem;
  background: #0c0e12;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.brief-head strong {
  display: block;
  margin-top: 0.2rem;
  font-size: 13px;
  color: #e8e8e8;
}

.close {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.brief-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.75rem 0.9rem;
}

.muted {
  font-size: 12px;
  color: #6a707a;
}

.muted.err {
  color: #c45c4a;
}

.ai-status {
  margin: 0 0 0.55rem;
  font-size: 10px;
  letter-spacing: 0.04em;
  color: #00ff9d;
}

.ai-status.warn {
  color: #d4a017;
}

.map-status {
  margin: 0 0 0.45rem;
  font-size: 10px;
  letter-spacing: 0.04em;
  color: #5ec8c8;
}

.map-status.warn {
  color: #8b8790;
}

.map-preview {
  margin: 0 0 0.65rem;
  padding: 0;
}

.map-preview img {
  display: block;
  width: 100%;
  max-height: 180px;
  object-fit: cover;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  background: #000;
}

.preview {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 11px;
  line-height: 1.55;
  color: #c8c4b8;
}

.brief-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.55rem 0.75rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.4rem 0.65rem;
  cursor: pointer;
  border-radius: 2px;
}

.ghost:hover:not(:disabled) {
  color: #e8e2d2;
  border-color: rgba(255, 255, 255, 0.3);
}

.ghost.primary {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.45);
}

.ghost.accent {
  color: #67e8f9;
  border-color: rgba(103, 232, 249, 0.4);
}

.ghost:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
