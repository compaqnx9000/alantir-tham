/**
 * Maritime port marker: simplified anchor (COP convention).
 * Fill is near-white so Cesium billboard.color can tint by harbor size / layer color.
 */

import type { PortHarborSizeKey } from '@/stores/overlays';

const canvasCache = new Map<string, HTMLCanvasElement>();

function drawAnchor(ctx: CanvasRenderingContext2D, size: number) {
  const cx = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Ring
  ctx.beginPath();
  ctx.arc(cx, size * 0.22, size * 0.1, 0, Math.PI * 2);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = size * 0.055;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, size * 0.22, size * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.stroke();

  // Shank
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.32);
  ctx.lineTo(cx, size * 0.72);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = size * 0.09;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.32);
  ctx.lineTo(cx, size * 0.72);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = size * 0.055;
  ctx.stroke();

  // Stock (crossbar)
  ctx.beginPath();
  ctx.moveTo(size * 0.28, size * 0.4);
  ctx.lineTo(size * 0.72, size * 0.4);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = size * 0.08;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(size * 0.28, size * 0.4);
  ctx.lineTo(size * 0.72, size * 0.4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = size * 0.045;
  ctx.stroke();

  // Arms / flukes
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.7);
  ctx.quadraticCurveTo(size * 0.18, size * 0.62, size * 0.16, size * 0.82);
  ctx.lineTo(size * 0.28, size * 0.78);
  ctx.quadraticCurveTo(size * 0.32, size * 0.7, cx, size * 0.74);
  ctx.quadraticCurveTo(size * 0.68, size * 0.7, size * 0.72, size * 0.78);
  ctx.lineTo(size * 0.84, size * 0.82);
  ctx.quadraticCurveTo(size * 0.82, size * 0.62, cx, size * 0.7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = size * 0.04;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
}

export function getPortSymbolCanvas(): HTMLCanvasElement {
  const key = 'anchor';
  const cached = canvasCache.get(key);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) drawAnchor(ctx, size);
  canvasCache.set(key, canvas);
  return canvas;
}

/** Harbor size → relative scale (Large louder, Very Small quieter). */
export function portSizeScale(sizeKey: PortHarborSizeKey | null): number {
  switch (sizeKey) {
    case 'L':
      return 1.28;
    case 'M':
      return 1.05;
    case 'S':
      return 0.88;
    case 'V':
      return 0.72;
    default:
      return 0.9;
  }
}

export function portSymbolDims(
  pixelSize: number,
  sizeKey: PortHarborSizeKey | null
): { w: number; h: number } {
  const base = Math.max(10, Math.min(28, (Number(pixelSize) || 9) * 2.1));
  const s = base * portSizeScale(sizeKey);
  return { w: s, h: s };
}
