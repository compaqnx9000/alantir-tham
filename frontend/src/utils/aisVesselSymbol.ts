/**
 * IMO SN.1/Circ.243 style AIS target symbols:
 * isosceles acute triangle, oriented by heading (else COG).
 */

export type AisSymbolKind = 'activated' | 'sleeping';

const canvasCache = new Map<AisSymbolKind, HTMLCanvasElement>();

/** True when target should use the smaller "sleeping" AIS symbol. */
export function isSleepingTarget(opts: {
  sog: number | null;
  navStatus: number | null;
  heading: number | null;
  cog: number | null;
}): boolean {
  const status = opts.navStatus;
  if (status === 1 || status === 5 || status === 6) return true; // anchor / moored / aground
  const sog = opts.sog;
  if (sog != null && Number.isFinite(sog) && sog < 0.5) return true;
  const hasOrient =
    (opts.heading != null && opts.heading < 360) ||
    (opts.cog != null && opts.cog < 360);
  return !hasOrient && (sog == null || sog < 0.5);
}

/**
 * Orientation degrees clockwise from north.
 * Prefer true heading; fall back to COG; else 0 (point to top of display).
 */
export function orientationDeg(heading: number | null, cog: number | null): number {
  if (heading != null && Number.isFinite(heading) && heading >= 0 && heading < 360) {
    return heading;
  }
  if (cog != null && Number.isFinite(cog) && cog >= 0 && cog < 360) {
    return cog;
  }
  return 0;
}

function drawTriangle(
  ctx: CanvasRenderingContext2D,
  size: number,
  kind: AisSymbolKind
) {
  const cx = size / 2;
  const cy = size / 2;
  const scale = kind === 'sleeping' ? 0.62 : 0.88;
  const h = size * scale;
  const halfBase = size * (kind === 'sleeping' ? 0.2 : 0.26);
  // Reported position at centre / half-height of the triangle.
  const apexY = cy - h / 2;
  const baseY = cy + h / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.moveTo(cx, apexY);
  ctx.lineTo(cx + halfBase, baseY);
  ctx.lineTo(cx - halfBase, baseY);
  ctx.closePath();

  // Near-white fill so Cesium billboard.color can tint from layer settings.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0a0a0a';
  ctx.globalAlpha = kind === 'sleeping' ? 0.82 : 1;
  ctx.lineWidth = kind === 'sleeping' ? 1.6 : 2.1;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();

  // Short heading tick from apex (within symbol bounds).
  if (kind === 'activated') {
    ctx.beginPath();
    ctx.moveTo(cx, apexY);
    ctx.lineTo(cx, apexY - size * 0.08);
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

export function getAisSymbolCanvas(kind: AisSymbolKind): HTMLCanvasElement {
  const cached = canvasCache.get(kind);
  if (cached) return cached;

  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) drawTriangle(ctx, size, kind);
  canvasCache.set(kind, canvas);
  return canvas;
}
