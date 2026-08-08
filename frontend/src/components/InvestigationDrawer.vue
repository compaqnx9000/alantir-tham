<template>
  <aside
    v-if="investigation.open"
    v-draggable-panel
    class="inv-drawer"
    role="dialog"
    :aria-label="t('investigation.title')"
  >
    <header class="inv-head">
      <div class="inv-title">
        <span class="gotham-label">{{ t('investigation.title') }}</span>
        <strong>{{ displayTitle(investigation.active?.title) }}</strong>
      </div>
      <button type="button" class="close" :title="t('investigation.close')" @click="investigation.open = false">
        ✕
      </button>
    </header>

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
  </aside>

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
import { onMounted, ref, watch, computed } from 'vue';
import { useInvestigationStore } from '@/stores/investigation';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useViewPresetsStore } from '@/stores/viewPresets';
import { useI18n } from '@/composables/useI18n';
import {
  updateInvestigation,
  pinObjectToInvestigation,
  listInvestigationMembers,
  addInvestigationMember,
  removeInvestigationMember,
  type InvestigationObject,
  type InvestigationMember,
} from '@/api/investigations';
import { listTaskAssignees, listTasks, type Task } from '@/api/tasks';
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
const auth = useAuthStore();
const deleteBusy = ref(false);
const confirmOpen = ref(false);
const briefOpen = ref(false);
const notesDraft = ref('');
const notesBusy = ref(false);
const notesSavedFlash = ref(false);
const notesError = ref('');
const linkedTasks = ref<Task[]>([]);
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
    void loadLinkedTasks();
    await loadMembers();
    if (canManageShare.value) await loadShareCandidates();
    else shareCandidates.value = [];
  },
  { immediate: true }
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
.inv-drawer {
  position: absolute;
  top: 96px;
  right: 390px;
  z-index: 28;
  width: min(300px, calc(100vw - 40px));
  max-height: min(560px, calc(100vh - 100px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(0, 255, 157, 0.28);
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

@media (max-width: 1100px) {
  .inv-drawer {
    right: 16px;
    top: 96px;
  }
}

.inv-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  background: #0c0e12;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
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

.inv-title {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.inv-title strong {
  font-size: 13px;
  color: #e8e8e8;
}

.close {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.close:hover {
  color: #e8e8e8;
}

.inv-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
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
