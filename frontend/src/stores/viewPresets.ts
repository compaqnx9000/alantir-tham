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
  listSharedViews,
  type SharedView,
  type ViewVisibility,
} from '@/api/views';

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

  function capture(): CopViewState | null {
    if (!viewer.value) return null;
    return captureCopView(viewer.value, { sceneMode: sceneMode.value });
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
    const state = capture();
    if (!state) {
      lastErr.value = true;
      lastMsg.value = 'no viewer';
      return null;
    }
    serverBusy.value = true;
    try {
      const title = String(name || '').trim().slice(0, 80) || `View ${Date.now()}`;
      const res = await createSharedView({ name: title, state, visibility });
      const row = res.data?.data || null;
      await refreshServerViews();
      lastErr.value = !row;
      lastMsg.value = row ? 'saved-server' : 'failed';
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
    if (local) return apply(local.state, true);
    const remote = serverViews.value.find((p) => p.id === id);
    if (remote) return apply(remote.state as CopViewState, true);
    return false;
  }

  return {
    presets,
    serverViews,
    viewer,
    sceneMode,
    lastMsg,
    lastErr,
    serverBusy,
    registerViewer,
    setSceneModeKey,
    capture,
    apply,
    savePreset,
    saveServerPreset,
    removePreset,
    removeServerPreset,
    applyPreset,
    refreshServerViews,
  };
});
