<template></template>

<script setup lang="ts">
import { watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import { isViewerAlive } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

/** Carto Dark Matter (with labels), e.g. .../dark_all/{z}/{x}/{y}@2x.png */
function createCartoDarkAllProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
    subdomains: 'abcd',
    maximumLevel: 20,
    credit: '© CARTO © OpenStreetMap contributors',
  });
}

/** Carto Dark Matter (no labels), e.g. .../dark_nolabels/{z}/{x}/{y}@2x.png */
function createCartoDarkNoLabelsProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png',
    subdomains: 'abcd',
    maximumLevel: 20,
    credit: '© CARTO © OpenStreetMap contributors',
  });
}

/** Carto Positron (light, with labels), e.g. .../light_all/{z}/{x}/{y}@2x.png */
function createCartoLightAllProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
    subdomains: 'abcd',
    maximumLevel: 20,
    credit: '© CARTO © OpenStreetMap contributors',
  });
}

/** Carto Positron (light, no labels), e.g. .../light_nolabels/{z}/{x}/{y}@2x.png */
function createCartoLightNoLabelsProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}@2x.png',
    subdomains: 'abcd',
    maximumLevel: 20,
    credit: '© CARTO © OpenStreetMap contributors',
  });
}

/** Esri Canvas World Light Gray Base — tile/{z}/{y}/{x} */
function createEsriLightGrayBaseProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    maximumLevel: 16,
    credit: '© Esri',
  });
}

/** Esri World Imagery — tile/{z}/{y}/{x} */
function createEsriWorldImageryProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maximumLevel: 19,
    credit: '© Esri',
  });
}

/** OpenTopoMap — e.g. .../{z}/{x}/{y}.png */
function createOpenTopoMapProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    subdomains: 'abc',
    maximumLevel: 17,
    credit: '© OpenTopoMap © OpenStreetMap contributors',
  });
}

/** Esri National Geographic World Map — tile/{z}/{y}/{x} */
function createEsriNatGeoWorldMapProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
    maximumLevel: 16,
    credit: '© Esri © National Geographic',
  });
}

/** Esri World Topo Map — tile/{z}/{y}/{x} */
function createEsriWorldTopoMapProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    maximumLevel: 19,
    credit: '© Esri',
  });
}

/** Carto Voyager — e.g. .../rastertiles/voyager/{z}/{x}/{y}@2x.png */
function createCartoVoyagerProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
    subdomains: 'abcd',
    maximumLevel: 20,
    credit: '© CARTO © OpenStreetMap contributors',
  });
}

/** Carto Voyager (no labels) — e.g. .../rastertiles/voyager_nolabels/{z}/{x}/{y}@2x.png */
function createCartoVoyagerNoLabelsProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}@2x.png',
    subdomains: 'abcd',
    maximumLevel: 20,
    credit: '© CARTO © OpenStreetMap contributors',
  });
}

/** Esri World Ocean Base — tile/{z}/{y}/{x} */
function createEsriWorldOceanBaseProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
    maximumLevel: 16,
    credit: '© Esri',
  });
}

/** OSM Humanitarian (HOT) — e.g. .../hot/{z}/{x}/{y}.png */
function createOsmHotProvider() {
  return new C.UrlTemplateImageryProvider({
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    subdomains: 'abc',
    maximumLevel: 19,
    credit: '© OpenStreetMap contributors © HOT',
  });
}

function providerForBaseMap(id: string) {
  if (id === 'STEALTH') return createCartoDarkNoLabelsProvider();
  if (id === 'GHOST') return createCartoLightAllProvider();
  if (id === 'BONE') return createCartoLightNoLabelsProvider();
  if (id === 'GRANITE') return createEsriLightGrayBaseProvider();
  if (id === 'RECON') return createEsriWorldImageryProvider();
  if (id === 'CONTOUR') return createOpenTopoMapProvider();
  if (id === 'ATLAS') return createEsriNatGeoWorldMapProvider();
  if (id === 'TOPO') return createEsriWorldTopoMapProvider();
  if (id === 'TRAVERSE') return createCartoVoyagerProvider();
  if (id === 'OVERLAND') return createCartoVoyagerNoLabelsProvider();
  if (id === 'MARITIME') return createEsriWorldOceanBaseProvider();
  if (id === 'FIELDWORK') return createOsmHotProvider();
  // BLACKOUT and other styles currently use Carto dark_all.
  return createCartoDarkAllProvider();
}

function applyBaseMap(id: string) {
  if (!isViewerAlive(props.viewer)) return;
  const layers = props.viewer.imageryLayers;
  const provider = providerForBaseMap(id);
  // Replace base imagery layer (index 0).
  while (layers.length > 0) {
    layers.remove(layers.get(0), true);
  }
  layers.addImageryProvider(provider, 0);
}

watch(
  () => overlays.baseMap,
  (id) => {
    applyBaseMap(id);
  }
);

watch(
  () => props.viewer,
  () => {
    if (overlays.baseMap) applyBaseMap(overlays.baseMap);
  },
  { immediate: true }
);
</script>
