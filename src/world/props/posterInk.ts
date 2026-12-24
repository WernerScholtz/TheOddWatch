import type { PrintRef } from '../stage/prints';
import { creases, paper } from '../stage/prints';
import { type G, type V2, drawn } from './streetKit';

/** Drawing helpers for the posters. Posters are drawn on a sheet of 240 x 340 units and printed 1.2 times as large. */

const SCALE = 1.2;

/** A poster: `w` x `h` in drawing units (400 per metre). Keep lettering at 12 units or more. */
export const bill = (key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef =>
  drawn(`bill-${key}`, Math.round(w * SCALE), Math.round(h * SCALE), (g, _w, _h, rnd) => {
    g.scale(SCALE, SCALE);
    draw(g, w, h, rnd);
  });

/** Filled shape through points */
export function shape(g: G, pts: V2[], color: string | CanvasGradient): void {
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

export function disc(g: G, x: number, y: number, r: number, color: string | CanvasGradient, ry = r): void {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, 7);
  g.fill();
}

export function ring(g: G, x: number, y: number, r: number, width: number, color: string, ry = r, tilt = 0): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.ellipse(x, y, r, ry, tilt, 0, 7);
  g.stroke();
}

/** Line through points; `soft` runs it through them as a curve */
export function stroke(g: G, pts: V2[], width: number, color: string, soft = false): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(...pts[0]);
  if (soft) {
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    g.lineTo(...pts[pts.length - 1]);
  } else for (const p of pts.slice(1)) g.lineTo(...p);
  g.stroke();
}

/** Rays from a point, for suns and shocks */
export function rays(g: G, x: number, y: number, r: number, n: number, color: string, from = 0, to = Math.PI * 2, share = 0.5): void {
  g.fillStyle = color;
  const step = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const a = from + i * step;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.lineTo(x + Math.cos(a + step * share) * r, y + Math.sin(a + step * share) * r);
    g.fill();
  }
}

export function stars(g: G, x: number, y: number, w: number, h: number, n: number, color: string, rnd: () => number, big = 1.6): void {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(x + rnd() * w, y + rnd() * h, 0.5 + rnd() * rnd() * big, 0, 7);
    g.fill();
  }
}

/** Dry ink: small gaps in the colour of the sheet, as wood type and cheap presses leave them */
export function flecks(g: G, w: number, h: number, rnd: () => number, color: string, n = 260, r = 1.3): void {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.25 + rnd() * 0.5;
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 0.3 + rnd() * rnd() * r * 2, 0.3 + rnd() * r * 0.6, rnd() * 3, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** Dots of a coarse press, larger towards the bottom of the area */
export function halftone(g: G, x: number, y: number, w: number, h: number, color: string, step = 5, from = 0.1, to = 0.6): void {
  g.fillStyle = color;
  let row = 0;
  for (let j = y; j < y + h; j += step * 0.87, row++) {
    const r = (from + ((to - from) * (j - y)) / h) * step;
    for (let i = x + (row % 2) * step * 0.5; i < x + w; i += step) {
      g.beginPath();
      g.arc(i, j, r, 0, 7);
      g.fill();
    }
  }
}

/** Years on a wall: yellowing, blotches, a fold or two. Call it last. */
export function aged(g: G, w: number, h: number, rnd: () => number, amount = 0.5, folds: V2 = [0, 0]): void {
  g.globalCompositeOperation = 'multiply';
  paper(g, w, h, rnd, amount > 0.6 ? '#eadfc4' : '#f2ead6', amount);
  g.globalCompositeOperation = 'source-over';
  if (folds[0] + folds[1] > 0) creases(g, w, h, folds[0], folds[1]);
}

/** Small round-headed person for safety sheets and dance steps, `s` units tall, feet at x, y */
export function figure(g: G, x: number, y: number, s: number, color: string, pose: { arms?: [number, number]; legs?: [number, number]; lean?: number } = {}): void {
  const [al, ar] = pose.arms ?? [20, 20];
  const [ll, lr] = pose.legs ?? [8, 8];
  g.save();
  g.translate(x, y);
  g.rotate(((pose.lean ?? 0) * Math.PI) / 180);
  disc(g, 0, -s * 0.88, s * 0.12, color);
  const limb = (x0: number, y0: number, deg: number, len: number, w: number): void => {
    const a = (deg * Math.PI) / 180;
    stroke(g, [[x0, y0], [x0 + Math.sin(a) * len, y0 + Math.cos(a) * len]], w, color);
  };
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(-s * 0.13, -s * 0.73, s * 0.26, s * 0.36, s * 0.07);
  g.fill();
  limb(-s * 0.13, -s * 0.67, -al, s * 0.32, s * 0.085);
  limb(s * 0.13, -s * 0.67, ar, s * 0.32, s * 0.085);
  limb(-s * 0.06, -s * 0.42, -ll, s * 0.4, s * 0.11);
  limb(s * 0.06, -s * 0.42, lr, s * 0.4, s * 0.11);
  g.restore();
}

/** Patch as people drew him: square head, round eyes, a mop. `s` units tall, feet at x, y */
export function patchFigure(g: G, x: number, y: number, s: number, body: string, dark: string, eyes: string, mop = true): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(-s * 0.19, -s * 0.98, s * 0.38, s * 0.29, s * 0.07);
  g.fill();
  g.beginPath();
  g.roundRect(-s * 0.16, -s * 0.65, s * 0.32, s * 0.33, s * 0.05);
  g.fill();
  for (const q of [-1, 1]) {
    g.fillRect(q * s * 0.1 - s * 0.045, -s * 0.33, s * 0.09, s * 0.27);
    g.beginPath();
    g.roundRect(q * s * 0.11 - s * 0.085, -s * 0.1, s * 0.17, s * 0.1, s * 0.03);
    g.fill();
  }
  stroke(g, [[-s * 0.17, -s * 0.58], [-s * 0.29, -s * 0.36]], s * 0.075, body);
  stroke(g, [[s * 0.17, -s * 0.58], [s * 0.31, -s * 0.52]], s * 0.075, body);
  g.fillStyle = dark;
  g.beginPath();
  g.roundRect(-s * 0.15, -s * 0.91, s * 0.3, s * 0.15, s * 0.05);
  g.fill();
  for (const q of [-1, 1]) disc(g, q * s * 0.065, -s * 0.835, s * 0.03, eyes);
  if (mop) {
    stroke(g, [[s * 0.33, -s * 0.95], [s * 0.33, -s * 0.12]], s * 0.03, dark);
    for (let i = -3; i <= 3; i++) stroke(g, [[s * 0.33, -s * 0.13], [s * 0.33 + i * s * 0.022, 0]], s * 0.025, eyes);
  }
  g.restore();
}
