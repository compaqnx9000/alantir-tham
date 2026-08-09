import { isViewerAlive } from '@/utils/cesium';

export type GlobeShotOpts = {
  /** Max output width (keeps aspect). Default 1280. */
  maxWidth?: number;
  /** JPEG quality 0–1. Default 0.82. */
  quality?: number;
  mime?: 'image/jpeg' | 'image/png';
};

/**
 * Capture the live Cesium canvas as a data URL (JPEG by default).
 * Returns null when no viewer / WebGL read fails.
 */
export function captureGlobeScreenshot(
  viewer: any,
  opts?: GlobeShotOpts
): Promise<string | null> {
  if (!isViewerAlive(viewer)) return Promise.resolve(null);

  const maxWidth = opts?.maxWidth ?? 1280;
  const quality = opts?.quality ?? 0.82;
  const mime = opts?.mime ?? 'image/jpeg';

  return new Promise((resolve) => {
    let settled = false;
    const finish = (url: string | null) => {
      if (settled) return;
      settled = true;
      try {
        remove?.();
      } catch {
        /* ignore */
      }
      resolve(url);
    };

    let remove: (() => void) | undefined;
    try {
      const onPost = () => {
        try {
          const src = viewer.scene.canvas as HTMLCanvasElement;
          if (!src?.width || !src.height) {
            finish(null);
            return;
          }
          let out: HTMLCanvasElement = src;
          if (src.width > maxWidth) {
            const scale = maxWidth / src.width;
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(src.width * scale));
            c.height = Math.max(1, Math.round(src.height * scale));
            const ctx = c.getContext('2d');
            if (!ctx) {
              finish(null);
              return;
            }
            ctx.drawImage(src, 0, 0, c.width, c.height);
            out = c;
          }
          finish(
            mime === 'image/png'
              ? out.toDataURL('image/png')
              : out.toDataURL('image/jpeg', quality)
          );
        } catch {
          finish(null);
        }
      };

      const maybeRemover = viewer.scene.postRender.addEventListener(onPost);
      remove =
        typeof maybeRemover === 'function'
          ? maybeRemover
          : () => {
              try {
                viewer.scene.postRender.removeEventListener(onPost);
              } catch {
                /* ignore */
              }
            };
      try {
        viewer.scene.requestRender?.();
      } catch {
        /* ignore */
      }
      viewer.render();
      // Failsafe if postRender never fires (paused / destroyed).
      window.setTimeout(() => finish(null), 1200);
    } catch {
      finish(null);
    }
  });
}
