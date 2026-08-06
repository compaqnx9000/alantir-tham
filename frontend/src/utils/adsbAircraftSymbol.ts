/**
 * Top-down aircraft silhouette (fuselage + swept wings + tail), nose = north.
 * Fill is near-white so Cesium billboard.color can tint from layer settings.
 */

export type AircraftSymbolKind = 'airborne' | 'ground';

const canvasCache = new Map<AircraftSymbolKind, HTMLCanvasElement>();

export function aircraftSymbolKind(opts: {
  onGround: boolean;
  velocityMs: number | null;
}): AircraftSymbolKind {
  if (opts.onGround) return 'ground';
  const v = opts.velocityMs;
  if (v != null && Number.isFinite(v) && v < 5) return 'ground';
  return 'airborne';
}

export function aircraftOrientationDeg(trueTrack: number | null): number {
  if (trueTrack != null && Number.isFinite(trueTrack) && trueTrack >= 0 && trueTrack < 360) {
    return trueTrack;
  }
  return 0;
}

/** Path in unit square: nose at top, origin-centered at (0.5, 0.5). */
function planePath(ctx: CanvasRenderingContext2D, size: number, s: number) {
  const cx = size / 2;
  const cy = size / 2;
  const x = (u: number) => cx + (u - 0.5) * size * s;
  const y = (v: number) => cy + (v - 0.5) * size * s;

  ctx.beginPath();
  ctx.moveTo(x(0.5), y(0.06));
  ctx.lineTo(x(0.56), y(0.2));
  ctx.lineTo(x(0.58), y(0.32));
  ctx.lineTo(x(0.96), y(0.48));
  ctx.lineTo(x(0.96), y(0.56));
  ctx.lineTo(x(0.6), y(0.5));
  ctx.lineTo(x(0.58), y(0.72));
  ctx.lineTo(x(0.72), y(0.86));
  ctx.lineTo(x(0.72), y(0.94));
  ctx.lineTo(x(0.5), y(0.88));
  ctx.lineTo(x(0.28), y(0.94));
  ctx.lineTo(x(0.28), y(0.86));
  ctx.lineTo(x(0.42), y(0.72));
  ctx.lineTo(x(0.4), y(0.5));
  ctx.lineTo(x(0.04), y(0.56));
  ctx.lineTo(x(0.04), y(0.48));
  ctx.lineTo(x(0.42), y(0.32));
  ctx.lineTo(x(0.44), y(0.2));
  ctx.closePath();
}

function drawAircraft(
  ctx: CanvasRenderingContext2D,
  size: number,
  kind: AircraftSymbolKind
) {
  const scale = kind === 'ground' ? 0.78 : 0.92;
  ctx.clearRect(0, 0, size, size);

  planePath(ctx, size, scale);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0a0a0a';
  ctx.globalAlpha = kind === 'ground' ? 0.85 : 1;
  ctx.lineWidth = kind === 'ground' ? 1.6 : 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
}

export function getAircraftSymbolCanvas(kind: AircraftSymbolKind): HTMLCanvasElement {
  const cached = canvasCache.get(kind);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) drawAircraft(ctx, size, kind);
  canvasCache.set(kind, canvas);
  return canvas;
}
