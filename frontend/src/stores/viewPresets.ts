import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import type { SceneModeKey } from '@/utils/cesiumSceneModeIcons';
import {
  applyCopView,
  captureCopView,
  type CopViewState,
} from '@/utils/copView';
import {
  createSharedView,
  deleteSharedView,
  getSharedView,
  listSharedViews,
  type SharedView,
  type ViewVisibility,
} from '@/api/views';
import { listCoaPlans } from '@/api/coa';
import { useInvestigationStore } from '@/stores/investigation';

const LS_KEY = 'sa.cop.viewPresets.v1';

export interface ViewPreset {
  id: string;
  name: string;
  createdAt: string;
  state: CopViewState;
  source?: 'local' | 'server';
  visibility?: ViewVisibility;
  ownerName?: string | null;
}

function loadLocal(): ViewPreset[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && p.id && p.name && p.state?.version === 1);
  } catch {
    return [];
  }
}

function saveLocal(list: ViewPreset[]) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // quota / private mode
  }
}

export function buildViewShareUrl(viewId: string): string {
  const u = new URL(window.location.origin + '/globe');
  u.searchParams.set('viewId', viewId);
  return u.toString();
}

export const useViewPresetsStore = defineStore('viewPresets', () => {
  const presets = ref<ViewPreset[]>(
    loadLocal().map((p) => ({ ...p, source: 'local' as const }))
  );
  const serverViews = ref<SharedView[]>([]);
  const viewer = shallowRef<any>(null);
  const sceneMode = ref<SceneModeKey>('3d');
  const setSceneModeFn = shallowRef<((m: SceneModeKey) => void) | null>(null);
  const lastMsg = ref('');
  const lastErr = ref(false);
  const serverBusy = ref(false);
  const lastShareUrl = ref('');
  /** Hint for InvestigationDrawer to expand a COA after view restore. */
  const pendingCoaPlanId = ref<string | null>(null);

  function registerViewer(
    v: any,
    opts?: {
      getSceneMode?: () => SceneModeKey;
      setSceneMode?: (m: SceneModeKey) => void;
    }
  ) {
    viewer.value = v;
    if (opts?.getSceneMode) sceneMode.value = opts.getSceneMode();
    setSceneModeFn.value = opts?.setSceneMode || null;
  }

  function setSceneModeKey(m: SceneModeKey) {
    sceneMode.value = m;
  }

  async function enrichState(base: CopViewState): Promise<CopViewState> {
    const investigation = useInvestigationStore();
    const investigationId = investigation.active?.id || null;
    let coaPlanId: string | null = null;
    if (investigationId) {
      try {
        const res = await listCoaPlans(investigationId);
        const plans = res.data?.data || [];
        const preferred =
          plans.find((p) => p.status === 'selected') ||
          plans.find((p) => p.status === 'executed') ||
          null;
        coaPlanId = preferred?.id || null;
      } catch {
        coaPlanId = null;
      }
    }
    return {
      ...base,
      investigationId,
      coaPlanId,
    };
  }

  function capture(): CopViewState | null {
    if (!viewer.value) return null;
    const investigation = useInvestigationStore();
    return captureCopView(viewer.value, {
      sceneMode: sceneMode.value,
      investigationId: investigation.active?.id || null,
    });
  }

  function apply(state: CopViewState | null | undefined, fly = true): boolean {
    if (!state) {
      lastErr.value = true;
      lastMsg.value = 'empty';
      return false;
    }
    const ok = applyCopView(viewer.value, state, {
      setSceneMode: setSceneModeFn.value || undefined,
      fly,
    });
    lastErr.value = !ok;
    lastMsg.value = ok ? 'applied' : 'failed';
    return ok;
  }

  /** Apply camera/layers then optionally open linked investigation + COA hint. */
  async function applySharedContext(
    state: CopViewState | null | undefined,
    fly = true
  ): Promise<boolean> {
    const ok = apply(state, fly);
    if (!ok || !state) return false;
    pendingCoaPlanId.value = state.coaPlanId || null;
    const invId = state.investigationId || null;
    if (invId) {
      const investigation = useInvestigationStore();
      if (investigation.active?.id !== invId) {
        await investigation.switchTo(invId);
      }
      investigation.open = true;
    }
    return true;
  }

  function savePreset(name: string): ViewPreset | null {
    const state = capture();
    if (!state) {
      lastErr.value = true;
      lastMsg.value = 'no viewer';
      return null;
    }
    const title = String(name || '').trim().slice(0, 80) || `View ${presets.value.length + 1}`;
    const row: ViewPreset = {
      id: `vp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      name: title,
      createdAt: new Date().toISOString(),
      state,
      source: 'local',
    };
    presets.value = [row, ...presets.value].slice(0, 40);
    saveLocal(presets.value.filter((p) => p.source !== 'server'));
    lastErr.value = false;
    lastMsg.value = 'saved';
    return row;
  }

  async function refreshServerViews() {
    try {
      const res = await listSharedViews();
      serverViews.value = res.data?.data || [];
    } catch {
      serverViews.value = [];
    }
  }

  async function saveServerPreset(
    name: string,
    visibility: ViewVisibility = 'private'
  ): Promise<SharedView | null> {
    const raw = capture();
    if (!raw) {
      lastErr.value = true;
      lastMsg.value = 'no viewer';
      return null;
    }
    serverBusy.value = true;
    lastShareUrl.value = '';
    try {
      const state = await enrichState(raw);
      const title = String(name || '').trim().slice(0, 80) || `View ${Date.now()}`;
      const res = await createSharedView({
        name: title,
        state,
        visibility,
        investigationId: state.investigationId || null,
      });
      const row = res.data?.data || null;
      await refreshServerViews();
      lastErr.value = !row;
      lastMsg.value = row ? 'saved-server' : 'failed';
      if (row?.id) lastShareUrl.value = buildViewShareUrl(row.id);
      return row;
    } catch {
      lastErr.value = true;
      lastMsg.value = 'failed';
      return null;
    } finally {
      serverBusy.value = false;
    }
  }

  async function removeServerPreset(id: string) {
    serverBusy.value = true;
    try {
      await deleteSharedView(id);
      await refreshServerViews();
    } catch {
      lastErr.value = true;
      lastMsg.value = 'failed';
    } finally {
      serverBusy.value = false;
    }
  }

  function removePreset(id: string) {
    presets.value = presets.value.filter((p) => p.id !== id);
    saveLocal(presets.value.filter((p) => p.source !== 'server'));
  }

  function applyPreset(id: string): boolean {
    const local = presets.value.find((p) => p.id === id);
    if (local) {
      void applySharedContext(local.state, true);
      return true;
    }
    const remote = serverViews.value.find((p) => p.id === id);
    if (remote) {
      void applySharedContext(remote.state as CopViewState, true);
      return true;
    }
    return false;
  }

  async function loadSharedViewById(id: string): Promise<boolean> {
    serverBusy.value = true;
    try {
      let state: CopViewState | null = null;
      const cached = serverViews.value.find((v) => v.id === id);
      if (cached) {
        state = cached.state as CopViewState;
      } else {
        const res = await getSharedView(id);
        const row = res.data?.data;
        if (row) {
          state = row.state as CopViewState;
          if (!serverViews.value.some((v) => v.id === row.id)) {
            serverViews.value = [row, ...serverViews.value];
          }
        }
      }
      if (!state) {
        lastErr.value = true;
        lastMsg.value = 'not-found';
        return false;
      }
      return applySharedContext(state, true);
    } catch {
      lastErr.value = true;
      lastMsg.value = 'failed';
      return false;
    } finally {
      serverBusy.value = false;
    }
  }

  return {
    presets,
    serverViews,
    viewer,
    sceneMode,
    lastMsg,
    lastErr,
    serverBusy,
    lastShareUrl,
    pendingCoaPlanId,
    registerViewer,
    setSceneModeKey,
    capture,
    apply,
    applySharedContext,
    savePreset,
    saveServerPreset,
    removePreset,
    removeServerPreset,
    applyPreset,
    refreshServerViews,
    loadSharedViewById,
  };
});
