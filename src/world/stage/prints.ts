import * as THREE from 'three';
import { seededRandom } from '../kit';
import type { Steps } from '../steps';

/** Something drawn on a canvas: a poster, a label, a screen, a stain. Drawn once per map into a shared atlas. */
export interface PrintRef {
  key: string;
  /** Pixels. About 200 to 300 per metre of print is sharp enough up close; round up for small lettering. */
  w: number;
  h: number;
  draw: (g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void;
}

/** Defines a print. Transparent wherever nothing is drawn. */
export const print = (key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef => ({ key, w, h, draw });

/** Family of prints that depend on a number or a word: each one is made once, or the atlas fills up with copies of it */
export const printsBy = <K>(make: (k: K) => PrintRef): ((k: K) => PrintRef) => {
  const made = new Map<K, PrintRef>();
  return (k) => {
    let p = made.get(k);
    if (!p) made.set(k, (p = make(k)));
    return p;
  };
};

/** Font stacks that exist on every desktop */
export const FONT = {
  /** Ship signage */
  sign: '"Arial Narrow", "Helvetica Neue", Arial, sans-serif',
  body: '"Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  type: '"Courier New", Courier, monospace',
  /** Written by a person */
  hand: '"Bradley Hand", "Segoe Print", "Chalkboard SE", "Comic Sans MS", cursive',
  marker: '"Marker Felt", "Segoe Print", "Chalkboard SE", "Comic Sans MS", cursive',
} as const;

const PAD = 6;
/** Two sheets' worth of prints is where the narrow atlas would grow taller than a texture may be */
const widthFor = (area: number): number => (area > 9e6 ? 4096 : 2048);

export interface PrintAtlas {
  texture: THREE.CanvasTexture;
  /** [u0, v0, u1, v1] with v up */
  rect: (ref: PrintRef) => [number, number, number, number];
  /** Share of the atlas in use, for the console */
  size: string;
}

/** Packs and draws all prints of one map, tallest first */
export function* buildAtlas(refs: PrintRef[]): Steps<PrintAtlas> {
  const sorted = [...refs].sort((a, b) => b.h - a.h || b.w - a.w);
  const at = new Map<PrintRef, [number, number]>();
  const WIDTH = widthFor(refs.reduce((n, p) => n + (p.w + PAD) * (p.h + PAD), 0));
  let x = PAD;
  let y = PAD;
  let row = 0;
  for (const p of sorted) {
    if (x + p.w + PAD > WIDTH) {
      x = PAD;
      y += row + PAD;
      row = 0;
    }
    at.set(p, [x, y]);
    x += p.w + PAD;
    row = Math.max(row, p.h);
  }
  const height = Math.min(8192, Math.ceil((y + row + PAD) / 128) * 128);
  if (y + row + PAD > height) console.warn(`Prints of this map do not fit in the atlas: ${y + row + PAD} of ${height} px. The smallest ones are lost.`);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  for (const [i, p] of sorted.entries()) {
    if (i % 16 === 15) yield;
    const [px, py] = at.get(p)!;
    g.save();
    g.beginPath();
    g.rect(px, py, p.w, p.h);
    g.clip();
    g.translate(px, py);
    g.textBaseline = 'alphabetic';
    p.draw(g, p.w, p.h, seededRandom(i * 131 + p.key.length * 17 + 3));
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  // Premultiplied, so mipmaps do not pull black into soft edges; the stage shader undoes it
  texture.colorSpace = THREE.NoColorSpace;
  texture.premultiplyAlpha = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return {
    texture,
    rect: (p) => {
      const pos = at.get(p);
      if (!pos) return [0, 0, 0, 0];
      return [pos[0] / WIDTH, 1 - (pos[1] + p.h) / height, (pos[0] + p.w) / WIDTH, 1 - pos[1] / height];
    },
    size: `${WIDTH} x ${height}, ${refs.length} prints`,
  };
}

// ------------------------------------------------------------------ drawing helpers

type G = CanvasRenderingContext2D;

/** Aged sheet: base colour, blotches, fibres, a darker rim, worn corners */
export function paper(g: G, w: number, h: number, rnd: () => number, color = '#d9cfb4', age = 0.5): void {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26 * age; i++) {
    const r = (0.08 + rnd() * 0.3) * Math.max(w, h);
    const x = rnd() * w;
    const y = rnd() * h;
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(96,66,28,${0.05 + rnd() * 0.08})`);
    s.addColorStop(1, 'rgba(96,66,28,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  }
  const rim = g.createLinearGradient(0, 0, 0, h);
  rim.addColorStop(0, `rgba(60,40,16,${0.22 * age})`);
  rim.addColorStop(0.12, 'rgba(60,40,16,0)');
  rim.addColorStop(0.9, 'rgba(60,40,16,0)');
  rim.addColorStop(1, `rgba(60,40,16,${0.3 * age})`);
  g.fillStyle = rim;
  g.fillRect(0, 0, w, h);
}

/** Folds a sheet once had */
export function creases(g: G, w: number, h: number, across: number, down: number): void {
  const line = (x0: number, y0: number, x1: number, y1: number): void => {
    for (const [o, c] of [[-1, 'rgba(255,255,255,0.25)'], [1, 'rgba(40,26,10,0.28)']] as Array<[number, string]>) {
      g.strokeStyle = c;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x0 + o, y0 + o);
      g.lineTo(x1 + o, y1 + o);
      g.stroke();
    }
  };
  for (let i = 1; i <= across; i++) line((w * i) / (across + 1), 0, (w * i) / (across + 1), h);
  for (let i = 1; i <= down; i++) line(0, (h * i) / (down + 1), w, (h * i) / (down + 1));
}

/** Lettering that fits its box: shrinks to `maxW`. Returns the size used. */
export function text(
  g: G,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opts: { font?: string; weight?: number | string; align?: CanvasTextAlign; maxW?: number; track?: number; tilt?: number } = {}
): number {
  const font = opts.font ?? FONT.sign;
  let px = size;
  const set = () => (g.font = `${opts.weight ?? 700} ${px}px ${font}`);
  g.letterSpacing = `${opts.track ?? 0}px`;
  set();
  if (opts.maxW) {
    const wide = g.measureText(s).width;
    if (wide > opts.maxW) {
      px *= opts.maxW / wide;
      set();
    }
  }
  g.save();
  g.translate(x, y);
  if (opts.tilt) g.rotate((opts.tilt * Math.PI) / 180);
  g.textAlign = opts.align ?? 'left';
  g.fillStyle = color;
  g.fillText(s, 0, 0);
  g.restore();
  g.letterSpacing = '0px';
  return px;
}

/** Wrapped lines of text; returns the y below the last one */
export function lines(g: G, s: string, x: number, y: number, maxW: number, size: number, color: string, opts: { font?: string; weight?: number | string; leading?: number; align?: CanvasTextAlign } = {}): number {
  g.font = `${opts.weight ?? 400} ${size}px ${opts.font ?? FONT.body}`;
  g.fillStyle = color;
  g.textAlign = opts.align ?? 'left';
  const step = size * (opts.leading ?? 1.3);
  for (const para of s.split('\n')) {
    let row = '';
    for (const word of para.split(' ')) {
      const next = row ? `${row} ${word}` : word;
      if (row && g.measureText(next).width > maxW) {
        g.fillText(row, x, y);
        y += step;
        row = word;
      } else row = next;
    }
    g.fillText(row, x, y);
    y += step;
  }
  g.textAlign = 'left';
  return y;
}

/** Black and amber warning stripes */
export function stripes(g: G, x: number, y: number, w: number, h: number, a = '#c9921c', b = '#1b1a18', step = h): void {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = a;
  g.fillRect(x, y, w, h);
  g.fillStyle = b;
  for (let i = -h; i < w + h; i += step * 2) {
    g.beginPath();
    g.moveTo(x + i, y + h);
    g.lineTo(x + i + step, y + h);
    g.lineTo(x + i + step + h, y);
    g.lineTo(x + i + h, y);
    g.fill();
  }
  g.restore();
}

/** Rubs paint off what is already drawn: use it last on floor markings and stencils */
export function scuff(g: G, w: number, h: number, rnd: () => number, amount = 0.4): void {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  const n = Math.round(((w * h) / 900) * amount);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.6})`;
    const r = 0.6 + rnd() * rnd() * 9;
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, r * (1 + rnd() * 3), r * 0.6, rnd() * 3.2, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Soft-edged blot: coffee, oil, scorch, slime. `ring` leaves the edge darker, as a cup does. */
export function blot(g: G, x: number, y: number, r: number, color: string, rnd: () => number, opts: { ring?: boolean; drops?: number; alpha?: number } = {}): void {
  g.save();
  g.fillStyle = color;
  g.strokeStyle = color;
  g.globalAlpha = opts.alpha ?? 0.6;
  const pts = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const k = r * (0.78 + rnd() * 0.3);
    return [x + Math.cos(a) * k, y + Math.sin(a) * k];
  });
  g.beginPath();
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    if (i === 0) g.moveTo((pts[pts.length - 1][0] + p[0]) / 2, (pts[pts.length - 1][1] + p[1]) / 2);
    g.quadraticCurveTo(p[0], p[1], mx, my);
  });
  if (opts.ring) {
    g.lineWidth = Math.max(1.5, r * 0.09);
    g.stroke();
    g.globalAlpha *= 0.3;
  }
  g.fill();
  for (let i = 0; i < (opts.drops ?? 0); i++) {
    const a = rnd() * 6.28;
    const d = r * (1 + rnd() * 1.1);
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.03 + rnd() * 0.1), 0, 7);
    g.fill();
  }
  g.restore();
}

/** Strip of adhesive tape */
export function tape(g: G, x: number, y: number, w: number, h: number, tilt: number, color = 'rgba(226,214,170,0.72)'): void {
  g.save();
  g.translate(x, y);
  g.rotate((tilt * Math.PI) / 180);
  g.fillStyle = color;
  g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(-w / 2, -h / 2, w, h * 0.3);
  g.restore();
}
