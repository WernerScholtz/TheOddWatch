import { M, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, text } from '../stage/prints';
import {
  BLACK, BRASS, CHROME, DIAL_LIGHT, ENAMEL, ENAMEL_DARK, GREEN_LEATHER, IRON, OLD_BRASS, OXBLOOD, PANEL, WALNUT, WALNUT_DARK,
  cornerScrews, cushion, engraved, gauge, handle, jewel, knob, onRing, printOnce, profileBody, ringBody, scrap, screws, tapeLabel, tilted, turnedLeg, wrapPrint,
} from './commandKit';
import { FLAGS, type FlagName, GROUP_PHOTO, PORTRAITS, PORTRAIT_PATCH, type PortraitName, stencilOn } from './commandPrints';
import { SHIP_RINGS, SHIP_RING_R, hullAt, thermos, wheelRim } from './commandStations';

/** What makes a bridge a ship's bridge: flags, portraits, rails, stairs, doors, safes. Metres, front to +Z; wall things have their back at z = 0. */

type V2 = [number, number];

// ---------------------------------------------------------------- the ship in small

/** The Aegis-IX as a builder's model, `len` metres long, bow to +X, its middle line on y = 0 */
export const shipFigure = prop((m, len: number = 2.3) => {
  const X = (t: number): number => (t - 0.5) * len;
  const T = Math.PI * 2;
  const skin = M.gloss(0x9c9f9b, { rough: 0.3, wear: 0.25 });
  const slate = M.gloss(0x3d444a, { rough: 0.35 });
  const amber = M.gloss(0xa8691c, { rough: 0.3 });
  const at = (t: number, a: number, grow = 1): V3 => {
    const h = hullAt(t);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [X(t), (h.y + (s > 0 ? h.up : h.down) * Math.sign(s) * Math.pow(Math.abs(s), 0.8) * grow) * len, Math.sign(c) * Math.pow(Math.abs(c), 0.8) * h.w * len * grow];
  };
  m.surface(64, 26, (u, v) => at(u, -v * T), skin, {});
  // Gallery line, name stripe and collars
  for (const s of [0, 1]) {
    m.surface(40, 2, (u, v) => at(0.03 + u * 0.93, s * Math.PI + (v - 0.5) * 0.24 * (s ? 1 : 1), 1.012), slate, { leaf: true });
    m.surface(26, 1, (u, v) => at(0.62 + u * 0.33, s * Math.PI + (s ? -1 : 1) * (0.3 + v * 0.09), 1.014), amber, { leaf: true });
  }
  for (const t of [0.598, 0.608]) m.surface(2, 24, (u, v) => at(t + u * 0.004, -v * T, 1.02), amber, { leaf: true });
  // Portholes along the flank
  for (const s of [0, 1])
    for (let i = 0; i < 30; i++) {
      const p = at(0.625 + i * 0.0105, s * Math.PI + (s ? -1 : 1) * 0.62, 1.012);
      m.box(0.004 * len, 0.0016 * len, 0.0012 * len, i % 7 === 3 ? M.gloss(0x2a2620) : M.glow(0xffc98a, 1.2), { at: p, mid: true, bevel: 0 });
    }
  // Three wheels with spokes and hubs, tanks between them
  for (const t of SHIP_RINGS) {
    m.lathe([[1.06, -0.016], [1.09, -0.008], [1.09, 0.008], [1.06, 0.016], [0.96, 0.016], [0.93, 0.008], [0.93, -0.008], [0.96, -0.016], [1.06, -0.016]].map(([r, y]): V2 => [r * SHIP_RING_R * len, y * len]), skin, { at: [X(t), 0, 0], rot: [0, 0, -90], sides: 52, crease: 50 });
    m.lathe([[1.092, -0.004], [1.097, 0], [1.092, 0.004]].map(([r, y]): V2 => [r * SHIP_RING_R * len, y * len]), M.glow(0xffc98a, 1), { at: [X(t), 0, 0], rot: [0, 0, -90], sides: 52 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * T + 0.2;
      m.tube([[X(t), Math.cos(a) * 0.02 * len, Math.sin(a) * 0.02 * len], [X(t), Math.cos(a) * SHIP_RING_R * 0.95 * len, Math.sin(a) * SHIP_RING_R * 0.95 * len]], 0.0042 * len, slate, { sides: 6 });
    }
    m.lathe([[0.024, -0.026], [0.032, -0.022], [0.032, -0.012], [0.027, -0.008], [0.027, 0.008], [0.032, 0.012], [0.032, 0.022], [0.024, 0.026]].map(([r, y]): V2 => [r * len, y * len]), slate, { at: [X(t), 0, 0], rot: [0, 0, -90], sides: 24 });
  }
  for (const t of [0.331, 0.469])
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * T;
      m.lathe([[0, -0.03], [0.007, -0.027], [0.0104, -0.02], [0.0104, 0.02], [0.007, 0.027], [0, 0.03]].map(([r, y]): V2 => [r * len, y * len]), i % 3 ? skin : amber, { at: [X(t), Math.cos(a) * 0.041 * len, Math.sin(a) * 0.041 * len], rot: [0, 0, -90], sides: 10, crease: 60 });
    }
  // Citadel with the bridge wing across it, mast, dish
  const top = hullAt(0.72).up * len;
  m.surface(16, 10, (u, v) => {
    const k = Math.sin(Math.PI * Math.pow(u, 0.75));
    const a = v * Math.PI;
    return [X(0.625 + u * 0.21), top * 0.9 + Math.sin(a) * 0.05 * len * Math.pow(k, 1.1), Math.cos(a) * 0.02 * len * Math.pow(Math.max(0, k), 0.6)];
  }, skin, { leaf: true });
  m.lathe([[0, -0.042], [0.005, -0.038], [0.0085, -0.02], [0.0095, 0], [0.0085, 0.02], [0.005, 0.038], [0, 0.042]].map(([r, y]): V2 => [r * len, y * len]), skin, { at: [X(0.73), top + 0.054 * len, 0], rot: [90, 0, 0], sides: 14, crease: 60, scale: [1.5, 1, 0.55] });
  m.box(0.004 * len, 0.0032 * len, 0.06 * len, M.glow(0xffd9a0, 1.5), { at: [X(0.73) + 0.0125 * len, top + 0.054 * len, 0], mid: true, bevel: 0 });
  m.tube([[X(0.715), top + 0.056 * len, 0], [X(0.706), top + 0.094 * len, 0]], 0.0012 * len, slate);
  for (const [y, w] of [[0.072, 0.012], [0.081, 0.008]]) m.box(0.0014 * len, 0.0014 * len, w * 2 * len, slate, { at: [X(0.71), top + y * len, 0], mid: true, bevel: 0 });
  m.lathe([[0, 0], [0.005, 0.0014], [0.011, 0.0062], [0.0114, 0.0056], [0.0052, 0.0004]].map(([r, y]): V2 => [r * len, y * len]), skin, { at: [X(0.665), top + 0.036 * len, 0], rot: [30, 20, -34], sides: 18 });
  // The atrium's glass dome with green under it
  const dt = hullAt(0.86).up * 0.94 * len;
  m.lathe([[0.029, 0], [0.028, 0.004], [0.023, 0.004]].map(([r, y]): V2 => [r * len, y * len]), skin, { at: [X(0.858), dt, 0], sides: 26 });
  for (let i = 0; i < 14; i++) {
    const [x, , z] = onRing(0.015 * len * Math.sqrt((i + 0.5) / 14), i * 137);
    m.ball(0.0055 * len, M.soil(i % 3 ? 0x2f4a26 : 0x4a5a2a), { at: [X(0.858) + x, dt + 0.006 * len, z], sides: 7 });
  }
  m.lathe([[0.0228, 0.003], [0.021, 0.0095], [0.015, 0.0152], [0.007, 0.018], [0, 0.0188]].map(([r, y]): V2 => [r * len, y * len]), M.glass(0xbfe0d8, 0.24), { at: [X(0.858), dt, 0], sides: 20, crease: 70 });
  for (let i = 0; i < 6; i++) m.lathe([[0.023, 0.003], [0.0212, 0.0096], [0.0152, 0.0154], [0.0072, 0.0182], [0, 0.019]].map(([r, y]): V2 => [r * len, y * len]), skin, { at: [X(0.858), dt, 0], rot: [0, i * 60, 0], arc: 3, sides: 1 });
  // Five engine bells
  for (const [y, z, r] of [[0, 0, 0.013], [0.012, 0.012, 0.0095], [0.012, -0.012, 0.0095], [-0.012, 0.012, 0.0095], [-0.012, -0.012, 0.0095]])
    m.lathe([[0.6, 0], [0.55, 0.5], [0.8, 1.6], [1, 3], [0.94, 3], [0.7, 1.6], [0, 0.8]].map(([a, b]): V2 => [a * r * len, b * r * len]), M.steel(0x5c6266, { rough: 0.3 }), { at: [X(0.004), y * len, z * len], rot: [0, 0, 90], sides: 18, crease: 50 });
  for (const s of [-1, 1]) m.print(printOnce('model-name', 192, 40, (g, w) => {
    text(g, 'Aegis-IX', w / 2, 32, 34, '#1b2a42', { font: FONT.serif, align: 'center' });
  }), 0.075 * len, 0.0156 * len, { at: [X(0.8), 0.009 * len, s * (hullAt(0.8).w * 0.965 * len + 0.004)], rot: [s * -14, s > 0 ? 0 : 180, 0] });
});

/** The builder's model of the ship in a glass case (hero): 2.75 m long, 1.85 m high, on a walnut stand, lit from above */
export const shipModelCase = prop((m) => {
  const [w, d] = [2.75, 0.86];
  const y = 0.86;
  for (const x of [-1, 0, 1]) for (const z of [-1, 1]) turnedLeg(m, x * (w / 2 - 0.12), z * (d / 2 - 0.12), y - 0.14, 0.05);
  m.box(w - 0.16, 0.04, 0.05, WALNUT_DARK, { at: [0, 0.16, 0] });
  for (const x of [-1, 0, 1]) m.box(0.05, 0.04, d - 0.24, WALNUT_DARK, { at: [x * (w / 2 - 0.12), 0.16, 0] });
  m.box(w - 0.04, 0.12, d - 0.04, WALNUT_DARK, { at: [0, y - 0.15, 0], bevel: 0.012 });
  m.box(w + 0.03, 0.045, d + 0.03, WALNUT, { at: [0, y - 0.04, 0], bevel: 0.016 });
  m.box(w - 0.08, 0.016, d - 0.08, M.cloth(0x14243a), { at: [0, y, 0], bevel: 0.004 });
  // Brass frame and panes
  const H = 0.94;
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.02, H, 0.02, BRASS, { at: [x * (w / 2 - 0.02), y, z * (d / 2 - 0.02)], bevel: 0.004 });
  for (const h of [0.004, H - 0.004]) {
    for (const z of [-1, 1]) m.box(w - 0.02, 0.018, 0.022, BRASS, { at: [0, y + h, z * (d / 2 - 0.02)], bevel: 0.004 });
    for (const x of [-1, 1]) m.box(0.022, 0.018, d - 0.02, BRASS, { at: [x * (w / 2 - 0.02), y + h, 0], bevel: 0.004 });
  }
  const pane = M.glass(0xb8ccd0, 0.09, { wear: 0.1 });
  for (const z of [-1, 1]) m.box(w - 0.06, H - 0.02, 0.005, pane, { at: [0, y + 0.02, z * (d / 2 - 0.02)], bevel: 0 });
  for (const x of [-1, 1]) m.box(0.005, H - 0.02, d - 0.06, pane, { at: [x * (w / 2 - 0.02), y + 0.02, 0], bevel: 0 });
  m.box(w + 0.02, 0.05, d + 0.02, WALNUT, { at: [0, y + H, 0], bevel: 0.016 });
  m.box(w - 0.4, 0.012, 0.04, M.glow(DIAL_LIGHT, 2), { at: [0, y + H - 0.014, d / 2 - 0.09], bevel: 0 });
  // The ship on two brass forks
  const sy = y + 0.44;
  m.add(shipFigure(2.42), { at: [0, sy, 0], rot: [0, 0, 0] });
  for (const x of [-0.98, 0.5]) {
    m.lathe([[0, 0], [0.06, 0], [0.06, 0.012], [0.02, 0.026], [0.011, 0.05], [0.011, 0.3]], BRASS, { at: [x, y + 0.014, 0], sides: 14 });
    m.tube([[x, sy - (x > 0 ? 0.1 : 0.03), -0.09], [x, sy - (x > 0 ? 0.13 : 0.1), 0], [x, sy - (x > 0 ? 0.1 : 0.03), 0.09]], 0.008, BRASS);
  }
  m.print(engraved(['USV Aegis-IX', 'one to two hundred. Please do not wind up the rings.'], false, 420, 66), 0.86, 0.135, { at: [0, y - 0.09, d / 2 - 0.018] });
  m.light([0, y + H - 0.1, d / 2], DIAL_LIGHT, 1.2, 3.2, [0, -1, -0.2]);
  m.solid(w, y + H + 0.05, d);
});

// ---------------------------------------------------------------- flags and pictures

/** Flag hanging flat from a brass rod on a wall, `w` metres wide; hem at y = 0. Cloth sways a little. */
export const wallFlag = prop((m, flag: FlagName = 'ensign', w: number = 1.6) => {
  const ref = FLAGS[flag];
  const h = (w * ref.h) / ref.w;
  wrapPrint(m, ref, 28, 10, (u, v) => [(u - 0.5) * w * (0.985 + 0.015 * v), v * h + Math.sin(u * 9) * 0.008 * (1 - v), 0.05 + Math.sin(u * 21 + 1) * 0.018 * (1.15 - v * 0.7) + Math.sin(u * 8) * 0.014], { both: true, mat: M.cloth(0xffffff), sway: (_, v) => (1 - v) * 0.1 });
  m.tube([[-w / 2 - 0.08, h + 0.01, 0.05], [w / 2 + 0.08, h + 0.01, 0.05]], 0.014, BRASS);
  for (const s of [-1, 1]) {
    m.lathe([[0.014, 0], [0.022, 0.008], [0.022, 0.02], [0.012, 0.03], [0, 0.055]], BRASS, { at: [s * (w / 2 + 0.07), h + 0.01, 0.05], rot: [0, 0, -s * 90], sides: 10 });
    m.box(0.02, 0.05, 0.05, BRASS, { at: [s * (w / 2 - 0.05), h - 0.015, 0.025] });
  }
});

/** Flag on a standing pole, 2.5 m, hanging in folds */
export const flagStand = prop((m, flag: FlagName = 'ensign') => {
  m.lathe([[0, 0], [0.2, 0], [0.2, 0.03], [0.14, 0.05], [0.05, 0.08], [0.036, 0.2], [0.02, 0.22]], BRASS, { sides: 24 });
  m.cyl(0.016, 2.25, WALNUT, { at: [0, 0.18, 0], sides: 10 });
  m.lathe([[0.016, 0], [0.03, 0.012], [0.018, 0.03], [0.034, 0.08], [0.02, 0.13], [0, 0.17]], BRASS, { at: [0, 2.42, 0], sides: 10 });
  const ref = FLAGS[flag];
  // Gathered at the pole, falling from the top corner
  wrapPrint(m, ref, 30, 14, (u, v) => {
    const fold = Math.sin(u * 17 + v * 1.4) * 0.05 * (0.25 + u);
    const x = 0.02 + u * (0.32 + 0.1 * (1 - v)) + fold * 0.4;
    const drop = Math.pow(u, 1.4) * 0.62;
    return [x, 1.32 + v * 1.05 - drop * (0.72 + 0.28 * v), 0.012 + Math.cos(u * 17 + v * 1.4) * 0.06 * (0.2 + u)];
  }, { both: true, mat: M.cloth(0xffffff), sway: (u) => u * 0.12 });
  m.solid(0.35, 2.3, 0.35);
});

/** String of signal pennants between two points `len` apart, hanging from y = 0 and sagging; `n` flags */
export const pennants = prop((m, len: number = 4, n: number = 12, sag: number = 0.35, seed: number = 1) => {
  const y = (t: number): number => -4 * sag * t * (1 - t);
  m.tube(Array.from({ length: 13 }, (_, i): V3 => [(i / 12 - 0.5) * len, y(i / 12), 0]), 0.006, M.cloth(0xa09880), { sides: 5 });
  const tone = [0x6e2a20, 0x1f3450, 0xb4a986, 0xa8822a, 0x2a4a44];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const [x, w, h] = [(t - 0.5) * len, (len / n) * 0.72, 0.26 + ((i * seed) % 3) * 0.02];
    const [a, b] = [tone[(i * 3 + seed) % 5], tone[(i * 3 + seed + 2) % 5]];
    const slope = ((y(t + 0.01) - y(t - 0.01)) / (0.02 * len)) * 1;
    const tri = (i + seed) % 3 === 0;
    const cloth = (v0: number, v1: number, color: number): void =>
      void m.surface(4, 3, (u, v) => {
        const q = v0 + (v1 - v0) * (1 - v);
        const k = (u - 0.5) * w * (tri ? 1 - q * 0.96 : 1 - q * 0.12);
        return [x + k, y(t) + k * slope - q * h, Math.sin(u * 5 + i) * 0.014 * q];
      }, M.cloth(color), { leaf: true, sway: (_, v) => 0.1 + (1 - v) * 0.2 });
    if (i % 2) cloth(0, 1, a);
    else {
      cloth(0, 0.36, a);
      cloth(0.36, 0.68, b);
      cloth(0.68, 1, a);
    }
  }
});

/** Engraved brass plaque on walnut for a wall, `w` metres wide. The first line is the large one. */
export const plaque = prop((m, words: string[] = ['First Watch', 'Years 1 to 12', 'It all worked. Good night.'], w: number = 0.6) => {
  const ref = engraved(words, false, Math.round(w * 480));
  const h = (w * ref.h) / ref.w;
  m.plate(roundRect(w + 0.08, h + 0.08, 0.025), 0.025, WALNUT, { bevel: 0.008 });
  m.box(w, h, 0.006, BRASS, { at: [0, 0, 0.027], mid: true, bevel: 0.002 });
  m.print(ref, w - 0.006, h - 0.006, { at: [0, 0, 0.0315] });
  cornerScrews(m, w, h, [0, 0, 0.03], 0.007);
});

const frameOf = (m: Model, w: number, h: number): void => {
  // Gilt moulding: four mitred rails, two steps deep
  for (const [k, z, mat] of [[0.075, 0.03, M.steel(0x8a6a30, { rough: 0.38, wear: 0.6 })], [0.045, 0.045, WALNUT_DARK], [0.02, 0.034, M.steel(0xa07c38, { rough: 0.3 })]] as const)
    m.plate(roundRect(w + k * 2, h + k * 2, 0.004, 1), z, mat, { holes: [roundRect(w - 0.004, h - 0.004, 0.002, 1)], bevel: 0.01 });
};
/** Oil portrait of one of the First Watch in a gilt frame with a name plate, 0.6 x 0.75 m, centred on y = 0. Hang it 1.7 m up. */
export const portraitFrame = prop((m, who: PortraitName = 'strand') => {
  const [w, h] = [0.5, 0.636];
  frameOf(m, w, h);
  m.print(PORTRAITS[who], w, h, { at: [0, 0, 0.012] });
  const names: Record<PortraitName, [string, string]> = {
    strand: ['R. Strand', 'Captain'], brandt: ['I. Brandt', 'Navigator'], vel: ['T. Vel', 'Quartermaster'], marchetti: ['O. Marchetti', 'Engineer'],
    rourke: ['M. Rourke', 'Dock boss'], winters: ['E. Winters', 'Tram. On time.'], crane: ['', ''],
  };
  if (who !== 'crane') m.print(engraved(names[who], false, 144), 0.17, 0.087, { at: [0, -h / 2 - 0.045, 0.0455], scale: 0.8 });
  else m.box(0.13, 0.05, 0.002, M.steel(0x8a6a30, { wear: 0.9 }), { at: [0, -h / 2 - 0.045, 0.046], mid: true, bevel: 0 });
  // Picture light on a brass arm
  m.tube([[0, h / 2 + 0.05, 0.02], [0, h / 2 + 0.12, 0.05], [0, h / 2 + 0.13, 0.14]], 0.006, BRASS);
  m.lathe([[0.022, 0], [0.024, 0.01], [0.024, 0.25], [0.022, 0.26]], BRASS, { at: [0.13, h / 2 + 0.13, 0.145], rot: [0, 0, 90], sides: 12 });
  m.box(0.22, 0.006, 0.02, M.glow(DIAL_LIGHT, 1.8), { at: [0, h / 2 + 0.107, 0.145], mid: true, bevel: 0 });
  m.light([0, h / 2 + 0.06, 0.2], DIAL_LIGHT, 0.7, 2, [0, -1, -0.5]);
});

/** Patch in the same oils and the same frame, a little crooked. Painted by Pim. */
export const portraitPatch = prop((m) => {
  frameOf(m, 0.5, 0.636);
  m.print(PORTRAIT_PATCH, 0.5, 0.636, { at: [0, 0, 0.012] });
  m.print(engraved(['M-08', 'Everything else'], false, 144), 0.136, 0.07, { at: [0, -0.363, 0.0455] });
});

/** Framed group photograph of the watch, 0.7 m wide, one face scratched out */
export const groupPhoto = prop((m) => {
  frameOf(m, 0.66, 0.454);
  m.print(GROUP_PHOTO, 0.66, 0.454, { at: [0, 0, 0.012] });
  m.box(0.655, 0.449, 0.002, M.glass(0xc8d4d4, 0.06), { at: [0, 0, 0.018], mid: true, bevel: 0 });
});

/** Sporting cup: 0 tall with handles, 1 bowl, 2 a small ball on a stick; height about 0.3 m */
export const trophyCup = prop((m, kind: number = 0) => {
  const gold = kind === 1 ? M.polished(0xa3a6a4, { rough: 0.2 }) : M.polished(0xa8803a, { rough: 0.18 });
  m.cyl(0.05, 0.045, WALNUT_DARK, { sides: 18, bevel: 0.006 });
  m.box(0.05, 0.018, 0.004, BRASS, { at: [0, 0.013, 0.049], bevel: 0 });
  if (kind === 0) {
    m.lathe([[0.034, 0], [0.028, 0.01], [0.009, 0.03], [0.012, 0.045], [0.008, 0.06], [0.03, 0.09], [0.055, 0.14], [0.06, 0.22], [0.066, 0.225], [0.056, 0.22], [0.05, 0.15], [0, 0.1]], gold, { at: [0, 0.045, 0], sides: 22, crease: 45 });
    for (const s of [-1, 1]) m.tube([[s * 0.056, 0.255, 0], [s * 0.1, 0.26, 0], [s * 0.095, 0.2, 0], [s * 0.045, 0.155, 0]], 0.0055, gold);
  } else if (kind === 1) {
    m.lathe([[0.04, 0], [0.034, 0.01], [0.012, 0.024], [0.014, 0.04], [0.06, 0.07], [0.09, 0.11], [0.094, 0.112], [0.084, 0.108], [0, 0.062]], gold, { at: [0, 0.045, 0], sides: 26, crease: 45 });
  } else {
    m.lathe([[0.03, 0], [0.024, 0.01], [0.007, 0.03], [0.006, 0.12], [0.014, 0.13]], gold, { at: [0, 0.045, 0], sides: 12 });
    m.ball(0.036, M.gloss(0x16171b, { rough: 0.1 }), { at: [0, 0.21, 0], sides: 16 });
  }
});

/** Trophy cabinet, 1.5 m wide and 1.95 m high: glass doors, three lit shelves of cups, most of them for bowling */
export const trophyCabinet = prop((m) => {
  const [w, h, d] = [1.5, 1.95, 0.42];
  m.box(w, 0.42, d, WALNUT, { at: [0, 0.05, 0], bevel: 0.012 });
  m.box(w - 0.06, 0.06, d - 0.06, WALNUT_DARK);
  for (const s of [-1, 1]) {
    m.box(0.035, h - 0.5, d - 0.02, WALNUT, { at: [s * (w / 2 - 0.018), 0.46, -0.01], bevel: 0.006 });
    m.box(w / 2 - 0.05, 0.33, 0.014, WALNUT, { at: [s * (w / 4 - 0.005), 0.1, d / 2], bevel: 0.006 });
    m.ball(0.013, BRASS, { at: [s * 0.05, 0.28, d / 2 + 0.024], sides: 8 });
  }
  m.box(w - 0.04, h - 0.5, 0.016, M.cloth(0x1f3a2c), { at: [0, 0.46, -d / 2 + 0.01], bevel: 0 });
  m.box(w + 0.07, 0.05, d + 0.05, WALNUT, { at: [0, h - 0.06, 0], bevel: 0.018 });
  m.box(w - 0.1, 0.01, 0.03, M.glow(DIAL_LIGHT, 2), { at: [0, h - 0.071, d / 2 - 0.07], bevel: 0 });
  const kinds = [[2, 0, 2, 1, 2], [0, 2, 1, 0, 2], [1, 2, 0, 2, 0]];
  for (let j = 0; j < 3; j++) {
    const y = 0.5 + j * 0.46;
    m.box(w - 0.08, 0.012, d - 0.06, j ? M.glass(0xa8c4bc, 0.3) : WALNUT, { at: [0, y - 0.012, 0], bevel: 0.002 });
    for (let i = 0; i < 5; i++) {
      if (j === 1 && i === 2) {
        // The one nobody could win from Rourke
        m.box(0.24, 0.02, 0.2, M.cloth(0x4c1f17), { at: [0, y, 0] });
        m.add(trophyCup(0), { at: [0, y + 0.02, 0], scale: 1.25 });
        continue;
      }
      m.add(trophyCup(kinds[j][i]), { at: [(i - 2) * 0.265, y, (i % 2) * 0.06 - 0.04], rot: [0, i * 23, 0], scale: 0.9 + ((i * 7 + j) % 3) * 0.1 });
    }
  }
  m.print(tapeLabel('Best excuse, year 6'), 0.2, 0.024, { at: [0.265, 0.512, 0.13], rot: [-20, 0, 0] });
  // Doors
  for (const s of [-1, 1]) {
    const cw = w / 2 - 0.03;
    m.plate(roundRect(cw, h - 0.55, 0.004, 1), 0.022, WALNUT, { at: [s * (w / 4 - 0.006), 0.46 + (h - 0.55) / 2, d / 2 - 0.022], holes: [roundRect(cw - 0.09, h - 0.64, 0.004, 1)], bevel: 0.006 });
    m.box(cw - 0.08, h - 0.63, 0.004, M.glass(0xb8ccc8, 0.09), { at: [s * (w / 4 - 0.006), 0.5, d / 2 - 0.011], bevel: 0 });
    m.ball(0.012, BRASS, { at: [s * 0.045, 1.1, d / 2 + 0.014], sides: 8 });
  }
  m.light([0, h - 0.25, d / 2 + 0.1], DIAL_LIGHT, 1, 2.6);
  m.solid(w, h, d);
});

/** Who is awake: a walnut board with sliding brass tags, everybody pushed over to "asleep", one still "awake", and one slot with no tag in it */
export const inOutBoard = prop((m) => {
  const names = ['Strand', 'Brandt', 'Marchetti', 'Vel', 'Noor', 'Halloran', 'Bertrand', 'Rourke', 'Winters', 'Kovac', '', 'Pim', 'M-08'];
  const [w, rh] = [0.78, 0.062];
  const h = names.length * rh + 0.17;
  m.plate(roundRect(w, h, 0.02), 0.03, WALNUT, { at: [0, h / 2, 0], bevel: 0.01 });
  m.print(printOnce('in-out-head', 256, 40, (g, pw) => {
    text(g, 'Awake', 96, 28, 24, '#d8b45c', { font: FONT.serif, align: 'center' });
    text(g, 'Asleep', pw - 44, 28, 24, '#d8b45c', { font: FONT.serif, align: 'center' });
  }), 0.74, 0.1156, { at: [0.0, h - 0.065, 0.032] });
  names.forEach((name, i) => {
    const y = h - 0.155 - i * rh;
    m.box(w - 0.08, 0.034, 0.004, M.paint(0x120c07, { wear: 0 }), { at: [0, y, 0.03], mid: true, bevel: 0 });
    if (!name) return;
    const awake = name === 'M-08';
    m.print(engraved([name], false, 144, 34), 0.18, 0.0425, { at: [awake ? -0.1 : 0.24, y, 0.0425] });
    m.box(0.186, 0.046, 0.008, BRASS, { at: [awake ? -0.1 : 0.24, y, 0.0375], mid: true, bevel: 0.002 });
  });
});

// ---------------------------------------------------------------- rails, stairs, galleries

/** Brass stanchion with a ball on top, 1.0 m, for rails and ropes */
export const stanchion = prop((m, h: number = 1.0) => {
  m.lathe([[0, 0], [0.07, 0], [0.07, 0.012], [0.05, 0.025], [0.02, 0.045], [0.017, 0.08], [0.015, h * 0.5 - 0.03], [0.026, h * 0.5 - 0.015], [0.026, h * 0.5 + 0.015], [0.015, h * 0.5 + 0.03], [0.015, h - 0.1], [0.022, h - 0.085], [0.016, h - 0.066]], BRASS, { sides: 12, crease: 40 });
  m.ball(0.034, M.polished(TINT.brass, { rough: 0.2 }), { at: [0, h - 0.034, 0], sides: 14 });
});

/** Straight railing along X, `len` metres, 1.0 m high: stanchions with brass balls, walnut top rail, two brass bars. Stops Patch. */
export const railing = prop((m, len: number = 2.4, posts: boolean = true) => {
  const n = Math.max(1, Math.round(len / 1.2));
  if (posts) for (let i = 0; i <= n; i++) m.add(stanchion(1.02), { at: [(i / n - 0.5) * len, 0, 0] });
  for (const y of [0.27, 0.51, 0.75]) m.tube([[-len / 2, y, 0], [len / 2, y, 0]], 0.009, BRASS, { sides: 7 });
  m.lathe([[0.022, 0], [0.024, 0.005], [0.024, len - 0.005], [0.022, len]], WALNUT, { at: [-len / 2, 0.94, 0], rot: [0, 0, -90], sides: 10, scale: [0.8, 1, 1.3] });
  m.solid(len, 1.0, 0.1);
});

/** Curved railing round the origin, radius `r`, from angle `from` to `to` (degrees, 0 = +Z, 90 = +X) */
export const railingCurve = prop((m, r: number = 3, from: number = -45, to: number = 45) => {
  const span = ((to - from) * Math.PI * r) / 180;
  const n = Math.max(1, Math.round(span / 1.2));
  const bend = (y: number, k: number): V3[] => Array.from({ length: k + 1 }, (_, i) => onRing(r, from + ((to - from) * i) / k, y));
  for (let i = 0; i <= n; i++) m.add(stanchion(1.02), { at: onRing(r, from + ((to - from) * i) / n) });
  const k = Math.max(4, Math.round(span / 0.35));
  for (const y of [0.27, 0.51, 0.75]) m.tube(bend(y, k), 0.009, BRASS, { segments: k, sides: 6 });
  m.tube(bend(0.94, k), 0.024, WALNUT, { segments: k, sides: 9 });
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * (i + 0.5)) / n;
    m.solid(span / n + 0.05, 1.0, 0.12, onRing(r, a), a);
  }
});

/** Two brass posts with a velvet rope between them, `len` metres apart */
export const ropeBarrier = prop((m, len: number = 1.6, color: number = 0x4c1712) => {
  for (const s of [-1, 1]) {
    m.lathe([[0, 0], [0.15, 0], [0.15, 0.012], [0.1, 0.03], [0.024, 0.05], [0.018, 0.08], [0.018, 0.84], [0.03, 0.85], [0.03, 0.9], [0.02, 0.91]], BRASS, { at: [(s * len) / 2, 0, 0], sides: 18 });
    m.ball(0.036, M.polished(TINT.brass, { rough: 0.2 }), { at: [(s * len) / 2, 0.94, 0], sides: 14 });
    m.lathe([[0.013, 0], [0.02, 0.01], [0.02, 0.05], [0.013, 0.06]], BRASS, { at: [s * (len / 2 - 0.03), 0.87, 0], rot: [0, 0, s * 62], sides: 10 });
  }
  m.tube([[-len / 2 + 0.03, 0.87, 0], [-len / 4, 0.68, 0], [0, 0.61, 0], [len / 4, 0.68, 0], [len / 2 - 0.03, 0.87, 0]], 0.018, M.cloth(color), { sides: 9, segments: 18 });
  m.solid(len, 0.95, 0.12);
});

/** Spiral staircase, `h` metres high and 1.7 m across, iron treads on a brass column with a walnut rail; you step on at +Z. `turn` is how far it winds, in degrees. */
export const spiralStair = prop((m, h: number = 4.2, turn: number = 400) => {
  const n = Math.round(h / 0.2);
  const R = 0.84;
  m.cyl(0.06, h + 1.05, ENAMEL, { sides: 16 });
  m.lathe([[0, 0], [0.2, 0], [0.2, 0.02], [0.1, 0.05], [0.062, 0.1]], IRON, { sides: 20 });
  m.ball(0.07, M.polished(TINT.brass, { rough: 0.2 }), { at: [0, h + 1.1, 0], sides: 16 });
  const step = turn / n;
  const wedge: V2[] = [[0.05, -0.05], [0.3, -0.13], [R, -0.235], ...arc(0, 0, R, -13, 13, 4).slice(1, 4), [R, 0.235], [0.3, 0.13], [0.05, 0.05]];
  // Three rows of holes let the light through
  const holes: V2[][] = [];
  for (const r of [0.42, 0.58, 0.72]) for (const k of r > 0.5 ? [-1, 0, 1] : [-0.5, 0.5]) holes.push(roundRect(0.09, 0.05, 0.02, 2).map(([x, y]): V2 => [x + r, y + k * 0.1]));
  for (let i = 0; i < n; i++) {
    const a = i * step;
    const y = ((i + 1) * h) / n;
    m.plate(wedge, 0.022, IRON, { at: [0, y - 0.022, 0], rot: [-90, a - 90, 0], bevel: 0.004, holes });
    m.lathe([[0.062, 0], [0.078, 0.005], [0.078, 0.075], [0.062, 0.08]], BRASS, { at: [0, y - 0.09, 0], sides: 12 });
    m.plate([[0.06, 0], [0.55, 0], [0.06, -0.07]], 0.012, IRON, { at: [Math.sin((a * Math.PI) / 180) * 0, y - 0.022, 0], rot: [0, a - 90, 0], bevel: 0.002 });
    const p = onRing(R - 0.03, a + 9, y);
    m.tube([p, [p[0], y + 0.88 + (step / 360) * 0, p[2]]], 0.0075, BRASS, { sides: 6 });
  }
  const rail = (off: number): V3[] => Array.from({ length: n * 2 + 1 }, (_, i) => onRing(R - 0.03, (i / 2) * step + 9, ((i / 2 + 1) * h) / n + off));
  m.tube(rail(0.89).slice(0, -2), 0.02, WALNUT, { segments: n * 3, sides: 8 });
  m.solid(1.3, h, 1.3).solid(1.62, h, 0.7).solid(0.7, h, 1.62);
});

/** Gallery along a wall: a walnut walkway `len` long and `depth` deep on scrolled brackets, brass rail in front, lamps under it. The deck is at y = 0, the wall at z = 0. */
export const galleryDeck = prop((m, len: number = 3.2, depth: number = 1.3, rail: boolean = true) => {
  const n = Math.round(depth / 0.14);
  for (let i = 0; i < n; i++) m.box(len, 0.035, depth / n - 0.006, WALNUT, { at: [0, -0.035, ((i + 0.5) * depth) / n], bevel: 0.004 });
  m.box(len, 0.18, 0.05, ENAMEL, { at: [0, -0.2, depth + 0.012], bevel: 0.01 });
  for (const y of [-0.195, -0.045]) m.box(len, 0.018, 0.012, BRASS, { at: [0, y, depth + 0.042], bevel: 0.004 });
  m.box(len, 0.12, 0.05, ENAMEL_DARK, { at: [0, -0.16, 0.025] });
  const k = Math.max(1, Math.round(len / 1.6));
  for (let i = 0; i <= k; i++) {
    const x = (i / k - 0.5) * (len - 0.12);
    const s = depth * 0.86;
    m.plate([[0, -0.036], [s, -0.036], [s, -0.12], ...arc(s, -s * 0.9, s * 0.72, 90, 168, 9), [0.06, -s * 0.95], [0, -s * 0.95]], 0.05, ENAMEL, { at: [x + 0.025, 0, 0], rot: [0, -90, 0], bevel: 0.01 });
    m.geo(wheelRim(s * 0.16, 0.012, 20), BRASS, { at: [x, -0.12 - s * 0.2, s * 0.24], rot: [0, 90, 0] });
    if (i < k) {
      const lx = x + (len - 0.12) / k / 2;
      m.lathe([[0.09, 0], [0.085, 0.03], [0.05, 0.05]], BRASS, { at: [lx, -0.09, depth * 0.55], sides: 18 });
      m.lathe([[0, -0.03], [0.05, -0.02], [0.082, 0.004]], M.glow(DIAL_LIGHT, 2), { at: [lx, -0.09, depth * 0.55], sides: 16, crease: 60 });
      m.light([lx, -0.2, depth * 0.55], 0xffcf98, 1.5, 6, [0, -1, 0]);
    }
  }
  if (rail) m.add(railing(len), { at: [0, 0, depth - 0.06] });
});

/** Fluted column with a brass foot and head, `h` metres high, 0.5 m thick */
export const galleryColumn = prop((m, h: number = 4.2) => {
  m.lathe([[0, 0], [0.33, 0], [0.33, 0.12], [0.29, 0.16], [0.27, 0.24], [0, 0.24]], WALNUT, { sides: 28 });
  m.lathe([[0.3, 0], [0.31, 0.015], [0.31, 0.04], [0.26, 0.09], [0.24, 0.09]], BRASS, { at: [0, 0.22, 0], sides: 28 });
  const flutes = Array.from({ length: 64 }, (_, i): V2 => {
    const a = (i / 64) * Math.PI * 2;
    const r = 0.235 - (i % 4 === 0 ? 0 : i % 4 === 2 ? 0.03 : 0.02);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  m.plate(flutes, h - 0.62, ENAMEL, { at: [0, 0.3, 0], rot: [-90, 0, 0], bevel: 0 });
  m.lathe([[0.24, 0], [0.26, 0.02], [0.24, 0.05], [0.25, 0.1], [0.33, 0.24], [0.35, 0.26], [0.35, 0.33], [0, 0.33]], BRASS, { at: [0, h - 0.33, 0], sides: 28 });
  m.solid(0.56, h, 0.56);
});

/** Observation bench, `len` metres: walnut slats on brass swan-neck ends, leather roll for the head. It faces +Z. */
export const observationBench = prop((m, len: number = 1.8) => {
  const ends = Math.max(2, Math.round(len / 1.3) + 1);
  for (let i = 0; i < ends; i++) {
    const x = (i / (ends - 1) - 0.5) * (len - 0.16);
    m.tube([[x, 0.02, 0.26], [x, 0.36, 0.27], [x, 0.43, 0.22], [x, 0.4, -0.14], [x, 0.5, -0.27], [x, 0.92, -0.42]], 0.018, BRASS, { corner: 0.12 });
    m.tube([[x, 0.4, -0.1], [x, 0.2, -0.22], [x, 0.02, -0.36]], 0.018, BRASS, { corner: 0.1 });
    for (const z of [0.26, -0.36]) m.lathe([[0, 0], [0.045, 0], [0.045, 0.012], [0.02, 0.03]], BRASS, { at: [x, 0, z], sides: 12 });
  }
  const line: Array<[number, number, number]> = [[0.23, 0.435, 0], [0.155, 0.428, 3], [0.08, 0.421, 5], [0.005, 0.415, 5], [-0.07, 0.411, 3], [-0.145, 0.42, -12], [-0.245, 0.51, -70], [-0.275, 0.59, -70], [-0.302, 0.67, -70], [-0.33, 0.75, -70]];
  for (const [z, y, tip] of line) m.box(len, 0.022, 0.062, WALNUT, { at: [0, y + 0.018, z], rot: [-tip, 0, 0], mid: true, bevel: 0.006 });
  m.cyl(0.052, len - 0.1, OXBLOOD, { at: [-(len - 0.1) / 2, 0.865, -0.365], rot: [0, 0, -90], sides: 14, bevel: 0.02 });
  m.solid(len, 0.46, 0.62, [0, 0, -0.06]).solid(len, 0.45, 0.16, [0, 0.46, -0.34]);
});

// ---------------------------------------------------------------- safes and lockers

/** Captain's safe, 0.75 x 1.15 m: enamel with a gold line, dial and spoked handle. `open` swings the door wide: nothing inside but the mark in the felt where something lay. */
export const safe = prop((m, open: boolean = false) => {
  const [w, h, d] = [0.76, 1.12, 0.68];
  const y = 0.07;
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.lathe([[0, 0], [0.04, 0], [0.05, 0.03], [0.04, 0.075]], BRASS, { at: [x * (w / 2 - 0.09), 0, z * (d / 2 - 0.09)], sides: 12 });
  const t = 0.09;
  m.box(w, t, d, ENAMEL, { at: [0, y, 0], bevel: 0.016 }).box(w, t, d, ENAMEL, { at: [0, y + h - t, 0], bevel: 0.016 });
  for (const s of [-1, 1]) m.box(t, h - 0.04, d, ENAMEL, { at: [s * (w / 2 - t / 2), y + 0.02, 0], bevel: 0.016 });
  m.box(w - 0.04, h - 0.04, t, ENAMEL, { at: [0, y + 0.02, -d / 2 + t / 2], bevel: 0.016 });
  const [iw, ih] = [w - t * 2, h - t * 2];
  const felt = M.cloth(0x1f3a2c);
  m.box(iw, ih, 0.01, felt, { at: [0, y + t, -d / 2 + t + 0.004], bevel: 0 });
  for (const s of [-1, 1]) m.box(0.008, ih, d - t - 0.02, felt, { at: [s * (iw / 2 - 0.004), y + t, 0.04], bevel: 0 });
  for (const k of [0, 0.46, 0.74]) m.box(iw, 0.016, d - t - 0.04, felt, { at: [0, y + t + k * ih, 0.03], bevel: 0.003 });
  // The clean oblong in the dust
  m.box(0.3, 0.002, 0.21, M.cloth(0x2c5640), { at: [0.05, y + t + 0.46 * ih + 0.016, 0.08], rot: [0, 9, 0], bevel: 0 });
  const door = (p: Model): void => {
    // Hinge on the left at x = 0, door runs to +X, its front at z = 0.08
    p.box(w - 0.03, h - 0.03, 0.08, ENAMEL, { at: [(w - 0.03) / 2, 0, 0.04], bevel: 0.02 });
    p.box(iw - 0.02, ih - 0.02, 0.06, M.steel(0x9ba09f, { rough: 0.25 }), { at: [w / 2 - 0.015, t - 0.01, -0.025], bevel: 0.012 });
    for (const k of [0.2, 0.5, 0.8]) for (const s of [0, 1]) if (s) p.cyl(0.02, 0.05, CHROME, { at: [w / 2 - 0.015 + iw / 2 - 0.03, h * k, -0.025], rot: [0, 0, -90], sides: 12 });
    for (const [a, b] of [[0.62, 0.95], [0.6, 0.93]].slice(0, 1)) p.plate(roundRect(a, b, 0.05), 0.003, M.steel(0xa07c38, { rough: 0.3 }), { at: [w / 2 - 0.015, h / 2 - 0.015, 0.079], bevel: 0, holes: [roundRect(a - 0.016, b - 0.016, 0.044)] });
    const [cx, cy] = [w / 2 - 0.015, h / 2 + 0.12];
    p.lathe([[0.085, 0], [0.085, 0.008], [0.06, 0.012], [0.055, 0.04], [0.048, 0.046], [0, 0.046]], CHROME, { at: [cx, cy, 0.08], rot: [90, 0, 0], sides: 30 });
    for (let i = 0; i < 20; i++) p.box(0.0025, i % 5 ? 0.009 : 0.016, 0.001, BLACK, { at: [cx + Math.sin(i * 0.314) * 0.071, cy + Math.cos(i * 0.314) * 0.071, 0.0915], rot: [0, 0, -i * 18], mid: true, bevel: 0 });
    p.cyl(0.036, 0.05, BRASS, { at: [cx, cy - 0.24, 0.08], rot: [90, 0, 0], sides: 18 });
    for (const a of [30, 150, 270]) {
      const [ax, ay] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
      p.tube([[cx, cy - 0.24, 0.115], [cx + ax * 0.13, cy - 0.24 + ay * 0.13, 0.125]], 0.011, BRASS);
      p.ball(0.02, BRASS, { at: [cx + ax * 0.135, cy - 0.24 + ay * 0.135, 0.126], sides: 12 });
    }
    p.print(engraved(['Captain only', 'yes, you too, Mags'], false, 224), 0.24, 0.0793, { at: [cx, h - 0.2, 0.0825] });
  };
  tilted(m, [-w / 2 + 0.015, y + 0.015, d / 2], [0, open ? -118 : 0, 0], door);
  for (const k of [0.16, 0.84]) m.cyl(0.022, 0.14, BRASS, { at: [-w / 2 + 0.002, y + h * k - 0.07, d / 2 + 0.03], sides: 12 });
  m.solid(w, h + y, d + 0.08);
});

/** Weapons locker, 1.2 m wide and 2.0 m high, doors open, every peg empty, each gun's outline painted behind it, and a polite note */
export const weaponsLocker = prop((m) => {
  const [w, h, d] = [1.2, 2.0, 0.42];
  m.box(w - 0.06, 0.08, d - 0.06, IRON);
  m.box(w, h - 0.08, 0.03, ENAMEL, { at: [0, 0.08, -d / 2 + 0.015] });
  for (const s of [-1, 1]) m.box(0.035, h - 0.08, d, ENAMEL, { at: [s * (w / 2 - 0.018), 0.08, 0], bevel: 0.01 });
  for (const y of [0.08, h - 0.04]) m.box(w, 0.04, d, ENAMEL, { at: [0, y, 0], bevel: 0.01 });
  m.box(w - 0.08, h - 0.2, 0.012, WALNUT, { at: [0, 0.14, -d / 2 + 0.036], bevel: 0 });
  m.box(w - 0.08, 0.03, d - 0.06, WALNUT, { at: [0, 0.42, 0] });
  m.print(printOnce('gun-shapes', 320, 384, (g) => {
    // Silhouettes where the guns belong, the way a workshop marks its hooks
    g.fillStyle = '#b6a988';
    const gun = (x: number, y: number, s: number, pts: V2[]): void => {
      g.beginPath();
      pts.forEach(([a, b], i) => (i ? g.lineTo(x + a * s, y + b * s) : g.moveTo(x + a * s, y + b * s)));
      g.fill();
    };
    const rifle: V2[] = [[0, 8], [22, 4], [26, 0], [62, 0], [64, 4], [100, 4], [100, 9], [66, 10], [60, 13], [50, 14], [48, 26], [40, 26], [40, 14], [30, 14], [24, 24], [16, 24], [20, 13], [2, 18]];
    const pistol: V2[] = [[0, 0], [44, 0], [44, 9], [22, 10], [18, 28], [6, 28], [10, 10], [0, 9]];
    for (let i = 0; i < 4; i++) gun(26, 34 + i * 58, 2.7, rifle);
    gun(28, 280, 2.2, pistol);
    gun(178, 280, 2.2, pistol);
  }), 1.05, 1.26, { at: [0, 1.17, -d / 2 + 0.0435] });
  for (let i = 0; i < 4; i++) for (const x of [-0.27, 0.2]) m.tube([[x, 1.63 - i * 0.19, -d / 2 + 0.04], [x, 1.62 - i * 0.19, -d / 2 + 0.13], [x, 1.66 - i * 0.19, -d / 2 + 0.14]], 0.008, BRASS, { corner: 0.02 });
  m.print(scrap(['DEAR OFFICERS,', 'I HAVE BORROWED', 'ALL OF THEM.', 'WILL WIPE DOWN', 'BEFORE RETURN.', 'M-08'], { font: FONT.marker, size: 20, w: 200, color: '#ddd2b0' }), 0.3, 0.258, { at: [0.16, 1.12, -d / 2 + 0.05], rot: [0, 0, 4] });
  m.lathe([[0, 0], [0.008, 0.004], [0, 0.008]], M.gloss(0x8a2f1e), { at: [0.16, 1.235, -d / 2 + 0.05], rot: [90, 0, 0], sides: 8 });
  // Two empty ammunition boxes and one cartridge
  for (const x of [-0.36, -0.08]) {
    m.box(0.22, 0.16, 0.2, M.paint(TINT.olive, { wear: 0.7 }), { at: [x, 0.12, -0.02], rot: [0, x * 20, 0], bevel: 0.008 });
    m.box(0.19, 0.004, 0.17, M.paint(0x0c0e0c), { at: [x, 0.279, -0.02], rot: [0, x * 20, 0], bevel: 0 });
  }
  m.lathe([[0, 0], [0.01, 0], [0.01, 0.045], [0.006, 0.05], [0, 0.05]], BRASS, { at: [0.3, 0.132, 0.05], rot: [90, 30, 0], sides: 10 });
  for (const s of [-1, 1]) {
    tilted(m, [s * (w / 2 - 0.01), 0.1, d / 2], [0, s * 104, 0], (p) => {
      p.box(w / 2 - 0.02, h - 0.14, 0.028, ENAMEL, { at: [-s * (w / 4 - 0.01), 0, 0], bevel: 0.008 });
      for (const y of [0.4, 1.0, 1.55]) p.box(w / 2 - 0.12, 0.3, 0.008, ENAMEL_DARK, { at: [-s * (w / 4 - 0.01), y - 0.2, 0.014], bevel: 0.004 });
      if (s > 0) {
        handle(p, -w / 2 + 0.09, 1.0, 0.16, BRASS, 0.018, 90);
        p.print(tapeLabel('Empty is not a colour. T.V.'), 0.3, 0.024, { at: [-0.29, 1.68, 0.0155] });
      }
    });
  }
  m.box(w - 0.2, 0.01, 0.03, M.glow(DIAL_LIGHT, 1.4), { at: [0, h - 0.052, 0.12], bevel: 0 });
  m.light([0, h - 0.25, 0.25], DIAL_LIGHT, 0.8, 2.4);
  m.solid(w, h, d);
});

/** Emergency suit hanging limp from a hook, helmet left off; hook at y = 0, 1.55 m long. `size` 0.6 is Pim's. */
export const emergencySuit = prop((m, color: number = 0x8a5a1e) => {
  const cloth = M.cloth(color, { rough: 0.8, wear: 0.6 });
  // Body: an oval sleeve that narrows at the waist and is hollow at the neck
  m.surface(22, 14, (u, v) => {
    const a = -u * Math.PI * 2;
    const y = -0.1 - (1 - v) * 0.68;
    const w = 0.115 + 0.105 * Math.sin(Math.min(1, (1 - v) * 3.2) * 1.45) - 0.045 * Math.exp(-(((1 - v - 0.68) / 0.14) ** 2));
    const fold = Math.sin(a * 5 + v * 9) * 0.008 + Math.sin(v * 38 + a) * 0.005;
    return [Math.cos(a) * (w + fold), y, Math.sin(a) * (w * 0.56 + fold)];
  }, cloth, { leaf: true, closeU: true });
  m.lathe([[0.125, -0.02], [0.13, 0], [0.13, 0.025], [0.11, 0.035]], CHROME, { at: [0, -0.115, 0], sides: 22, scale: [1, 1, 0.62] });
  for (const s of [-1, 1]) {
    const limb = (pts: V3[], r0: number, r1: number): void => void m.tube(pts, r0, cloth, { r2: r1, sides: 12, segments: 14 });
    limb([[s * 0.16, -0.18, 0], [s * 0.235, -0.3, 0.01], [s * 0.25, -0.5, 0.03], [s * 0.24, -0.72, 0.04]], 0.062, 0.05);
    m.lathe([[0.052, 0], [0.056, 0.006], [0.056, 0.026], [0.052, 0.032]], CHROME, { at: [s * 0.24, -0.755, 0.043], sides: 14 });
    // Glove, empty
    m.tube([[s * 0.24, -0.75, 0.043], [s * 0.238, -0.83, 0.05], [s * 0.236, -0.9, 0.055]], 0.04, M.rubber(0x26292b), { r2: 0.022, sides: 9 });
    limb([[s * 0.09, -0.74, 0], [s * 0.105, -0.95, 0.012], [s * 0.1, -1.18, -0.004], [s * 0.105, -1.38, 0.0]], 0.092, 0.07);
    m.tube([[s * 0.105, -1.36, 0], [s * 0.107, -1.46, 0.0]], 0.072, M.rubber(0x26292b), { sides: 12 });
    m.box(0.11, 0.075, 0.25, M.rubber(0x26292b), { at: [s * 0.108, -1.52, 0.05], rot: [10, s * 5, 0], bevel: 0.03 });
    m.box(0.055, 0.02, 0.09, M.cloth(0xb9b09a), { at: [s * 0.24, -0.45, 0.075], mid: true, bevel: 0.004 });
  }
  // Chest pack, hoses, stripe
  m.box(0.2, 0.15, 0.07, M.paint(0x9d957f, { wear: 0.6 }), { at: [0, -0.42, 0.12], bevel: 0.015 });
  gauge(m, -0.05, -0.34, 0.024, 0, 0.8, 0.156);
  for (const [i, x] of [0.02, 0.06].entries()) knob(m, x, -0.34, 0.014, i * 90, 0.156);
  for (const s of [-1, 1]) m.tube([[s * 0.06, -0.29, 0.13], [s * 0.1, -0.2, 0.13], [s * 0.1, -0.13, 0.05]], 0.011, M.rubber(0x1c1f22));
  m.box(0.28, 0.035, 0.004, M.cloth(0xc4bb9f), { at: [0, -0.56, 0.127], mid: true, bevel: 0 });
  m.tube([[-0.11, -0.1, 0], [0, 0, 0], [0.11, -0.1, 0]], 0.006, CHROME, { corner: 0.02 });
});

/** Cabinet of emergency suits behind glass: `n` hooks (0.62 m each), helmets on the shelf above, 2.35 m high. The last suit is a child's. */
export const suitLocker = prop((m, n: number = 3) => {
  const w = n * 0.62 + 0.1;
  const [h, d] = [2.35, 0.56];
  m.box(w - 0.06, 0.1, d - 0.06, IRON);
  m.box(w, h - 0.1, 0.03, ENAMEL_DARK, { at: [0, 0.1, -d / 2 + 0.015] });
  for (const s of [-1, 1]) m.box(0.05, h - 0.1, d, ENAMEL, { at: [s * (w / 2 - 0.025), 0.1, 0], bevel: 0.012 });
  for (const y of [0.1, h - 0.06]) m.box(w, 0.06, d, ENAMEL, { at: [0, y, 0], bevel: 0.012 });
  m.box(w - 0.08, 0.025, d - 0.06, M.steel(0x7d8385), { at: [0, 1.9, 0], bevel: 0.004 });
  m.tube([[-w / 2 + 0.05, 1.83, -0.03], [w / 2 - 0.05, 1.83, -0.03]], 0.012, BRASS);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.62;
    const small = i === n - 1 && n > 1;
    const s = small ? 0.62 : 1;
    m.tube([[x, 1.83, -0.03], [x, 1.8, -0.03], [x, 1.77, 0.0]], 0.007, CHROME);
    m.add(emergencySuit(), { at: [x, 1.78, 0], rot: [0, i * 9 - 6, 0], scale: s });
    // Helmet with a glass face
    const hy = 1.928 + 0.15 * s;
    m.ball(0.145 * s, M.paint(small ? 0xa8832a : 0xa39c88, { rough: 0.35, wear: 0.6 }), { at: [x, hy, -0.02], sides: 22 });
    m.lathe([[0.12 * s, 0], [0.13 * s, 0.01], [0.13 * s, 0.03], [0.11 * s, 0.04]], CHROME, { at: [x, 1.925, -0.02], sides: 20 });
    m.ball(0.112 * s, M.gloss(0x1b2a30, { rough: 0.05 }), { at: [x, hy, 0.034 * s], sides: 18, scale: [1.05, 0.85, 1.08] });
    m.geo(wheelRim(0.108 * s, 0.009, 26), CHROME, { at: [x, hy, 0.075 * s], scale: [1.05, 0.86, 1] });
    if (small) m.print(scrap(['Pim'], { size: 34, w: 96, color: '#d3b84a', ink: '#4a2a10', font: FONT.marker }), 0.1, 0.0675, { at: [x, 1.885, d / 2 - 0.045], rot: [0, 0, 5] });
  }
  // Glass front in a brass frame, a hammer that nobody needed
  m.box(w - 0.08, h - 0.22, 0.006, M.glass(0xa9c0c0, 0.1), { at: [0, 0.16, d / 2 - 0.03], bevel: 0 });
  for (let i = 0; i <= n; i++) m.box(0.022, h - 0.2, 0.024, BRASS, { at: [(i / n - 0.5) * (w - 0.08), 0.15, d / 2 - 0.028], bevel: 0.005 });
  m.print(stencilOn(['Emergency suits', 'one size fits Mags'], '#cfc6ad', 320), 0.78, 0.244, { at: [0, 0.42, d / 2 - 0.025] });
  m.box(w - 0.2, 0.012, 0.03, M.glow(0xffe6c4, 1.8), { at: [0, h - 0.074, d / 2 - 0.1], bevel: 0 });
  m.light([0, h - 0.4, d / 2], 0xffe0b8, 1.1, 3);
  m.solid(w, h, d);
});

// ---------------------------------------------------------------- doors and hatches

/** Hand wheel, facing +Z, radius `r`, with a hub: for hatches and valves */
export const handWheel = prop((m, r: number = 0.17, color: number = 0x6a2418) => {
  const mat = M.paint(color, { wear: 0.75 });
  m.geo(wheelRim(r, 0.014, 32), mat, { at: [0, 0, 0.05] });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    m.tube([[0, 0, 0.04], [Math.cos(a) * r, Math.sin(a) * r, 0.05]], 0.009, mat);
  }
  m.lathe([[0.04, 0], [0.036, 0.05], [0.02, 0.06], [0, 0.062]], mat, { rot: [90, 0, 0], sides: 14 });
});

/** Pressure door for a wall, `w` x `h` metres clear, `open` 0 shut to 1 wide open: thick rounded frame, ribbed leaf, hand wheel, round window */
export const pressureDoor = prop((m, w: number = 1.1, h: number = 2.1, open: number = 0) => {
  const f = 0.17;
  const r = 0.28;
  const oy = 0.16;
  const up = (o: V2[], dy: number): V2[] => o.map(([x, y]) => [x, y + dy]);
  m.plate(up(roundRect(w + f * 2, h + f * 2, r + f, 7), h / 2 + oy), 0.14, ENAMEL, { bevel: 0.025, holes: [up(roundRect(w, h, r, 7), h / 2 + oy)] });
  m.plate(up(roundRect(w + 0.1, h + 0.1, r + 0.05, 7), h / 2 + oy), 0.035, BRASS, { at: [0, 0, 0.135], bevel: 0.01, holes: [up(roundRect(w + 0.02, h + 0.02, r + 0.01, 7), h / 2 + oy)] });
  // Bolts round the frame
  const bolts: V2[] = [];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) bolts.push([s * (w / 2 + f * 0.62), oy + 0.35 + (i * (h - 0.7)) / 4]);
  for (const x of [-0.25, 0, 0.25]) for (const y of [oy - f * 0.6, oy + h + f * 0.62]) bolts.push([x, y]);
  for (const [x, y] of bolts) m.cyl(0.022, 0.02, OLD_BRASS, { at: [x, y, 0.14], rot: [90, 0, 0], sides: 6, bevel: 0.004 });
  m.box(w + 0.1, 0.05, 0.3, M.steel(0x7d8385, { wear: 0.8 }), { at: [0, oy - 0.05, 0.12], bevel: 0.012 });
  if (open > 0) m.plate(up(roundRect(w, h, r, 7), h / 2 + oy), 0.004, M.paint(0x06080a, { wear: 0 }), { at: [0, 0, 0.01], bevel: 0 });
  tilted(m, [-w / 2 - 0.01, 0, 0.13], [0, -open * 112, 0], (p) => {
    const cx = w / 2 + 0.01;
    const lift = (o: V2[]): V2[] => o.map(([x, y]) => [x + cx, y + h / 2 + oy]);
    const wy = h * 0.72 + oy;
    const win = arc(cx, wy, 0.13, 0, 342, 19);
    p.plate(lift(roundRect(w + 0.05, h + 0.05, r + 0.02, 7)), 0.07, ENAMEL, { at: [0, 0, 0.0], bevel: 0.018, holes: [win] });
    p.plate(lift(roundRect(w - 0.12, h - 0.12, r - 0.05, 7)), 0.025, ENAMEL, { at: [0, 0, 0.066], bevel: 0.01, holes: [lift(roundRect(w - 0.22, h - 0.22, r - 0.09, 7))] });
    for (const y of [h * 0.18, h * 0.36]) p.box(w - 0.2, 0.05, 0.035, ENAMEL, { at: [cx, oy + y, 0.08], bevel: 0.012 });
    // Window, wheel, locking bars
    p.lathe([[0.17, 0], [0.168, 0.02], [0.14, 0.032], [0.128, 0.028], [0.125, -0.02]], BRASS, { at: [cx, wy, 0.07], rot: [90, 0, 0], sides: 28 });
    p.cyl(0.128, 0.012, M.glass(0x9fc4c0, 0.3), { at: [cx, wy, 0.03], rot: [90, 0, 0], sides: 24, bevel: 0 });
    for (let i = 0; i < 8; i++) p.cyl(0.009, 0.008, OLD_BRASS, { at: [cx + Math.cos(i * 0.785) * 0.153, wy + Math.sin(i * 0.785) * 0.153, 0.094], rot: [90, 0, 0], sides: 6, bevel: 0 });
    p.add(handWheel(0.17), { at: [cx, oy + h * 0.5, 0.075] });
    for (const s of [-1, 1]) {
      p.tube([[cx + s * 0.03, oy + h * 0.5, 0.09], [cx + s * (w / 2 - 0.06), oy + h * 0.5, 0.09]], 0.014, CHROME);
      p.tube([[cx, oy + h * 0.5 + s * 0.03, 0.09], [cx, oy + h * 0.5 + s * 0.24, 0.09]], 0.014, CHROME);
      p.box(0.07, 0.07, 0.05, IRON, { at: [cx + s * (w / 2 - 0.05), oy + h * 0.5, 0.09], mid: true, bevel: 0.01 });
    }
    if (open > 0) p.plate(lift(roundRect(w - 0.04, h - 0.04, r - 0.02, 7)), 0.02, M.rubber(0x1b1e20), { at: [0, 0, -0.018], bevel: 0.006, holes: [win] });
  });
  for (const y of [oy + h * 0.2, oy + h * 0.8]) {
    m.cyl(0.032, 0.2, BRASS, { at: [-w / 2 - 0.04, y - 0.1, 0.17], sides: 14 });
    m.box(0.12, 0.13, 0.05, ENAMEL, { at: [-w / 2 - 0.1, y, 0.15], mid: true, bevel: 0.012 });
  }
  m.solid(w + f * 2, h + 0.3, 0.24, [0, 0, 0.12]);
});

/** Escape pod hatch for a wall, 2.1 m across: round door with a lit window, clamps, a pull handle and good advice. Bottom edge at y = 0. */
export const escapeHatch = prop((m, number: number = 4) => {
  const cy = 1.08;
  m.lathe([[1.06, 0], [1.06, 0.1], [1.02, 0.14], [0.86, 0.16], [0.82, 0.13], [0.82, 0.02]], M.paint(0x8f8872, { wear: 0.55 }), { at: [0, cy, 0], rot: [90, 0, 0], sides: 48 });
  m.lathe([[1.0, 0.13], [0.98, 0.158], [0.9, 0.168], [0.88, 0.15]], M.paint(0xa8741c, { wear: 0.7 }), { at: [0, cy, 0], rot: [90, 0, 0], sides: 48 });
  m.lathe([[0.82, 0.03], [0.8, 0.07], [0.62, 0.11], [0.36, 0.135], [0.3, 0.135], [0.29, 0.1]], M.paint(0x9a937c, { wear: 0.6 }), { at: [0, cy, 0], rot: [90, 0, 0], sides: 48, crease: 22 });
  m.lathe([[0.33, 0.13], [0.32, 0.165], [0.27, 0.17], [0.255, 0.14]], BRASS, { at: [0, cy, 0], rot: [90, 0, 0], sides: 36 });
  // Through the window: a small warm cabin with a seat back and a folded blanket
  m.lathe([[0, 0.05], [0.3, 0.06]], M.glow(0xffb870, 0.7, 'battery'), { at: [0, cy, 0], rot: [90, 0, 0], sides: 30 });
  m.box(0.22, 0.3, 0.02, M.cloth(0x4a2a20), { at: [-0.04, cy - 0.27, 0.075], bevel: 0.008 });
  m.box(0.17, 0.08, 0.02, M.cloth(0x7a8a94), { at: [-0.03, cy - 0.12, 0.09], rot: [0, 0, 5], bevel: 0.008 });
  m.lathe([[0.27, 0.12], [0.18, 0.15], [0, 0.165]], M.glass(0xbcd0cc, 0.16), { at: [0, cy, 0], rot: [90, 0, 0], sides: 28, crease: 60 });
  for (let i = 0; i < 8; i++) {
    const a = i * 45 + 22.5;
    tilted(m, [0, cy, 0], [0, 0, a], (p) => {
      p.box(0.15, 0.24, 0.07, ENAMEL, { at: [0, 0.72, 0.13], bevel: 0.018 });
      p.box(0.05, 0.1, 0.03, BRASS, { at: [0, 0.76, 0.18], bevel: 0.008 });
      p.cyl(0.026, 0.02, IRON, { at: [0, 0.9, 0.165], rot: [90, 0, 0], sides: 6 });
    });
  }
  for (const s of [-1, 1]) handle(m, s * 0.48, cy, 0.34, M.paint(0xa8741c, { wear: 0.8 }), 0.11, 90, 0.08, 0.014);
  m.print(stencilOn([`Pod ${number}`], '#24303a', 224), 0.46, 0.123, { at: [0, cy + 0.44, 0.128], rot: [-12, 0, 0] });
  m.print(stencilOn(['Seats six.', 'Take a jumper.'], '#24303a', 256), 0.4, 0.156, { at: [0, cy - 0.45, 0.126], rot: [12, 0, 0] });
  jewel(m, 0.62, cy + 0.62, 0.03, 0xffd9a0, 2, 'pulse', 0.11);
  m.box(1.0, 0.04, 0.42, M.steel(0x7d8385, { wear: 0.8 }), { at: [0, 0, 0.22], bevel: 0.01 });
  for (let i = 0; i < 6; i++) m.box(0.94, 0.008, 0.02, M.rubber(0x15181a), { at: [0, 0.04, 0.08 + i * 0.06], bevel: 0 });
  m.light([0, cy, 0.45], 0xffb870, 0.9, 3);
  m.solid(2.0, 2.1, 0.2, [0, 0, 0.1]);
});

/** Round hatch in the deck, 1.1 m across, 0.14 m high; `open` stands the lid up and shows a ladder going down into light */
export const deckHatch = prop((m, open: boolean = false) => {
  m.lathe([[0.56, 0], [0.56, 0.05], [0.52, 0.09], [0.44, 0.1], [0.43, 0.08], [0.43, 0.004]], ENAMEL, { sides: 36 });
  for (let i = 0; i < 12; i++) m.cyl(0.018, 0.014, OLD_BRASS, { at: onRing(0.495, i * 30 + 15, 0.094), sides: 6, bevel: 0.003 });
  const lid = (p: Model): void => {
    p.lathe([[0, 0], [0.45, 0], [0.46, 0.015], [0.45, 0.04], [0.3, 0.07], [0, 0.08]], ENAMEL, { at: [0, 0, 0.47], sides: 34, crease: 24 });
    p.add(handWheel(0.16), { at: [0, 0.075, 0.47], rot: [-90, 0, 0] });
    p.box(0.2, 0.04, 0.12, BRASS, { at: [0, 0.0, 0.03], bevel: 0.01 });
    if (open) p.lathe([[0, -0.02], [0.4, -0.02], [0.42, -0.008], [0.42, 0]], M.rubber(0x1b1e20), { at: [0, 0, 0.47], sides: 30 });
  };
  tilted(m, [0, 0.1, -0.47], [open ? -104 : 0, 0, 0], lid);
  if (open) {
    m.lathe([[0, 0.006], [0.43, 0.006]], M.glow(0x3a2a18, 1.4), { sides: 28 });
    m.lathe([[0.43, 0.09], [0.4, 0.007], [0.2, 0.0065]].reverse() as V2[], M.paint(0x0b0d0f), { sides: 28 });
    for (const x of [-0.13, 0.13]) m.tube([[x, 0.02, 0.32], [x, 0.3, 0.36], [x, 0.34, 0.48], [x, 0.1, 0.56]], 0.012, BRASS, { corner: 0.06 });
    m.light([0, 0.3, 0], 0xffb870, 0.9, 3, [0, 1, 0]);
  }
  m.cyl(0.03, 0.26, BRASS, { at: [-0.13, 0.11, -0.47], rot: [0, 0, -90], sides: 12 });
});

// ---------------------------------------------------------------- leisure hours

/** Chess board, 0.36 m, left in the middle of a game played by post: one move a week */
export const chessBoard = prop((m) => {
  m.box(0.38, 0.022, 0.38, WALNUT_DARK, { bevel: 0.005 });
  const s = 0.041;
  for (let i = 0; i < 64; i++) if (((i % 8) + (i >> 3)) % 2) m.box(s, 0.002, s, M.wood(0x9a7a4c), { at: [((i % 8) - 3.5) * s, 0.0215, ((i >> 3) - 3.5) * s], bevel: 0 });
  const [white, black] = [M.wood(0xb39a6c, { rough: 0.35 }), M.wood(0x1c100a, { rough: 0.3 })];
  const man = (c: number, r: number, kind: number, mine: boolean): void => {
    const h = [0.026, 0.034, 0.036, 0.038, 0.048, 0.053][kind];
    const k = 0.0125 + kind * 0.0006;
    const at: V3 = [(c - 3.5) * s, 0.023, (r - 3.5) * s];
    const mat = mine ? white : black;
    m.lathe([[0, 0], [k, 0], [k, 0.004], [k * 0.55, 0.009], [k * 0.4, h * 0.6], [k * 0.75, h * 0.66], [k * 0.45, h * 0.7], [k * (kind === 3 ? 0.8 : 0.66), h * 0.85], [k * (kind === 3 ? 0.8 : 0.4), h], [0, h * 1.02]], mat, { at, sides: 9, crease: 50 });
    if (kind === 1) m.box(0.006, 0.014, 0.018, mat, { at: [at[0], 0.023 + h * 0.75, at[2] + (mine ? -0.004 : 0.004)], rot: [mine ? 24 : -24, 0, 0], bevel: 0.002 });
    if (kind === 5) m.box(0.003, 0.01, 0.003, mat, { at: [at[0], 0.023 + h, at[2]], bevel: 0 });
  };
  for (const [c, r, k] of [[4, 7, 5], [3, 5, 4], [0, 6, 0], [1, 6, 0], [5, 6, 0], [6, 6, 0], [2, 4, 1], [7, 7, 3], [3, 4, 0]]) man(c, r, k, true);
  for (const [c, r, k] of [[5, 0, 5], [3, 1, 3], [5, 1, 0], [6, 1, 0], [7, 2, 0], [1, 2, 2], [0, 3, 0], [4, 3, 0]]) man(c, r, k, false);
  for (let i = 0; i < 3; i++) m.lathe([[0, 0], [0.012, 0], [0.007, 0.01], [0.005, 0.016], [0.008, 0.022], [0, 0.028]], i % 2 ? white : black, { at: [0.225, 0, -0.1 + i * 0.045], sides: 8 });
});

/** Small round table with the chess game on it, a letter under the board and the captain's thermos, 0.72 m high */
export const chessTable = prop((m) => {
  m.lathe([[0, 0], [0.24, 0], [0.24, 0.02], [0.12, 0.05], [0.04, 0.08], [0.032, 0.2], [0.05, 0.36], [0.03, 0.5], [0.05, 0.64], [0.12, 0.69], [0, 0.69]], WALNUT_DARK, { sides: 20, crease: 45 });
  m.lathe([[0, 0], [0.33, 0], [0.345, 0.012], [0.345, 0.024], [0.335, 0.032], [0, 0.032]], WALNUT, { at: [0, 0.688, 0], sides: 34 });
  m.box(0.17, 0.003, 0.11, M.paper(0xcfc5a6), { at: [0.12, 0.72, 0.15], rot: [0, 18, 0], bevel: 0 });
  m.add(chessBoard(), { at: [-0.03, 0.7225, -0.02], rot: [0, 8, 0] });
  m.add(thermos(), { at: [0.26, 0.72, -0.1], rot: [0, 100, 0] });
  m.solid(0.62, 0.74, 0.62);
});

/** Semicircular window seat for a gallery, 2.6 m across: buttoned green leather on a walnut base, open towards +Z */
export const curvedSettee = prop((m, r: number = 1.3, span: number = 170) => {
  const [a, b] = [180 - span / 2, 180 + span / 2];
  const at: V3 = [0, 0, r - 0.35];
  ringBody(m, [[r - 0.04, 0], [r - 0.04, 0.1], [r - 0.52, 0.1], [r - 0.52, 0]], a + 1, b - 1, WALNUT_DARK, { at });
  ringBody(m, [[r, 0.09], [r, 0.92], [r - 0.06, 0.95], [r - 0.1, 0.92], [r - 0.14, 0.34], [r - 0.6, 0.3], [r - 0.6, 0.09]], a, b, WALNUT, { at });
  ringBody(m, [[r + 0.012, 0.9], [r + 0.012, 0.93], [r - 0.112, 0.965], [r - 0.112, 0.93]], a - 0.4, b + 0.4, BRASS, { at });
  const n = Math.round((span * Math.PI * r) / 180 / 0.55);
  for (let i = 0; i < n; i++) {
    const d = a + ((i + 0.5) * span) / n;
    const w = ((r - 0.12) * span * Math.PI) / 180 / n;
    const back = onRing(r - 0.135, d, 0.66);
    cushion(m, w, 0.5, 0.1, GREEN_LEATHER, { at: [back[0], back[1], back[2] + at[2]], rot: [-6, d + 180, 0], buttons: [3, 2], fine: 0.8 });
    const seat = onRing(r - 0.38, d, 0.32);
    cushion(m, w * 0.88, 0.46, 0.13, GREEN_LEATHER, { at: [seat[0], seat[1], seat[2] + at[2]], rot: [-90, d + 180, 0], fine: 0.8 });
  }
  for (let i = 0; i < 5; i++) {
    const d = a + ((i + 0.5) * span) / 5;
    const p = onRing(r - 0.28, d);
    m.solid(0.66, 0.9, 0.6, [p[0], 0, p[2] + at[2]], d);
  }
});

void [PANEL, profileBody, screws];
