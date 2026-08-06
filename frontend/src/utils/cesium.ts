/** Cesium Viewer helpers — safe during route transitions / destroy races. */

export function isViewerAlive(viewer: any): boolean {
  return Boolean(viewer && typeof viewer.isDestroyed === 'function' && !viewer.isDestroyed() && viewer.entities);
}

export function removeEntity(viewer: any, entity: any) {
  if (!entity || !isViewerAlive(viewer)) return;
  try {
    viewer.entities.remove(entity);
  } catch {
    // Viewer already torn down during navigation.
  }
}
