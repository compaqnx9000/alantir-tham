<template></template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import { useMissionClockStore } from '@/stores/missionClock';
import { isViewerAlive } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();
const mission = useMissionClockStore();

function applyLighting(on: boolean) {
  if (!isViewerAlive(props.viewer)) return;
  const scene = props.viewer.scene;
  const globe = scene.globe;

  // Sun-position lighting draws the day/night terminator on the globe.
  globe.enableLighting = on;

  if (typeof globe.dynamicAtmosphereLighting === 'boolean') {
    globe.dynamicAtmosphereLighting = on;
  }
  if (typeof globe.dynamicAtmosphereLightingFromSun === 'boolean') {
    globe.dynamicAtmosphereLightingFromSun = on;
  }

  // Soften the terminator edge a bit when on.
  if (typeof globe.lightingFadeOutDistance === 'number') {
    globe.lightingFadeOutDistance = on ? 2.0e6 : 1.0e7;
  }
  if (typeof globe.lightingFadeInDistance === 'number') {
    globe.lightingFadeInDistance = on ? 5.0e6 : 2.0e7;
  }
  if (typeof globe.nightFadeOutDistance === 'number') {
    globe.nightFadeOutDistance = on ? 1.0e6 : 1.0e7;
  }
  if (typeof globe.nightFadeInDistance === 'number') {
    globe.nightFadeInDistance = on ? 5.0e6 : 2.0e7;
  }

  if (scene.sun) scene.sun.show = on;
}

function applyClock() {
  if (!isViewerAlive(props.viewer) || !overlays.enabled.daynight) return;
  const clock = props.viewer.clock;
  if (!clock) return;

  if (mission.isScrubbing) {
    clock.currentTime = C.JulianDate.fromDate(new Date(mission.displayMs));
    clock.shouldAnimate = false;
  } else {
    clock.currentTime = C.JulianDate.now();
    clock.shouldAnimate = true;
  }
}

function applyDayNight(on: boolean) {
  applyLighting(on);
  if (on) applyClock();
  else if (isViewerAlive(props.viewer) && props.viewer.clock) {
    // Restore live clock when layer turns off so other features are not stuck.
    props.viewer.clock.currentTime = C.JulianDate.now();
    props.viewer.clock.shouldAnimate = true;
  }
}

function sync(on: boolean) {
  applyDayNight(Boolean(on));
}

watch(
  () => overlays.enabled.daynight,
  (on) => sync(Boolean(on)),
  { immediate: true }
);

watch(
  () => [mission.mode, mission.displayMs] as const,
  () => {
    if (!overlays.enabled.daynight) return;
    applyClock();
  }
);

watch(
  () => props.viewer,
  () => {
    if (overlays.enabled.daynight) sync(true);
  }
);

onMounted(() => {
  if (overlays.enabled.daynight) sync(true);
});

onUnmounted(() => {
  applyDayNight(false);
});
</script>
