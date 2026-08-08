import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { useLocaleStore } from '@/stores/locale';
import { useAuthStore } from '@/stores/auth';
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

const auth = useAuthStore(pinia);
void auth.restore().finally(() => {
  app.mount('#app');
});
