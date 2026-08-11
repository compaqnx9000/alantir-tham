import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import type { SceneModeKey } from '@/utils/cesiumSceneModeIcons';
import { isViewerAlive } from '@/utils/cesium';

export interface CopCameraState {
  lon: number;
  lat: number;
  height: number;
  heading: number;
  pitch: number;
  roll: number;
}

export interface CopViewState {
  version: 1;
  savedAt?: string;
  baseMap?: string;
  enabled?: Record<string, boolean>;
  sceneMode?: SceneModeKey;
  camera?: CopCameraState;
  /** Active investigation to restore when opening a shared view. */
  investigationId?: string | null;
  /** Selected / executed COA plan id for the case (optional). */
  coaPlanId?: string | null;
}

export function captureCamera(viewer: any): CopCameraState | null {
  if (!isViewerAlive(viewer)) return null;
  try {
    const C = Cesium as any;
    const c = viewer.camera.positionCartographic;
    if (!c) return null;
    return {
      lon: C.Math.toDegrees(c.longitude),
      lat: C.Math.toDegrees(c.latitude),
      height: Number(c.height) || 0,
      heading: Number(viewer.camera.heading) || 0,
      pitch: Number(viewer.camera.pitch) || 0,
      roll: Number(viewer.camera.roll) || 0,
    };
  } catch {
    return null;
  }
}

export function captureCopView(
  viewer: any,
  opts?: {
    sceneMode?: SceneModeKey;
    investigationId?: string | null;
    coaPlanId?: string | null;
  }
): CopViewState {
  const overlays = useOverlaysStore();
  const enabled: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(overlays.enabled || {})) {
    enabled[k] = Boolean(v);
  }
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    baseMap: overlays.baseMap,
    enabled,
    sceneMode: opts?.sceneMode,
    camera: captureCamera(viewer) || undefined,
    investigationId: opts?.investigationId ?? null,
    coaPlanId: opts?.coaPlanId ?? null,
  };
}

export function applyCopView(
  viewer: any,
  state: CopViewState | null | undefined,
  opts?: {
    setSceneMode?: (mode: SceneModeKey) => void;
    fly?: boolean;
    duration?: number;
  }
): boolean {
  if (!state || state.version !== 1) return false;
  const overlays = useOverlaysStore();

  if (state.baseMap) {
    overlays.setBaseMap(state.baseMap);
  }
  if (state.enabled && typeof state.enabled === 'object') {
    for (const [id, on] of Object.entries(state.enabled)) {
      overlays.setEnabled(id, Boolean(on));
    }
  }

  if (state.sceneMode && opts?.setSceneMode) {
    try {
      opts.setSceneMode(state.sceneMode);
    } catch {
      // ignore
    }
  }

  const cam = state.camera;
  if (cam && isViewerAlive(viewer)) {
    try {
      const C = Cesium as any;
      const destination = C.Cartesian3.fromDegrees(cam.lon, cam.lat, cam.height);
      const orientation = {
        heading: cam.heading ?? 0,
        pitch: cam.pitch ?? C.Math.toRadians(-45),
        roll: cam.roll ?? 0,
      };
      if (opts?.fly !== false) {
        viewer.camera.flyTo({
          destination,
          orientation,
          duration: opts?.duration ?? 0.85,
        });
      } else {
        viewer.camera.setView({ destination, orientation });
      }
    } catch {
      return false;
    }
  }
  return true;
}

export function isEmptyMapState(state: CopViewState | null | undefined): boolean {
  if (!state || state.version !== 1) return true;
  return (
    !state.camera &&
    !state.enabled &&
    !state.baseMap &&
    !state.sceneMode &&
    !state.investigationId
  );
}
