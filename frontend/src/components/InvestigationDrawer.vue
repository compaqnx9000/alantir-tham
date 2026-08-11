<template>
  <div
    v-if="investigation.open"
    class="inv-shell"
    :class="{
      'inv-shell--docked': isDocked,
      'inv-shell--float': isSoloFloating,
      'inv-shell--grouped': inGroup,
      'inv-shell--merge-hint': isMergeHint,
      'inv-shell--hidden':
        (isDocked && !isActiveTab) || (inGroup && !isGroupActive),
    }"
  >
    <aside
      ref="panelRef"
      class="inv-panel"
      role="dialog"
      :aria-label="t('investigation.title')"
      :class="{ dragging, resizing, docked: isDocked, grouped: inGroup }"
      :style="panelStyle"
    >
    <header v-if="!inGroup" class="inv-chrome">
      <span class="chrome-title gotham-mono">
        • {{ t('investigation.title') }} — {{ displayTitle(investigation.active?.title) }}
      </span>
      <span
        class="vs-grip"
        role="separator"
        :aria-label="t('dock.dragUndock')"
        :title="t('dock.dragUndock')"
        @mousedown.prevent="onGripDown"
      />
      <div class="chrome-actions" data-no-drag>
        <button
          type="button"
          class="chrome-icon-btn"
          :class="{ pinned: isDocked }"
          :title="isDocked ? t('dock.undock') : t('dock.dock')"
          :aria-label="isDocked ? t('dock.undock') : t('dock.dock')"
          @mousedown.stop
          @click.stop="toggleDock"
        >
          <svg class="chrome-ico pin-ico" viewBox="0 0 16 16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M6.2 1.75h3.6c.35 0 .65.3.65.65v1.7h1.55c.3 0 .55.25.55.55v1.1H3.45v-1.1c0-.3.25-.55.55-.55H5.55v-1.7c0-.35.3-.65.65-.65zM7.35 6.9h1.3V14.1h-1.3V6.9z"
            />
          </svg>
        </button>
        <button
          type="button"
          class="chrome-icon-btn"
          :title="t('investigation.close')"
          :aria-label="t('investigation.close')"
          @mousedown.stop
          @click.stop="investigation.open = false"
        >
          <svg class="chrome-ico" viewBox="0 0 16 16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M3.2 3.2c.3-.3.8-.3 1.1 0L8 6.9l3.7-3.7c.3-.3.8-.3 1.1 0 .3.3.3.8 0 1.1L9.1 8l3.7 3.7c.3.3.3.8 0 1.1-.3.3-.8.3-1.1 0L8 9.1l-3.7 3.7c-.3.3-.8.3-1.1 0-.3-.3-.3-.8 0-1.1L6.9 8 3.2 4.3c-.3-.3-.3-.8 0-1.1z"
            />
          </svg>
        </button>
      </div>
    </header>

    <div class="inv-scroll">
    <div class="inv-switch" v-if="investigation.list.length">
      <label class="gotham-label" for="inv-select">{{ t('investigation.switch') }}</label>
      <select
        id="inv-select"
        :value="investigation.active?.id || ''"
        @change="onSwitch(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="inv in investigation.list" :key="inv.id" :value="inv.id">
          {{ displayTitle(inv.title) }} ({{ inv.objectCount ?? 0 }})
        </option>
      </select>
    </div>

    <div class="inv-notes">
      <div class="notes-head">
        <label class="gotham-label" for="inv-notes">{{ t('investigation.notes') }}</label>
        <span v-if="notesError" class="notes-flag err">{{ notesError }}</span>
        <span v-else-if="notesDirty" class="notes-flag dirty">{{ t('investigation.notesDirty') }}</span>
        <span v-else-if="notesSavedFlash" class="notes-flag ok">{{ t('investigation.notesSaved') }}</span>
      </div>
      <textarea
        id="inv-notes"
        v-model="notesDraft"
        rows="4"
        :placeholder="t('investigation.notesPlaceholder')"
        :disabled="!investigation.active?.id || notesBusy"
        @blur="saveNotesIfDirty"
      />
      <button
        type="button"
        class="notes-save"
        :disabled="!notesDirty || notesBusy || !investigation.active?.id"
        @click="saveNotesIfDirty"
      >
        {{ notesBusy ? t('investigation.notesSaving') : t('investigation.notesSave') }}
      </button>
    </div>

    <div v-if="investigation.active?.id" class="inv-coa">
      <div class="coa-head">
        <span class="gotham-label">{{ t('coa.title') }}</span>
        <div class="coa-head-actions">
          <button
            type="button"
            class="ghost tiny"
            :disabled="coaBusy || !investigation.active?.id"
            @click="generateCoas(false)"
          >
            {{ t('coa.generateTpl') }}
          </button>
          <button
            type="button"
            class="notes-save coa-gen"
            :disabled="coaBusy || !investigation.active?.id"
            @click="generateCoas(true)"
          >
            {{ coaBusy ? '…' : t('coa.generateAi') }}
          </button>
        </div>
      </div>
      <p class="coa-hint">{{ t('coa.hint') }}</p>
      <p class="coa-legend gotham-mono">{{ t('coa.scoreLegend') }}</p>
      <p v-if="coaErr" class="share-msg err">{{ coaErr }}</p>
      <p v-else-if="!coaPlans.length" class="coa-empty">{{ t('coa.empty') }}</p>
      <div v-if="coaPlans.length >= 2" class="coa-compare">
        <div class="gotham-label">{{ t('coa.compare') }}</div>
        <table class="coa-table">
          <thead>
            <tr>
              <th>{{ t('coa.metric') }}</th>
              <th v-for="p in coaPlans.slice(0, 4)" :key="'h-' + p.id">{{ p.title }}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>R {{ t('coa.score.risk') }}</td>
              <td v-for="p in coaPlans.slice(0, 4)" :key="'r-' + p.id">{{ p.score.risk }}</td>
            </tr>
            <tr>
              <td>C {{ t('coa.score.cost') }}</td>
              <td v-for="p in coaPlans.slice(0, 4)" :key="'c-' + p.id">{{ p.score.cost }}</td>
            </tr>
            <tr>
              <td>T {{ t('coa.score.time') }}</td>
              <td v-for="p in coaPlans.slice(0, 4)" :key="'t-' + p.id">{{ p.score.time }}</td>
            </tr>
            <tr>
              <td>F {{ t('coa.score.feasibility') }}</td>
              <td v-for="p in coaPlans.slice(0, 4)" :key="'f-' + p.id">{{ p.score.feasibility }}</td>
            </tr>
            <tr>
              <td>{{ t('coa.source') }}</td>
              <td v-for="p in coaPlans.slice(0, 4)" :key="'s-' + p.id" class="gotham-mono">{{ p.source }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul v-if="coaPlans.length" class="coa-list">
        <li
          v-for="plan in coaPlans"
          :key="plan.id"
          class="coa-card"
          :class="[`st-${plan.status}`, { expanded: coaExpandedId === plan.id }]"
        >
          <button type="button" class="coa-card-top" @click="toggleCoaExpand(plan.id)">
            <span class="coa-title">{{ plan.title }}</span>
            <span class="coa-status gotham-mono">{{ t(`coa.status.${plan.status}`) }}</span>
          </button>
          <div class="coa-scores">
            <span class="coa-score" :title="t('coa.score.risk')">
              <em>R</em>{{ plan.score.risk }}
            </span>
            <span class="coa-score" :title="t('coa.score.cost')">
              <em>C</em>{{ plan.score.cost }}
            </span>
            <span class="coa-score" :title="t('coa.score.time')">
              <em>T</em>{{ plan.score.time }}
            </span>
            <span class="coa-score" :title="t('coa.score.feasibility')">
              <em>F</em>{{ plan.score.feasibility }}
            </span>
          </div>
          <p v-if="plan.score.rationale" class="coa-rationale">{{ plan.score.rationale }}</p>
          <p class="coa-summary">{{ plan.summary }}</p>
          <ol v-if="coaExpandedId === plan.id && plan.steps.length" class="coa-steps">
            <li v-for="s in plan.steps" :key="s.id">{{ s.label }}</li>
          </ol>
          <div class="coa-actions" data-no-drag>
            <button
              type="button"
              class="ghost tiny"
              :disabled="coaBusy || coaReviewBusyId === plan.id"
              @click="reviewCoa(plan)"
            >
              {{ coaReviewBusyId === plan.id ? '…' : t('coa.review') }}
            </button>
            <button
              type="button"
              class="ghost tiny"
              :disabled="coaBusy || plan.status === 'selected' || plan.status === 'executed'"
              @click="selectCoa(plan.id)"
            >
              {{ t('coa.select') }}
            </button>
            <button
              type="button"
              class="ghost tiny"
              :disabled="coaBusy || plan.status === 'rejected'"
              @click="assignCoa(plan.id)"
            >
              {{ t('coa.assign') }}
            </button>
            <button
              type="button"
              class="ghost tiny"
              :disabled="!coaDrillObjectId(plan)"
              :title="t('coa.openGraphHint')"
              @click="openCoaGraph(plan)"
            >
              {{ t('coa.openGraph') }}
            </button>
            <button
              type="button"
              class="ghost tiny"
              :disabled="!coaDrillObjectId(plan)"
              :title="t('coa.openLinksHint')"
              @click="openCoaLinks(plan)"
            >
              {{ t('coa.openLinks') }}
            </button>
          </div>
          <p v-if="coaReviews[plan.id]" class="coa-review gotham-mono">{{ coaReviews[plan.id] }}</p>
          <div
            v-if="plan.status === 'selected' || plan.status === 'executed' || plan.resultNotes"
            class="coa-result"
          >
            <textarea
              v-model="coaResultDrafts[plan.id]"
              rows="2"
              :placeholder="t('coa.resultPlaceholder')"
              :disabled="coaBusy"
            />
            <button
              type="button"
              class="notes-save"
              :disabled="coaBusy || !(coaResultDrafts[plan.id] || '').trim()"
              @click="saveCoaResult(plan.id)"
            >
              {{ t('coa.writeResult') }}
            </button>
            <p v-if="plan.resultNotes" class="coa-result-prev gotham-mono">
              {{ plan.resultNotes }}
            </p>
          </div>
        </li>
      </ul>
    </div>

    <div v-if="investigation.active?.id" class="inv-share">
      <div class="share-head">
        <span class="gotham-label">{{ t('investigation.share') }}</span>
        <span v-if="investigation.active.myRole" class="role-chip gotham-mono">
          {{ investigation.active.myRole }}
        </span>
      </div>
      <ul v-if="members.length" class="member-list">
        <li v-for="m in members" :key="m.userId">
          <span class="m-name">{{ m.displayName || m.username }}</span>
          <span class="m-role gotham-mono">{{ m.role }}</span>
          <button
            v-if="canManageShare && m.role !== 'owner'"
            type="button"
            class="m-rm"
            :title="t('investigation.shareRemove')"
            @click="removeMember(m.userId)"
          >
            ✕
          </button>
        </li>
      </ul>
      <div v-if="canManageShare" class="share-add">
        <select v-model="shareUserId" class="share-select">
          <option value="">{{ t('investigation.sharePick') }}</option>
          <option v-for="u in shareCandidates" :key="u.id" :value="u.id">
            {{ u.displayName || u.username }}
          </option>
        </select>
        <select v-model="shareRole" class="share-role">
          <option value="viewer">viewer</option>
          <option value="editor">editor</option>
        </select>
        <button type="button" class="notes-save" :disabled="!shareUserId || shareBusy" @click="addMember">
          {{ shareBusy ? '…' : t('investigation.shareAdd') }}
        </button>
      </div>
      <p v-if="shareMsg" class="share-msg" :class="{ err: shareErr }">{{ shareMsg }}</p>
    </div>

    <div v-if="investigation.active?.id" class="inv-activity">
      <div class="share-head">
        <span class="gotham-label">{{ t('activity.title') }}</span>
        <button type="button" class="ghost tiny" :disabled="activityBusy" @click="loadActivity">
          {{ t('investigation.refresh') }}
        </button>
      </div>
      <ul v-if="activity.length" class="activity-list">
        <li v-for="a in activity" :key="a.id">
          <div class="a-top">
            <span class="a-kind gotham-mono">{{ a.kind }}</span>
            <span class="a-who">{{ a.actorUsername || '—' }}</span>
            <time class="a-time gotham-mono">{{ fmtActivityTime(a.createdAt) }}</time>
          </div>
          <div class="a-body">{{ a.body }}</div>
        </li>
      </ul>
      <p v-else class="activity-empty">{{ t('activity.empty') }}</p>
      <div class="activity-compose">
        <textarea
          v-model="activityDraft"
          rows="2"
          :placeholder="t('activity.placeholder')"
          :disabled="activityBusy"
        />
        <button
          type="button"
          class="notes-save"
          :disabled="!activityDraft.trim() || activityBusy"
          @click="postComment"
        >
          {{ activityBusy ? '…' : t('activity.post') }}
        </button>
      </div>
      <p v-if="activityErr" class="share-msg err">{{ activityErr }}</p>
    </div>

    <div v-if="linkedTasks.length" class="inv-tasks">
      <div class="gotham-label">{{ t('investigation.linkedTasks') }} ({{ linkedTasks.length }})</div>
      <ul class="task-list">
        <li v-for="task in linkedTasks" :key="task.id">
          <button type="button" class="task-row" @click="openLinkedTask(task)">
            <span class="t-title">{{ task.title }}</span>
            <span class="t-sla" :class="taskSlaState(task) || 'none'">
              {{ taskSlaLabel(task) || t('sla.none') }}
            </span>
            <span class="t-status gotham-mono">{{ task.status }}</span>
          </button>
        </li>
      </ul>
    </div>

    <div class="inv-body">
      <div v-if="investigation.loading" class="muted">{{ t('investigation.loading') }}</div>
      <div v-else-if="investigation.error" class="muted err">{{ investigation.error }}</div>
      <div v-else-if="!investigation.objects.length" class="muted">{{ t('investigation.empty') }}</div>
      <ul v-else class="list">
        <li v-for="row in investigation.objects" :key="row.objectId">
          <div class="row-wrap">
            <button type="button" class="row-btn" @click="openObject(row)">
              <span class="rtype gotham-mono">{{ typeLabel(row.objectType) }}</span>
              <span class="rname">{{ row.objectName || row.objectId.slice(0, 8) }}</span>
              <span class="rmeta gotham-mono">
                <template v-if="row.lat != null && row.lng != null">
                  {{ row.lat.toFixed(2) }}, {{ row.lng.toFixed(2) }}
                </template>
                <template v-else>—</template>
              </span>
            </button>
            <input
              class="obj-note"
              :value="objectNoteDrafts[row.objectId] ?? row.note ?? ''"
              :placeholder="t('investigation.objectNotePlaceholder')"
              :disabled="objectNoteBusyId === row.objectId"
              @click.stop
              @input="onObjectNoteInput(row.objectId, ($event.target as HTMLInputElement).value)"
              @blur="saveObjectNote(row)"
              @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
            />
            <span v-if="objectNoteErr[row.objectId]" class="obj-note-err">
              {{ objectNoteErr[row.objectId] }}
            </span>
          </div>
          <button
            type="button"
            class="unpin"
            :title="t('investigation.unpin')"
            @click="investigation.unpin(row.objectId)"
          >
            ✕
          </button>
        </li>
      </ul>
    </div>
    </div>

    <footer class="inv-foot">
      <button type="button" class="ghost" @click="newInvestigation">
        {{ t('investigation.new') }}
      </button>
      <button type="button" class="ghost" :disabled="investigation.loading" @click="investigation.refresh()">
        {{ t('investigation.refresh') }}
      </button>
      <button
        type="button"
        class="ghost map"
        :disabled="!investigation.active?.id || mapBusy"
        :title="t('investigation.saveMapHint')"
        @click="saveMapToCase"
      >
        {{ mapBusy ? '…' : t('investigation.saveMap') }}
      </button>
      <button
        type="button"
        class="ghost map"
        :disabled="!hasCaseMap || mapBusy"
        :title="t('investigation.restoreMapHint')"
        @click="restoreMapFromCase"
      >
        {{ t('investigation.restoreMap') }}
      </button>
      <button
        type="button"
        class="ghost export"
        :disabled="!investigation.active?.id"
        @click="briefOpen = true"
      >
        {{ t('investigation.exportBrief') }}
      </button>
      <button
        type="button"
        class="ghost danger"
        :disabled="!investigation.active?.id || investigation.loading || deleteBusy"
        @click="confirmOpen = true"
      >
        {{ deleteBusy ? t('investigation.deleting') : t('investigation.delete') }}
      </button>
      <p v-if="mapMsg" class="map-msg" :class="{ err: mapErr }">{{ mapMsg }}</p>
    </footer>

    <div
      v-if="isDocked || isSoloFloating"
      class="resize-handle-w"
      title="拖动调整宽度"
      @mousedown.prevent="onWidthResizeStart"
    />
    <div
      v-if="isSoloFloating"
      class="resize-handle-s"
      title="拖动调整高度"
      @mousedown.prevent="onHeightResizeStart"
    />
    </aside>
  </div>

  <ConfirmDialog
    :open="confirmOpen"
    :title="t('investigation.deleteTitle')"
    :message="t('investigation.deleteConfirm')"
    :confirm-label="t('investigation.delete')"
    :cancel-label="t('investigation.cancel')"
    @cancel="confirmOpen = false"
    @confirm="deleteCurrent"
  />

  <BriefingExportDialog :open="briefOpen" @close="briefOpen = false" />
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch, computed } from 'vue';
import { useInvestigationStore } from '@/stores/investigation';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useViewPresetsStore } from '@/stores/viewPresets';
import { useRightDockStore } from '@/stores/rightDock';
import { useLinkAnalysisStore } from '@/stores/linkAnalysis';
import { useI18n } from '@/composables/useI18n';
import { useRouter } from 'vue-router';
import { getAlert } from '@/api/alerts';
import {
  updateInvestigation,
  pinObjectToInvestigation,
  listInvestigationMembers,
  addInvestigationMember,
  removeInvestigationMember,
  listInvestigationActivity,
  postInvestigationComment,
  type InvestigationObject,
  type InvestigationMember,
  type InvestigationActivity,
} from '@/api/investigations';
import { listTaskAssignees, listTasks, type Task } from '@/api/tasks';
import {
  assignCoaPlan,
  generateCoaPlans,
  listCoaPlans,
  selectCoaPlan,
  writeCoaResult,
  type CoaPlan,
} from '@/api/coa';
import { analyzeCoaReview } from '@/api/ai';
import { useAuthStore } from '@/stores/auth';
import { formatSlaBadgeLabel, taskSlaState } from '@/utils/sla';
import { isEmptyMapState, type CopViewState } from '@/utils/copView';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import BriefingExportDialog from '@/components/BriefingExportDialog.vue';

const { t, locale } = useI18n();
const investigation = useInvestigationStore();
const selected = useSelectedObjectStore();
const tasksUi = useTasksUiStore();
const viewPresets = useViewPresetsStore();
const rightDock = useRightDockStore();
const linkAnalysis = useLinkAnalysisStore();
const auth = useAuthStore();
const router = useRouter();

const PANEL_ID = 'investigation' as const;
const PANEL_WIDTH_PX = 500;
const PANEL_HEIGHT_PX = 720;
const MIN_WIDTH_CSS = 320;
const MAX_WIDTH_CSS = 720;
const MIN_HEIGHT_CSS = 280;
const DOCK_SNAP_PX = 56;
const DOCK_TAB_H = 28;
const DOCK_TAB_STRIP_W = 28;
const UNDOCK_THRESHOLD_PX = 20;
const CHROME_H = 36;

const panelRef = ref<HTMLElement | null>(null);
const pos = ref({ x: 0, y: 12 });
const dragging = ref(false);
const resizing = ref(false);
const panelCssWidth = ref(PANEL_WIDTH_PX);
const panelCssHeight = ref(PANEL_HEIGHT_PX);

const isDocked = computed(() => investigation.open && rightDock.entries.investigation.docked);
const isFloating = computed(() => investigation.open && !rightDock.entries.investigation.docked);
const inGroup = computed(() => rightDock.inFloatGroup(PANEL_ID));
const isGroupActive = computed(() => rightDock.isFloatGroupActive(PANEL_ID));
const isSoloFloating = computed(() => isFloating.value && !inGroup.value);
const isMergeHint = computed(() => rightDock.mergeHintId === PANEL_ID);
const isActiveTab = computed(() => rightDock.activeId === PANEL_ID);
const dockWidth = computed(() => rightDock.widthPx);

let dragOrigin = { mouseX: 0, mouseY: 0, x: 0, y: 0 };
let resizeOrigin = { mouseX: 0, mouseY: 0, width: 0, height: 0 };
let resizeAxis: 'w' | 'h' | null = null;
let floatingHeightCss = 0;
let floatingWidthCss = 0;

function syncPanelCssSize(reset = false) {
  const dpr = window.devicePixelRatio || 1;
  if (reset || !floatingWidthCss) {
    floatingWidthCss = Math.round(PANEL_WIDTH_PX / dpr);
  }
  if (reset || !floatingHeightCss) {
    floatingHeightCss = Math.round(PANEL_HEIGHT_PX / dpr);
  }
  panelCssWidth.value = floatingWidthCss;
  panelCssHeight.value = floatingHeightCss;
}

function parentBox() {
  const parent = panelRef.value?.offsetParent as HTMLElement | null;
  return {
    w: parent?.clientWidth ?? window.innerWidth,
    h: parent?.clientHeight ?? window.innerHeight,
  };
}

function clampHeight(h: number, top = pos.value.y) {
  const { h: parentH } = parentBox();
  const maxH = Math.max(MIN_HEIGHT_CSS, parentH - top - 8);
  return Math.min(Math.max(MIN_HEIGHT_CSS, h), maxH);
}

function clampWidth(w: number) {
  return Math.min(Math.max(MIN_WIDTH_CSS, w), MAX_WIDTH_CSS);
}

function syncFloatRect() {
  rightDock.setFloatRect(PANEL_ID, {
    x: pos.value.x,
    y: pos.value.y,
    w: panelCssWidth.value,
    h: panelCssHeight.value,
  });
}

function placeFloating(at?: { x: number; y: number }) {
  const { w: parentW, h: parentH } = parentBox();
  const width = clampWidth(floatingWidthCss || panelCssWidth.value);
  const height = clampHeight(floatingHeightCss || panelCssHeight.value, at?.y ?? 12);
  panelCssWidth.value = width;
  panelCssHeight.value = height;
  floatingWidthCss = width;
  floatingHeightCss = height;
  const x = at?.x ?? Math.max(8, parentW - width - 48);
  const y = at?.y ?? 24;
  pos.value = {
    x: Math.min(Math.max(0, x), Math.max(0, parentW - width)),
    y: Math.min(Math.max(0, y), Math.max(0, parentH - height)),
  };
  syncFloatRect();
}

function dockTitle() {
  const name = displayTitle(investigation.active?.title);
  return `${t('investigation.title')} — ${name}`;
}

function toggleDock() {
  if (inGroup.value) {
    rightDock.dockFloatGroup();
    return;
  }
  if (isDocked.value) {
    rightDock.undock(PANEL_ID);
    syncPanelCssSize();
    void nextTick(() => placeFloating());
    return;
  }
  rightDock.dock(PANEL_ID);
}

function stageEl() {
  return panelRef.value?.closest('.globe-stage') as HTMLElement | null;
}

function onGripDown(e: MouseEvent) {
  if (e.button !== 0 || inGroup.value) return;
  dragging.value = true;
  dragOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    x: pos.value.x,
    y: pos.value.y,
  };
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', onDragEnd);
}

function undockAtPointer(e: MouseEvent) {
  syncPanelCssSize();
  const stage = stageEl();
  const rect = stage?.getBoundingClientRect();
  const parentW = stage?.clientWidth ?? window.innerWidth;
  const parentH = stage?.clientHeight ?? window.innerHeight;
  const floatH = clampHeight(floatingHeightCss || Math.round(parentH * 0.85), 12);
  const floatW = clampWidth(floatingWidthCss || panelCssWidth.value);
  floatingHeightCss = floatH;
  floatingWidthCss = floatW;
  panelCssHeight.value = floatH;
  panelCssWidth.value = floatW;

  const localX = rect ? e.clientX - rect.left : e.clientX;
  const localY = rect ? e.clientY - rect.top : e.clientY;
  const nextX = Math.min(
    Math.max(0, localX - floatW * 0.45),
    Math.max(0, parentW - floatW)
  );
  const nextY = Math.min(Math.max(0, localY - 16), Math.max(0, parentH - floatH));
  pos.value = { x: nextX, y: nextY };
  syncFloatRect();
  rightDock.undock(PANEL_ID);
  dragOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    x: nextX,
    y: nextY,
  };
}

function onDragMove(e: MouseEvent) {
  if (!dragging.value) return;

  if (isDocked.value) {
    const dx = e.clientX - dragOrigin.mouseX;
    const dy = e.clientY - dragOrigin.mouseY;
    if (Math.hypot(dx, dy) < UNDOCK_THRESHOLD_PX) return;
    undockAtPointer(e);
    return;
  }

  const { w: parentW, h: parentH } = parentBox();
  const panelW = panelCssWidth.value;
  const panelH = panelCssHeight.value;
  let nextX = dragOrigin.x + (e.clientX - dragOrigin.mouseX);
  let nextY = dragOrigin.y + (e.clientY - dragOrigin.mouseY);
  nextX = Math.min(Math.max(0, nextX), Math.max(0, parentW - panelW));
  nextY = Math.min(Math.max(0, nextY), Math.max(0, parentH - panelH));
  pos.value = { x: nextX, y: nextY };
  syncFloatRect();
  rightDock.findMergeTarget(PANEL_ID, {
    x: nextX,
    y: nextY,
    w: panelW,
    h: panelH,
  });
}

function onDragEnd() {
  if (!dragging.value) {
    window.removeEventListener('mousemove', onDragMove);
    window.removeEventListener('mouseup', onDragEnd);
    return;
  }
  dragging.value = false;
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', onDragEnd);

  if (isDocked.value) {
    rightDock.clearMergeHint();
    return;
  }
  syncFloatRect();
  const target = rightDock.findMergeTarget(PANEL_ID, {
    x: pos.value.x,
    y: pos.value.y,
    w: panelCssWidth.value,
    h: panelCssHeight.value,
  });
  if (target) {
    rightDock.mergeFloatWindows(PANEL_ID, target);
    rightDock.clearMergeHint();
    return;
  }
  rightDock.clearMergeHint();
  const parentW = stageEl()?.clientWidth ?? window.innerWidth;
  const distToRight = parentW - (pos.value.x + panelCssWidth.value);
  if (distToRight <= DOCK_SNAP_PX) {
    rightDock.dock(PANEL_ID);
  }
}

function onWidthResizeStart(e: MouseEvent) {
  if (e.button !== 0) return;
  resizing.value = true;
  resizeAxis = 'w';
  resizeOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    width: isDocked.value ? dockWidth.value : panelCssWidth.value,
    height: panelCssHeight.value,
  };
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

function onHeightResizeStart(e: MouseEvent) {
  if (e.button !== 0 || !isSoloFloating.value) return;
  resizing.value = true;
  resizeAxis = 'h';
  resizeOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    width: panelCssWidth.value,
    height: panelCssHeight.value,
  };
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

function onResizeMove(e: MouseEvent) {
  if (!resizing.value || !resizeAxis) return;
  if (resizeAxis === 'w') {
    // Left-edge resize: drag left = wider
    const delta = resizeOrigin.mouseX - e.clientX;
    const next = clampWidth(resizeOrigin.width + delta);
    if (isDocked.value) {
      rightDock.setWidthPx(next);
    } else {
      panelCssWidth.value = next;
      floatingWidthCss = next;
      syncFloatRect();
    }
    return;
  }
  const nextH = clampHeight(resizeOrigin.height + (e.clientY - resizeOrigin.mouseY));
  panelCssHeight.value = nextH;
  floatingHeightCss = nextH;
  syncFloatRect();
}

function onResizeEnd() {
  resizing.value = false;
  resizeAxis = null;
  window.removeEventListener('mousemove', onResizeMove);
  window.removeEventListener('mouseup', onResizeEnd);
}

const panelStyle = computed(() => {
  if (isDocked.value) {
    return {
      top: '0',
      right: `${DOCK_TAB_STRIP_W}px`,
      left: 'auto',
      bottom: '0',
      width: `${dockWidth.value}px`,
      minWidth: `${dockWidth.value}px`,
      maxWidth: `${dockWidth.value}px`,
      height: '100%',
      minHeight: '100%',
      maxHeight: '100%',
    };
  }
  if (inGroup.value && rightDock.floatGroup) {
    const g = rightDock.floatGroup;
    return {
      left: `${g.x}px`,
      top: `${g.y + CHROME_H}px`,
      right: 'auto',
      width: `${g.w}px`,
      minWidth: `${g.w}px`,
      maxWidth: `${g.w}px`,
      height: `${g.h - CHROME_H - DOCK_TAB_H}px`,
      minHeight: `${g.h - CHROME_H - DOCK_TAB_H}px`,
      maxHeight: `${g.h - CHROME_H - DOCK_TAB_H}px`,
    };
  }
  return {
    left: `${pos.value.x}px`,
    top: `${pos.value.y}px`,
    right: 'auto',
    width: `${panelCssWidth.value}px`,
    minWidth: `${MIN_WIDTH_CSS}px`,
    maxWidth: `${MAX_WIDTH_CSS}px`,
    height: `${panelCssHeight.value}px`,
    minHeight: `${MIN_HEIGHT_CSS}px`,
    maxHeight: 'none',
  };
});

watch(
  () => investigation.open,
  async (v, was) => {
    if (v) {
      const label = dockTitle();
      if (!was) {
        rightDock.openDocked(PANEL_ID, label);
      } else {
        rightDock.setOpen(PANEL_ID, true, label);
      }
      syncPanelCssSize(true);
      return;
    }
    rightDock.setOpen(PANEL_ID, false);
  },
  { immediate: true }
);

watch(
  () => investigation.active?.title,
  () => {
    if (investigation.open) rightDock.setTitle(PANEL_ID, dockTitle());
  }
);

watch(
  () => isSoloFloating.value,
  async (floating) => {
    if (!floating || !investigation.open) return;
    syncPanelCssSize();
    await nextTick();
    const stored = rightDock.floatRect.investigation;
    placeFloating({ x: stored.x, y: stored.y });
  }
);

const onWinResize = () => {
  if (!investigation.open || !isSoloFloating.value) return;
  syncPanelCssSize();
  placeFloating(pos.value);
};
window.addEventListener('resize', onWinResize);

onUnmounted(() => {
  onDragEnd();
  onResizeEnd();
  window.removeEventListener('resize', onWinResize);
  rightDock.setOpen(PANEL_ID, false);
});

const deleteBusy = ref(false);
const confirmOpen = ref(false);
const briefOpen = ref(false);
const notesDraft = ref('');
const notesBusy = ref(false);
const notesSavedFlash = ref(false);
const notesError = ref('');
const linkedTasks = ref<Task[]>([]);
const coaPlans = ref<CoaPlan[]>([]);
const coaBusy = ref(false);
const coaErr = ref('');
const coaExpandedId = ref('');
const coaResultDrafts = ref<Record<string, string>>({});
const coaReviews = ref<Record<string, string>>({});
const coaReviewBusyId = ref('');
const mapBusy = ref(false);
const mapMsg = ref('');
const mapErr = ref(false);
const members = ref<InvestigationMember[]>([]);
const shareCandidates = ref<{ id: string; username: string; displayName: string }[]>([]);
const shareUserId = ref('');
const shareRole = ref<'viewer' | 'editor'>('viewer');
const shareBusy = ref(false);
const shareMsg = ref('');
const shareErr = ref(false);
const activity = ref<InvestigationActivity[]>([]);
const activityDraft = ref('');
const activityBusy = ref(false);
const activityErr = ref('');
let savedFlashTimer: number | null = null;

const hasCaseMap = computed(() => {
  return !isEmptyMapState(investigation.active?.mapState as CopViewState | undefined);
});

const canManageShare = computed(() => {
  const role = investigation.active?.myRole;
  return role === 'owner' || auth.hasPermission('view:all');
});
/** Per-object evidence note drafts keyed by objectId. */
const objectNoteDrafts = ref<Record<string, string>>({});
const objectNoteBusyId = ref('');
const objectNoteErr = ref<Record<string, string>>({});

const notesDirty = computed(() => {
  const server = investigation.active?.notes || '';
  return notesDraft.value !== server;
});

function syncNotesFromActive() {
  notesDraft.value = investigation.active?.notes || '';
  notesError.value = '';
}

function syncObjectNoteDrafts(force = false) {
  const next: Record<string, string> = { ...objectNoteDrafts.value };
  const ids = new Set(investigation.objects.map((o) => o.objectId));
  for (const key of Object.keys(next)) {
    if (!ids.has(key)) delete next[key];
  }
  for (const row of investigation.objects) {
    const current = next[row.objectId];
    const server = row.note || '';
    if (force || current == null || current === server) {
      next[row.objectId] = server;
    }
  }
  objectNoteDrafts.value = next;
}

async function loadLinkedTasks() {
  const id = investigation.active?.id;
  if (!id) {
    linkedTasks.value = [];
    return;
  }
  try {
    const res = await listTasks({ investigationId: id, limit: 20 });
    linkedTasks.value = res.data?.data || [];
  } catch {
    linkedTasks.value = [];
  }
}

async function loadCoaPlans() {
  const id = investigation.active?.id;
  if (!id) {
    coaPlans.value = [];
    return;
  }
  try {
    const res = await listCoaPlans(id);
    coaPlans.value = res.data?.data || [];
    const drafts = { ...coaResultDrafts.value };
    for (const p of coaPlans.value) {
      if (drafts[p.id] == null) drafts[p.id] = '';
    }
    coaResultDrafts.value = drafts;
  } catch {
    coaPlans.value = [];
  }
}

function toggleCoaExpand(planId: string) {
  coaExpandedId.value = coaExpandedId.value === planId ? '' : planId;
}

async function reviewCoa(plan: CoaPlan) {
  if (!plan?.id || coaReviewBusyId.value) return;
  coaReviewBusyId.value = plan.id;
  coaErr.value = '';
  try {
    const { data } = await analyzeCoaReview({
      plan: {
        id: plan.id,
        title: plan.title,
        summary: plan.summary,
        score: plan.score,
        steps: plan.steps,
        status: plan.status,
        source: plan.source,
      },
      investigationId: investigation.active?.id || null,
      investigationTitle: investigation.active?.title || null,
    });
    coaReviews.value = {
      ...coaReviews.value,
      [plan.id]: data.result || '',
    };
    coaExpandedId.value = plan.id;
  } catch (e: any) {
    coaErr.value = e?.response?.data?.message || e?.message || t('coa.reviewFail');
  } finally {
    coaReviewBusyId.value = '';
  }
}

async function generateCoas(useAi = true) {
  const id = investigation.active?.id;
  if (!id || coaBusy.value) return;
  coaBusy.value = true;
  coaErr.value = '';
  try {
    const res = await generateCoaPlans(id, { count: 3, useAi });
    const created = res.data?.data || [];
    await loadCoaPlans();
    if (created[0]) coaExpandedId.value = created[0].id;
    await loadActivity();
  } catch (e: any) {
    coaErr.value = e?.response?.data?.message || e?.message || t('coa.fail');
  } finally {
    coaBusy.value = false;
  }
}

async function selectCoa(planId: string) {
  const id = investigation.active?.id;
  if (!id || coaBusy.value) return;
  coaBusy.value = true;
  coaErr.value = '';
  try {
    await selectCoaPlan(id, planId);
    await loadCoaPlans();
    await loadActivity();
  } catch (e: any) {
    coaErr.value = e?.response?.data?.message || e?.message || t('coa.fail');
  } finally {
    coaBusy.value = false;
  }
}

async function assignCoa(planId: string) {
  const id = investigation.active?.id;
  if (!id || coaBusy.value) return;
  coaBusy.value = true;
  coaErr.value = '';
  try {
    await assignCoaPlan(id, planId);
    await loadCoaPlans();
    await loadLinkedTasks();
    await loadActivity();
    tasksUi.openPanel();
    void tasksUi.refresh();
  } catch (e: any) {
    coaErr.value = e?.response?.data?.message || e?.message || t('coa.fail');
  } finally {
    coaBusy.value = false;
  }
}

async function saveCoaResult(planId: string) {
  const id = investigation.active?.id;
  const notes = (coaResultDrafts.value[planId] || '').trim();
  if (!id || !notes || coaBusy.value) return;
  coaBusy.value = true;
  coaErr.value = '';
  try {
    await writeCoaResult(id, planId, { resultNotes: notes, markExecuted: true });
    coaResultDrafts.value = { ...coaResultDrafts.value, [planId]: '' };
    await loadCoaPlans();
    await loadActivity();
  } catch (e: any) {
    coaErr.value = e?.response?.data?.message || e?.message || t('coa.fail');
  } finally {
    coaBusy.value = false;
  }
}

function coaDrillObjectId(plan: CoaPlan): string | null {
  if (plan.alertId) return plan.alertId;
  return investigation.objects[0]?.objectId || null;
}

async function resolveCoaObjectId(plan: CoaPlan): Promise<{ id: string; label: string } | null> {
  if (plan.alertId) {
    try {
      const res = await getAlert(plan.alertId);
      const a = res.data;
      if (a?.area_object_id) {
        return { id: a.area_object_id, label: a.rule_name || plan.title };
      }
    } catch {
      /* fall through to pins */
    }
  }
  const pin = investigation.objects[0];
  if (pin?.objectId) {
    return { id: pin.objectId, label: pin.objectName || plan.title };
  }
  return null;
}

async function openCoaGraph(plan: CoaPlan) {
  const target = await resolveCoaObjectId(plan);
  if (!target) return;
  void router.push({ path: '/graph', query: { object: target.id } });
}

async function openCoaLinks(plan: CoaPlan) {
  const target = await resolveCoaObjectId(plan);
  if (!target) return;
  linkAnalysis.openPanel({ centerId: target.id, centerLabel: target.label });
  void router.push({ path: '/globe' });
}

async function loadMembers() {
  const id = investigation.active?.id;
  if (!id) {
    members.value = [];
    return;
  }
  try {
    const res = await listInvestigationMembers(id);
    members.value = res.data?.data || [];
  } catch {
    members.value = [];
  }
}

async function loadActivity() {
  const id = investigation.active?.id;
  if (!id) {
    activity.value = [];
    return;
  }
  activityBusy.value = true;
  activityErr.value = '';
  try {
    const res = await listInvestigationActivity(id, 80);
    activity.value = res.data?.data || [];
  } catch {
    activity.value = [];
    activityErr.value = t('activity.loadFail');
  } finally {
    activityBusy.value = false;
  }
}

async function postComment() {
  const id = investigation.active?.id;
  const body = activityDraft.value.trim();
  if (!id || !body || activityBusy.value) return;
  activityBusy.value = true;
  activityErr.value = '';
  try {
    const res = await postInvestigationComment(id, body);
    activityDraft.value = '';
    activity.value = res.data?.data || [];
    if (!activity.value.length) await loadActivity();
  } catch (e: any) {
    activityErr.value = e?.response?.data?.message || e?.message || t('activity.loadFail');
  } finally {
    activityBusy.value = false;
  }
}

function fmtActivityTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(locale.value === 'zh' ? 'zh-CN' : 'en-US', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

async function loadShareCandidates() {
  try {
    const res = await listTaskAssignees();
    const memberIds = new Set(members.value.map((m) => m.userId));
    shareCandidates.value = (res.data?.data || []).filter((u) => !memberIds.has(u.id));
  } catch {
    shareCandidates.value = [];
  }
}

async function addMember() {
  const id = investigation.active?.id;
  if (!id || !shareUserId.value || shareBusy.value) return;
  shareBusy.value = true;
  shareMsg.value = '';
  shareErr.value = false;
  try {
    const res = await addInvestigationMember(id, {
      userId: shareUserId.value,
      role: shareRole.value,
    });
    members.value = res.data?.data || [];
    shareUserId.value = '';
    shareMsg.value = t('investigation.shareOk');
    await loadShareCandidates();
  } catch (e: any) {
    shareErr.value = true;
    shareMsg.value = e?.response?.data?.message || e?.message || t('investigation.shareFail');
  } finally {
    shareBusy.value = false;
  }
}

async function removeMember(userId: string) {
  const id = investigation.active?.id;
  if (!id || shareBusy.value) return;
  shareBusy.value = true;
  shareMsg.value = '';
  shareErr.value = false;
  try {
    const res = await removeInvestigationMember(id, userId);
    members.value = res.data?.data || [];
    shareMsg.value = t('investigation.shareRemoved');
    await loadShareCandidates();
  } catch (e: any) {
    shareErr.value = true;
    shareMsg.value = e?.response?.data?.message || e?.message || t('investigation.shareFail');
  } finally {
    shareBusy.value = false;
  }
}

function taskSlaLabel(task: Task) {
  void locale.value;
  return formatSlaBadgeLabel(taskSlaState(task), task.dueAt, t);
}

function openLinkedTask(task: Task) {
  tasksUi.openPanel(task.id);
  void tasksUi.refresh();
}

async function saveMapToCase() {
  if (!investigation.active?.id || mapBusy.value) return;
  mapBusy.value = true;
  mapMsg.value = '';
  mapErr.value = false;
  try {
    const state = viewPresets.capture();
    if (!state) {
      mapErr.value = true;
      mapMsg.value = t('investigation.mapNoViewer');
      return;
    }
    const ok = await investigation.saveMapState(state);
    mapErr.value = !ok;
    mapMsg.value = ok ? t('investigation.mapSaved') : investigation.error || t('investigation.mapSaveFail');
  } finally {
    mapBusy.value = false;
  }
}

function restoreMapFromCase() {
  const state = investigation.active?.mapState as CopViewState | undefined;
  if (isEmptyMapState(state)) {
    mapErr.value = true;
    mapMsg.value = t('investigation.mapEmpty');
    return;
  }
  const ok = viewPresets.apply(state, true);
  mapErr.value = !ok;
  mapMsg.value = ok ? t('investigation.mapRestored') : t('investigation.mapRestoreFail');
}

watch(
  () => investigation.active?.id,
  async () => {
    syncNotesFromActive();
    syncObjectNoteDrafts(true);
    shareMsg.value = '';
    shareErr.value = false;
    shareUserId.value = '';
    activityDraft.value = '';
    activityErr.value = '';
    coaErr.value = '';
    coaExpandedId.value = '';
    coaReviews.value = {};
    coaReviewBusyId.value = '';
    void loadLinkedTasks();
    void loadCoaPlans().then(() => {
      const pending = viewPresets.pendingCoaPlanId;
      if (pending && coaPlans.value.some((p) => p.id === pending)) {
        coaExpandedId.value = pending;
        viewPresets.pendingCoaPlanId = null;
      }
    });
    void loadActivity();
    await loadMembers();
    if (canManageShare.value) await loadShareCandidates();
    else shareCandidates.value = [];
  },
  { immediate: true }
);

watch(
  () => viewPresets.pendingCoaPlanId,
  async (planId) => {
    if (!planId) return;
    if (!coaPlans.value.length) await loadCoaPlans();
    if (coaPlans.value.some((p) => p.id === planId)) {
      coaExpandedId.value = planId;
      viewPresets.pendingCoaPlanId = null;
    }
  }
);

watch(
  () => investigation.active?.notes,
  (n) => {
    if (!notesDirty.value) notesDraft.value = n || '';
  }
);

watch(
  () => investigation.objects,
  () => {
    syncObjectNoteDrafts(false);
  },
  { deep: true }
);

function onObjectNoteInput(objectId: string, value: string) {
  objectNoteDrafts.value = { ...objectNoteDrafts.value, [objectId]: value };
  if (objectNoteErr.value[objectId]) {
    const { [objectId]: _, ...rest } = objectNoteErr.value;
    objectNoteErr.value = rest;
  }
}

async function saveObjectNote(row: InvestigationObject) {
  const invId = investigation.active?.id;
  if (!invId || objectNoteBusyId.value === row.objectId) return;
  const draft = objectNoteDrafts.value[row.objectId] ?? '';
  const server = row.note || '';
  if (draft === server) return;
  objectNoteBusyId.value = row.objectId;
  try {
    // Direct API — avoids Pinia HMR dropping newly added store helpers.
    const res = await pinObjectToInvestigation(invId, {
      objectId: row.objectId,
      note: draft,
    });
    const data = res.data?.data;
    if (data) {
      investigation.active = data.investigation;
      investigation.objects = data.objects || [];
    }
    objectNoteDrafts.value = {
      ...objectNoteDrafts.value,
      [row.objectId]: draft,
    };
    const { [row.objectId]: _, ...rest } = objectNoteErr.value;
    objectNoteErr.value = rest;
  } catch (e: any) {
    objectNoteErr.value = {
      ...objectNoteErr.value,
      [row.objectId]:
        e?.response?.data?.message || e?.message || t('investigation.objectNoteSaveFail'),
    };
  } finally {
    objectNoteBusyId.value = '';
  }
}

async function saveNotesIfDirty() {
  const id = investigation.active?.id;
  if (!notesDirty.value || !id || notesBusy.value) return;
  notesBusy.value = true;
  notesError.value = '';
  try {
    // Call API directly — Pinia HMR can leave store without newly added methods.
    const res = await updateInvestigation(id, { notes: notesDraft.value });
    const row = res.data?.data;
    const nextNotes = row?.notes ?? notesDraft.value;
    if (investigation.active) {
      investigation.active = {
        ...investigation.active,
        ...(row || {}),
        notes: nextNotes,
      };
    }
    notesDraft.value = nextNotes;
    notesSavedFlash.value = true;
    if (savedFlashTimer != null) window.clearTimeout(savedFlashTimer);
    savedFlashTimer = window.setTimeout(() => {
      notesSavedFlash.value = false;
      savedFlashTimer = null;
    }, 1800);
  } catch (e: any) {
    notesError.value =
      e?.response?.data?.message || e?.message || t('investigation.notesSaveFail');
  } finally {
    notesBusy.value = false;
  }
}

function typeLabel(type: string | null | undefined) {
  void locale.value;
  if (!type) return '—';
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

/** Localize default "Investigation N" / "调查 N" titles for display only. */
function displayTitle(title: string | null | undefined) {
  void locale.value;
  if (!title) return '—';
  const m = title.match(/^(?:Investigation|调查)\s*(\d+)\s*$/i);
  if (m) return t('investigation.namedTitle').replace('{n}', m[1]);
  return title;
}

function openObject(row: InvestigationObject) {
  selected.openById(row.objectId, {
    title: row.objectName || undefined,
    lat: row.lat,
    lng: row.lng,
  });
}

async function newInvestigation() {
  const n = (investigation.active?.title.match(/(\d+)\s*$/) || [])[1];
  const next = n ? Number(n) + 1 : (investigation.count || 0) + 1;
  await investigation.createNew(t('investigation.namedTitle').replace('{n}', String(next)));
  syncNotesFromActive();
}

async function deleteCurrent() {
  confirmOpen.value = false;
  if (!investigation.active?.id || deleteBusy.value) return;
  deleteBusy.value = true;
  try {
    await investigation.remove();
    syncNotesFromActive();
  } finally {
    deleteBusy.value = false;
  }
}

async function onSwitch(id: string) {
  if (!id || id === investigation.active?.id) return;
  if (notesDirty.value) await saveNotesIfDirty();
  await investigation.switchTo(id);
  syncNotesFromActive();
}

onMounted(async () => {
  await investigation.ensureActive();
  await investigation.loadList();
  syncNotesFromActive();
});
</script>

<style scoped>
.inv-shell {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 31;
}

.inv-shell--docked {
  z-index: 29;
}

.inv-shell--float {
  z-index: 32;
}

.inv-shell--grouped {
  z-index: 34;
}

.inv-shell--merge-hint .inv-panel {
  outline: 2px solid rgba(0, 255, 157, 0.75);
  outline-offset: -2px;
}

.inv-shell--hidden {
  visibility: hidden;
  pointer-events: none !important;
}

.inv-panel {
  position: absolute;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #0e1014;
  border: 1px solid rgba(0, 255, 157, 0.35);
  border-radius: 10px;
  box-shadow: -12px 0 40px rgba(0, 0, 0, 0.55);
  color: #e8e8e8;
  font-family: 'IBM Plex Sans', 'Noto Sans SC', sans-serif;
  pointer-events: auto;
  z-index: 31;
}

.inv-panel.docked {
  border-radius: 0;
  border: none;
  border-left: 1px solid rgba(0, 255, 157, 0.28);
  box-shadow: none;
  z-index: 29;
}

.inv-panel.grouped {
  border-radius: 0;
  border: none;
  box-shadow: none;
  z-index: 34;
}

.inv-panel.dragging,
.inv-panel.resizing {
  user-select: none;
}

.inv-panel.dragging {
  cursor: grabbing;
}

.inv-chrome {
  flex-shrink: 0;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.85rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: #0a0c10;
}

.chrome-title {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 46%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: #8b9099;
}

.vs-grip {
  flex: 1 1 auto;
  align-self: center;
  min-width: 40px;
  height: 50%;
  margin: 0 0.25rem;
  cursor: grab;
  border-radius: 2px;
  opacity: 0.55;
  background-image: radial-gradient(circle, rgba(255, 255, 255, 0.45) 1px, transparent 1.5px);
  background-size: 5px 5px;
  background-position: center;
}

.vs-grip:active {
  cursor: grabbing;
  opacity: 0.85;
}

.chrome-actions {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  flex-shrink: 0;
  margin-left: auto;
}

.chrome-icon-btn {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: #c8c8c8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.chrome-icon-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.08);
}

.chrome-icon-btn.pinned {
  color: #00ff9d;
}

.chrome-icon-btn:not(.pinned) .pin-ico {
  transform: rotate(45deg);
}

.chrome-ico {
  width: 14px;
  height: 14px;
  display: block;
  flex-shrink: 0;
  overflow: visible;
}

.pin-ico {
  width: 12px;
  height: 12px;
  transition: transform 0.12s ease;
}

.resize-handle-s {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 8px;
  cursor: ns-resize;
  z-index: 2;
}

.resize-handle-s::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 3px;
  width: 36px;
  height: 3px;
  transform: translateX(-50%);
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.22);
}

.resize-handle-w {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 6px;
  cursor: ew-resize;
  z-index: 2;
}

.inv-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.inv-switch {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.45rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
}

.inv-switch select {
  width: 100%;
  font-size: 11px;
}

.inv-notes {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.45rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: #0e1116;
}

.inv-share {
  padding: 0.45rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.inv-activity {
  padding: 0.45rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  max-height: 220px;
}

.activity-list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
  flex: 1;
  min-height: 0;
}

.activity-list li {
  padding: 0.3rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.a-top {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
  font-size: 10px;
}

.a-kind {
  color: #00ff9d;
  text-transform: uppercase;
}

.a-who {
  color: #c5cad3;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.a-time {
  color: #6a707a;
  font-size: 9px;
}

.a-body {
  margin-top: 0.15rem;
  font-size: 11px;
  color: #e8e2d2;
  white-space: pre-wrap;
  word-break: break-word;
}

.activity-empty {
  margin: 0;
  font-size: 10px;
  color: #6a707a;
}

.activity-compose {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.activity-compose textarea {
  width: 100%;
  resize: vertical;
  min-height: 42px;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.3rem 0.4rem;
  border-radius: 4px;
}

.share-head {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.role-chip {
  font-size: 9px;
  color: #00ff9d;
  border: 1px solid rgba(0, 255, 157, 0.35);
  padding: 0.1rem 0.35rem;
  text-transform: uppercase;
}

.member-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.member-list li {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 11px;
  color: #c5cad3;
  padding: 0.2rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.member-list .m-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #e8e8e8;
}

.member-list .m-role {
  font-size: 9px;
  color: #6a707a;
}

.member-list .m-rm {
  border: none;
  background: transparent;
  color: #6a707a;
  cursor: pointer;
  padding: 0 0.2rem;
  font-size: 11px;
}

.member-list .m-rm:hover {
  color: #e07a5f;
}

.share-add {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  align-items: center;
}

.share-select,
.share-role {
  font-size: 11px;
  min-width: 0;
}

.share-select {
  flex: 1 1 120px;
}

.share-role {
  flex: 0 0 auto;
}

.share-msg {
  margin: 0;
  font-size: 10px;
  color: #00ff9d;
}

.share-msg.err {
  color: #e07a5f;
}

.inv-coa {
  padding: 0.45rem 0.75rem 0.55rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.coa-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.coa-head-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.coa-compare {
  margin: 0.35rem 0 0.5rem;
  overflow-x: auto;
}

.coa-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10px;
  color: #c5cad3;
}

.coa-table th,
.coa-table td {
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 0.25rem 0.35rem;
  text-align: center;
}

.coa-table th:first-child,
.coa-table td:first-child {
  text-align: left;
  color: #67e8f9;
  white-space: nowrap;
}

.coa-rationale {
  margin: 0.25rem 0 0;
  font-size: 10px;
  color: #67e8f9;
  opacity: 0.9;
}

.coa-hint,
.coa-empty {
  margin: 0.25rem 0 0.35rem;
  font-size: 10px;
  color: #7a8494;
}

.coa-legend {
  margin: 0 0 0.4rem;
  font-size: 10px;
  color: #67e8f9;
  letter-spacing: 0.02em;
  opacity: 0.95;
}

.coa-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.coa-card {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 0, 0, 0.25);
  padding: 0.4rem 0.45rem;
  border-radius: 4px;
}

.coa-card.st-selected {
  border-color: rgba(0, 255, 157, 0.45);
}

.coa-card.st-executed {
  border-color: rgba(120, 180, 255, 0.45);
}

.coa-card.st-rejected {
  opacity: 0.55;
}

.coa-card-top {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.35rem;
  background: transparent;
  border: 0;
  color: #e8e2d2;
  cursor: pointer;
  padding: 0;
  text-align: left;
}

.coa-title {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.coa-status {
  font-size: 9px;
  color: #9aa3b2;
  text-transform: uppercase;
}

.coa-scores {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.35rem;
}

.coa-score {
  display: inline-flex;
  align-items: baseline;
  gap: 0.2rem;
  padding: 0.12rem 0.35rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.28);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: #e8e2d2;
}

.coa-score em {
  font-style: normal;
  color: #67e8f9;
  font-weight: 700;
}

.coa-summary {
  margin: 0.3rem 0 0;
  font-size: 11px;
  color: #c5cad3;
  line-height: 1.35;
}

.coa-review {
  margin: 0.4rem 0 0;
  padding: 0.4rem 0.45rem;
  font-size: 10px;
  line-height: 1.4;
  color: #d7dde8;
  white-space: pre-wrap;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.coa-steps {
  margin: 0.35rem 0 0;
  padding-left: 1.1rem;
  font-size: 10px;
  color: #a8b0bd;
}

.coa-actions {
  display: flex;
  gap: 0.35rem;
  margin-top: 0.4rem;
}

.coa-result {
  margin-top: 0.4rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.coa-result textarea {
  width: 100%;
  resize: vertical;
  min-height: 40px;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.3rem 0.4rem;
  border-radius: 4px;
}

.coa-result-prev {
  margin: 0;
  font-size: 10px;
  color: #7a8494;
  white-space: pre-wrap;
}

.inv-tasks {
  padding: 0.45rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.task-list {
  list-style: none;
  margin: 0.35rem 0 0;
  padding: 0;
}

.task-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  text-align: left;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  background: transparent;
  color: #c5cad3;
  padding: 0.35rem 0;
  cursor: pointer;
  font-size: 11px;
}

.task-row .t-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #e8e8e8;
}

.task-row .t-sla {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 600;
  padding: 0.12rem 0.35rem;
  border: 1px solid rgba(0, 255, 157, 0.4);
  background: rgba(0, 255, 157, 0.08);
  color: #00ff9d;
}

.task-row .t-sla.ok { color: #00ff9d; border-color: rgba(0, 255, 157, 0.45); }
.task-row .t-sla.soon { color: #e8c84a; border-color: rgba(232, 200, 74, 0.5); background: rgba(232, 200, 74, 0.1); }
.task-row .t-sla.overdue { color: #e07a5f; border-color: rgba(224, 122, 95, 0.5); background: rgba(224, 122, 95, 0.12); }
.task-row .t-sla.none { color: #6a707a; border-color: rgba(255, 255, 255, 0.12); background: transparent; }

.task-row .t-status {
  flex-shrink: 0;
  font-size: 9px;
  color: #6a707a;
}

.notes-head {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.notes-flag {
  font-size: 10px;
  letter-spacing: 0.04em;
}

.notes-flag.dirty {
  color: #c48a4a;
}

.notes-flag.ok {
  color: #00ff9d;
}

.notes-flag.err {
  color: #c45c4a;
}

.inv-notes textarea {
  width: 100%;
  resize: vertical;
  min-height: 72px;
  max-height: 140px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  background: #0c0e12;
  color: #e8e2d2;
  font-size: 11px;
  line-height: 1.45;
  padding: 0.4rem 0.45rem;
  font-family: inherit;
}

.inv-notes textarea:focus {
  outline: none;
  border-color: rgba(0, 255, 157, 0.4);
}

.notes-save {
  align-self: flex-end;
  border: 1px solid rgba(0, 255, 157, 0.35);
  background: transparent;
  color: #00ff9d;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.22rem 0.45rem;
  cursor: pointer;
}

.notes-save:disabled {
  opacity: 0.4;
  cursor: default;
}

.inv-body {
  padding: 0.55rem 0.65rem;
}

.muted {
  font-size: 11px;
  color: #6a707a;
}

.muted.err {
  color: #c45c4a;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.list li {
  display: flex;
  align-items: stretch;
  gap: 0.25rem;
}

.row-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.row-btn {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 64px 1fr;
  grid-template-rows: auto auto;
  column-gap: 0.4rem;
  padding: 0.4rem 0.35rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: #e8e2d2;
  text-align: left;
  cursor: pointer;
}

.row-btn:hover {
  background: rgba(0, 255, 157, 0.06);
  border-color: rgba(0, 255, 157, 0.3);
}

.rtype {
  grid-row: 1 / span 2;
  align-self: center;
  font-size: 9px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #00ff9d;
  min-width: 2.5em;
}

.rname {
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rmeta {
  font-size: 10px;
  color: #6a707a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.obj-note {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 2px;
  background: #0c0e12;
  color: #c8c4b8;
  font-size: 10px;
  padding: 0.28rem 0.4rem;
  font-family: inherit;
}

.obj-note:focus {
  outline: none;
  border-color: rgba(0, 255, 157, 0.4);
  color: #e8e2d2;
}

.obj-note:disabled {
  opacity: 0.55;
}

.obj-note-err {
  font-size: 9px;
  color: #c45c4a;
  padding: 0 0.2rem;
}

.unpin {
  width: 26px;
  border: none;
  background: transparent;
  color: #5a6068;
  cursor: pointer;
}

.unpin:hover {
  color: #c45c4a;
}

.inv-foot {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0.45rem 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
}

.ghost {
  flex: 1;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.3rem 0.4rem;
  cursor: pointer;
}
.ghost.tiny {
  flex: 0 0 auto;
  font-size: 9px;
  letter-spacing: 0.04em;
  padding: 0.15rem 0.35rem;
}

.ghost:hover:not(:disabled) {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.4);
}

.ghost.export {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.35);
}

.ghost.export:hover:not(:disabled) {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.55);
}

.ghost.map {
  color: #5ec8c8;
  border-color: rgba(94, 200, 200, 0.35);
}

.ghost.map:hover:not(:disabled) {
  color: #5ec8c8;
  border-color: rgba(94, 200, 200, 0.55);
}

.map-msg {
  flex-basis: 100%;
  margin: 0.15rem 0 0;
  font-size: 10px;
  color: #5ec8c8;
}

.map-msg.err {
  color: #e07a5f;
}

.ghost.danger:hover:not(:disabled) {
  color: #c45c4a;
  border-color: rgba(196, 92, 74, 0.5);
}
</style>
