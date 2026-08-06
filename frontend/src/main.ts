import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { useLocaleStore } from '@/stores/locale';
import { vDraggablePanel } from '@/directives/draggablePanel';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import './styles/gotham.css';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);
app.directive('draggable-panel', vDraggablePanel);

const localeStore = useLocaleStore(pinia);
localeStore.setLocale(localeStore.locale);

app.mount('#app');
