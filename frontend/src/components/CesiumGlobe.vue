<template>
  <div ref="container" class="cesium-viewer"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import * as Cesium from 'cesium';

const container = ref<HTMLDivElement>();
let viewer: any = null;

const emit = defineEmits<{ (e: 'ready', viewer: any): void }>();

onMounted(() => {
  const token = import.meta.env.VITE_CESIUM_ION_TOKEN;
  if (token) {
    (Cesium as any).Ion.defaultAccessToken = token;
  }

  // Use Cesium Ion world imagery when token is provided; otherwise fall back to built-in Natural Earth II
  const imageryProvider = token
    ? (Cesium as any).createWorldImagery()
    : new (Cesium as any).TileMapServiceImageryProvider({
        url: (Cesium as any).buildModuleUrl('Assets/Textures/NaturalEarthII'),
      });

  viewer = new (Cesium as any).Viewer(container.value!, {
    shouldAnimate: true,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: true,
    sceneModePicker: false,
    navigationHelpButton: false,
    animation: false,
    timeline: false,
    imageryProvider,
  });

  // 默认视角：中国上空
  viewer.camera.flyTo({
    destination: (Cesium as any).Cartesian3.fromDegrees(116.397, 39.916, 2000000),
  });

  emit('ready', viewer);
});

onUnmounted(() => {
  if (viewer) {
    viewer.destroy();
    viewer = null;
  }
});

function getViewer() {
  return viewer;
}

defineExpose({ getViewer });
</script>

<style scoped>
.cesium-viewer {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
