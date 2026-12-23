import type { MinimapSnapshot } from '../types';

/**
 * Marks for what moves and what opens, shared by the minimap, the large map and its legend. `u` is canvas
 * pixels per HUD pixel, so every mark is the same size on screen whatever map it lies on.
 */

export type GateMark = MinimapSnapshot['gates'][number];

const GATE_FONT = "'DIN Condensed', 'Bahnschrift Condensed', 'Bahnschrift', 'Oswald', 'Roboto Condensed', 'Arial Narrow', sans-serif";

/** Reach of a gate mark from its middle, in HUD pixels */
export const gateRadius = (g: Pick<GateMark, 'role' | 'open'>): number => (g.role !== 'idle' ? 13 : g.open ? 8.5 : 6.5);

/** Those in use go on top */
export const gatesInOrder = (gates: GateMark[]): GateMark[] => [...gates].sort((a, b) => Number(a.role !== 'idle') - Number(b.role !== 'idle'));

/**
 * Breaches by what they do, told apart by shape as well as brightness: a filled disc with a swelling ring
 * lets aliens in now, a blinking thick ring is where the next wave comes, a thin ring rests, and a small
 * barred one is still sealed.
 */
export function drawGateMark(ctx: CanvasRenderingContext2D, g: Pick<GateMark, 'role' | 'open' | 'number'>, x: number, y: number, u: number, t: number): void {
  const r = gateRadius(g) * u;
  const disc = (radius: number, fill: string | null, stroke: string | null, width = 2) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width * u;
      ctx.stroke();
    }
  };
  if (g.role === 'active') {
    const k = (t * 0.8) % 1;
    disc(r + k * 10 * u, null, `rgba(213, 140, 255, ${0.75 * (1 - k)})`, 2.5);
    disc(r, '#c56bff', '#1a0a24', 1.5);
  } else if (g.role === 'next') {
    disc(r, 'rgba(18, 8, 26, 0.9)', `rgba(213, 140, 255, ${0.65 + 0.35 * Math.sin(t * 5)})`, 3.5);
  } else if (g.open) {
    disc(r, 'rgba(18, 8, 26, 0.6)', 'rgba(197, 107, 255, 0.75)', 1.8);
  } else {
    disc(r, 'rgba(12, 16, 20, 0.8)', 'rgba(170, 186, 198, 0.8)', 1.5);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y);
    ctx.lineTo(x + r * 0.62, y);
    ctx.stroke();
  }
  if (g.role === 'idle') return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${20 * u}px ${GATE_FONT}`;
  ctx.fillStyle = g.role === 'active' ? '#16081f' : '#f0dcff';
  ctx.fillText(String(g.number), x, y + 1.5 * u);
  ctx.textBaseline = 'alphabetic';
}

export function drawAlienMark(ctx: CanvasRenderingContext2D, x: number, y: number, boss: boolean, u: number): void {
  ctx.beginPath();
  ctx.arc(x, y, (boss ? 7 : 3.4) * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ff2b3f';
  ctx.fill();
}

/** Yellow arrow along Patch's facing; `angle` is on the canvas, 0 = right, clockwise */
export function drawPatchMark(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, u: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(u, u);
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, 6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, -6);
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#1a1204';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function drawCoreMark(ctx: CanvasRenderingContext2D, x: number, y: number, u: number): void {
  ctx.strokeStyle = '#4effce';
  ctx.lineWidth = 2 * u;
  for (const r of [8, 3]) {
    ctx.beginPath();
    ctx.arc(x, y, r * u, 0, Math.PI * 2);
    ctx.stroke();
  }
}
