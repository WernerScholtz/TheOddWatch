import type { MissionMark } from '../game/missions/types';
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

/** `t`: the time, for the ring that closes in on one of the last few of a wave */
export function drawAlienMark(ctx: CanvasRenderingContext2D, x: number, y: number, boss: boolean, u: number, t: number | null = null): void {
  if (t !== null) {
    const k = (t * 0.9) % 1;
    ctx.beginPath();
    ctx.arc(x, y, (boss ? 9 : 6) * u + (1 - k) * 10 * u, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 132, 142, ${0.35 + 0.6 * k})`;
    ctx.lineWidth = 2 * u;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, (boss ? 7 : 3.4) * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ff2b3f';
  ctx.fill();
}

/** Work order of a big repair: a sheet of paper on a board, the only thing on a map with two corners to read */
export function drawJobMark(ctx: CanvasRenderingContext2D, x: number, y: number, u: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.beginPath();
  ctx.rect(-5.5, -7, 11, 14);
  ctx.fillStyle = '#e9dfc0';
  ctx.strokeStyle = '#1f1a10';
  ctx.lineWidth = 1.6;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c0811c';
  ctx.fillRect(-4.7, -6.2, 9.4, 3.2);
  ctx.fillStyle = '#5a5344';
  for (const [y0, w] of [[-0.8, 7], [1.7, 7], [4.2, 4]] as const) ctx.fillRect(-3.5, y0, w, 1.2);
  ctx.restore();
}

/** A camera nobody ordered: a grey box with one round eye */
export function drawReelMark(ctx: CanvasRenderingContext2D, x: number, y: number, u: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.beginPath();
  ctx.roundRect(-8, -5.5, 11.5, 11, 2);
  ctx.moveTo(4, -1.8);
  ctx.lineTo(8.5, -4.8);
  ctx.lineTo(8.5, 4.8);
  ctx.lineTo(4, 1.8);
  ctx.closePath();
  ctx.fillStyle = '#c3c8cc';
  ctx.strokeStyle = '#14181b';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-2.2, 0, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#4b3f78';
  ctx.fill();
  ctx.restore();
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

/** Those that have to be dealt with now go on top */
export const missionInOrder = (marks: MissionMark[]): MissionMark[] => [...marks].sort((a, b) => Number(a.wanted) - Number(b.wanted));

/**
 * What a mission has on the map, told apart by shape: a nest is a flower of five petals (hollow while it sleeps), a
 * spore stalk a ball on a stem, a lash a hook, Auntie a skirt with a bonnet, something to do a diamond with a ring that fills, the bucket two rings
 * like the core it stands in for, a door a bar.
 */
export function drawMissionMark(ctx: CanvasRenderingContext2D, m: Pick<MissionMark, 'kind' | 'wanted' | 'asleep' | 'progress'>, x: number, y: number, u: number, t: number): void {
  if (m.kind === 'bucket' || m.kind === 'heart') return drawCoreMark(ctx, x, y, u);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  if (m.kind === 'nest') {
    const pulse = m.wanted && !m.asleep ? 1 + 0.12 * Math.sin(t * 5) : 1;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = m.asleep ? 'rgba(26, 14, 6, 0.9)' : '#ff9a3c';
    ctx.strokeStyle = m.asleep ? '#ffb45a' : '#1f1005';
    ctx.lineWidth = m.asleep ? 1.8 : 1.4;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 5.4, Math.sin(a) * 5.4, 5, 3.2, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = m.asleep ? '#ffb45a' : '#fff1d2';
    ctx.fill();
  } else if (m.kind === 'stalk' || m.kind === 'lash') {
    ctx.strokeStyle = '#ff7a5a';
    ctx.fillStyle = m.asleep ? 'rgba(26, 14, 6, 0.9)' : '#ff7a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (m.kind === 'stalk') {
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -3, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.arc(0, -1, 4.4, Math.PI * 0.9, Math.PI * 2.1);
      ctx.moveTo(-4.2, 0);
      ctx.lineTo(-4.2, 6);
      ctx.stroke();
    }
  } else if (m.kind === 'auntie') {
    // A skirt and a bonnet
    const swing = 0.08 * Math.sin(t * 6);
    ctx.rotate(swing);
    ctx.fillStyle = '#ff8a6a';
    ctx.strokeStyle = '#2a0c06';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-1.8, -2);
    ctx.lineTo(1.8, -2);
    ctx.quadraticCurveTo(3, 4, 7, 8);
    ctx.lineTo(-7, 8);
    ctx.quadraticCurveTo(-3, 4, -1.8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -5, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe6cc';
    ctx.fill();
    ctx.stroke();
  } else if (m.kind === 'goal') {
    const r = 7;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fillStyle = m.wanted ? '#ffc24a' : 'rgba(12, 16, 20, 0.85)';
    ctx.strokeStyle = m.wanted ? '#201402' : '#9ff0c0';
    ctx.lineWidth = 1.6;
    ctx.fill();
    ctx.stroke();
    if (m.progress) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * m.progress);
      ctx.strokeStyle = '#9ff0c0';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(190, 200, 205, 0.85)';
    ctx.fillRect(-7, -1.6, 14, 3.2);
  }
  ctx.restore();
}
