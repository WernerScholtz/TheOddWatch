import { M, type Matter, PRINT_KIND, TINT } from '../stage/matter';
import { Model, type Pose, type V3, roundRect } from '../stage/model';
import { FONT, type PrintRef, print, text } from '../stage/prints';

/**
 * Parts bin for the bridge and the offices: enamel, brass, walnut, bakelite, and the switches, dials and lamps they
 * carry. Small parts are laid out on a panel in the X,Y plane that faces +Z; tip the finished panel into place with
 * `m.add(panel, { rot: [-60, 0, 0] })`.
 */

type V2 = [number, number];
type Draw = PrintRef['draw'];

// ---------------------------------------------------------------- what things are made of

/** Dark blue enamel, the ship's own finish */
export const ENAMEL = M.paint(0x182230, { rough: 0.4, wear: 0.34, metal: 0.05 });
/** The same enamel in the shade of a recess */
export const ENAMEL_DARK = M.paint(0x10171f, { rough: 0.52, wear: 0.26, metal: 0 });
/** Smooth dark panels that carry instruments */
export const PANEL = M.gloss(0x141a21, { rough: 0.44, wear: 0.4 });
/** Cream enamel for instrument faces and labels */
export const CREAM = M.paint(0xa9a088, { rough: 0.4, wear: 0.35 });
/** Brass that hands keep clean */
export const BRASS = M.steel(0xa8803a, { rough: 0.26, wear: 0.4, metal: 0.95 });
/** Brass nobody polished this century */
export const OLD_BRASS = M.steel(0x7a6030, { rough: 0.42, wear: 0.7 });
export const WALNUT = M.wood(0x3b2413, { rough: 0.42, wear: 0.45 });
export const WALNUT_DARK = M.wood(0x27170c, { rough: 0.45, wear: 0.4 });
/** Lighter, cheaper timber: archive shelves, trestles, crates */
export const OAK = M.wood(0x7d5c36, { rough: 0.6, wear: 0.5 });
export const BAKELITE = M.gloss(0x15110e, { rough: 0.24 });
export const BLACK = M.paint(0x15181b, { rough: 0.45, wear: 0.4 });
export const IRON = M.cast(TINT.iron, { wear: 0.4 });
export const CHROME = M.polished(0xa9adad, { rough: 0.18 });
export const OXBLOOD = M.leather(0x3a1610, { rough: 0.42, wear: 0.6 });
export const GREEN_LEATHER = M.leather(0x1f3a2c, { rough: 0.45, wear: 0.6 });
export const CABLE = M.rubber(0x141619);
/** Phosphor, warm dial light and a cool white for charts */
export const PHOSPHOR = 0x8dffb8;
export const DIAL_LIGHT = 0xffc98a;

// ---------------------------------------------------------------- prints, shared by key

const made = new Map<string, PrintRef>();
/** A print that is only defined once, however many props ask for it */
export function printOnce(key: string, w: number, h: number, draw: Draw): PrintRef {
  let p = made.get(key);
  if (!p) made.set(key, (p = print(key, w, h, draw)));
  return p;
}

/**
 * A print on a bent surface: bulging screens, globes, flags, hanging sheets. `f(u, v)` gives the point for a place
 * on the print, u to the right and v up. `both` shows it from behind too.
 */
export function wrapPrint(m: Model, ref: PrintRef, nu: number, nv: number, f: (u: number, v: number) => V3, opts: Pose & { glow?: number; both?: boolean; uv?: (u: number, v: number) => V2; mat?: Matter; sway?: (u: number, v: number) => number } = {}): void {
  const glow = opts.glow ?? 0;
  const mat: Matter = opts.mat ?? (glow > 0 ? M.glow(0xffffff, glow, 'screen') : M.gloss(0xffffff));
  const part = m.parts[opts.both ? 'leaf' : 'solid'];
  const from = part.verts;
  m.surface(nu, nv, f, mat, { at: opts.at, rot: opts.rot, scale: opts.scale, leaf: opts.both, sway: opts.sway });
  let slot = m.prints.indexOf(ref);
  if (slot < 0) slot = m.prints.push(ref) - 1;
  for (let j = 0, i = from; j <= nv; j++) {
    for (let k = 0; k <= nu; k++, i++) {
      const [u, v] = opts.uv?.(k / nu, j / nv) ?? [k / nu, j / nv];
      part.uv[i * 2] = u;
      part.uv[i * 2 + 1] = v;
      part.print[i] = slot;
      part.surf[i * 4] = PRINT_KIND;
    }
  }
}

/** A round print facing +Z, for dial faces: lit from behind when `glow` is given */
export function printDisc(m: Model, ref: PrintRef, r: number, pose: Pose & { glow?: number; sides?: number } = {}): void {
  const n = pose.sides ?? 20;
  const at = (u: number, v: number): V2 => {
    const a = (0.5 - u) * Math.PI * 2;
    return [Math.sin(a) * r * v, Math.cos(a) * r * v];
  };
  wrapPrint(m, ref, n, 1, (u, v) => [...at(u, 1 - v), 0], { ...pose, uv: (u, v) => at(u, 1 - v).map((k) => 0.5 + k / (2 * r)) as V2 });
}

/** Engraved plate, brass with black letters or black with brass ones: `[line, line]`, the first one larger */
export const engraved = (words: string[], dark = false, w = 192, h = 26 + words.length * 24): PrintRef =>
  printOnce(`engraved-${dark}-${w}-${h}-${words.join('|')}`, w, h, (g, pw, ph, rnd) => {
    const ink = dark ? '#c9a55c' : '#1c140a';
    g.fillStyle = dark ? '#16140f' : '#a88240';
    g.fillRect(0, 0, pw, ph);
    for (let i = 0; i < ph; i += 1.5) {
      g.fillStyle = `rgba(${dark ? '255,220,150' : '60,36,8'},${rnd() * 0.1})`;
      g.fillRect(0, i, pw, 1);
    }
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.strokeRect(6, 6, pw - 12, ph - 12);
    const top = ph / 2 - ((words.length - 1) * 21) / 2;
    words.forEach((t, i) => text(g, t, pw / 2, top + i * 22 + 6, i === 0 ? 20 : 16, ink, { align: 'center', maxW: pw - 26, font: FONT.serif, weight: i === 0 ? 700 : 400 }));
  });

/** Embossed tape label, the kind Tomas Vel sticks on everything */
export const tapeLabel = (words: string, color = '#1d1f24'): PrintRef =>
  printOnce(`tape-${color}-${words}`, Math.round(24 + words.length * 11), 26, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, 0, w, 4);
    text(g, words, w / 2, 19, 16, '#ece7da', { align: 'center', maxW: w - 10, track: 1.5, font: FONT.body, weight: 600 });
  });

/** Handwriting on a scrap of paper, one line per string */
export const scrap = (words: string[], opts: { color?: string; ink?: string; font?: string; size?: number; w?: number } = {}): PrintRef => {
  const size = opts.size ?? 20;
  const w = opts.w ?? 176;
  return printOnce(`scrap-${opts.color}-${w}-${size}-${words.join('|')}`, w, Math.round(22 + words.length * size * 1.25), (g, pw, ph, rnd) => {
    g.fillStyle = opts.color ?? '#d9cfae';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = 'rgba(70,46,16,0.1)';
    for (let i = 0; i < 6; i++) g.fillRect(rnd() * pw, rnd() * ph, rnd() * 50, rnd() * 14);
    words.forEach((t, i) => text(g, t, pw / 2, 14 + size * 0.8 + i * size * 1.25, size, opts.ink ?? '#25304a', { align: 'center', font: opts.font ?? FONT.hand, weight: 600, maxW: pw - 16, tilt: (rnd() - 0.5) * 2.5 }));
  });
};

// ---------------------------------------------------------------- fittings

/** Slotted screw heads at the given places of a panel */
export function screws(m: Model, at: Array<[number, number]>, z = 0, r = 0.006, mat: Matter = BRASS): void {
  for (const [x, y] of at) m.lathe([[r, 0], [r * 0.8, r * 0.5], [0, r * 0.55]], mat, { at: [x, y, z], rot: [90, 0, 0], sides: 6 });
}

/** Four screws, one in every corner of a panel centred on `at` */
export function cornerScrews(m: Model, w: number, h: number, at: V3 = [0, 0, 0], r = 0.006, mat: Matter = BRASS): void {
  screws(m, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [at[0] + a * (w / 2 - r * 2.6), at[1] + b * (h / 2 - r * 2.6)]), at[2], r, mat);
}

/** Bat-handled toggle switch on a brass nut */
export function toggle(m: Model, x: number, y: number, z = 0, up = true, s = 1): void {
  m.cyl(0.01 * s, 0.006 * s, BRASS, { at: [x, y, z], rot: [90, 0, 0], sides: 6, bevel: 0 });
  m.cyl(0.0035 * s, 0.03 * s, CHROME, { at: [x, y, z + 0.004 * s], rot: [up ? 58 : 122, 0, 0], r2: 0.006 * s, sides: 6, bevel: 0.002 });
}

/** Row of toggles; the seed decides which are up */
export function toggles(m: Model, x: number, y: number, n: number, pitch: number, z = 0, seed = 1, s = 1): void {
  for (let i = 0; i < n; i++) toggle(m, x + (i - (n - 1) / 2) * pitch, y, z, (seed * 7919 + i * i * 31 + i * 17) % 5 > 1, s);
}

/** Bakelite knob with a skirt and a white pointer line */
export function knob(m: Model, x: number, y: number, r: number, turn = 0, z = 0, mat: Matter = BAKELITE): void {
  m.lathe([[r, 0], [r, r * 0.16], [r * 0.7, r * 0.3], [r * 0.66, r * 0.95], [r * 0.56, r * 1.05], [0, r * 1.05]], mat, { at: [x, y, z], rot: [90, 0, 0], sides: 14 });
  m.box(r * 0.12, r * 0.6, r * 0.05, M.gloss(0xc9c2ae), { at: [x, y, z + r * 1.05], rot: [0, 0, -turn], bevel: 0 });
}

/** Pilot lamp: a glass dome in a brass ring. `power` 0 is a lamp that is off. */
export function jewel(m: Model, x: number, y: number, r: number, color: number, power = 1.6, mode: Matter['glowMode'] = 'steady', z = 0): void {
  m.lathe([[r * 1.45, 0], [r * 1.35, r * 0.45], [r, r * 0.55]], BRASS, { at: [x, y, z], rot: [90, 0, 0], sides: 10 });
  m.lathe([[r, r * 0.4], [r * 0.86, r * 0.95], [r * 0.5, r * 1.3], [0, r * 1.42]], power > 0 ? M.glow(color, power, mode) : M.gloss(color, { rough: 0.12 }), { at: [x, y, z], rot: [90, 0, 0], sides: 10, crease: 60 });
}

/** Block of square keys. `lit` is the share that glows. */
export function keys(m: Model, x: number, y: number, nx: number, ny: number, pitch: number, opts: { z?: number; color?: number; lit?: number; light?: number; tall?: number } = {}): void {
  const s = pitch * 0.76;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const on = m.random() < (opts.lit ?? 0.15);
      const mat = on ? M.glow(opts.light ?? DIAL_LIGHT, 0.9) : M.gloss(opts.color ?? 0xa79f88, { rough: 0.34 });
      m.box(s, s, opts.tall ?? 0.012, mat, { at: [x + (i - (nx - 1) / 2) * pitch, y + (j - (ny - 1) / 2) * pitch, (opts.z ?? 0) + (opts.tall ?? 0.012) / 2], mid: true, bevel: 0.0025 });
    }
  }
}

/** Two level meters side by side; the needles are parts of the print */
export const METERS = printOnce('meters', 192, 72, (g, w, h) => {
  g.fillStyle = '#d9a95c';
  g.fillRect(0, 0, w, h);
  const stroke = (x0: number, a: number, r0: number, r1: number, color: string): void => {
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0 + Math.sin(a) * r0, 72 - Math.cos(a) * r0);
    g.lineTo(x0 + Math.sin(a) * r1, 72 - Math.cos(a) * r1);
    g.stroke();
  };
  for (const x0 of [48, 144]) {
    for (let i = 0; i <= 10; i++) {
      const a = ((-48 + i * 9.6) * Math.PI) / 180;
      stroke(x0, a, i % 5 ? 47 : 43, 54, i > 7 ? '#a02818' : '#2c1c0b');
    }
    const n = ((x0 === 48 ? -40 : -34) * Math.PI) / 180;
    stroke(x0, n, 0, 50, '#1a0f05');
  }
  g.fillStyle = '#2c1c0b';
  g.fillRect(94, 0, 4, h);
});

const GAUGES = ['Pressure', 'Volts', 'Heat', 'Flow', 'Mood', 'Depth'];
const gaugeFace = (kind: number): PrintRef =>
  printOnce(`gauge-${kind % GAUGES.length}`, 112, 112, (g, w) => {
    const c = w / 2;
    g.fillStyle = kind % 2 ? '#e4dabd' : '#12181a';
    const ink = kind % 2 ? '#1d1a14' : '#e6dcbc';
    g.fillRect(0, 0, w, w);
    for (let i = 0; i <= 20; i++) {
      const a = ((-130 + i * 13) * Math.PI) / 180;
      const big = i % 5 === 0;
      g.strokeStyle = i > 16 ? '#c4502a' : ink;
      g.lineWidth = big ? 4 : 1.8;
      g.beginPath();
      g.moveTo(c + Math.sin(a) * c * 0.9, c - Math.cos(a) * c * 0.9);
      g.lineTo(c + Math.sin(a) * c * (big ? 0.68 : 0.78), c - Math.cos(a) * c * (big ? 0.68 : 0.78));
      g.stroke();
    }
    text(g, GAUGES[kind % GAUGES.length], c, c * 1.62, 15, ink, { align: 'center', font: FONT.sign, maxW: w * 0.6 });
  });

/** Round dial in a brass bezel, softly lit. `kind` 0 to 5: pressure, volts, heat, flow, mood, depth. `needle` 0 to 1. */
export function gauge(m: Model, x: number, y: number, r: number, kind = 0, needle = 0.5, z = 0, rim: Matter = BRASS): void {
  m.lathe([[r * 1.16, 0], [r * 1.18, r * 0.16], [r * 1.08, r * 0.3], [r * 0.98, r * 0.3], [r * 0.95, r * 0.08]], rim, { at: [x, y, z], rot: [90, 0, 0], sides: 20 });
  printDisc(m, gaugeFace(kind), r * 0.98, { at: [x, y, z + r * 0.07], glow: 0.32, sides: 18 });
  m.box(r * 0.06, r * 0.74, 0.002, M.paint(0xb8451f), { at: [x, y, z + r * 0.13], rot: [0, 0, 130 - needle * 260], bevel: 0 });
  m.cyl(r * 0.1, r * 0.1, BLACK, { at: [x, y, z + r * 0.1], rot: [90, 0, 0], sides: 8, bevel: 0 });
}

/** Framed cathode ray tube facing +Z: a bulging lit screen behind a rounded bezel. Outer size `w` x `h`. */
export function tube(m: Model, ref: PrintRef, w: number, h: number, pose: Pose & { bezel?: Matter; glow?: number; rim?: number; light?: number } = {}): void {
  const rim = pose.rim ?? 0.032;
  const at = pose.at ?? [0, 0, 0];
  const iw = w - rim * 2;
  const ih = h - rim * 2;
  m.plate(roundRect(w, h, rim * 1.2), 0.022, pose.bezel ?? M.plastic(0x1b1d1f, { rough: 0.36 }), { ...pose, holes: [roundRect(iw, ih, rim * 0.8)], bevel: 0.008 });
  const bulge = Math.min(iw, ih) * 0.07;
  wrapPrint(m, ref, 6, 4, (u, v) => {
    const a = u * 2 - 1;
    const b = v * 2 - 1;
    return [a * (iw / 2 + 0.002), b * (ih / 2 + 0.002), 0.009 + bulge * (1 - a * a) * (1 - b * b)];
  }, { at, rot: pose.rot, glow: pose.glow ?? 0.85 });
}

/** Louvred grille: `n` slats across a dark hole, w x h, facing +Z */
export function louvre(m: Model, x: number, y: number, w: number, h: number, n: number, mat: Matter = ENAMEL, z = 0): void {
  m.box(w, h, 0.004, M.paint(0x07090b, { wear: 0 }), { at: [x, y, z + 0.001], mid: true, bevel: 0 });
  for (let i = 0; i < n; i++) m.box(w, (h / n) * 0.62, 0.004, mat, { at: [x, y - h / 2 + ((i + 0.5) * h) / n, z + 0.008], rot: [-32, 0, 0], mid: true, bevel: 0 });
}

/** Round loudspeaker or voice grille with a brass ring */
export function grille(m: Model, x: number, y: number, r: number, z = 0): void {
  m.lathe([[r * 1.14, 0], [r * 1.12, 0.008], [r, 0.01]], BRASS, { at: [x, y, z], rot: [90, 0, 0], sides: 18 });
  m.cyl(r, 0.004, M.cloth(0x4a3a20), { at: [x, y, z], rot: [90, 0, 0], sides: 18, bevel: 0 });
  for (let i = -2; i <= 2; i++) m.box(r * 2 * Math.sqrt(1 - (i / 2.9) ** 2), 0.006, 0.005, BRASS, { at: [x, y + i * r * 0.34, z + 0.006], mid: true, bevel: 0.001 });
}

/** Pull handle, a bent rod between two feet, along X when `turn` is 0 */
export function handle(m: Model, x: number, y: number, len: number, mat: Matter = BRASS, z = 0, turn = 0, out = 0.035, r = 0.006): void {
  m.tube([[-len / 2, 0, 0], [-len / 2, 0, out], [len / 2, 0, out], [len / 2, 0, 0]], r, mat, { at: [x, y, z], rot: [0, 0, turn], corner: out * 0.6, sides: 6 });
  for (const s of [-1, 1]) m.cyl(r * 2, 0.004, mat, { at: [x + Math.cos((turn * Math.PI) / 180) * s * (len / 2), y + Math.sin((turn * Math.PI) / 180) * s * (len / 2), z], rot: [90, 0, 0], sides: 8, bevel: 0 });
}

/** Cup pull and card holder, as on every drawer in the ship */
export function drawerFront(m: Model, x: number, y: number, w: number, h: number, mat: Matter, opts: { z?: number; pull?: 'cup' | 'bar' | 'knob'; card?: boolean; thick?: number } = {}): void {
  const z = opts.z ?? 0;
  const t = opts.thick ?? 0.018;
  m.box(w - 0.006, h - 0.006, t, mat, { at: [x, y, z + t / 2], mid: true, bevel: 0.004 });
  const pull = opts.pull ?? 'cup';
  if (pull === 'cup') m.lathe([[0.034, 0], [0.032, 0.014], [0.02, 0.022], [0, 0.023]], BRASS, { at: [x, y - 0.012, z + t], rot: [0, 90, 90], arc: 180, sides: 8 });
  else if (pull === 'bar') handle(m, x, y, Math.min(0.12, w * 0.4), BRASS, z + t, 0, 0.026, 0.005);
  else m.ball(0.013, BRASS, { at: [x, y, z + t + 0.014], sides: 8 });
  if (opts.card && h > 0.07) {
    const cy = y + Math.min(h * 0.24, 0.045);
    m.box(0.08, 0.034, 0.003, BRASS, { at: [x, cy, z + t + 0.001], mid: true, bevel: 0 });
    m.box(0.07, 0.024, 0.002, M.paper(0xc2b793), { at: [x, cy, z + t + 0.003], mid: true, bevel: 0 });
  }
}

/** Cushion facing +Z: a leather puff with rolled edges, deep-buttoned when `buttons` is [columns, rows] */
export function cushion(m: Model, w: number, h: number, d: number, mat: Matter, pose: Pose & { buttons?: V2; fine?: number } = {}): void {
  const b = pose.buttons;
  const edge = (t: number): number => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 7)), 0.42);
  const pins: V2[] = [];
  if (b) for (let j = 0; j < b[1]; j++) for (let i = 0; i < b[0] - (j % 2); i++) pins.push([(i + 0.5 + (j % 2) * 0.5) / b[0], (j + 0.5) / b[1]]);
  const n = pose.fine ?? 1;
  const nu = Math.round((b ? b[0] * 6 : 10) * n);
  const nv = Math.round((b ? b[1] * 6 : 10) * n);
  const depth = (u: number, v: number): number => {
    let z = d * edge(u) * edge(v) * (0.82 + 0.18 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
    for (const [pu, pv] of pins) {
      const r = Math.hypot((u - pu) * w, (v - pv) * h);
      z -= Math.min(d * 0.55, 0.045) * Math.exp(-(r * r) / (0.028 * 0.028));
    }
    return z;
  };
  // Corners are rounded in plan
  const plan = (u: number, v: number): V2 => {
    const [a, c] = [u * 2 - 1, v * 2 - 1];
    return [(a * w * (1 - 0.12 * Math.pow(Math.abs(a * c), 5))) / 2, (c * h * (1 - 0.12 * Math.pow(Math.abs(a * c), 5))) / 2];
  };
  m.surface(nu, nv, (u, v) => [...plan(u, v), depth(u, v)], mat, pose);
  const at = pose.at ?? [0, 0, 0];
  if (!b) return;
  const pinModel: Array<[V3, number]> = pins.map(([u, v]) => [[(u - 0.5) * w, (v - 0.5) * h, depth(u, v) + 0.002], 0]);
  // Buttons sit in the cushion's own space, so turn them with it
  const [rx, ry, rz] = (pose.rot ?? [0, 0, 0]).map((k) => (k * Math.PI) / 180);
  for (const [[x, y, z]] of pinModel) {
    const x1 = x * Math.cos(rz) - y * Math.sin(rz);
    const y1 = x * Math.sin(rz) + y * Math.cos(rz);
    const y2 = y1 * Math.cos(rx) - z * Math.sin(rx);
    const z2 = y1 * Math.sin(rx) + z * Math.cos(rx);
    m.ball(0.009, mat, { at: [at[0] + x1 * Math.cos(ry) + z2 * Math.sin(ry), at[1] + y2, at[2] - x1 * Math.sin(ry) + z2 * Math.cos(ry)], sides: 6 });
  }
}

/** Turned wooden leg, `h` high, thick at the top */
export function turnedLeg(m: Model, x: number, z: number, h: number, r: number, mat: Matter = WALNUT_DARK): void {
  m.lathe(
    [[0, 0], [r * 0.55, 0], [r * 0.7, h * 0.02], [r * 0.5, h * 0.07], [r * 0.62, h * 0.12], [r * 0.8, h * 0.5], [r * 0.95, h * 0.68], [r * 0.6, h * 0.72], [r * 1.05, h * 0.76], [r * 0.7, h * 0.79], [r, h * 0.82], [r, h], [0, h]],
    mat,
    { at: [x, 0, z], sides: 12, crease: 40 }
  );
  m.lathe([[r * 0.56, 0], [r * 0.74, h * 0.022], [r * 0.6, h * 0.05]], BRASS, { at: [x, 0, z], sides: 12, scale: 1.04 });
}

/**
 * Ring sector with any cross-section: curved consoles, counters, benches. `section` is a closed outline of
 * [radius, height], outer side first and upwards. It spans `from` to `to` degrees, 0 = +Z, 90 = +X.
 */
export function ringBody(m: Model, section: V2[], from: number, to: number, mat: Matter, opts: { sides?: number; caps?: Matter | null; at?: V3; crease?: number } = {}): void {
  const at = opts.at ?? [0, 0, 0];
  const closed = [...section, section[0]] as V2[];
  m.lathe(closed, mat, { at, rot: [0, from, 0], arc: to - from, sides: opts.sides ?? Math.max(4, Math.round((to - from) / 7)), crease: opts.crease });
  if (opts.caps === null) return;
  for (const a of [from, to]) {
    const r = (a * Math.PI) / 180;
    // Half inside, half outside, so the seam is covered
    m.plate(section, 0.012, opts.caps ?? mat, { at: [at[0] + Math.cos(r) * 0.006, at[1], at[2] - Math.sin(r) * 0.006], rot: [0, a - 90, 0], bevel: 0 });
  }
}

/** Point on a circle round the Y axis, and the turn that makes a thing there face outwards. 0 = +Z, 90 = +X. */
export const onRing = (r: number, deg: number, y = 0): V3 => [Math.sin((deg * Math.PI) / 180) * r, y, Math.cos((deg * Math.PI) / 180) * r];

/** Bundle of cables that starts together and spreads out */
export function cableMess(m: Model, from: V3, to: V3, n: number, spread: number, sag: number, r = 0.009): void {
  const tone = [0x15171a, 0x2b2622, 0x3d1a14, 0x1b2c3a, 0x3f3820, 0x233024];
  for (let i = 0; i < n; i++) {
    const j = (): number => (m.random() - 0.5) * spread;
    const mid: V3 = [(from[0] + to[0]) / 2 + j(), Math.min(from[1], to[1]) - sag * (0.5 + m.random() * 0.8), (from[2] + to[2]) / 2 + j()];
    m.tube([[from[0] + j() * 0.5, from[1], from[2] + j() * 0.5], [from[0] + j(), (from[1] * 2 + mid[1]) / 3, from[2] + j()], mid, [to[0] + j(), (to[1] * 2 + mid[1]) / 3, to[2] + j()], [to[0] + j() * 0.5, to[1], to[2] + j() * 0.5]], r * (0.7 + m.random() * 0.7), M.rubber(tone[i % tone.length]), { sides: 5, segments: 10 });
  }
}

/** Lays parts out on a panel of its own (X right, Y up, facing +Z) and tips the panel into place */
export function tilted(m: Model, at: V3, rot: V3, build: (p: Model) => void): void {
  const p = new Model();
  build(p);
  m.add(p, { at, rot });
}

/** Body with the same side view all along its width: consoles, desks, hoods. `section` is [z, y], `x` its middle. */
export function profileBody(m: Model, section: V2[], width: number, mat: Matter, x = 0, bevel?: number): void {
  m.plate(section, width, mat, { at: [x + width / 2, 0, 0], rot: [0, -90, 0], bevel });
}

/** Ellipse outline for `plate` */
export const oval = (w: number, h: number, n = 40): V2[] => Array.from({ length: n }, (_, i) => [(Math.cos((i / n) * Math.PI * 2) * w) / 2, (Math.sin((i / n) * Math.PI * 2) * h) / 2]);

/** Wedge with a panel of instruments on its slope, for standing on a desk. `at` is the middle of its front foot. */
export function deskWedge(m: Model, at: V3, turn: number, w: number, depth: number, rise: number, build: (p: Model) => void, mat: Matter = PANEL): void {
  tilted(m, at, [0, turn, 0], (q) => {
    profileBody(q, [[0, 0], [0, 0.02], [-depth, rise + 0.02], [-depth, 0]], w, mat, 0, 0.006);
    const slope = Math.atan2(rise, depth);
    tilted(q, [0, 0.02 + rise / 2 + Math.cos(slope) * 0.001, -depth / 2 + Math.sin(slope) * 0.001], [(slope * 180) / Math.PI - 90, 0, 0], build);
  });
}

const LABELS = ['Lamps', 'Lamps, other', 'Do not', 'Really do not', 'Ask Oona', 'Kettle', 'Spare', 'Also spare', 'Heating', 'Colder', 'Horn', 'Fan 2', 'Loud', 'Louder', 'Song', 'Mop', 'Aft', 'Not aft'];

/**
 * Covers a panel with instruments in a loose grid: dials, toggles, keys, knobs, pilot lamps, level meters, grilles.
 * The seed decides which stand where. `cell` is the size of one group in metres.
 */
export function fillPanel(m: Model, w: number, h: number, seed: number, opts: { x?: number; y?: number; z?: number; cell?: number; only?: number[] } = {}): void {
  const [x0, y0, z] = [opts.x ?? 0, opts.y ?? 0, opts.z ?? 0];
  const cell = opts.cell ?? 0.17;
  const nx = Math.max(1, Math.round(w / cell));
  const ny = Math.max(1, Math.round(h / (cell * 0.82)));
  const cw = w / nx;
  const ch = h / ny;
  let s = seed * 7919 + 101;
  const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  const kinds = opts.only ?? [0, 1, 2, 3, 4, 1, 2, 0, 5, 6, 4, 7];
  let last = -1;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      let k = kinds[Math.floor(r() * kinds.length)];
      if (k === last) k = kinds[Math.floor(r() * kinds.length)];
      last = k;
      const x = x0 + (i + 0.5) * cw - w / 2;
      const y = y0 + (j + 0.5) * ch - h / 2;
      const q = Math.min(cw, ch);
      if (k === 0) gauge(m, x, y, q * 0.36, Math.floor(r() * 6), 0.2 + r() * 0.6, z);
      else if (k === 1) {
        const n = Math.max(2, Math.floor(cw / 0.036));
        toggles(m, x, y - ch * 0.08, n, (cw * 0.9) / n, z, Math.floor(r() * 90), 1.1);
        m.print(tapeLabel(LABELS[Math.floor(r() * LABELS.length)]), Math.min(cw * 0.72, 0.1), 0.018, { at: [x, y + ch * 0.27, z + 0.003] });
      } else if (k === 2) {
        const p = 0.03;
        keys(m, x, y, Math.max(2, Math.floor((cw * 0.86) / p)), Math.max(2, Math.floor((ch * 0.8) / p)), p, { z, lit: 0.16, color: r() > 0.5 ? 0x9d957f : 0x2c3238 });
      } else if (k === 3) {
        for (const d of [-0.25, 0.25]) {
          knob(m, x + d * cw, y, q * 0.17, r() * 300, z);
          for (let t = 0; t < 7; t++) m.box(0.002, 0.007, 0.001, M.gloss(0xb8ad92), { at: [x + d * cw + Math.sin((t - 3) * 0.7) * q * 0.24, y + Math.cos((t - 3) * 0.7) * q * 0.24, z + 0.001], rot: [0, 0, (3 - t) * 40], mid: true, bevel: 0 });
        }
      } else if (k === 4) {
        const n = Math.max(2, Math.round(cw / 0.05));
        for (let t = 0; t < n; t++) {
          const on = r();
          jewel(m, x + (t - (n - 1) / 2) * ((cw * 0.84) / n), y, q * 0.075, [0xffb45a, 0xf2e2b8, 0x8fd4c0][Math.floor(r() * 3)], on > 0.45 ? 1.5 : 0, on > 0.85 ? 'blink' : 'steady', z);
        }
        m.box(cw * 0.8, 0.004, 0.003, BRASS, { at: [x, y - q * 0.22, z + 0.001], mid: true, bevel: 0 });
      } else if (k === 5) louvre(m, x, y, cw * 0.78, ch * 0.7, 6, ENAMEL, z);
      else if (k === 6) grille(m, x, y, q * 0.32, z);
      else {
        m.plate(roundRect(cw * 0.86, cw * 0.4, 0.008), 0.012, BLACK, { at: [x, y, z] });
        m.print(METERS, cw * 0.76, cw * 0.285, { at: [x, y, z + 0.0135], glow: 0.55, glowMode: 'steady' });
      }
    }
  }
}

