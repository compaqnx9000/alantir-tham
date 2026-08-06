import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { OntologyObject } from '@/api/objects';

export interface SelectionBBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** Ephemeral map multi-select (box pick) — distinct from single ObjectPanel focus. */
export const useSelectionSetStore = defineStore('selectionSet', () => {
  const items = ref<OntologyObject[]>([]);
  const bbox = ref<SelectionBBox | null>(null);
  /** Legacy SelectionSetPanel; box-select now prefers Object Explorer. */
  const open = ref(false);
  const boxMode = ref(false);
  /** Bumped on every setFromSearch so GlobeView can open explorer. */
  const revision = ref(0);

  const count = computed(() => items.value.length);
  const ids = computed(() => new Set(items.value.map((i) => i.id)));

  function setFromSearch(rows: OntologyObject[], box?: SelectionBBox | null) {
    items.value = rows;
    bbox.value = box || null;
    open.value = false;
    revision.value += 1;
  }

  function remove(id: string) {
    items.value = items.value.filter((i) => i.id !== id);
  }

  function clear() {
    items.value = [];
    bbox.value = null;
  }

  function close() {
    open.value = false;
  }

  return {
    items,
    bbox,
    open,
    boxMode,
    revision,
    count,
    ids,
    setFromSearch,
    remove,
    clear,
    close,
  };
});
