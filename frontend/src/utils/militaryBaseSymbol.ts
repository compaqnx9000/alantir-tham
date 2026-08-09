/**
 * Simplified installation symbology for military bases (APP-6 / MIL-STD-2525 inspired).
 * Frames differentiate facility class; fill is near-white so Cesium can tint from layer color.
 */

export type MilitaryBaseSymbolKind =
  | 'land'
  | 'air'
  | 'naval'
  | 'nuclear'
  | 'sensor'
  | 'storage';

const canvasCache = new Map<MilitaryBaseSymbolKind, HTMLCanvasElement>();

function norm(s?: string | null): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ');
}

/** Map OSM / seed tags → symbol class. */
export function militaryBaseSymbolKind(opts: {
  facilityType?: string | null;
  branch?: string | null;
}): MilitaryBaseSymbolKind {
  const blob = `${norm(opts.facilityType)} ${norm(opts.branch)}`;

  if (
    /nuclear|nuke|radiat|explosion site/.test(blob)
  ) {
    return 'nuclear';
  }
  if (
    /naval|navy|usn|coast guard|harbour|harbor|port naval|dockyard/.test(blob)
  ) {
    return 'naval';
  }
  if (
    /airfield|air force|airforce|air base|airbase|airport|runway|aviation|air national|launchpad|heliport|usaf/.test(
      blob
    )
  ) {
    return 'air';
  }
  if (/radar|observation|sensor|sigint|ew |early warn/.test(blob)) {
    return 'sensor';
  }
  if (
    /ammunition|ammo|depot|armory|arsenal|magazine|ordnance|storage|warehouse/.test(
      blob
    )
  ) {
    return 'storage';
  }
  return 'land';
}

function strokeFill(ctx: CanvasRenderingContext2D, lineWidth: number) {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fill();
  ctx.stroke();
}

/** APP-6 style land installation: square frame. */
function drawLand(ctx: CanvasRenderingContext2D, size: number) {
  const pad = size * 0.16;
  ctx.beginPath();
  ctx.rect(pad, pad, size - pad * 2, size - pad * 2);
  strokeFill(ctx, 2.2);
  // Building chevron
  const cx = size / 2;
  const top = size * 0.34;
  const mid = size * 0.52;
  const bot = size * 0.7;
  const half = size * 0.16;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + half, mid);
  ctx.lineTo(cx + half * 0.55, mid);
  ctx.lineTo(cx + half * 0.55, bot);
  ctx.lineTo(cx - half * 0.55, bot);
  ctx.lineTo(cx - half * 0.55, mid);
  ctx.lineTo(cx - half, mid);
  ctx.closePath();
  ctx.fillStyle = '#0a0a0a';
  ctx.fill();
}

/** Air installation: square + wing mark. */
function drawAir(ctx: CanvasRenderingContext2D, size: number) {
  const pad = size * 0.16;
  ctx.beginPath();
  ctx.rect(pad, pad, size - pad * 2, size - pad * 2);
  strokeFill(ctx, 2.2);
  const cx = size / 2;
  const cy = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.2);
  ctx.lineTo(cx + size * 0.04, cy - size * 0.02);
  ctx.lineTo(cx + size * 0.28, cy + size * 0.02);
  ctx.lineTo(cx + size * 0.28, cy + size * 0.08);
  ctx.lineTo(cx + size * 0.05, cy + size * 0.04);
  ctx.lineTo(cx + size * 0.04, cy + size * 0.18);
  ctx.lineTo(cx + size * 0.12, cy + size * 0.24);
  ctx.lineTo(cx, cy + size * 0.2);
  ctx.lineTo(cx - size * 0.12, cy + size * 0.24);
  ctx.lineTo(cx - size * 0.04, cy + size * 0.18);
  ctx.lineTo(cx - size * 0.05, cy + size * 0.04);
  ctx.lineTo(cx - size * 0.28, cy + size * 0.08);
  ctx.lineTo(cx - size * 0.28, cy + size * 0.02);
  ctx.lineTo(cx - size * 0.04, cy - size * 0.02);
  ctx.closePath();
  ctx.fillStyle = '#0a0a0a';
  ctx.fill();
}

/** Naval: home-plate / sea-surface frame. */
function drawNaval(ctx: CanvasRenderingContext2D, size: number) {
  const pad = size * 0.16;
  const top = pad;
  const midY = size * 0.62;
  const tipY = size - pad;
  const left = pad;
  const right = size - pad;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(right, top);
  ctx.lineTo(right, midY);
  ctx.lineTo(size / 2, tipY);
  ctx.lineTo(left, midY);
  ctx.closePath();
  strokeFill(ctx, 2.2);
  // Anchor stem + ring
  const cx = size / 2;
  ctx.beginPath();
  ctx.arc(cx, size * 0.34, size * 0.07, 0, Math.PI * 2);
  ctx.moveTo(cx, size * 0.41);
  ctx.lineTo(cx, size * 0.58);
  ctx.moveTo(cx - size * 0.12, size * 0.52);
  ctx.lineTo(cx, size * 0.58);
  ctx.lineTo(cx + size * 0.12, size * 0.52);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

/** Nuclear / radiological site: hexagon + simplified trefoil. */
function drawNuclear(ctx: CanvasRenderingContext2D, size: number) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.36;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  strokeFill(ctx, 2.1);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    ctx.beginPath();
    ctx.ellipse(
      cx + Math.cos(a) * size * 0.12,
      cy + Math.sin(a) * size * 0.12,
      size * 0.07,
      size * 0.11,
      a,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = '#0a0a0a';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.04, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

/** Sensor / radar: diamond + arcs. */
function drawSensor(ctx: CanvasRenderingContext2D, size: number) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  strokeFill(ctx, 2.1);
  ctx.beginPath();
  ctx.arc(cx, cy + size * 0.06, size * 0.14, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.moveTo(cx + size * 0.02, cy - size * 0.02);
  ctx.arc(cx, cy + size * 0.06, size * 0.22, -Math.PI * 0.8, -Math.PI * 0.2);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 1.7;
  ctx.stroke();
}

/** Ammunition / depot: square + stacked bars. */
function drawStorage(ctx: CanvasRenderingContext2D, size: number) {
  const pad = size * 0.16;
  ctx.beginPath();
  ctx.rect(pad, pad, size - pad * 2, size - pad * 2);
  strokeFill(ctx, 2.2);
  const left = size * 0.3;
  const right = size * 0.7;
  for (const y of [size * 0.38, size * 0.5, size * 0.62]) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawKind(ctx: CanvasRenderingContext2D, size: number, kind: MilitaryBaseSymbolKind) {
  ctx.clearRect(0, 0, size, size);
  switch (kind) {
    case 'air':
      drawAir(ctx, size);
      break;
    case 'naval':
      drawNaval(ctx, size);
      break;
    case 'nuclear':
      drawNuclear(ctx, size);
      break;
    case 'sensor':
      drawSensor(ctx, size);
      break;
    case 'storage':
      drawStorage(ctx, size);
      break;
    default:
      drawLand(ctx, size);
  }
}

export function getMilitaryBaseSymbolCanvas(kind: MilitaryBaseSymbolKind): HTMLCanvasElement {
  const cached = canvasCache.get(kind);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) drawKind(ctx, size, kind);
  canvasCache.set(kind, canvas);
  return canvas;
}

/** Screen size from layer pixelSize control. */
export function militaryBaseSymbolDims(pixelSize: number): { w: number; h: number } {
  const s = Math.max(10, Math.min(28, (Number(pixelSize) || 7) * 2.2));
  return { w: s, h: s };
}
