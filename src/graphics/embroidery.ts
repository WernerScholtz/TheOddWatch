/**
 * Sews a flat drawing. A motif is painted in plain colours, every colour in it becomes a field of thread that runs
 * its own way, and the edge is oversewn. The same drawing gives the chalk pattern that is on the cloth beforehand.
 */

export const THREAD = {
  cream: '#eadfc4',
  white: '#f4f1e6',
  black: '#26282e',
  navy: '#27395a',
  sky: '#7db4d0',
  teal: '#2f8580',
  green: '#4e8a4c',
  moss: '#7c8b41',
  yellow: '#ecbb3c',
  orange: '#dd7a30',
  red: '#c0392f',
  pink: '#e2a0a4',
  violet: '#69508c',
  brown: '#7a5434',
  grey: '#8f979c',
  ice: '#cfe6ec',
} as const;
export type Thread = keyof typeof THREAD;
export type Cut = 'round' | 'oval' | 'shield' | 'hex' | 'square' | 'warning';

/** Draws in a field from -100 to 100, y down */
export interface Needle {
  dot(c: Thread, x: number, y: number, rx: number, ry?: number, rot?: number): Needle;
  poly(c: Thread, ...points: number[]): Needle;
  /** A filled SVG path */
  path(c: Thread, d: string): Needle;
  /** The same as a line */
  line(c: Thread, width: number, d: string): Needle;
  word(c: Thread, text: string, x: number, y: number, size: number): Needle;
  /** Whatever follows is turned and moved */
  at(x: number, y: number, rot: number, scale: number, draw: (n: Needle) => void): Needle;
}

export interface Embroidery {
  cut: Cut;
  cloth: Thread;
  rim: Thread;
  draw(n: Needle): void;
}

const N = 320;
const K = N / 200;

/** A shape with rounded corners as many short steps, so that the rim can be sewn along it */
function rounded(corners: number[][], r: number): number[][] {
  const out: number[][] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [p, c, q] = [corners[(i + n - 1) % n], corners[i], corners[(i + 1) % n]];
    const step = (to: number[]): number[] => {
      const d = Math.hypot(to[0] - c[0], to[1] - c[1]);
      return [c[0] + ((to[0] - c[0]) / d) * r, c[1] + ((to[1] - c[1]) / d) * r];
    };
    const [a, b] = [step(p), step(q)];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      out.push([(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]]);
    }
  }
  return out;
}

const ring = (rx: number, ry: number): number[][] => Array.from({ length: 72 }, (_, i) => [Math.cos((i / 36) * Math.PI) * rx, Math.sin((i / 36) * Math.PI) * ry]);

const CUTS: Record<Cut, number[][]> = {
  round: ring(88, 88),
  oval: ring(92, 74),
  hex: rounded(Array.from({ length: 6 }, (_, i) => [Math.cos((i / 3) * Math.PI) * 95, Math.sin((i / 3) * Math.PI) * 95]), 16),
  square: rounded([[-80, -80], [80, -80], [80, 80], [-80, 80]], 20),
  warning: rounded([[0, -96], [96, 74], [-96, 74]], 22),
  shield: (() => {
    const top = rounded([[-80, -78], [80, -78], [80, 20], [-80, 20]], 16);
    const side: number[][] = [];
    // Straight down, then round towards the point, and the point itself is blunt
    for (let k = 0; k <= 18; k++) side.push([80 * (1 - (k / 20) ** 3.2), -30 + 5.9 * k]);
    const [x, y] = side[18];
    const point = Array.from({ length: 9 }, (_, k) => {
      const t = (k + 1) / 10;
      return [x * ((1 - t) ** 2 - t * t), y * ((1 - t) ** 2 + t * t) + 90 * 2 * t * (1 - t)];
    });
    return [...top.slice(0, 18), ...side, ...point, ...side.reverse().map(([sx, sy]) => [-sx, sy])];
  })(),
};

function outline(g: CanvasRenderingContext2D, cut: Cut): void {
  g.beginPath();
  CUTS[cut].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

function needle(g: CanvasRenderingContext2D): Needle {
  const n: Needle = {
    dot(c, x, y, rx, ry = rx, rot = 0) {
      g.fillStyle = THREAD[c];
      g.beginPath();
      g.ellipse(x, y, rx, ry, (rot * Math.PI) / 180, 0, Math.PI * 2);
      g.fill();
      return n;
    },
    poly(c, ...p) {
      g.fillStyle = THREAD[c];
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, p[i], p[i + 1]);
      g.fill();
      return n;
    },
    path(c, d) {
      g.fillStyle = THREAD[c];
      g.fill(new Path2D(d));
      return n;
    },
    line(c, width, d) {
      g.strokeStyle = THREAD[c];
      g.lineWidth = width;
      g.lineCap = g.lineJoin = 'round';
      g.stroke(new Path2D(d));
      return n;
    },
    word(c, text, x, y, size) {
      g.fillStyle = THREAD[c];
      g.font = `800 ${size}px 'Arial Narrow', 'Barlow Condensed', sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, x, y);
      return n;
    },
    at(x, y, rot, scale, draw) {
      g.save();
      g.translate(x, y);
      g.rotate((rot * Math.PI) / 180);
      g.scale(scale, scale);
      draw(n);
      g.restore();
      return n;
    },
  };
  return n;
}

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const COLOURS = Object.values(THREAD).map(channels);

/** Which thread is where: 255 is outside, otherwise an index into the threads */
function fields(e: Embroidery): Uint8Array {
  const flat = document.createElement('canvas');
  flat.width = flat.height = N;
  const g = flat.getContext('2d', { willReadFrequently: true })!;
  g.setTransform(K, 0, 0, K, N / 2, N / 2);
  g.save();
  outline(g, e.cut);
  g.fillStyle = THREAD[e.cloth];
  g.fill();
  g.clip();
  e.draw(needle(g));
  g.restore();
  const px = g.getImageData(0, 0, N, N).data;
  const out = new Uint8Array(N * N).fill(255);
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    const o = i * 4;
    if (px[o + 3] < 128) continue;
    // The softened pixel between two colours belongs to the nearer one
    const off = (c: number): number => Math.abs(px[o] - COLOURS[c][0]) + Math.abs(px[o + 1] - COLOURS[c][1]) + Math.abs(px[o + 2] - COLOURS[c][2]);
    let best = off(last);
    if (best > 3)
      for (let c = 0; c < COLOURS.length; c++) {
        const d = off(c);
        if (d < best) [best, last] = [d, c];
      }
    out[i] = last;
  }
  return out;
}

const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Finished, with a shadow under the thread and an oversewn rim. 320 x 320, transparent outside */
export function sew(e: Embroidery): HTMLCanvasElement {
  const map = fields(e);
  const cloth = Object.keys(THREAD).indexOf(e.cloth);
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const img = g.createImageData(N, N);
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= N || y >= N ? 255 : map[y * N + x]);
  const THICK = 3.6;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const f = map[y * N + x];
      if (f === 255) continue;
      let k: number;
      if (f === cloth) {
        // Twill
        const w = (x + y * 0.5) / 3.2;
        k = 0.8 + 0.13 * Math.sin((w - Math.floor(w)) * Math.PI) + 0.05 * hash(x >> 1, y >> 1);
        for (const d of [2, 4]) {
          const over = at(x - d, y - d);
          if (over !== f && over !== 255) k *= 0.8;
        }
      } else {
        const turn = 0.35 + f * 1.13;
        const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
        const row = (x * cs + y * sn) / THICK;
        const r = Math.floor(row);
        const across = Math.sin((row - r) * Math.PI);
        const along = (-x * sn + y * cs) / 30 + r * 0.38 + hash(r, f) * 0.18;
        const stitch = along - Math.floor(along);
        k = 0.7 + 0.42 * across + (hash(r, f + 40) - 0.5) * 0.09;
        // The needle goes in at both ends
        if (stitch < 0.07) k *= 0.76;
        // Thread shines along its length, so every direction has its own brightness
        k += 0.08 * Math.cos(2 * (turn - 0.6));
        const lit = at(x - 3, y - 3);
        const dark = at(x + 3, y + 3);
        if (lit !== f && lit !== 255) k *= 1.13;
        if (dark !== f && dark !== 255) k *= 0.8;
      }
      const o = (y * N + x) * 4;
      const col = COLOURS[f];
      for (let i = 0; i < 3; i++) img.data[o + i] = Math.min(255, col[i] * k);
      img.data[o + 3] = 255;
    }
  g.putImageData(img, 0, 0);

  // Round the edge, one stitch beside the other
  const line = CUTS[e.cut].map(([x, y]) => [x * K + N / 2, y * K + N / 2]);
  const rim = COLOURS[Object.keys(THREAD).indexOf(e.rim)];
  const shade = (k: number): string => `rgb(${rim.map((v) => Math.min(255, Math.round(v * k))).join()})`;
  g.lineCap = 'round';
  let left = 0;
  let nth = 0;
  for (let i = 0; i < line.length; i++) {
    const [a, b] = [line[i], line[(i + 1) % line.length]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 0.01) continue;
    const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    for (; left < long; left += 3.3) {
      const [x, y] = [a[0] + dx * left, a[1] + dy * left];
      const light = 0.86 + 0.24 * Math.max(-1, Math.min(1, dy * 0.7 - dx * 0.7)) * -1 + 0.1 * hash(nth++, 7);
      // Slanted a little, as a machine does it
      const [nx, ny] = [-dy * 9.5 + dx * 3, dx * 9.5 + dy * 3];
      for (const [w, reach, k] of [[4.4, 1, 0.6], [3, 0.94, 0.95], [1.1, 0.55, 1.22]]) {
        g.strokeStyle = shade(light * k);
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x - nx * reach, y - ny * reach);
        g.lineTo(x + nx * reach, y + ny * reach);
        g.stroke();
      }
    }
    left -= long;
  }
  return c;
}

/** Only the pattern: tailor's chalk on the cloth. `shy` leaves out what is on it */
export function chalk(e: Embroidery, shy = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  if (!shy) {
    const map = fields(e);
    const img = g.createImageData(N, N);
    for (let y = 2; y < N - 2; y++)
      for (let x = 2; x < N - 2; x++) {
        const f = map[y * N + x];
        if (f === 255) continue;
        const [r, d] = [map[y * N + x + 2], map[(y + 2) * N + x]];
        if ((r === f || r === 255) && (d === f || d === 255)) continue;
        const o = (y * N + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
        img.data[o + 3] = 60 + 110 * hash(x, y);
      }
    g.putImageData(img, 0, 0);
  }
  g.setTransform(K, 0, 0, K, N / 2, N / 2);
  outline(g, e.cut);
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 2.6;
  g.setLineDash([9, 7]);
  g.stroke();
  if (shy) {
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.font = "700 74px 'Bradley Hand', 'Segoe Print', cursive";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 0, 6);
  }
  return c;
}
