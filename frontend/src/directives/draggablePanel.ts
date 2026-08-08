import type { DirectiveBinding, ObjectDirective } from 'vue';

export type DraggablePanelOptions = {
  /** Drag handle selector. Default: `header, [data-drag-handle]` */
  handle?: string;
  /** When true, panel is not draggable. */
  disabled?: boolean;
};

type State = {
  handle: HTMLElement;
  onPointerDown: (e: PointerEvent) => void;
  offsetX: number;
  offsetY: number;
};

const states = new WeakMap<HTMLElement, State>();

function resolveHandle(el: HTMLElement, opts?: DraggablePanelOptions | null) {
  const sel = opts?.handle || 'header, [data-drag-handle]';
  return (el.querySelector(sel) as HTMLElement | null) || el;
}

function applyTranslate(el: HTMLElement, x: number, y: number) {
  // CSS `translate` is independent of `transform` (e.g. translateX(-50%) centering).
  el.style.translate = `${x}px ${y}px`;
}

function cleanup(el: HTMLElement) {
  const state = states.get(el);
  if (!state) return;
  state.handle.removeEventListener('pointerdown', state.onPointerDown);
  state.handle.classList.remove('is-drag-handle');
  states.delete(el);
}

function setup(el: HTMLElement, binding: DirectiveBinding<DraggablePanelOptions | undefined | false>) {
  cleanup(el);

  if (binding.value === false || binding.value?.disabled) {
    el.style.translate = '';
    return;
  }

  const handle = resolveHandle(el, binding.value);
  handle.classList.add('is-drag-handle');

  const state: State = {
    handle,
    offsetX: 0,
    offsetY: 0,
    onPointerDown: () => undefined,
  };

  state.onPointerDown = (e: PointerEvent) => {
    if (e.button != null && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, select, label, [data-no-drag]')) return;

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = state.offsetX;
    const origY = state.offsetY;
    el.classList.add('is-dragging');

    const onMove = (ev: PointerEvent) => {
      state.offsetX = origX + (ev.clientX - startX);
      state.offsetY = origY + (ev.clientY - startY);
      applyTranslate(el, state.offsetX, state.offsetY);
    };

    const onUp = () => {
      el.classList.remove('is-dragging');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  handle.addEventListener('pointerdown', state.onPointerDown);
  states.set(el, state);
}

/** Make a floating panel / popup draggable by its header. */
export const vDraggablePanel: ObjectDirective<
  HTMLElement,
  DraggablePanelOptions | undefined | false
> = {
  mounted(el, binding) {
    setup(el, binding);
  },
  updated(el, binding) {
    const disabled = binding.value === false || binding.value?.disabled;
    const state = states.get(el);
    if (disabled) {
      if (state) setup(el, binding);
      return;
    }
    const nextHandle = resolveHandle(el, binding.value || undefined);
    if (!state || state.handle !== nextHandle) {
      setup(el, binding);
    }
  },
  unmounted(el) {
    cleanup(el);
  },
};
