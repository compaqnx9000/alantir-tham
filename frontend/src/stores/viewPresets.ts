import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import type { SceneModeKey } from '@/utils/cesiumSceneModeIcons';
import {
  applyCopView,
  captureCopView,
  type CopViewState,
} from '@/utils/copView';

const LS_KEY = 'sa.cop.viewPresets.v1';

export interface ViewPreset {
  id: string;
  name: string;
  createdAt: string;
  state: CopViewState;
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
  const presets = ref<ViewPreset[]>(loadLocal());
  const viewer = shallowRef<any>(null);
  const sceneMode = ref<SceneModeKey>('3d');
  const setSceneModeFn = shallowRef<((m: SceneModeKey) => void) | null>(null);
  const lastMsg = ref('');
  const lastErr = ref(false);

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
    };
    presets.value = [row, ...presets.value].slice(0, 40);
    saveLocal(presets.value);
    lastErr.value = false;
    lastMsg.value = 'saved';
    return row;
  }

  function removePreset(id: string) {
    presets.value = presets.value.filter((p) => p.id !== id);
    saveLocal(presets.value);
  }

  function applyPreset(id: string): boolean {
    const row = presets.value.find((p) => p.id === id);
    if (!row) return false;
    return apply(row.state, true);
  }

  return {
    presets,
    viewer,
    sceneMode,
    lastMsg,
    lastErr,
    registerViewer,
    setSceneModeKey,
    capture,
    apply,
    savePreset,
    removePreset,
    applyPreset,
  };
});
