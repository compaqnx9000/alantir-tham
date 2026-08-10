/**
 * Resolve a static asset path under Vite `base`
 * (local `/`, cloud `/alantir/`).
 */
export function publicUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleaned = String(path || '').replace(/^\//, '');
  if (!cleaned) return base;
  return `${base}${cleaned}`;
}
