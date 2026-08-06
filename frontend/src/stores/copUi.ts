import { defineStore } from 'pinia';
import { useIotStore } from '@/stores/iot';
import { useTrackStore } from '@/stores/tracks';
import { useAlertsStore } from '@/stores/alerts';
import { useAreasStore } from '@/stores/areas';
import { useAiStore } from '@/stores/ai';
import { useTasksUiStore } from '@/stores/tasksUi';

export type CopDrawer = 'iot' | 'tracks' | 'alerts' | 'areas' | 'ai' | 'tasks';

/** Coordinates exclusive COP drawers so only one right-side tool is open. */
export const useCopUiStore = defineStore('copUi', () => {
  function closeDrawers(except?: CopDrawer) {
    const iot = useIotStore();
    const tracks = useTrackStore();
    const alerts = useAlertsStore();
    const areas = useAreasStore();
    const ai = useAiStore();
    const tasks = useTasksUiStore();
    if (except !== 'iot') iot.closePanel();
    if (except !== 'tracks') tracks.closePanel();
    if (except !== 'alerts') alerts.closePanel();
    if (except !== 'areas') areas.closePanel();
    if (except !== 'ai') ai.closePanel();
    if (except !== 'tasks') tasks.closePanel();
  }

  function open(id: CopDrawer) {
    closeDrawers(id);
    if (id === 'iot') useIotStore().openPanel();
    else if (id === 'tracks') useTrackStore().openPanel();
    else if (id === 'alerts') useAlertsStore().openPanel();
    else if (id === 'areas') useAreasStore().openPanel();
    else if (id === 'ai') useAiStore().openPanel();
    else if (id === 'tasks') useTasksUiStore().openPanel();
  }

  return { closeDrawers, open };
});
