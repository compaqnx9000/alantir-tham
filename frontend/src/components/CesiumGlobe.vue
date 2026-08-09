<template>
  <div ref="container" class="cesium-viewer"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import * as Cesium from 'cesium';

const container = ref<HTMLDivElement>();
let viewer: any = null;

const emit = defineEmits<{ (e: 'ready', viewer: any): void }>();

/** Default BLACKOUT: Carto Dark Matter (with labels). */
function createCartoDarkAllProvider() {
  const C = Cesium as any;
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
    subdomains: 'abcd',
    maximumLevel: 20,
    credit: '© CARTO © OpenStreetMap contributors',
  });
}

onMounted(() => {
  const C = Cesium as any;
  const token = import.meta.env.VITE_CESIUM_ION_TOKEN;
  if (token) {
    C.Ion.defaultAccessToken = token;
  }

  const baseLayer = new C.ImageryLayer(createCartoDarkAllProvider());

  viewer = new C.Viewer(container.value!, {
    shouldAnimate: true,
    sceneMode: C.SceneMode.SCENE3D,
    mapMode2D: C.MapMode2D.INFINITE_SCROLL,
    baseLayerPicker: false,
    geocoder: false,
    // Home / scene mode live in GlobeView left chip bar.
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    animation: false,
    timeline: false,
    fullscreenButton: false,
    baseLayer,
    infoBox: false,
    selectionIndicator: false,
    // Needed so brief / print can read the COP canvas via toDataURL.
    contextOptions: {
      webgl: {
        preserveDrawingBuffer: true,
      },
    },
  });

  viewer.scene.backgroundColor = C.Color.BLACK;
  viewer.scene.globe.baseColor = C.Color.BLACK;
  viewer.scene.globe.showGroundAtmosphere = false;
  viewer.scene.globe.enableLighting = false;
  viewer.scene.fog.enabled = false;
  if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false;
  if (viewer.scene.sun) viewer.scene.sun.show = false;
  if (viewer.scene.moon) viewer.scene.moon.show = false;
  viewer.scene.skyBox = undefined;

  // Antialiasing: MSAA (WebGL2) + FXAA post-process
  if (typeof viewer.scene.msaaSamples === 'number') {
    viewer.scene.msaaSamples = 2;
  }
  if (viewer.scene.postProcessStages?.fxaa) {
    viewer.scene.postProcessStages.fxaa.enabled = true;
  }

  // Default home: China facing camera, full Earth in frame (~20,000 km)
  viewer.camera.setView({ destination: chinaHomeDestination(C) });

  emit('ready', viewer);
});

function chinaHomeDestination(C: any) {
  return C.Cartesian3.fromDegrees(105, 35, 2.0e7);
}

onUnmounted(() => {
  if (viewer && !viewer.isDestroyed?.()) {
    try {
      viewer.destroy();
    } catch {
      // ignore
    }
  }
  viewer = null;
});

function getViewer() {
  return viewer;
}

function flyHome() {
  if (!viewer || viewer.isDestroyed?.()) return;
  const C = Cesium as any;
  viewer.camera.flyTo({ destination: chinaHomeDestination(C), duration: 1.2 });
}

function cycleSceneMode() {
  if (!viewer || viewer.isDestroyed?.()) return;
  const C = Cesium as any;
  const mode = viewer.scene.mode;
  if (mode === C.SceneMode.SCENE3D) viewer.scene.morphToColumbusView(0.7);
  else if (mode === C.SceneMode.COLUMBUS_VIEW) viewer.scene.morphTo2D(0.7);
  else viewer.scene.morphTo3D(0.7);
}

function setSceneMode(key: '3d' | '2d' | 'cv') {
  if (!viewer || viewer.isDestroyed?.()) return;
  const C = Cesium as any;
  const mode = viewer.scene.mode;
  if (key === '3d' && mode !== C.SceneMode.SCENE3D) viewer.scene.morphTo3D(0.7);
  else if (key === '2d' && mode !== C.SceneMode.SCENE2D) viewer.scene.morphTo2D(0.7);
  else if (key === 'cv' && mode !== C.SceneMode.COLUMBUS_VIEW) {
    viewer.scene.morphToColumbusView(0.7);
  }
}

defineExpose({ getViewer, flyHome, cycleSceneMode, setSceneMode });
</script>

<style scoped>
.cesium-viewer {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}
</style>
