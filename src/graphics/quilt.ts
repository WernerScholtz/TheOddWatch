import { PATCHES, type PatchId, isSewn } from '../game/patchwork';
import { MOTIFS } from './patchMotifs';
import { chalk, sew } from './embroidery';

/** Six squares by five, cut from what the First Watch left in the laundry */
export const QUILT = { cols: 6, rows: 5 } as const;

const kept = new Map<string, HTMLCanvasElement>();

/** Finished, as a pattern in chalk, or as a question mark. 320 x 320 and shared: copy it, do not hang it up */
export function patchPicture(id: PatchId, as: 'sewn' | 'chalk' | 'shy'): HTMLCanvasElement {
  const key = `${id}/${as}`;
  let c = kept.get(key);
  if (!c) kept.set(key, (c = as === 'sewn' ? sew(MOTIFS[id]) : chalk(MOTIFS[id], as === 'shy')));
  return c;
}

type Weave = (g: CanvasRenderingContext2D, s: number) => void;

const plain: Weave = () => undefined;
const check = (c: string): Weave => (g, s) => {
  g.fillStyle = c;
  for (let i = 0; i < 4; i++) {
    g.fillRect((i * s) / 4, 0, s / 8, s);
    g.fillRect(0, (i * s) / 4, s, s / 8);
  }
};
const stripes = (c: string, n: number, across = false): Weave => (g, s) => {
  g.fillStyle = c;
  for (let i = 0; i < n; i++) across ? g.fillRect(0, ((i + 0.3) * s) / n, s, (s / n) * 0.34) : g.fillRect(((i + 0.3) * s) / n, 0, (s / n) * 0.34, s);
};
const dots = (c: string): Weave => (g, s) => {
  g.fillStyle = c;
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 6; x++) {
      g.beginPath();
      g.arc(((x + (y % 2 ? 0.75 : 0.25)) * s) / 6, ((y + 0.5) * s) / 6, s * 0.022, 0, Math.PI * 2);
      g.fill();
    }
};

/** Whose it was: the captain's navy, Tomas's mustard, Oona's overalls, Bashir's apron, Inge's wool, Lou's tea towels, ... */
const CLOTHS: Array<[string, Weave]> = [
  ['#33445f', plain],
  ['#a5853f', stripes('rgba(70,46,10,0.28)', 7)],
  ['#6b4a44', check('rgba(228,196,160,0.13)')],
  ['#55694c', plain],
  ['#5d7f92', stripes('rgba(236,240,240,0.2)', 5, true)],
  ['#b9ad92', check('rgba(150,50,40,0.28)')],
  ['#7a4038', dots('rgba(240,224,200,0.38)')],
  ['#4c4a55', stripes('rgba(200,200,214,0.13)', 11)],
  ['#8d6a4a', plain],
  ['#47696a', dots('rgba(232,226,190,0.28)')],
];

/** The cloths and the seams between them, with nothing on it */
export function drawCloths(g: CanvasRenderingContext2D, w: number, h: number): void {
  const [cw, ch] = [w / QUILT.cols, h / QUILT.rows];
  for (let r = 0; r < QUILT.rows; r++)
    for (let c = 0; c < QUILT.cols; c++) {
      const [colour, weave] = CLOTHS[(c * 3 + r * 7) % CLOTHS.length];
      g.save();
      g.translate(c * cw, r * ch);
      g.beginPath();
      g.rect(0, 0, cw + 0.5, ch + 0.5);
      g.clip();
      g.fillStyle = colour;
      g.fillRect(0, 0, cw + 1, ch + 1);
      weave(g, Math.max(cw, ch));
      // Wadding: high in the middle, pulled down at the seams
      const puff = g.createRadialGradient(cw * 0.42, ch * 0.38, cw * 0.1, cw * 0.5, ch * 0.5, cw * 0.74);
      puff.addColorStop(0, 'rgba(255,248,230,0.16)');
      puff.addColorStop(0.6, 'rgba(0,0,0,0)');
      puff.addColorStop(1, 'rgba(10,8,14,0.5)');
      g.fillStyle = puff;
      g.fillRect(0, 0, cw + 1, ch + 1);
      g.strokeStyle = 'rgba(240,230,205,0.55)';
      g.lineWidth = Math.max(1, cw * 0.012);
      g.setLineDash([cw * 0.045, cw * 0.04]);
      g.strokeRect(cw * 0.055, ch * 0.055, cw * 0.89, ch * 0.89);
      g.restore();
    }
  // Threads of the weave, over all of it
  g.save();
  g.globalAlpha = 0.07;
  g.fillStyle = '#000';
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
  g.fillStyle = '#fff';
  for (let x = 0; x < w; x += 3) g.fillRect(x, 0, 1, h);
  g.restore();
}

/** As it lies over the cushion in the nook: what is sewn on, and nothing about what is not */
export function drawQuilt(g: CanvasRenderingContext2D, w: number, h: number): void {
  drawCloths(g, w, h);
  const [cw, ch] = [w / QUILT.cols, h / QUILT.rows];
  const s = Math.min(cw, ch) * 0.86;
  g.imageSmoothingQuality = 'high';
  PATCHES.forEach((p, i) => {
    if (!isSewn(p.id)) return;
    g.save();
    g.translate(((i % QUILT.cols) + 0.5) * cw, (Math.floor(i / QUILT.cols) + 0.5) * ch);
    g.rotate((((i * 37) % 9) - 4) * 0.014);
    g.drawImage(patchPicture(p.id, 'sewn'), -s / 2, -s / 2, s, s);
    g.restore();
  });
}
