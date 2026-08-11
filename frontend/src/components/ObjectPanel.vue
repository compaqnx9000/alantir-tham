<template>
  <aside
    v-if="open"
    ref="objectPanelRef"
    class="object-panel"
    :class="{
      'object-panel--docked': isDocked,
      'object-panel--float': isSoloFloating,
      'object-panel--grouped': inGroup,
      'object-panel--merge-hint': isMergeHint,
      'object-panel--hidden':
        (isDocked && !isActiveTab) || (inGroup && !isGroupActive),
      'is-dragging': objDragging,
    }"
    :style="objectFloatStyle"
    role="dialog"
    :aria-label="t('object.panel')"
    v-draggable-panel="dockable ? false : undefined"
  >
      <header v-if="!inGroup" class="op-head">
        <button
          v-if="selectedObject.canGoBack"
          type="button"
          class="back"
          data-no-drag
          :title="t('object.back')"
          @click="selectedObject.goBack()"
        >
          ←
        </button>
        <span class="op-chrome-title gotham-mono">
          • {{ t('object.panel') }} — {{ title }}
        </span>
        <span
          v-if="dockable"
          class="vs-grip"
          role="separator"
          :aria-label="t('dock.dragUndock')"
          :title="t('dock.dragUndock')"
          @mousedown.prevent="onObjectGripDown"
        />
        <div class="op-head-actions" data-no-drag>
          <button
            v-if="dockable"
            type="button"
            class="chrome-icon-btn"
            :class="{ pinned: isDocked }"
            :title="isDocked ? t('dock.undock') : t('dock.dock')"
            :aria-label="isDocked ? t('dock.undock') : t('dock.dock')"
            @click="toggleObjectDock"
          >
            <!-- VS-style pushpin (vertical when docked) -->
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
            :title="t('object.close')"
            :aria-label="t('object.close')"
            @click="emit('close')"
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

    <div v-if="loading" class="op-body muted">{{ t('object.loading') }}</div>
    <div v-else-if="error" class="op-body muted">{{ error }}</div>
    <div v-else-if="detail" class="op-body">
      <div class="row">
        <span class="k">{{ t('object.fieldType') }}</span>
        <span class="v gotham-mono">{{ typeLabel(detail.object.type) }}</span>
      </div>
      <div class="row">
        <span class="k">{{ t('object.fieldId') }}</span>
        <span class="v gotham-mono id">{{ detail.object.id }}</span>
      </div>
      <div class="row">
        <span class="k">{{ t('object.fieldStatus') }}</span>
        <span class="v">{{ statusLabel(detail.object.status) }}</span>
      </div>
      <div class="row" v-if="detail.object.lat != null && detail.object.lng != null">
        <span class="k">{{ t('object.fieldPosition') }}</span>
        <span class="v gotham-mono">
          {{ detail.object.lat.toFixed(4) }}, {{ detail.object.lng.toFixed(4) }}
        </span>
      </div>
      <div class="row">
        <span class="k">{{ t('object.fieldFirstSeen') }}</span>
        <span class="v">{{ fmt(detail.object.firstSeen) }}</span>
      </div>
      <div class="row">
        <span class="k">{{ t('object.fieldLastSeen') }}</span>
        <span class="v">{{ fmt(detail.object.lastSeen) }}</span>
      </div>

      <div class="actions">
        <select v-model="createSopTemplateId" class="sop-pick" :title="t('tasksPanel.sopTemplate')">
          <option value="">{{ t('tasksPanel.sopTemplate') }}…</option>
          <option v-for="tpl in sopTemplates" :key="tpl.id" :value="tpl.id">
            {{ tpl.name }}{{ tpl.isDefault ? ' ★' : '' }}
          </option>
        </select>
        <button
          type="button"
          class="act"
          :disabled="taskBusy"
          @click="createTaskForObject"
        >
          {{ taskBusy ? t('object.creatingTask') : t('object.createTask') }}
        </button>
        <button
          type="button"
          class="act"
          :class="{ pinned: pinned }"
          :disabled="pinBusy"
          @click="togglePin"
        >
          {{ pinned ? t('object.unpin') : t('object.pinInvestigation') }}
        </button>
        <button
          type="button"
          class="act"
          :class="{ watching }"
          :disabled="watchBusy || !detail?.object?.id"
          @click="toggleWatch"
        >
          {{ watching ? t('object.unwatch') : t('object.watch') }}
        </button>
        <button type="button" class="act" @click="openLinkAnalysis">
          {{ t('object.openLinks') }}
        </button>
        <button type="button" class="act" @click="openInGraph">
          {{ t('object.openGraph') }}
        </button>
        <button
          type="button"
          class="act"
          :class="{ centerActive: isGraphCenter }"
          :disabled="!detail.object.id"
          :title="isGraphCenter ? t('graph.clearCenter') : t('graph.setCenter')"
          @click="toggleGraphCenter"
        >
          {{ isGraphCenter ? t('graph.clearCenter') : t('graph.setCenter') }}
        </button>
        <button
          type="button"
          class="act"
          :disabled="!detail.object.id || !canSetPathTarget"
          :title="t('object.setPathTargetHint')"
          @click="setAsPathTarget"
        >
          {{ t('object.setPathTarget') }}
        </button>
        <button
          type="button"
          class="act"
          :disabled="dupBusy || !detail.object.id"
          @click="findDuplicates"
        >
          {{ dupBusy ? t('object.dupLoading') : t('object.findDuplicates') }}
        </button>
        <button
          type="button"
          class="act"
          :disabled="!detail.object.id || detail.object.lat == null"
          @click="openGeoAnalysis"
        >
          {{ t('object.geoAnalysis') }}
        </button>
        <button
          v-if="detail.object.type === 'area'"
          type="button"
          class="act accent"
          :class="{ on: areaFocused }"
          :disabled="areaShowBusy"
          @click="showAreaOnGlobe"
        >
          {{
            areaShowBusy
              ? t('object.showingArea')
              : areaFocused
                ? t('object.hideAreaOnGlobe')
                : t('object.showAreaOnGlobe')
          }}
        </button>
        <button
          type="button"
          class="act"
          :disabled="!detail.object.id"
          @click="askAiAboutObject"
        >
          {{ t('object.askAi') }}
        </button>
      </div>
      <div v-if="actionMsg" class="action-msg" :class="{ err: actionErr }">{{ actionMsg }}</div>

      <div class="section pin-note-sec">
        <div class="sec-label row-between">
          <span>{{ t('object.pinNote') }}</span>
          <span v-if="pinNoteFlash" class="pin-note-flag ok">{{ t('object.pinNoteSaved') }}</span>
          <span v-else-if="pinNoteDirty && pinned" class="pin-note-flag dirty">{{ t('object.pinNoteDirty') }}</span>
        </div>
        <textarea
          v-model="pinNoteDraft"
          rows="2"
          class="pin-note-input"
          :placeholder="t('object.pinNotePlaceholder')"
          :disabled="pinBusy || pinNoteBusy"
          @blur="savePinNoteIfDirty"
        />
        <div class="pin-note-actions">
          <span class="muted-hint">
            {{ pinned ? t('object.pinNoteHintPinned') : t('object.pinNoteHint') }}
          </span>
          <button
            v-if="pinned"
            type="button"
            class="act compact"
            :disabled="!pinNoteDirty || pinNoteBusy || pinBusy"
            @click="savePinNoteIfDirty"
          >
            {{ pinNoteBusy ? t('object.pinNoteSaving') : t('object.pinNoteSave') }}
          </button>
        </div>
      </div>

      <div class="section" v-if="dupOpen">
        <div class="sec-label">{{ t('object.duplicates') }} ({{ duplicates.length }})</div>
        <div v-if="dupBusy" class="muted">{{ t('object.dupLoading') }}</div>
        <div v-else-if="!duplicates.length" class="muted">{{ t('object.noDuplicates') }}</div>
        <div v-for="d in duplicates" :key="d.id" class="dup-row">
          <button type="button" class="dup-main" @click="emit('navigate', d.id, d.name)">
            <span class="rtype gotham-mono">{{ typeLabel(d.type) }}</span>
            <span class="dup-name">{{ d.name || d.id.slice(0, 8) }}</span>
            <span class="dup-meta gotham-mono">
              {{ reasonText(d.reason) }} · {{ Math.round(d.score * 100) }}%
              <template v-if="d.alreadySameAs"> · {{ t('object.alreadySameAs') }}</template>
            </span>
          </button>
          <button
            type="button"
            class="dup-same"
            :disabled="sameBusy || d.alreadySameAs"
            @click="markSameAs(d)"
          >
            {{ d.alreadySameAs ? t('object.alreadySameAs') : t('object.markSameAs') }}
          </button>
          <button
            type="button"
            class="dup-merge"
            :disabled="mergeBusy"
            @click="askMerge(d)"
          >
            {{ t('object.mergeIntoThis') }}
          </button>
          <button
            type="button"
            class="dup-dismiss"
            :title="t('object.dupDismissHint')"
            @click="dismissDuplicate(d)"
          >
            {{ t('object.dupDismiss') }}
          </button>
        </div>
      </div>

      <div class="section" v-if="sameAsRows.length">
        <div class="sec-label">{{ t('object.secSameAs') }} ({{ sameAsRows.length }})</div>
        <button
          v-for="link in sameAsRows"
          :key="link.id"
          type="button"
          class="link-row same-as"
          :title="t('object.openLink')"
          @click="emit('navigate', link.otherId, link.otherName)"
        >
          <span class="rel gotham-mono">{{ relLabel(link.relType) }}</span>
          <span class="dir">{{ link.dir }}</span>
          <span class="other">
            <span class="other-type gotham-mono">{{ typeLabel(link.otherType) }}</span>
            <span class="other-name">{{ link.otherName || '—' }}</span>
          </span>
          <span class="link-prov gotham-mono">
            <span :title="t('object.provConfidence')">
              {{ Math.round((link.confidence ?? 1) * 100) }}%
            </span>
          </span>
        </button>
      </div>

      <div class="section" v-if="aliases.length">
        <div class="sec-label">{{ t('object.secAliases') }}</div>
        <div v-for="a in aliases" :key="a.scheme + a.value" class="row">
          <span class="k">{{ aliasLabel(a.scheme) }}</span>
          <span class="v gotham-mono">{{ a.value }}</span>
        </div>
      </div>

      <div class="section" v-if="propRows.length">
        <div class="sec-label">{{ t('object.secProperties') }}</div>
        <div v-for="p in propRows" :key="p.key" class="row">
          <span class="k">{{ p.label }}</span>
          <span class="v gotham-mono">{{ p.v }}</span>
        </div>
      </div>

      <div v-if="showTimeline" class="section">
        <ObjectTimeline :alerts="relatedAlerts" />
      </div>

      <div class="section" data-prov-section>
        <div class="sec-label">{{ t('object.secProvenance') }}</div>
        <p class="prov-hint">{{ t('object.provHint') }}</p>
        <div class="sec-sub">{{ t('object.secObservations') }} ({{ detail.observations.length }})</div>
        <div v-if="!detail.observations.length" class="muted">{{ t('object.noObs') }}</div>
        <div
          v-for="o in detail.observations.slice(0, 12)"
          :key="o.id"
          class="obs"
        >
          <div class="obs-top">
            <span class="src-chip gotham-mono" :title="t('object.provSource')">{{ o.source || '—' }}</span>
            <span
              v-if="obsConfidence(o) != null"
              class="conf-chip gotham-mono"
              :title="t('object.provConfidence')"
            >
              {{ Math.round((obsConfidence(o) as number) * 100) }}%
            </span>
            <span class="obs-time" :title="t('object.provObserved')">{{ fmt(o.observedAt) }}</span>
          </div>
          <div class="prov-meta gotham-mono">
            <span v-if="o.ingestedAt" :title="t('object.provIngested')">
              {{ t('object.provIngestedShort') }} {{ fmt(o.ingestedAt) }}
            </span>
            <span v-if="o.externalId" :title="t('object.provExternalId')">
              id {{ o.externalId }}
            </span>
            <span v-if="o.lat != null && o.lng != null">
              {{ o.lat.toFixed(4) }}, {{ o.lng.toFixed(4) }}
            </span>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="sec-label row-between">
          <span>{{ t('object.secNearby') }} ({{ nearbyRows.length }})</span>
          <button
            type="button"
            class="linkish"
            :disabled="nearbyBusy || !detail.object.id"
            @click="loadNearby(true)"
          >
            {{ nearbyBusy ? t('object.nearbyLoading') : t('object.nearbyRefresh') }}
          </button>
        </div>
        <div v-if="nearbyErr" class="seed-msg err">{{ nearbyErr }}</div>
        <div v-else-if="!nearbyRows.length && !nearbyBusy" class="muted">{{ t('object.noNearby') }}</div>
        <div v-for="n in nearbyRows" :key="n.id" class="nearby-row">
          <button
            type="button"
            class="link-row nearby-main"
            @click="emit('navigate', n.id, n.name)"
          >
            <span class="other-type gotham-mono">{{ typeLabel(n.type) }}</span>
            <span class="other-name" :title="n.name || n.id">{{ n.name || n.id.slice(0, 8) }}</span>
            <span class="link-prov gotham-mono">{{ fmtDist(n.distanceMeters) }}</span>
          </button>
          <div class="nearby-acts">
            <button
              type="button"
              class="ghost tiny"
              :disabled="nearbyActBusy === n.id"
              @click="pinNearby(n)"
            >
              {{ t('object.pinInvestigation') }}
            </button>
            <button
              type="button"
              class="ghost tiny"
              :disabled="nearbyActBusy === n.id"
              @click="taskNearby(n)"
            >
              {{ t('object.createTask') }}
            </button>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="sec-label row-between">
          <span>{{ t('object.secLinks') }} ({{ otherLinkRows.length }})</span>
          <button
            type="button"
            class="linkish"
            :disabled="seedBusy"
            :title="t('object.seedLinksHint')"
            @click="densifyLinks(true)"
          >
            {{ seedBusy ? t('object.seedingLinks') : t('object.seedLinks') }}
          </button>
        </div>
        <div v-if="!otherLinkRows.length && !sameAsRows.length" class="muted">{{ t('object.noLinks') }}</div>
        <div v-if="seedMsg" class="seed-msg" :class="{ err: seedErr }">{{ seedMsg }}</div>
        <button
          v-for="link in otherLinkRows"
          :key="link.id"
          type="button"
          class="link-row"
          :title="t('object.openLink')"
          @click="emit('navigate', link.otherId, link.otherName)"
        >
          <span class="rel gotham-mono">{{ relLabel(link.relType) }}</span>
          <span class="dir">{{ link.dir }}</span>
          <span class="other">
            <span class="other-type gotham-mono">{{ typeLabel(link.otherType) }}</span>
            <span class="other-name">{{ link.otherName || '—' }}</span>
          </span>
          <span class="link-prov gotham-mono">
            <span :title="t('object.provConfidence')">
              {{ Math.round((link.confidence ?? 1) * 100) }}%
            </span>
            <span v-if="link.validFrom || link.validTo" :title="t('object.provValidity')">
              {{ fmtRange(link.validFrom, link.validTo) }}
            </span>
          </span>
        </button>
      </div>

      <div class="section">
        <div class="sec-label">{{ t('object.secAlerts') }} ({{ relatedAlerts.length }})</div>
        <div v-if="alertsLoading" class="muted">{{ t('object.loading') }}</div>
        <div v-else-if="!relatedAlerts.length" class="muted">{{ t('object.noAlerts') }}</div>
        <div
          v-for="a in relatedAlerts.slice(0, 8)"
          :key="a.id"
          class="alert-row"
          :class="'sev-' + a.severity"
        >
          <div class="obs-top">
            <span class="gotham-mono">L{{ a.severity }} · {{ alertStatusText(a.status) }}</span>
            <span>{{ fmt(a.created_at) }}</span>
          </div>
          <div class="alert-title">{{ a.rule_name || t('alertToast.unnamed') }}</div>
          <p v-if="a.description" class="alert-desc">{{ a.description }}</p>
          <div class="task-acts">
            <button
              type="button"
              class="investigate"
              :disabled="alertBusyId === a.id"
              @click="investigateAlert(a)"
            >
              {{ alertBusyId === a.id ? '…' : t('alertsFeed.investigate') }}
            </button>
            <button
              v-if="a.status === 'new'"
              type="button"
              :disabled="alertBusyId === a.id"
              @click="ackRelatedAlert(a)"
            >
              {{ t('alertToast.ack') }}
            </button>
            <button
              v-if="a.status !== 'resolved'"
              type="button"
              :disabled="alertBusyId === a.id"
              @click="resolveRelatedAlert(a)"
            >
              {{ t('alertsFeed.resolve') }}
            </button>
            <button
              type="button"
              :disabled="alertBusyId === a.id || !canNearAlert(a)"
              @click="nearRelatedAlert(a)"
            >
              {{ t('alertsFeed.near') }}
            </button>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="sec-label">{{ t('object.secTasks') }} ({{ tasks.length }})</div>
        <div v-if="tasksLoading" class="muted">{{ t('object.loading') }}</div>
        <div v-else-if="!tasks.length" class="muted">{{ t('object.noTasks') }}</div>
        <div v-for="task in tasks.slice(0, 8)" :key="task.id" class="task">
          <div class="obs-top">
            <span class="gotham-mono">{{ taskStatusLabel(task.status) }}</span>
            <span>{{ fmt(task.createdAt) }}</span>
          </div>
          <div>{{ task.title }}</div>
          <div class="task-acts">
            <button
              v-if="task.status === 'open'"
              type="button"
              @click="setTaskStatus(task.id, 'in_progress')"
            >
              {{ t('tasksPanel.start') }}
            </button>
            <button
              v-if="task.status === 'open' || task.status === 'in_progress'"
              type="button"
              @click="setTaskStatus(task.id, 'done')"
            >
              {{ t('tasksPanel.done') }}
            </button>
            <button
              v-if="task.status !== 'cancelled' && task.status !== 'done'"
              type="button"
              @click="setTaskStatus(task.id, 'cancelled')"
            >
              {{ t('tasksPanel.cancel') }}
            </button>
          </div>
        </div>
      </div>

      <div class="section ai-sec">
        <div class="sec-label row-between">
          <span>{{ t('object.secAi') }}</span>
          <button
            type="button"
            class="linkish"
            :disabled="!detail.object.id"
            @click="askAiAboutObject"
          >
            {{ t('object.aiOpenChat') }}
          </button>
        </div>
        <p class="ai-hint">{{ t('object.aiHint') }}</p>
        <div class="ai-acts">
          <button
            type="button"
            class="act accent"
            :disabled="aiBriefBusy || !detail.object.id"
            @click="runObjectBrief"
          >
            {{ aiBriefBusy ? t('object.aiBriefRunning') : t('object.aiBrief') }}
          </button>
          <button
            type="button"
            class="act"
            :disabled="aiBriefBusy || !detail.object.id"
            @click="runObjectExplain"
          >
            {{ t('object.aiExplain') }}
          </button>
          <button
            type="button"
            class="act"
            :disabled="aiBriefBusy || !detail.object.id"
            @click="runObjectNext"
          >
            {{ t('object.aiNext') }}
          </button>
        </div>
        <div v-if="aiBriefErr" class="ai-err">{{ aiBriefErr }}</div>
        <div v-if="aiBriefAnswer" class="ai-answer gotham-mono">{{ aiBriefAnswer }}</div>
        <div v-if="aiBriefCitations.length" class="ai-cites">
          <div class="ai-cites-label">{{ t('object.aiEvidence') }}</div>
          <button
            v-for="c in aiBriefCitations"
            :key="c.kind + c.id"
            type="button"
            class="cite-chip"
            :title="citeTitle(c)"
            @click="focusProvenance"
          >
            <span class="cite-kind">{{ c.kind === 'link' ? 'LINK' : 'OBS' }}</span>
            <span class="cite-text">{{ citeLabel(c) }}</span>
          </button>
        </div>
        <div v-if="aiBriefSuggested.length" class="ai-suggest">
          <div class="ai-cites-label">{{ t('object.aiSuggested') }}</div>
          <button
            v-for="(q, i) in aiBriefSuggested"
            :key="i"
            type="button"
            class="suggest-chip"
            :disabled="aiBriefBusy"
            @click="askSuggested(q)"
          >
            {{ q }}
          </button>
        </div>
      </div>
    </div>
  </aside>

  <ConfirmDialog
    :open="mergeConfirmOpen"
    :title="t('object.mergeTitle')"
    :message="mergeConfirmMsg"
    :confirm-label="t('object.mergeConfirm')"
    :cancel-label="t('object.mergeCancel')"
    @cancel="cancelMerge"
    @confirm="doMerge"
  />
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useRightDockStore } from '@/stores/rightDock';
import {
  findNearbyByObjectId,
  findObjectDuplicates,
  dismissObjectDuplicate,
  getObject,
  getObjectByAlias,
  linkSameAs,
  mergeObjects,
  seedObjectLinks,
  type DuplicateCandidate,
  type NearbyObject,
  type ObjectDetail,
  type ObjectLink,
} from '@/api/objects';
import {
  createTask,
  listSopTemplates,
  listTasks,
  updateTask,
  type SopTemplate,
  type Task,
  type TaskStatus,
} from '@/api/tasks';
import * as aiApi from '@/api/ai';
import type { AiCitation } from '@/types/ai';
import { getAlertsForObject, ackAlert, resolveAlert } from '@/api/alerts';
import type { Alert } from '@/types/alert';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useInvestigationStore } from '@/stores/investigation';
import { useWatchlistStore } from '@/stores/watchlist';
import { useGeoAnalysisStore } from '@/stores/geoAnalysis';
import { useAreasStore } from '@/stores/areas';
import { useAuthStore } from '@/stores/auth';
import { useAiStore } from '@/stores/ai';
import { useLinkAnalysisStore } from '@/stores/linkAnalysis';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useI18n } from '@/composables/useI18n';
import { useMissionClockStore } from '@/stores/missionClock';
import ObjectTimeline from '@/components/ObjectTimeline.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import { translatePortPropValue } from '@/utils/portI18n';
import { canNearAlert, openAlertNear } from '@/utils/alertActions';
import { ontologyAreaId } from '@/utils/ontologyArea';
import {
  dismissDuplicatePair,
  filterDismissedDuplicates,
} from '@/utils/duplicateDismissals';

const props = withDefaults(
  defineProps<{
    open: boolean;
    objectId?: string | null;
    aliasScheme?: string | null;
    aliasValue?: string | null;
    fallbackTitle?: string;
    /** Join the shared right dock (globe). */
    dockable?: boolean;
  }>(),
  { dockable: false }
);

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'navigate', id: string, title?: string): void;
}>();

const { t, locale } = useI18n();
const router = useRouter();
const route = useRoute();
const selectedObject = useSelectedObjectStore();
const rightDock = useRightDockStore();
const investigation = useInvestigationStore();
const watchlist = useWatchlistStore();
const geo = useGeoAnalysisStore();
const areas = useAreasStore();
const auth = useAuthStore();
const ai = useAiStore();
const linkAnalysis = useLinkAnalysisStore();
const tasksUi = useTasksUiStore();
const missionClock = useMissionClockStore();
let scrubReloadTimer: number | undefined;

const isDocked = computed(
  () => props.dockable && props.open && rightDock.entries.object.docked
);
const isFloating = computed(
  () => props.dockable && props.open && !rightDock.entries.object.docked
);
const inGroup = computed(() => rightDock.inFloatGroup('object'));
const isGroupActive = computed(() => rightDock.isFloatGroupActive('object'));
const isSoloFloating = computed(() => isFloating.value && !inGroup.value);
const isMergeHint = computed(() => rightDock.mergeHintId === 'object');
const isActiveTab = computed(() => rightDock.activeId === 'object');

const objectPanelRef = ref<HTMLElement | null>(null);
const objDragging = ref(false);
const OBJ_FLOAT_W = 400;
const OBJ_FLOAT_H = 640;
const OBJ_UNDOCK_THRESHOLD = 20;
const OBJ_DOCK_SNAP = 56;
const OBJ_CHROME_H = 36;
const OBJ_TAB_H = 28;
let objDragOrigin = { mouseX: 0, mouseY: 0, x: 0, y: 0 };

const objectFloatStyle = computed(() => {
  if (isDocked.value) {
    return {
      top: '0',
      right: '28px',
      bottom: '0',
      left: 'auto',
      width: `${rightDock.widthPx}px`,
      maxWidth: `${rightDock.widthPx}px`,
    };
  }
  if (inGroup.value && rightDock.floatGroup) {
    const g = rightDock.floatGroup;
    return {
      left: `${g.x}px`,
      top: `${g.y + OBJ_CHROME_H}px`,
      right: 'auto',
      width: `${g.w}px`,
      height: `${g.h - OBJ_CHROME_H - OBJ_TAB_H}px`,
      bottom: 'auto',
    };
  }
  if (!isSoloFloating.value) return undefined;
  const r = rightDock.floatRect.object;
  return {
    left: `${r.x}px`,
    top: `${r.y}px`,
    right: 'auto',
    width: `${r.w || OBJ_FLOAT_W}px`,
    height: `${r.h || OBJ_FLOAT_H}px`,
  };
});

function toggleObjectDock() {
  if (inGroup.value) {
    rightDock.dockFloatGroup();
    return;
  }
  if (isDocked.value) {
    const stage = objectPanelRef.value?.closest('.globe-stage') as HTMLElement | null;
    const w = stage?.clientWidth ?? window.innerWidth;
    rightDock.setFloatRect('object', {
      x: Math.max(8, w - OBJ_FLOAT_W - 48),
      y: 72,
      w: OBJ_FLOAT_W,
      h: OBJ_FLOAT_H,
    });
  }
  rightDock.toggleDock('object');
}

function onObjectGripDown(e: MouseEvent) {
  if (e.button !== 0 || !props.dockable || inGroup.value) return;
  objDragging.value = true;
  const r = rightDock.floatRect.object;
  objDragOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    x: r.x,
    y: r.y,
  };
  window.addEventListener('mousemove', onObjectDragMove);
  window.addEventListener('mouseup', onObjectDragEnd);
}

function onObjectDragMove(e: MouseEvent) {
  if (!objDragging.value) return;
  const stage = objectPanelRef.value?.closest('.globe-stage') as HTMLElement | null;
  const parentW = stage?.clientWidth ?? window.innerWidth;
  const parentH = stage?.clientHeight ?? window.innerHeight;
  const rect = stage?.getBoundingClientRect();
  const fw = rightDock.floatRect.object.w || OBJ_FLOAT_W;
  const fh = rightDock.floatRect.object.h || OBJ_FLOAT_H;

  if (isDocked.value) {
    const dx = e.clientX - objDragOrigin.mouseX;
    const dy = e.clientY - objDragOrigin.mouseY;
    if (Math.hypot(dx, dy) < OBJ_UNDOCK_THRESHOLD) return;
    const localX = rect ? e.clientX - rect.left : e.clientX;
    const localY = rect ? e.clientY - rect.top : e.clientY;
    const nextX = Math.min(
      Math.max(0, localX - fw * 0.45),
      Math.max(0, parentW - fw)
    );
    const nextY = Math.min(Math.max(0, localY - 16), Math.max(0, parentH - 120));
    rightDock.setFloatRect('object', { x: nextX, y: nextY, w: fw, h: fh });
    rightDock.undock('object');
    objDragOrigin = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      x: nextX,
      y: nextY,
    };
    return;
  }

  let nextX = objDragOrigin.x + (e.clientX - objDragOrigin.mouseX);
  let nextY = objDragOrigin.y + (e.clientY - objDragOrigin.mouseY);
  nextX = Math.min(Math.max(0, nextX), Math.max(0, parentW - fw));
  nextY = Math.min(Math.max(0, nextY), Math.max(0, parentH - 80));
  rightDock.setFloatRect('object', { x: nextX, y: nextY, w: fw, h: fh });
  rightDock.findMergeTarget('object', { x: nextX, y: nextY, w: fw, h: fh });
}

function onObjectDragEnd() {
  if (!objDragging.value) {
    window.removeEventListener('mousemove', onObjectDragMove);
    window.removeEventListener('mouseup', onObjectDragEnd);
    return;
  }
  objDragging.value = false;
  window.removeEventListener('mousemove', onObjectDragMove);
  window.removeEventListener('mouseup', onObjectDragEnd);
  if (isDocked.value || !props.dockable) {
    rightDock.clearMergeHint();
    return;
  }
  const r = rightDock.floatRect.object;
  const target = rightDock.findMergeTarget('object', r);
  if (target) {
    rightDock.mergeFloatWindows('object', target);
    rightDock.clearMergeHint();
    return;
  }
  rightDock.clearMergeHint();
  const stage = objectPanelRef.value?.closest('.globe-stage') as HTMLElement | null;
  const parentW = stage?.clientWidth ?? window.innerWidth;
  const distToRight = parentW - (r.x + (r.w || OBJ_FLOAT_W));
  if (distToRight <= OBJ_DOCK_SNAP) {
    rightDock.dock('object');
  }
}

onUnmounted(() => {
  onObjectDragEnd();
  if (scrubReloadTimer != null) window.clearTimeout(scrubReloadTimer);
});

const loading = ref(false);
const error = ref('');
const detail = ref<ObjectDetail | null>(null);
const tasks = ref<Task[]>([]);
const tasksLoading = ref(false);
const relatedAlerts = ref<Alert[]>([]);
const alertsLoading = ref(false);
const alertBusyId = ref('');
const taskBusy = ref(false);
const sopTemplates = ref<SopTemplate[]>([]);
const createSopTemplateId = ref('');
const pinBusy = ref(false);
const watchBusy = ref(false);
const areaShowBusy = ref(false);

const areaFocused = computed(() => {
  const obj = detail.value?.object;
  if (!obj || obj.type !== 'area') return false;
  const id =
    ontologyAreaId({
      type: obj.type,
      props: obj.props,
      aliases: obj.aliases,
    }) ||
    areas.areas.find((a) => a.name.toLowerCase() === String(obj.name || '').toLowerCase())?.id;
  return Boolean(id && areas.focusedAreaId === id);
});
const pinNoteDraft = ref('');
const pinNoteBusy = ref(false);
const pinNoteFlash = ref(false);
let pinNoteFlashTimer: number | null = null;
const actionMsg = ref('');
const actionErr = ref(false);
const aiBriefBusy = ref(false);
const aiBriefAnswer = ref('');
const aiBriefErr = ref('');
const aiBriefCitations = ref<AiCitation[]>([]);
const aiBriefSuggested = ref<string[]>([]);
const dupOpen = ref(false);
const dupBusy = ref(false);
const duplicates = ref<DuplicateCandidate[]>([]);
const mergeBusy = ref(false);
const sameBusy = ref(false);
const mergeConfirmOpen = ref(false);
const mergeTarget = ref<DuplicateCandidate | null>(null);
const seedBusy = ref(false);
const seedMsg = ref('');
const seedErr = ref(false);
/** Throttle auto densify per object id (ms). */
const seededAt = new Map<string, number>();
const SEED_TTL_MS = 10 * 60 * 1000;
const nearbyRows = ref<NearbyObject[]>([]);
const nearbyBusy = ref(false);
const nearbyErr = ref('');
const nearbyActBusy = ref('');
const nearbyLoadedFor = ref('');

function fmtDist(m: number) {
  if (!Number.isFinite(m)) return '—';
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m)} m`;
}

const mergeConfirmMsg = computed(() => {
  void locale.value;
  const loser = mergeTarget.value;
  const winner = detail.value?.object;
  if (!loser || !winner) return '';
  return t('object.mergeConfirmMsg')
    .replace('{loser}', loser.name || loser.id.slice(0, 8))
    .replace('{winner}', winner.name || winner.id.slice(0, 8));
});

function typeLabel(type: string) {
  void locale.value;
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

function statusLabel(status: string) {
  void locale.value;
  const map: Record<string, string> = {
    active: t('object.statusActive'),
    inactive: t('object.statusInactive'),
    merged: t('object.statusMerged'),
    archived: t('object.statusArchived'),
  };
  return map[status] || status;
}

function aliasLabel(scheme: string) {
  void locale.value;
  return t(`object.alias.${scheme.toLowerCase()}`, scheme.toUpperCase());
}

function propLabel(key: string) {
  void locale.value;
  return t(`object.prop.${key}`, key);
}

function relLabel(relType: string) {
  void locale.value;
  return t(`object.rel.${relType.toLowerCase()}`, relType.replace(/_/g, ' ').toUpperCase());
}

function taskStatusLabel(status: string) {
  void locale.value;
  const map: Record<string, string> = {
    open: t('tasksPanel.statusOpen'),
    in_progress: t('tasksPanel.statusProgress'),
    done: t('tasksPanel.statusDone'),
    cancelled: t('tasksPanel.statusCancelled'),
  };
  return map[status] || status;
}

function alertStatusText(status: string) {
  void locale.value;
  const map: Record<string, string> = {
    new: t('alertsFeed.new'),
    ack: t('alertsFeed.ack'),
    resolved: t('alertsFeed.resolved'),
  };
  return map[status] || status;
}

function reasonText(reason: string) {
  void locale.value;
  const map: Record<string, string> = {
    same_name: t('object.dupReasonSameName'),
    similar_name: t('object.dupReasonSimilarName'),
    near_location: t('object.dupReasonNear'),
    same_identity: t('object.dupReasonSameIdentity'),
  };
  return map[reason] || reason;
}

const pinned = computed(() => {
  const id = detail.value?.object?.id;
  return id ? investigation.isPinned(id) : false;
});

const watching = computed(() => {
  const id = detail.value?.object?.id;
  return id ? watchlist.isWatchingObject(id) : false;
});

const isGraphCenter = computed(() => {
  const id = detail.value?.object?.id;
  if (!id) return false;
  const path = route.path || '';
  if (!path.includes('/graph')) return false;
  return String(route.query.object || '') === id;
});

const pinnedServerNote = computed(() => {
  const id = detail.value?.object?.id;
  return id ? investigation.getPinNote(id) : '';
});

const pinNoteDirty = computed(() => pinNoteDraft.value !== pinnedServerNote.value);

const title = computed(
  () => detail.value?.object.name || props.fallbackTitle || t('object.untitled')
);

watch(
  () => [props.open, props.dockable] as const,
  ([open, dockable], prev) => {
    if (!dockable) {
      if (rightDock.entries.object.open) rightDock.setOpen('object', false);
      return;
    }
    const wasOpen = Boolean(prev?.[0]);
    if (open) {
      const label = title.value || t('object.panel');
      if (!wasOpen || !rightDock.entries.object.open) {
        rightDock.openDocked('object', label);
      } else {
        rightDock.setOpen('object', true, label);
      }
    } else if (wasOpen || rightDock.entries.object.open) {
      rightDock.setOpen('object', false);
    }
  },
  { immediate: true }
);

watch(
  () => title.value,
  (panelTitle) => {
    if (props.dockable && props.open) {
      rightDock.setTitle('object', panelTitle || t('object.panel'));
    }
  }
);

watch(
  () => props.objectId || `${props.aliasScheme}:${props.aliasValue}`,
  () => {
    if (props.dockable && props.open && rightDock.entries.object.docked) {
      rightDock.setActive('object');
    }
  }
);

/** Re-focus object tab when user clicks「打开对象」again (same id, dock was on intel). */
watch(
  () => selectedObject.openNonce,
  () => {
    if (!props.dockable || !props.open) return;
    if (rightDock.entries.object.docked) {
      rightDock.setActive('object');
    } else if (rightDock.inFloatGroup('object')) {
      rightDock.setFloatGroupActive('object');
    }
  }
);

watch(
  () => [detail.value?.object?.id, pinnedServerNote.value] as const,
  ([id]) => {
    if (id) void watchlist.checkObject(id);
  }
);

watch(
  () => [detail.value?.object?.id, pinnedServerNote.value] as const,
  ([id, note], prev) => {
    if (!prev || id !== prev[0]) {
      pinNoteDraft.value = note;
      return;
    }
    // Server note changed (e.g. drawer edit) — only sync if user wasn't mid-edit.
    if (pinNoteDraft.value === prev[1]) {
      pinNoteDraft.value = note;
    }
  },
  { immediate: true }
);

const aliases = computed(() => detail.value?.object.aliases || []);

/** Position replay only makes sense for moving entities. */
const showTimeline = computed(() => {
  const type = detail.value?.object?.type;
  return type === 'vessel' || type === 'platform' || type === 'aircraft' || type === 'satellite';
});

const propRows = computed(() => {
  void locale.value;
  const propsObj = detail.value?.object.props || {};
  const skip = new Set(['source', 'kind']);
  return Object.entries(propsObj)
    .filter(([k, v]) => !skip.has(k) && v != null && v !== '')
    .map(([k, v]) => ({
      key: k,
      label: propLabel(k),
      v: translatePortPropValue(t, k, v),
    }));
});

const linkRows = computed(() => {
  const selfId = detail.value?.object.id;
  const links = detail.value?.links || [];
  if (!selfId) return [];
  return links.map((link: ObjectLink) => {
    const outbound = link.srcId === selfId;
    return {
      id: link.id,
      relType: link.relType,
      dir: outbound ? '→' : '←',
      otherId: outbound ? link.dstId : link.srcId,
      otherName: outbound ? link.dstName : link.srcName,
      otherType: outbound ? link.dstType : link.srcType,
      confidence: link.confidence,
      validFrom: link.validFrom,
      validTo: link.validTo,
    };
  });
});

const sameAsRows = computed(() => linkRows.value.filter((l) => l.relType === 'same_as'));
const otherLinkRows = computed(() => linkRows.value.filter((l) => l.relType !== 'same_as'));

function fmt(iso: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, 'Z');
}

function fmtRange(from: string | null | undefined, to: string | null | undefined) {
  if (!from && !to) return '';
  const a = from ? fmt(from).slice(0, 16) : '…';
  const b = to ? fmt(to).slice(0, 16) : '∞';
  return `${a}→${b}`;
}

/** Confidence from observation payload when present. */
function obsConfidence(o: { payload?: Record<string, any> }): number | null {
  const p = o.payload || {};
  const raw = p.confidence ?? p.conf ?? p.score;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return n > 1 ? Math.min(n / 100, 1) : Math.min(Math.max(n, 0), 1);
}

async function loadTasksFor(objectId: string) {
  tasksLoading.value = true;
  try {
    const res = await listTasks({ objectId, limit: 20 });
    tasks.value = res.data?.data || [];
  } catch {
    tasks.value = [];
  } finally {
    tasksLoading.value = false;
  }
}

async function loadAlertsFor(objectId: string) {
  alertsLoading.value = true;
  try {
    const res = await getAlertsForObject(objectId);
    relatedAlerts.value = res.data || [];
  } catch {
    relatedAlerts.value = [];
  } finally {
    alertsLoading.value = false;
  }
}

async function investigateAlert(a: Alert) {
  if (!a?.id || alertBusyId.value) return;
  alertBusyId.value = a.id;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    const data = await investigation.investigateFromAlert(a.id, {
      assignee: auth.user?.id || undefined,
      userId: auth.user?.id || undefined,
      ack: true,
    });
    if (!data) {
      actionErr.value = true;
      actionMsg.value = investigation.error || t('alertsFeed.investigateFail');
      return;
    }
    actionMsg.value = t('alertsFeed.investigateOk')
      .replace('{case}', data.investigation.title)
      .replace('{task}', data.task.id.slice(0, 8));
    tasksUi.openPanel(data.task.id);
    void tasksUi.refresh();
    const oid = detail.value?.object?.id;
    if (oid) {
      await Promise.all([loadAlertsFor(oid), loadTasksFor(oid)]);
    }
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value =
      e?.response?.data?.message || e?.message || t('alertsFeed.investigateFail');
  } finally {
    alertBusyId.value = '';
  }
}

async function ackRelatedAlert(a: Alert) {
  if (!a?.id || alertBusyId.value) return;
  alertBusyId.value = a.id;
  try {
    await ackAlert(a.id);
    const oid = detail.value?.object?.id;
    if (oid) await loadAlertsFor(oid);
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('alertsFeed.taskFail');
  } finally {
    alertBusyId.value = '';
  }
}

async function resolveRelatedAlert(a: Alert) {
  if (!a?.id || alertBusyId.value) return;
  alertBusyId.value = a.id;
  try {
    await resolveAlert(a.id);
    const oid = detail.value?.object?.id;
    if (oid) await loadAlertsFor(oid);
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('alertsFeed.taskFail');
  } finally {
    alertBusyId.value = '';
  }
}

async function nearRelatedAlert(a: Alert) {
  if (!a?.id || alertBusyId.value) return;
  alertBusyId.value = a.id;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    const ok = await openAlertNear(a);
    actionMsg.value = ok ? t('alertsFeed.nearOk') : t('alertsFeed.nearFail');
    actionErr.value = !ok;
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.message || t('alertsFeed.nearFail');
  } finally {
    alertBusyId.value = '';
  }
}

async function ensureSopTemplates() {
  if (sopTemplates.value.length) return;
  try {
    const res = await listSopTemplates();
    sopTemplates.value = res.data?.data || [];
    if (!createSopTemplateId.value) {
      const def = sopTemplates.value.find((x) => x.isDefault) || sopTemplates.value[0];
      if (def) createSopTemplateId.value = def.id;
    }
  } catch {
    sopTemplates.value = [];
  }
}

async function createTaskForObject() {
  const obj = detail.value?.object;
  if (!obj?.id || taskBusy.value) return;
  taskBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    await ensureSopTemplates();
    const title = `Review ${obj.type}: ${obj.name || obj.id.slice(0, 8)}`;
    await createTask({
      title,
      objectId: obj.id,
      investigationId: investigation.active?.id || undefined,
      notes: `Created from Object Panel`,
      sopTemplateId: createSopTemplateId.value || undefined,
    });
    await loadTasksFor(obj.id);
    actionMsg.value = t('object.taskCreated');
    tasksUi.openPanel();
    void tasksUi.refresh();
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('object.taskFailed');
  } finally {
    taskBusy.value = false;
  }
}

async function loadNearby(force = false) {
  const oid = detail.value?.object?.id;
  if (!oid || nearbyBusy.value) return;
  if (!force && nearbyLoadedFor.value === oid && nearbyRows.value.length) return;
  nearbyBusy.value = true;
  nearbyErr.value = '';
  try {
    const res = await findNearbyByObjectId(oid, { radius: 80000, limit: 16 });
    nearbyRows.value = res.data?.data || [];
    nearbyLoadedFor.value = oid;
  } catch (e: any) {
    nearbyRows.value = [];
    nearbyErr.value = e?.response?.data?.message || e?.message || t('object.nearbyFail');
  } finally {
    nearbyBusy.value = false;
  }
}

async function pinNearby(n: NearbyObject) {
  if (!n?.id || nearbyActBusy.value) return;
  nearbyActBusy.value = n.id;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    await investigation.ensureActive();
    const ok = await investigation.pin(n.id);
    if (!ok) throw new Error(investigation.error || t('object.pinFailed'));
    actionMsg.value = t('object.nearbyPinned').replace('{name}', n.name || n.id.slice(0, 8));
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.message || t('object.pinFailed');
  } finally {
    nearbyActBusy.value = '';
  }
}

async function taskNearby(n: NearbyObject) {
  if (!n?.id || nearbyActBusy.value) return;
  nearbyActBusy.value = n.id;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    await ensureSopTemplates();
    await createTask({
      title: `Review ${n.type}: ${n.name || n.id.slice(0, 8)}`,
      objectId: n.id,
      investigationId: investigation.active?.id || undefined,
      notes: `Created from nearby of ${detail.value?.object?.name || detail.value?.object?.id || ''}`,
      sopTemplateId: createSopTemplateId.value || undefined,
    });
    actionMsg.value = t('object.taskCreated');
    tasksUi.openPanel();
    void tasksUi.refresh();
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('object.taskFailed');
  } finally {
    nearbyActBusy.value = '';
  }
}

async function setTaskStatus(id: string, status: TaskStatus) {
  const objId = detail.value?.object?.id;
  try {
    await updateTask(id, { status });
    if (objId) await loadTasksFor(objId);
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('object.taskFailed');
  }
}

function openInGraph() {
  const obj = detail.value?.object;
  if (!obj?.id) return;
  void router.push({ path: '/graph', query: { object: obj.id } });
}

function openLinkAnalysis() {
  const obj = detail.value?.object;
  if (!obj?.id) return;
  linkAnalysis.openPanel({
    centerId: obj.id,
    centerLabel: obj.name || '',
  });
  // Link Analysis panel lives on the COP.
  if (route.name !== 'Globe' && route.path !== '/globe') {
    void router.push({ path: '/globe' });
  }
  actionMsg.value = t('object.linkAnalysisOpened');
  actionErr.value = false;
}

const canSetPathTarget = computed(() => {
  const id = detail.value?.object?.id;
  if (!id) return false;
  return Boolean(linkAnalysis.centerId && linkAnalysis.centerId !== id);
});

function setAsPathTarget() {
  const obj = detail.value?.object;
  if (!obj?.id) return;
  if (!linkAnalysis.centerId) {
    linkAnalysis.openPanel({
      centerId: obj.id,
      centerLabel: obj.name || '',
    });
    actionMsg.value = t('object.linkAnalysisOpened');
    actionErr.value = false;
    return;
  }
  linkAnalysis.openPanel({
    pathToId: obj.id,
    pathToLabel: obj.name || '',
  });
  void linkAnalysis.findPath();
  actionMsg.value = t('object.pathTargetSet');
  actionErr.value = false;
}

function setAsGraphCenter() {
  const obj = detail.value?.object;
  if (!obj?.id || isGraphCenter.value) return;
  void router.push({ path: '/graph', query: { object: obj.id } });
  actionMsg.value = t('object.setCenterDone');
  actionErr.value = false;
}

function clearGraphCenter() {
  const nextQuery = { ...route.query };
  delete nextQuery.object;
  void router.push({ path: '/graph', query: nextQuery });
  actionMsg.value = t('object.clearCenterDone');
  actionErr.value = false;
}

function toggleGraphCenter() {
  if (isGraphCenter.value) clearGraphCenter();
  else setAsGraphCenter();
}

function openGeoAnalysis() {
  const obj = detail.value?.object;
  if (!obj?.id || obj.lat == null || obj.lng == null) return;
  geo.setCenter({
    lat: obj.lat,
    lng: obj.lng,
    objectId: obj.id,
    name: obj.name,
  });
  // Prefer facility filter when starting from a port/base — "all types" + AIS freezes COP.
  if (obj.type === 'facility' || obj.type === 'area') {
    geo.typeFilter = obj.type;
  }
  geo.ringVisible = true;
  geo.openPanel();
  // Do not auto-query — user clicks 运行接近 (avoids stacked freezes).
}

async function showAreaOnGlobe() {
  const obj = detail.value?.object;
  if (!obj || obj.type !== 'area' || areaShowBusy.value) return;
  areaShowBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    await areas.ensureLoaded();
    if (!areas.areas.length) await areas.fetchAreas();
    let areaId = ontologyAreaId({
      type: obj.type,
      props: obj.props,
      aliases: obj.aliases,
    });
    if (!areaId && obj.name) {
      const byName = areas.areas.find(
        (a) => a.name.toLowerCase() === String(obj.name).toLowerCase()
      );
      areaId = byName?.id || null;
    }
    if (!areaId || !areas.findById(areaId)) {
      actionErr.value = true;
      actionMsg.value = t('object.showAreaMissing');
      return;
    }
    if (areas.focusedAreaId === areaId) {
      areas.clearFocus();
      actionMsg.value = t('object.hideAreaOk');
      return;
    }
    areas.focusArea(areaId);
    actionMsg.value = t('object.showAreaOk');
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('object.showAreaFail');
  } finally {
    areaShowBusy.value = false;
  }
}

function askAiAboutObject() {
  const obj = detail.value?.object;
  if (!obj?.id) return;
  ai.askAboutObject({
    id: obj.id,
    label: obj.name || obj.id.slice(0, 8),
    type: obj.type,
  });
}

function resetAiBrief() {
  aiBriefBusy.value = false;
  aiBriefAnswer.value = '';
  aiBriefErr.value = '';
  aiBriefCitations.value = [];
  aiBriefSuggested.value = [];
}

function citeLabel(c: AiCitation) {
  if (c.kind === 'link') {
    const conf =
      c.confidence != null && c.confidence !== ''
        ? ` ${Math.round(Number(c.confidence) > 1 ? Number(c.confidence) : Number(c.confidence) * 100)}%`
        : '';
    return `${c.label || c.relType || 'link'}${conf}`;
  }
  return c.source || c.label || c.id.slice(0, 8);
}

function citeTitle(c: AiCitation) {
  const bits = [c.kind, c.id];
  if (c.observedAt) bits.push(String(c.observedAt));
  if (c.ingestedAt) bits.push(`in:${c.ingestedAt}`);
  return bits.join(' · ');
}

function focusProvenance() {
  const el = document.querySelector('[data-prov-section]');
  el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function runObjectBrief() {
  const obj = detail.value?.object;
  if (!obj?.id || aiBriefBusy.value) return;
  aiBriefBusy.value = true;
  aiBriefErr.value = '';
  aiBriefAnswer.value = '';
  try {
    const { data } = await aiApi.askObjectBrief(obj.id);
    aiBriefAnswer.value = data.answer || '';
    aiBriefCitations.value = Array.isArray(data.citations) ? data.citations : [];
    aiBriefSuggested.value = Array.isArray(data.suggested) ? data.suggested : [];
  } catch (e: any) {
    aiBriefErr.value =
      e?.response?.data?.message || e?.message || t('object.aiBriefFail');
  } finally {
    aiBriefBusy.value = false;
  }
}

async function runObjectExplain() {
  const obj = detail.value?.object;
  if (!obj?.id || aiBriefBusy.value) return;
  aiBriefBusy.value = true;
  aiBriefErr.value = '';
  aiBriefAnswer.value = '';
  try {
    const { data } = await aiApi.askObjectExplain(obj.id);
    aiBriefAnswer.value = data.answer || '';
    aiBriefCitations.value = Array.isArray(data.citations) ? data.citations : [];
    aiBriefSuggested.value = Array.isArray(data.suggested) ? data.suggested : [];
  } catch (e: any) {
    aiBriefErr.value =
      e?.response?.data?.message || e?.message || t('object.aiBriefFail');
  } finally {
    aiBriefBusy.value = false;
  }
}

async function runObjectNext() {
  const obj = detail.value?.object;
  if (!obj?.id || aiBriefBusy.value) return;
  aiBriefBusy.value = true;
  aiBriefErr.value = '';
  aiBriefAnswer.value = '';
  try {
    const { data } = await aiApi.askObjectNextSteps(obj.id);
    aiBriefAnswer.value = data.answer || '';
    aiBriefCitations.value = Array.isArray(data.citations) ? data.citations : [];
    aiBriefSuggested.value = Array.isArray(data.suggested) ? data.suggested : [];
  } catch (e: any) {
    aiBriefErr.value =
      e?.response?.data?.message || e?.message || t('object.aiBriefFail');
  } finally {
    aiBriefBusy.value = false;
  }
}

async function askSuggested(q: string) {
  const obj = detail.value?.object;
  if (!obj?.id || !q.trim() || aiBriefBusy.value) return;
  aiBriefBusy.value = true;
  aiBriefErr.value = '';
  try {
    const { data } = await aiApi.ask(q.trim(), { objectId: obj.id, timeoutMs: 60_000 });
    aiBriefAnswer.value = data.answer || '';
    aiBriefCitations.value = Array.isArray(data.citations) ? data.citations : [];
    aiBriefSuggested.value = Array.isArray(data.suggested) ? data.suggested : [];
  } catch (e: any) {
    aiBriefErr.value =
      e?.response?.data?.message || e?.message || t('object.aiBriefFail');
  } finally {
    aiBriefBusy.value = false;
  }
}

async function findDuplicates() {
  const id = detail.value?.object?.id;
  if (!id || dupBusy.value) return;
  dupBusy.value = true;
  dupOpen.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    const res = await findObjectDuplicates(id, 20);
    duplicates.value = filterDismissedDuplicates(id, res.data?.data || []);
  } catch (e: any) {
    duplicates.value = [];
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('object.dupFail');
  } finally {
    dupBusy.value = false;
  }
}

async function dismissDuplicate(d: DuplicateCandidate) {
  const objectId = detail.value?.object?.id;
  if (!objectId || !d?.id) return;
  dismissDuplicatePair(objectId, d.id);
  duplicates.value = duplicates.value.filter((x) => x.id !== d.id);
  actionErr.value = false;
  actionMsg.value = t('object.dupDismissOk');
  try {
    await dismissObjectDuplicate(objectId, d.id);
  } catch {
    /* local dismiss still applies */
  }
}

function askMerge(d: DuplicateCandidate) {
  mergeTarget.value = d;
  mergeConfirmOpen.value = true;
}

async function markSameAs(d: DuplicateCandidate) {
  const objectId = detail.value?.object?.id;
  if (!objectId || !d?.id || sameBusy.value || d.alreadySameAs) return;
  sameBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    await linkSameAs(objectId, d.id);
    d.alreadySameAs = true;
    actionMsg.value = t('object.sameAsOk');
    await load();
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('object.sameAsFail');
  } finally {
    sameBusy.value = false;
  }
}

function cancelMerge() {
  mergeConfirmOpen.value = false;
  mergeTarget.value = null;
}

async function doMerge() {
  const winnerId = detail.value?.object?.id;
  const loser = mergeTarget.value;
  mergeConfirmOpen.value = false;
  if (!winnerId || !loser?.id || mergeBusy.value) return;
  mergeBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    const res = await mergeObjects(winnerId, loser.id);
    const moved = res.data?.data?.moved;
    const base = t('object.mergeOk').replace(
      '{n}',
      String((moved?.aliases || 0) + (moved?.observations || 0) + (moved?.links || 0))
    );
    const conflicts = moved?.aliasConflicts || 0;
    actionMsg.value = conflicts
      ? `${base} · ${t('object.mergeAliasConflicts').replace('{n}', String(conflicts))}`
      : base;
    duplicates.value = duplicates.value.filter((x) => x.id !== loser.id);
    mergeTarget.value = null;
    await load();
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.response?.data?.message || e?.message || t('object.mergeFail');
  } finally {
    mergeBusy.value = false;
  }
}

async function togglePin() {
  const obj = detail.value?.object;
  if (!obj?.id || pinBusy.value) return;
  pinBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    if (investigation.isPinned(obj.id)) {
      await investigation.unpin(obj.id);
      actionMsg.value = t('object.unpinned');
    } else {
      const note = pinNoteDraft.value.trim();
      const ok = await investigation.pin(obj.id, note || undefined);
      if (!ok) throw new Error(investigation.error || t('object.pinFailed'));
      actionMsg.value = t('object.pinned');
      pinNoteDraft.value = investigation.getPinNote(obj.id);
    }
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.message || t('object.pinFailed');
  } finally {
    pinBusy.value = false;
  }
}

async function toggleWatch() {
  const obj = detail.value?.object;
  if (!obj?.id || watchBusy.value) return;
  watchBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    const on = await watchlist.toggleObject(obj.id);
    actionMsg.value = on ? t('object.watched') : t('object.unwatched');
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value =
      e?.response?.data?.message || e?.message || t('object.watchFailed');
  } finally {
    watchBusy.value = false;
  }
}

async function savePinNoteIfDirty() {
  const obj = detail.value?.object;
  if (!obj?.id || !pinned.value || !pinNoteDirty.value || pinNoteBusy.value) return;
  pinNoteBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    const ok = await investigation.pin(obj.id, pinNoteDraft.value);
    if (!ok) throw new Error(investigation.error || t('object.pinNoteSaveFail'));
    pinNoteDraft.value = investigation.getPinNote(obj.id);
    pinNoteFlash.value = true;
    if (pinNoteFlashTimer != null) window.clearTimeout(pinNoteFlashTimer);
    pinNoteFlashTimer = window.setTimeout(() => {
      pinNoteFlash.value = false;
      pinNoteFlashTimer = null;
    }, 1800);
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.message || t('object.pinNoteSaveFail');
  } finally {
    pinNoteBusy.value = false;
  }
}

async function densifyLinks(force = false) {
  const oid = detail.value?.object?.id;
  if (!oid || seedBusy.value) return;
  const prev = seededAt.get(oid) || 0;
  if (!force && Date.now() - prev < SEED_TTL_MS) return;

  seedBusy.value = true;
  seededAt.set(oid, Date.now());
  seedMsg.value = '';
  seedErr.value = false;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    const res = await seedObjectLinks(oid);
    const created = Number(res.data?.data?.created || 0);
    const links = res.data?.data?.links;
    if (detail.value && Array.isArray(links)) {
      detail.value = { ...detail.value, links };
    }
    if (created > 0) {
      seedMsg.value = t('object.linksSeeded').replace('{n}', String(created));
      actionMsg.value = seedMsg.value;
    } else if (Array.isArray(links) && links.length > 0) {
      seedMsg.value = t('object.linksSeedExisting').replace('{n}', String(links.length));
      if (force) actionMsg.value = seedMsg.value;
    } else {
      seedMsg.value = t('object.linksSeedNone');
      if (force) actionMsg.value = seedMsg.value;
    }
  } catch (e: any) {
    seedErr.value = true;
    seedMsg.value = e?.response?.data?.message || e?.message || t('object.linksSeedFail');
    if (force) {
      actionErr.value = true;
      actionMsg.value = seedMsg.value;
    }
  } finally {
    seedBusy.value = false;
  }
}

async function load(opts?: { soft?: boolean }) {
  if (!props.open) return;
  const soft = Boolean(opts?.soft);
  if (!soft) {
    loading.value = true;
    error.value = '';
    detail.value = null;
    tasks.value = [];
    relatedAlerts.value = [];
    resetAiBrief();
  }
  try {
    const asOf = missionClock.isScrubbing ? missionClock.asOfIso : undefined;
    let res;
    if (props.objectId) {
      res = await getObject(props.objectId, { asOf });
    } else if (props.aliasScheme && props.aliasValue) {
      res = await getObjectByAlias(props.aliasScheme, props.aliasValue, { asOf });
    } else {
      error.value = t('object.noKey');
      return;
    }
    detail.value = res.data.data;
    if (detail.value?.object?.name) {
      selectedObject.setFallbackTitle(detail.value.object.name);
    }
    // Follow soft-merge redirect if API returned a merged stub (or props.mergedInto).
    const mergedInto = detail.value?.object?.props?.mergedInto;
    if (detail.value?.object?.status === 'merged' && mergedInto && mergedInto !== props.objectId) {
      selectedObject.openById(String(mergedInto), {
        title: detail.value.object.name,
        history: 'silent',
      });
      return;
    }
    if (detail.value?.object?.id) {
      const oid = detail.value.object.id;
      const type = detail.value.object.type;
      if (!soft) {
        void loadTasksFor(oid);
        void loadAlertsFor(oid);
      }
      // Track/timeline only for mobile objects — bases/ports don't move.
      if (type === 'vessel' || type === 'platform' || type === 'aircraft') {
        selectedObject.seedTrackFromObservations(oid, detail.value.observations || []);
        void selectedObject.loadTrack(oid);
      } else if (!soft) {
        selectedObject.clearTrack();
      }
      // Lazy densify vicinity edges when opening an object (throttled).
      if (!soft && !missionClock.isScrubbing) {
        void densifyLinks(false);
        // Facilities / areas: also show a read-only nearby list for one-click pin/task.
        if (type === 'facility' || type === 'area' || type === 'place') {
          void loadNearby(false);
        } else {
          nearbyRows.value = [];
          nearbyLoadedFor.value = '';
        }
      }
    }
  } catch (err: any) {
    if (soft) return;
    const status = err?.response?.status;
    if (status === 404) {
      error.value = t('object.notFound');
    } else {
      error.value = err?.response?.data?.message || err?.message || t('object.loadFailed');
    }
  } finally {
    if (!soft) loading.value = false;
  }
}

function scheduleScrubReload() {
  if (scrubReloadTimer != null) window.clearTimeout(scrubReloadTimer);
  scrubReloadTimer = window.setTimeout(() => {
    scrubReloadTimer = undefined;
    if (!props.open || !missionClock.isScrubbing) return;
    void load({ soft: true });
  }, 350);
}

watch(
  () => [props.open, props.objectId, props.aliasScheme, props.aliasValue] as const,
  () => {
    if (props.open) {
      void ensureSopTemplates();
      void load();
    } else {
      detail.value = null;
      error.value = '';
      tasks.value = [];
      relatedAlerts.value = [];
      dupOpen.value = false;
      duplicates.value = [];
      seedMsg.value = '';
      seedErr.value = false;
    }
  },
  { immediate: true }
);

watch(
  () => missionClock.mode,
  (mode, prev) => {
    if (!props.open || !prev || mode === prev) return;
    void load({ soft: true });
  }
);

watch(
  () => missionClock.missionTimeMs,
  () => {
    if (!props.open || !missionClock.isScrubbing) return;
    scheduleScrubReload();
  }
);
</script>

<style scoped>
.object-panel {
  position: absolute;
  top: 56px;
  right: 16px;
  bottom: 16px;
  width: min(360px, calc(100vw - 100px));
  z-index: 30;
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.object-panel--docked {
  top: 0;
  right: 28px; /* leave room for vertical tab strip */
  bottom: 0;
  left: auto;
  z-index: 29;
  border: none;
  border-left: 1px solid rgba(0, 255, 157, 0.28);
  border-radius: 0;
  box-shadow: none;
}

.object-panel--float {
  bottom: auto;
  z-index: 32;
}

.object-panel--grouped {
  bottom: auto;
  z-index: 34;
  border: none;
  border-radius: 0;
  box-shadow: none;
}

.object-panel--merge-hint {
  outline: 2px solid rgba(0, 255, 157, 0.75);
  outline-offset: -2px;
}

.object-panel--hidden {
  visibility: hidden;
  pointer-events: none;
}

.op-head {
  flex-shrink: 0;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.85rem;
  background: #0a0c10;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.op-chrome-title {
  flex-shrink: 1;
  min-width: 0;
  max-width: 46%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: #8b9099;
}

.op-head-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
  margin-left: auto;
}

.vs-grip {
  flex: 1;
  align-self: center;
  min-width: 56px;
  height: 50%;
  margin: 0 0.25rem;
  cursor: grab;
  border-radius: 2px;
  opacity: 0.55;
  background-image: radial-gradient(
    circle at center,
    rgba(200, 205, 215, 0.85) 1.05px,
    transparent 1.2px
  );
  background-size: 5px 5px;
  background-position: center;
}

.vs-grip:hover {
  opacity: 0.9;
  background-color: rgba(255, 255, 255, 0.03);
}

.object-panel.is-dragging .vs-grip {
  cursor: grabbing;
  opacity: 1;
}

.chrome-icon-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: #c8c8c8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.chrome-icon-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.08);
}

/* Undocked / floating: tip the pin like VS auto-hide */
.chrome-icon-btn:not(.pinned) .pin-ico {
  transform: rotate(45deg);
}

.chrome-ico {
  width: 14px;
  height: 14px;
  display: block;
}

.pin-ico {
  width: 12px;
  height: 12px;
  transition: transform 0.12s ease;
}

.back {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px;
  background: transparent;
  color: #c8c8c8;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
}

.back:hover {
  color: #fff;
  border-color: rgba(255, 255, 255, 0.35);
}

.op-body {
  padding: 0.75rem 0.85rem 1rem;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.row {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  align-items: baseline;
}

.k {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
  flex-shrink: 0;
}

.v {
  font-size: 12px;
  color: #e8e8e8;
  text-align: right;
  min-width: 0;
}

.v.id {
  font-size: 10px;
  word-break: break-all;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
  margin-top: 0.35rem;
}

.actions > .sop-pick {
  grid-column: 1 / -1;
  width: 100%;
  font-size: 11px;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #c5cad3;
  padding: 0.28rem 0.4rem;
  border-radius: 3px;
}

.actions > .act:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.dup-row {
  display: flex;
  gap: 0.25rem;
  align-items: stretch;
  margin-bottom: 0.25rem;
}

.dup-main {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-rows: auto auto;
  column-gap: 0.4rem;
  padding: 0.35rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: #e8e2d2;
  text-align: left;
  cursor: pointer;
}

.dup-main:hover {
  border-color: rgba(0, 255, 157, 0.35);
  background: rgba(0, 255, 157, 0.06);
}

.dup-main .rtype {
  grid-row: 1 / span 2;
  align-self: center;
  font-size: 9px;
  color: #00ff9d;
  text-transform: uppercase;
}

.dup-name {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dup-meta {
  font-size: 10px;
  color: #6a707a;
}

.dup-merge {
  flex-shrink: 0;
  border: 1px solid rgba(212, 160, 23, 0.4);
  background: transparent;
  color: var(--gotham-accent);
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 0.25rem 0.4rem;
  cursor: pointer;
}

.dup-same {
  flex-shrink: 0;
  border: 1px solid rgba(232, 200, 74, 0.45);
  background: rgba(232, 200, 74, 0.08);
  color: #e8c84a;
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 0.25rem 0.4rem;
  cursor: pointer;
}

.dup-same:hover:not(:disabled) {
  background: rgba(232, 200, 74, 0.16);
}

.dup-merge:hover:not(:disabled) {
  background: rgba(212, 160, 23, 0.12);
}

.dup-same:disabled,
.dup-merge:disabled {
  opacity: 0.5;
  cursor: default;
}

.dup-dismiss {
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 0.25rem 0.4rem;
  cursor: pointer;
}

.dup-dismiss:hover {
  border-color: rgba(255, 255, 255, 0.35);
  color: #e8e8e8;
}

.act {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  height: 30px;
  border: 1px solid rgba(0, 255, 157, 0.35);
  border-radius: 3px;
  background: rgba(0, 255, 157, 0.06);
  color: #00ff9d;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  padding: 0 0.35rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.act:hover:not(:disabled) {
  background: rgba(0, 255, 157, 0.12);
  border-color: rgba(0, 255, 157, 0.55);
}

.act.pinned {
  border-color: rgba(212, 160, 23, 0.5);
  color: #d4a017;
  background: rgba(212, 160, 23, 0.08);
}

.act.watching {
  border-color: rgba(94, 200, 200, 0.5);
  color: #5ec8c8;
  background: rgba(94, 200, 200, 0.08);
}

.act.accent {
  border-color: rgba(248, 113, 113, 0.5);
  color: #fca5a5;
  background: rgba(248, 113, 113, 0.08);
}

.act.accent.on {
  border-color: rgba(248, 113, 113, 0.75);
  color: #fecaca;
  background: rgba(248, 113, 113, 0.2);
}

.act.centerActive {
  border-color: rgba(94, 200, 200, 0.55);
  color: #5ec8c8;
  background: rgba(94, 200, 200, 0.1);
}

.act:disabled {
  opacity: 0.5;
  cursor: default;
}

.action-msg {
  font-size: 11px;
  color: #6a707a;
}

.action-msg.err {
  color: #c45c4a;
}

.pin-note-input {
  width: 100%;
  resize: vertical;
  min-height: 52px;
  max-height: 120px;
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

.pin-note-input:focus {
  outline: none;
  border-color: rgba(0, 255, 157, 0.4);
}

.pin-note-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.muted-hint {
  font-size: 10px;
  color: #6a707a;
  line-height: 1.35;
}

.pin-note-flag {
  font-size: 10px;
  letter-spacing: 0.04em;
}

.pin-note-flag.ok {
  color: #00ff9d;
}

.pin-note-flag.dirty {
  color: #c48a4a;
}

.act.compact {
  flex: 0 0 auto;
  min-width: 0;
  width: auto;
  height: 26px;
  padding: 0 0.45rem;
  font-size: 10px;
}

.section {
  margin-top: 0.55rem;
  padding-top: 0.55rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.sec-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #67e8f9;
}

.sec-label.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
}

.linkish {
  border: none;
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.06em;
  cursor: pointer;
  text-decoration: underline;
  text-transform: uppercase;
  padding: 0;
}

.linkish:hover:not(:disabled) {
  color: #00ff9d;
}

.linkish:disabled {
  opacity: 0.5;
  cursor: wait;
}

.seed-msg {
  font-size: 11px;
  color: #00ff9d;
  margin: 0.25rem 0 0.4rem;
}

.seed-msg.err {
  color: #c45c4a;
}

.nearby-row {
  margin-bottom: 0.35rem;
}
.nearby-main.link-row {
  grid-template-columns: auto minmax(0, 1fr) auto;
  width: 100%;
}
.nearby-main .other-type {
  flex-shrink: 0;
}
.nearby-main .other-name {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nearby-main .link-prov {
  max-width: none;
  flex-shrink: 0;
}
.nearby-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin: 0.15rem 0 0.35rem 0.1rem;
}
.nearby-acts .ghost.tiny {
  font-size: 10px;
  padding: 0.15rem 0.35rem;
}

.muted {
  font-size: 12px;
  color: #6a707a;
}

.prov-hint {
  margin: 0 0 0.45rem;
  font-size: 10px;
  color: #6a707a;
  line-height: 1.4;
}

.sec-sub {
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #67e8f9;
  margin: 0.35rem 0 0.25rem;
  text-transform: uppercase;
}

.obs {
  padding: 0.4rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.obs-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  font-size: 11px;
  color: #c8c8c8;
}

.obs-time {
  margin-left: auto;
  font-size: 10px;
  color: #8b8790;
}

.src-chip {
  font-size: 10px;
  padding: 0.08rem 0.35rem;
  border: 1px solid rgba(0, 255, 157, 0.35);
  color: #00ff9d;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conf-chip {
  font-size: 10px;
  padding: 0.08rem 0.3rem;
  border: 1px solid rgba(232, 200, 74, 0.4);
  color: #e8c84a;
}

.prov-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 0.75rem;
  margin-top: 0.2rem;
  font-size: 10px;
  color: #6a707a;
}

.link-prov {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.1rem;
  flex-shrink: 0;
  font-size: 9px;
  color: #6a707a;
  max-width: 42%;
  text-align: right;
}

.link-row {
  display: grid;
  grid-template-columns: 88px 16px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.35rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.02);
  color: #e8e2d2;
  cursor: pointer;
  text-align: left;
}

.link-row:hover {
  border-color: rgba(212, 160, 23, 0.35);
  background: rgba(212, 160, 23, 0.06);
}

.link-row.same-as {
  border-color: rgba(232, 200, 74, 0.28);
  background: rgba(232, 200, 74, 0.06);
}

.link-row.same-as .rel {
  color: #e8c84a;
}

.link-row.same-as:hover {
  border-color: rgba(232, 200, 74, 0.5);
  background: rgba(232, 200, 74, 0.1);
}

.rel {
  font-size: 10px;
  letter-spacing: 0.04em;
  color: #d4a017;
  text-transform: uppercase;
}

.dir {
  font-size: 12px;
  color: #6a707a;
  text-align: center;
}

.other {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 0.1rem;
}

.other-type {
  font-size: 9px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #6a707a;
}

.other-name {
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task {
  padding: 0.35rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  font-size: 12px;
  color: #c8c8c8;
}

.ai-sec .ai-hint {
  margin: 0 0 0.45rem;
  font-size: 10px;
  color: #6a707a;
  line-height: 1.4;
}

.ai-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-bottom: 0.4rem;
}

.ai-err {
  font-size: 11px;
  color: #c45c4a;
  margin-bottom: 0.35rem;
}

.ai-answer {
  white-space: pre-wrap;
  font-size: 11px;
  line-height: 1.45;
  color: #e8e2d2;
  padding: 0.45rem 0.5rem;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
  max-height: 220px;
  overflow: auto;
  margin-bottom: 0.45rem;
}

.ai-cites-label {
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #67e8f9;
  margin: 0.2rem 0 0.3rem;
}

.ai-cites,
.ai-suggest {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 0.35rem;
}

.cite-chip,
.suggest-chip {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  text-align: left;
  border: 1px solid rgba(0, 255, 157, 0.25);
  background: rgba(0, 255, 157, 0.04);
  color: #c8c4b8;
  font-size: 10px;
  padding: 0.28rem 0.4rem;
  cursor: pointer;
}

.suggest-chip {
  border-color: rgba(212, 160, 23, 0.3);
  background: rgba(212, 160, 23, 0.05);
}

.cite-chip:hover,
.suggest-chip:hover:not(:disabled) {
  border-color: rgba(232, 200, 74, 0.45);
}

.cite-kind {
  font-family: var(--font-mono, monospace);
  font-size: 9px;
  color: #00ff9d;
  flex-shrink: 0;
}

.cite-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.alert-row {
  padding: 0.4rem 0.35rem;
  margin-bottom: 0.25rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  border-left: 2px solid var(--gotham-accent);
  font-size: 12px;
  color: #c8c8c8;
}

.alert-row.sev-5 {
  border-left-color: var(--gotham-danger);
}
.alert-row.sev-4 {
  border-left-color: #c48a4a;
}
.alert-row.sev-3 {
  border-left-color: var(--gotham-accent);
}
.alert-row.sev-2,
.alert-row.sev-1 {
  border-left-color: var(--gotham-success);
}

.alert-title {
  color: #e8e2d2;
  margin-top: 0.1rem;
}

.alert-desc {
  margin: 0.2rem 0 0;
  font-size: 11px;
  color: var(--gotham-text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.task-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.3rem;
}

.task-acts button {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  padding: 0.15rem 0.35rem;
  cursor: pointer;
}

.task-acts button.investigate {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.45);
  background: rgba(0, 255, 157, 0.08);
}

.task-acts button:hover {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.4);
}

.task-acts button:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
