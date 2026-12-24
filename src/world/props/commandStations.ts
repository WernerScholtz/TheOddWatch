import * as THREE from 'three';
import { M, TINT } from '../stage/matter';
import { type V3, arc, prop, roundRect } from '../stage/model';
import {
  BAKELITE, BRASS, CHROME, DIAL_LIGHT, ENAMEL, ENAMEL_DARK, IRON, OLD_BRASS, OXBLOOD, PANEL, PHOSPHOR, WALNUT, WALNUT_DARK,
  cornerScrews, cushion, deskWedge, drawerFront, engraved, fillPanel, gauge, handle, jewel, keys, knob, louvre, onRing, oval, printDisc, profileBody, ringBody, tapeLabel, tilted, toggles, tube,
} from './commandKit';
import { COMPASS, ORDERS, TELEGRAPH } from './commandPrints';
import { RADAR, SCREENS, type ScreenName } from './commandScreens';

/**
 * Where the officers stood and sat: consoles, the helm, the captain's chair, the holo table. Metres, front to +Z,
 * standing on y = 0. The operator of a console stands at +Z and looks towards -Z.
 */

type V2 = [number, number];

// ---------------------------------------------------------------- consoles

/** Standing console, 1.1 m wide and 1.3 m high: sloping panel with two screens, brass rail to hold on to */
export const consoleStanding = prop((m, left: ScreenName = 'stars', right: ScreenName = 'power', seed: number = 1) => {
  const w = 1.1;
  m.box(w - 0.12, 0.1, 0.46, IRON, { at: [0, 0, -0.06], bevel: 0.015 });
  profileBody(m, [[-0.32, 0.09], [0.1, 0.09], [0.12, 0.66], [0.3, 0.86], [0.31, 0.92], [-0.12, 1.24], [-0.32, 1.27]], w - 0.08, ENAMEL, 0, 0.012);
  for (const s of [-1, 1]) {
    profileBody(m, [[-0.34, 0.07], [0.13, 0.07], [0.15, 0.65], [0.33, 0.85], [0.34, 0.94], [-0.11, 1.27], [-0.34, 1.3]], 0.04, WALNUT, s * (w / 2 - 0.02), 0.008);
    m.cyl(0.018, 0.05, BRASS, { at: [s * (w / 2 - 0.05), 0.86, 0.32], rot: [90, 0, 0] });
  }
  // Rail, foot rail, door with a louvre
  m.tube([[-w / 2 + 0.05, 0.86, 0.37], [w / 2 - 0.05, 0.86, 0.37]], 0.017, BRASS, { sides: 9 });
  m.tube([[-w / 2 + 0.08, 0.17, 0.09], [-w / 2 + 0.08, 0.17, 0.2], [w / 2 - 0.08, 0.17, 0.2], [w / 2 - 0.08, 0.17, 0.09]], 0.014, OLD_BRASS, { corner: 0.05 });
  for (const s of [-1, 1]) {
    m.box(0.44, 0.38, 0.012, ENAMEL, { at: [s * 0.235, 0.24, 0.117], rot: [-2, 0, 0], bevel: 0.004 });
    louvre(m, s * 0.235, 0.33, 0.3, 0.12, 6, ENAMEL, 0.128);
    m.ball(0.013, BRASS, { at: [s * 0.045, 0.45, 0.14], sides: 8 });
  }
  tilted(m, [0, 1.085, 0.095], [-53.4, 0, 0], (p) => {
    p.plate(roundRect(w - 0.12, 0.5, 0.02), 0.012, PANEL, { bevel: 0.004 });
    cornerScrews(p, w - 0.12, 0.5, [0, 0, 0.012]);
    tube(p, SCREENS[left], 0.4, 0.31, { at: [-0.25, 0.075, 0.01] });
    tube(p, SCREENS[right], 0.4, 0.31, { at: [0.25, 0.075, 0.01] });
    fillPanel(p, 0.9, 0.12, seed, { y: -0.165, z: 0.012, cell: 0.15 });
  });
  m.box(w - 0.1, 0.03, 0.22, WALNUT, { at: [0, 1.27, -0.23], bevel: 0.01 });
  m.light([0, 1.35, 0.45], PHOSPHOR, 0.6, 2.6);
  m.solid(w, 1.3, 0.62, [0, 0, -0.01]);
});

/** Hutch desk for one officer, 1.9 m wide: three screens, a slope of instruments, walnut ledge, knee space, drawers */
export const consoleSeated = prop((m, left: ScreenName = 'hull', middle: ScreenName = 'sleepers', right: ScreenName = 'patience', seed: number = 3) => {
  const w = 1.9;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.27);
    m.box(0.4, 0.07, 0.66, IRON, { at: [x, 0, -0.12] });
    m.box(0.44, 0.58, 0.72, ENAMEL, { at: [x, 0.06, -0.12], bevel: 0.012 });
    if (s < 0) for (let i = 0; i < 3; i++) drawerFront(m, x, 0.52 - i * 0.185, 0.4, 0.18, ENAMEL, { z: 0.236, card: true });
    else {
      m.box(0.39, 0.52, 0.016, ENAMEL, { at: [x, 0.09, 0.245], bevel: 0.005 });
      louvre(m, x, 0.4, 0.28, 0.28, 9, ENAMEL, 0.252);
      handle(m, x - 0.14, 0.18, 0.09, BRASS, 0.252, 90);
    }
  }
  m.box(w - 0.9, 0.5, 0.03, ENAMEL_DARK, { at: [0, 0.14, -0.4] });
  m.tube([[-0.5, 0.15, -0.1], [0.5, 0.15, -0.1]], 0.016, OLD_BRASS);
  const side: V2[] = [[-0.5, 0.62], [0.36, 0.62], [0.42, 0.68], [0.42, 0.735], [0.2, 0.75], [-0.16, 0.92], [-0.28, 1.36], [-0.5, 1.4]];
  profileBody(m, side, w - 0.06, ENAMEL, 0, 0.012);
  const cheek: V2[] = [[-0.52, 0.6], [0.38, 0.6], [0.45, 0.67], [0.45, 0.765], [0.21, 0.785], [-0.14, 0.95], [-0.23, 1.3], [-0.2, 1.43], [-0.52, 1.44]];
  for (const s of [-1, 1]) profileBody(m, cheek, 0.045, WALNUT, s * (w / 2 - 0.02), 0.01);
  m.box(w - 0.08, 0.025, 0.24, WALNUT, { at: [0, 0.735, 0.32], bevel: 0.008 });
  m.box(w - 0.06, 0.02, 0.012, BRASS, { at: [0, 0.737, 0.445], bevel: 0.004 });
  tilted(m, [0, 0.842, 0.025], [-64.7, 0, 0], (p) => {
    for (const s of [-1, 0, 1]) p.box(0.585, 0.375, 0.012, PANEL, { at: [s * 0.592, 0, 0], mid: true, bevel: 0.004 });
    fillPanel(p, w - 0.16, 0.34, seed, { cell: 0.2, z: 0.006 });
  });
  tilted(m, [0, 1.145, -0.215], [-15.3, 0, 0], (p) => {
    [left, middle, right].forEach((n, i) => tube(p, SCREENS[n], i === 1 ? 0.56 : 0.5, i === 1 ? 0.42 : 0.38, { at: [(i - 1) * 0.58, 0, 0] }));
    for (const s of [-1, 1]) {
      jewel(p, s * 0.86, 0.1, 0.012, 0xffb45a, 1.6);
      jewel(p, s * 0.86, 0.04, 0.012, 0xe8dcb8, 0);
      knob(p, s * 0.86, -0.06, 0.022, 30);
    }
  });
  // Lamp hood that shades the screens
  profileBody(m, [[-0.34, 1.39], [-0.08, 1.4], [-0.07, 1.42], [-0.3, 1.47], [-0.5, 1.46], [-0.5, 1.39]], w - 0.02, ENAMEL, 0, 0.008);
  m.box(w - 0.3, 0.012, 0.03, M.glow(DIAL_LIGHT, 1.6), { at: [0, 1.388, -0.13], bevel: 0.004 });
  m.light([0, 1.3, 0.1], DIAL_LIGHT, 0.5, 2).light([0, 1.15, 0.5], PHOSPHOR, 0.6, 2.6);
  m.solid(w, 0.77, 0.94, [0, 0, -0.04]).solid(w, 0.7, 0.3, [0, 0.77, -0.36]);
});

/** Curved console that wraps round a standing operator, 2.9 m wide and 1.6 m deep. `glow` screens sit in hoods along the top. */
export const consoleCurved = prop((m, a: ScreenName = 'stars', b: ScreenName = 'course', c: ScreenName = 'radio', seed: number = 5) => {
  const at: V3 = [0, 0, 1.0];
  const half = 62;
  const r = (section: V2[], mat: typeof ENAMEL, pad = 0): void => ringBody(m, section, 180 - half - pad, 180 + half + pad, mat, { at, sides: 22 });
  r([[1.62, 0], [1.62, 0.1], [1.26, 0.1], [1.26, 0]], IRON, -1);
  r([[1.68, 0.09], [1.68, 1.06], [1.52, 1.1], [1.04, 0.8], [1.02, 0.74], [1.22, 0.62], [1.24, 0.09]], ENAMEL);
  for (const [d, k] of [[180 - half - 1.4, 1.4], [180 + half, 1.4]]) ringBody(m, [[1.7, 0.07], [1.7, 1.09], [1.52, 1.12], [1.02, 0.815], [0.99, 0.74], [1.2, 0.61], [1.22, 0.07]], d, d + k, WALNUT, { at, sides: 1 });
  r([[1.71, 1.06], [1.71, 1.1], [1.5, 1.135], [1.5, 1.09]], WALNUT, 0.6);
  r([[1.06, 0.735], [1.075, 0.8], [1.0, 0.8], [0.985, 0.76], [1.0, 0.725]], WALNUT, 0.6);
  // Brass line round the foot, vertical battens outside
  m.tube(Array.from({ length: 19 }, (_, i) => onRing(1.1, 180 - half + 5 + (i * (half * 2 - 10)) / 18).map((v, k) => v + (k === 1 ? 0.16 : k === 2 ? 1.0 : 0)) as V3), 0.014, OLD_BRASS, { segments: 26 });
  for (let i = 0; i < 5; i++) {
    const d = 180 + (i - 2) * 26;
    const [a0, a1] = [onRing(1.1, d), onRing(1.25, d)];
    m.tube([[a0[0], 0.16, a0[2] + 1.0], [a1[0], 0.16, a1[2] + 1.0]], 0.01, OLD_BRASS);
  }
  for (let i = 0; i < 9; i++) {
    const d = 180 - half + 4 + (i * (half * 2 - 8)) / 8;
    const p = onRing(1.685, d, 0.12);
    m.box(0.05, 0.92, 0.02, ENAMEL, { at: [p[0], p[1], p[2] + 1.0], rot: [0, d, 0], bevel: 0.006 });
    // Brass-edged kick panels on the inside, bent with the body
    if (i < 8) for (const [grow, mat] of [[0.5, OLD_BRASS], [0, ENAMEL_DARK]] as const) {
      const k = (half * 2 - 8) / 8;
      const [y0, y1] = [0.2 - grow * 0.014, 0.56 + grow * 0.014];
      ringBody(m, [[1.24, y0], [1.24, y1], [1.224 + grow * 0.004, y1], [1.224 + grow * 0.004, y0]], d + 1 - grow * 0.6, d + k - 1 + grow * 0.6, mat, { at, sides: 3 });
    }
  }
  for (let i = 0; i < 5; i++) {
    const d = 180 + (i - 2) * 23.5;
    const p = onRing(1.285, d, 0.955);
    tilted(m, [p[0], p[1], p[2] + 1.0], [-58, d + 180, 0], (q) => {
      q.plate(roundRect(0.47, 0.46, 0.02), 0.024, PANEL, { at: [0, 0, -0.008], bevel: 0.006 });
      cornerScrews(q, 0.47, 0.46, [0, 0, 0.016]);
      fillPanel(q, 0.42, 0.4, seed * 5 + i, { cell: 0.2, z: 0.016 });
    });
  }
  // Three hooded screens standing on top
  [a, b, c].forEach((name, i) => {
    const d = 180 + (i - 1) * 38;
    const p = onRing(1.6, d, 1.12);
    tilted(m, [p[0], p[1], p[2] + 1.0], [0, d + 180, 0], (q) => {
      q.cyl(0.05, 0.05, BRASS, { at: [0, 0, 0] });
      q.box(0.5, 0.4, 0.14, ENAMEL, { at: [0, 0.04, -0.02], bevel: 0.04 });
      q.cyl(0.15, 0.1, ENAMEL_DARK, { at: [0, 0.24, -0.08], rot: [-90, 0, 0], r2: 0.09 });
      tube(q, SCREENS[name], 0.46, 0.36, { at: [0, 0.24, 0.045] });
      q.box(0.44, 0.014, 0.13, ENAMEL, { at: [0, 0.424, 0.09], bevel: 0.004 });
      for (const s of [-1, 1]) q.box(0.012, 0.09, 0.13, ENAMEL, { at: [s * 0.225, 0.345, 0.09], bevel: 0.003 });
    });
    m.light([p[0] * 0.7, 1.4, (p[2] + 1.0) * 0.5 + 0.2], PHOSPHOR, 0.5, 2.4);
  });
  for (const d of [-48, -16, 16, 48]) {
    const p = onRing(1.46, 180 + d);
    m.solid(0.86, 1.12, 0.5, [p[0], 0, p[2] + 1.0], d);
  }
});

/** Corner console: stands in a right-angled corner with its back point at (0, -1.15) and the walls going off at 45 degrees */
export const consoleCorner = prop((m, left: ScreenName = 'domes', middle: ScreenName = 'tram', right: ScreenName = 'dream', seed: number = 7) => {
  const k = Math.SQRT1_2;
  const flat = (o: V2[], y: number, h: number, mat: typeof ENAMEL, bevel = 0.01): void => void m.plate(o.map(([x, z]): V2 => [x, -z]), h, mat, { at: [0, y, 0], rot: [-90, 0, 0], bevel });
  const back: V2[] = [[0, -1.15], [1.2, 0.05], [0.8, 0.45], [0.42, 0.07], [-0.42, 0.07], [-0.8, 0.45], [-1.2, 0.05]];
  flat(back.map(([x, z]): V2 => [x * 0.93, z * 0.93 - 0.05]), 0, 0.1, IRON);
  flat(back.map(([x, z]): V2 => [x * 0.98, z * 0.98 - 0.05]), 0.09, 0.6, ENAMEL);
  flat(back.map(([x, z]): V2 => [x, z]), 0.69, 0.06, WALNUT, 0.015);
  // Upper body, further back
  flat([[0, -1.15], [0.98, -0.17], [0.84, -0.03], [0.4, -0.47], [-0.4, -0.47], [-0.84, -0.03], [-0.98, -0.17]], 0.74, 0.72, ENAMEL, 0.012);
  flat([[0, -1.16], [1.0, -0.16], [0.8, 0.04], [0.37, -0.39], [-0.37, -0.39], [-0.8, 0.04], [-1.0, -0.16]], 1.45, 0.05, WALNUT, 0.012);
  const wing = (x: number, z: number, turn: number, name: ScreenName, n: number): void => {
    tilted(m, [x, 1.2, z], [0, turn, 0], (p) => {
      tube(p, SCREENS[name], 0.5, 0.39, {});
      p.box(0.52, 0.012, 0.03, M.glow(DIAL_LIGHT, 1.4), { at: [0, 0.225, 0.02], bevel: 0.004 });
    });
    const out = onRing(turn ? 0.25 : 0.27, turn);
    deskWedge(m, [x + out[0], 0.748, z + out[2]], turn, turn ? 0.58 : 0.7, 0.25, 0.15, (p) => fillPanel(p, turn ? 0.54 : 0.66, 0.26, seed + n, { cell: 0.18 }));
  };
  wing(0.61, -0.24, -45, right, 2);
  wing(-0.61, -0.24, 45, left, 1);
  wing(0, -0.46, 0, middle, 3);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) tilted(m, [s * 0.6, 0.24 + i * 0.27, 0.255], [0, -s * 45, 0], (p) => drawerFront(p, 0, 0, 0.44, 0.26, ENAMEL, { card: i === 1 }));
  }
  m.light([0, 1.25, 0.35], PHOSPHOR, 0.7, 2.8);
  m.solid(1.5, 1.48, 0.5, [-0.45, 0, -0.42], 45).solid(1.5, 1.48, 0.5, [0.45, 0, -0.42], -45).solid(0.6, 0.76, 0.5, [0.75 * k + 0.2, 0, 0.12], -45).solid(0.6, 0.76, 0.5, [-0.75 * k - 0.2, 0, 0.12], 45);
});

/** Instrument panel for a wall, `w` metres wide and 2.1 m high: dials, one screen, hand wheels, pipes to the deck. Back at z = 0. */
export const consoleWall = prop((m, w: number, name: ScreenName = 'power', seed: number = 9) => {
  const y0 = 0.72;
  const h = 1.32;
  m.box(w, h, 0.16, ENAMEL, { at: [0, y0, 0.08], bevel: 0.02 });
  m.box(w + 0.05, 0.05, 0.24, WALNUT, { at: [0, y0 + h, 0.11], bevel: 0.012 });
  m.box(w + 0.05, 0.035, 0.3, WALNUT, { at: [0, y0 - 0.03, 0.14], bevel: 0.01 });
  for (const s of [-1, 1]) m.box(0.03, h, 0.18, BRASS, { at: [s * (w / 2 - 0.012), y0, 0.085], bevel: 0.006 });
  tube(m, SCREENS[name], 0.54, 0.42, { at: [0, y0 + 0.95, 0.158] });
  const side = (w - 0.66) / 2;
  if (side > 0.15) {
    for (const s of [-1, 1]) {
      const x = s * (0.3 + side / 2);
      gauge(m, x, y0 + 1.04, Math.min(0.13, side * 0.34), s < 0 ? 0 : 5, 0.62, 0.16);
      if (side > 0.42) for (const d of [-1, 1]) gauge(m, x + d * side * 0.36, y0 + 0.8, 0.055, d + 3, 0.4 + d * 0.1, 0.16);
    }
  }
  fillPanel(m, w - 0.12, 0.44, seed, { y: y0 + 0.44, z: 0.16, cell: 0.2 });
  // A row of hand wheels on the pipes that come up from the deck
  const n = Math.max(2, Math.round(w / 0.42));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * ((w - 0.2) / n);
    const pipe = i % 3 === 1 ? M.paint(TINT.oxide, { wear: 0.6 }) : i % 3 ? BRASS : M.steel(TINT.copper, { wear: 0.6 });
    m.tube([[x, 0, 0.09], [x, y0, 0.09]], 0.026, pipe);
    m.lathe([[0.045, 0], [0.045, 0.03], [0.034, 0.035], [0.034, 0.065], [0.045, 0.07], [0.045, 0.1]], OLD_BRASS, { at: [x, 0.36, 0.09], sides: 8 });
    m.lathe([[0.05, 0], [0.05, 0.012], [0.03, 0.02]], OLD_BRASS, { at: [x, 0, 0.09], sides: 10 });
    const y = y0 + 0.13;
    m.cyl(0.012, 0.09, BRASS, { at: [x, y, 0.16], rot: [90, 0, 0] });
    m.geo(wheelRim(0.062, 0.009), M.paint(i % 3 === 1 ? 0x7a2a1c : 0x2c3238, { wear: 0.7 }), { at: [x, y, 0.235] });
    for (const a of [15, 75, 135]) m.box(0.12, 0.009, 0.008, M.paint(0x2c3238), { at: [x, y, 0.235], rot: [0, 0, a + i * 20], mid: true, bevel: 0.002 });
  }
  m.light([0, y0 + 0.9, 0.6], PHOSPHOR, 0.55, 2.6);
  m.solid(w, 2.1, 0.3, [0, 0, 0.15]);
});

/** Torus round +Z, made once per size */
const rims = new Map<string, THREE.TorusGeometry>();
export function wheelRim(r: number, thick: number, sides = 24): THREE.TorusGeometry {
  const key = `${r}|${thick}|${sides}`;
  let g = rims.get(key);
  if (!g) rims.set(key, (g = new THREE.TorusGeometry(r, thick, 7, sides)));
  return g;
}

/** Pedestal with a round plotting scope under a rubber hood; lean in and look down. 0.7 m wide, 1.3 m high. */
export const consoleScope = prop((m) => {
  m.lathe([[0, 0], [0.32, 0], [0.32, 0.03], [0.27, 0.06], [0.2, 0.12], [0.17, 0.3], [0.18, 0.62], [0.26, 0.74], [0, 0.74]], IRON, { sides: 22 });
  m.lathe([[0.176, 0], [0.19, 0.012], [0.176, 0.024]], BRASS, { at: [0, 0.36, 0], sides: 22 });
  profileBody(m, [[-0.28, 0.72], [0.22, 0.72], [0.32, 0.82], [0.32, 0.88], [-0.18, 1.1], [-0.28, 1.08]], 0.66, ENAMEL, 0, 0.03);
  tilted(m, [0, 1.0, 0.08], [-66, 0, 0], (p) => {
    p.lathe([[0.255, 0], [0.25, 0.03], [0.215, 0.045], [0.21, 0.01]], BRASS, { rot: [90, 0, 0], sides: 30 });
    printDisc(p, RADAR, 0.215, { at: [0, 0, 0.012], glow: 0.95, sides: 28 });
    p.lathe([[0.225, 0.03], [0.24, 0.1], [0.25, 0.18], [0.232, 0.18], [0.222, 0.1], [0.208, 0.03]], M.rubber(0x17191b), { rot: [90, 0, 0], sides: 26 });
    for (const s of [-1, 1]) {
      knob(p, s * 0.285, -0.16, 0.028, s * 60);
      jewel(p, s * 0.285, 0.17, 0.014, 0xffb45a, s > 0 ? 1.6 : 0);
    }
  });
  for (const s of [-1, 1]) {
    m.cyl(0.024, 0.05, BRASS, { at: [s * 0.33, 0.92, 0], rot: [0, 0, -s * 90] });
    m.tube([[s * 0.37, 0.92, 0], [s * 0.4, 0.93, 0.1], [s * 0.4, 0.97, 0.22]], 0.017, BAKELITE);
  }
  toggles(m, 0, 0.79, 6, 0.05, 0.285, 4, 1.2);
  m.light([0, 1.35, 0.15], PHOSPHOR, 0.7, 2.4);
  m.solid(0.66, 1.15, 0.6);
});

/** Engine controls: four long levers in brass quadrants on a rounded hump. 1.0 m wide. `set` is how far each is pushed, 0 to 1. */
export const consoleThrottle = prop((m, set: number[] = [0.7, 0.7, 0.2, 0.7]) => {
  const w = 1.0;
  m.box(w - 0.1, 0.08, 0.66, IRON);
  const hump: V2[] = [[-0.34, 0.07], [0.34, 0.07], [0.34, 0.6], ...arc(0, 0.6, 0.34, 0, 180, 14)];
  profileBody(m, hump, w - 0.06, ENAMEL, 0, 0.01);
  for (const s of [-1, 1]) profileBody(m, hump.map(([z, y]): V2 => [z * 1.05, 0.6 + (y - 0.6) * 1.03]), 0.035, WALNUT, s * (w / 2 - 0.018), 0.008);
  const tone = [0x8a2f1e, 0x8a2f1e, 0xb58a2a, 0x1f1c18];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.21;
    // Slot between two brass quadrants with a scale of notches
    for (const d of [-0.026, 0.026]) m.plate([...arc(0, 0.6, 0.355, 25, 155, 14), ...arc(0, 0.6, 0.325, 155, 25, 14)], 0.012, BRASS, { at: [x + d + 0.006, 0, 0], rot: [0, -90, 0], bevel: 0.003 });
    m.plate([...arc(0, 0.6, 0.345, 28, 152, 12), ...arc(0, 0.6, 0.325, 152, 28, 12)], 0.04, M.paint(0x07090b), { at: [x + 0.02, 0, 0], rot: [0, -90, 0], bevel: 0 });
    for (let k = 0; k < 9; k++) {
      const a = ((35 + k * 13.75) * Math.PI) / 180;
      m.box(0.022, 0.004, 0.004, BRASS, { at: [x + 0.052, 0.6 + Math.sin(a) * 0.343, Math.cos(a) * 0.343], rot: [-((a * 180) / Math.PI) + 90, 0, 0], bevel: 0 });
    }
    const a = 40 + (set[i] ?? 0.5) * 100;
    const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    m.tube([[x, 0.6 + s * 0.3, c * 0.3], [x, 0.6 + s * 0.6, c * 0.6]], 0.011, CHROME);
    m.lathe([[0.012, 0], [0.026, 0.02], [0.03, 0.06], [0.024, 0.1], [0, 0.112]], M.gloss(tone[i]), { at: [x, 0.6 + s * 0.57, c * 0.57], rot: [90 - a, 0, 0], sides: 12 });
  }
  m.print(engraved(['Port   Starboard   Thrusters   Kettle'], false, 384, 40), 0.84, 0.088, { at: [0, 0.5, 0.343] });
  for (const s of [-1, 1]) gauge(m, s * 0.3, 0.32, 0.085, s > 0 ? 1 : 2, 0.55, 0.34);
  toggles(m, 0, 0.3, 5, 0.05, 0.34, 11, 1.2);
  m.box(0.3, 0.004, 0.004, BRASS, { at: [0, 0.37, 0.34] });
  m.solid(w, 0.95, 0.7);
});

/** Island for four people with a lamp mast: a screen and a slope of instruments on every side. 1.9 m across, 2.5 m high. */
export const consoleIsland = prop((m, a: ScreenName = 'hull', b: ScreenName = 'doors', c: ScreenName = 'crew', d: ScreenName = 'log', seed: number = 13) => {
  const eight = (r: number): V2[] => Array.from({ length: 8 }, (_, i) => [Math.cos(((i + 0.5) * Math.PI) / 4) * r, Math.sin(((i + 0.5) * Math.PI) / 4) * r]);
  const slab = (r: number, y: number, h: number, mat: typeof ENAMEL, bevel = 0.012): void => void m.plate(eight(r), h, mat, { at: [0, y, 0], rot: [-90, 0, 0], bevel });
  slab(0.74, 0, 0.1, IRON);
  slab(0.72, 0.09, 0.62, ENAMEL);
  slab(0.98, 0.71, 0.05, WALNUT, 0.018);
  slab(0.99, 0.722, 0.02, BRASS, 0.004);
  slab(0.52, 0.75, 0.72, ENAMEL);
  slab(0.6, 1.46, 0.05, WALNUT, 0.015);
  slab(0.4, 1.5, 0.07, ENAMEL);
  [a, b, c, d].forEach((name, i) => {
    const turn = i * 90;
    const p = onRing(0.483, turn, 1.21);
    tilted(m, p, [0, turn, 0], (q) => tube(q, SCREENS[name], 0.4, 0.31, { at: [0, 0.03, 0] }));
    deskWedge(m, onRing(0.85, turn, 0.758), turn, 0.62, 0.36, 0.17, (q) => fillPanel(q, 0.58, 0.35, seed + i, { cell: 0.19 }));
    const e = turn + 45;
    const g = onRing(0.483, e, 1.24);
    tilted(m, g, [0, e, 0], (q) => {
      gauge(q, 0, 0, 0.1, i, 0.3 + i * 0.13);
      keys(q, 0, -0.18, 5, 2, 0.045, { lit: 0.2 });
    });
    const f = onRing(0.667, turn, 0.4);
    tilted(m, f, [0, turn, 0], (q) => {
      louvre(q, 0, 0.05, 0.36, 0.26, 9, ENAMEL);
      cornerScrews(q, 0.5, 0.5, [0, 0, 0], 0.009);
    });
    m.light([p[0] * 2, 1.2, p[2] * 2], PHOSPHOR, 0.4, 2.2);
  });
  // Mast: brass column, three small lamps under a ring shade
  m.lathe([[0.07, 0], [0.07, 0.04], [0.03, 0.08], [0.026, 0.8], [0.04, 0.82], [0.04, 0.86], [0, 0.88]], BRASS, { at: [0, 1.56, 0], sides: 14 });
  m.lathe([[0.34, 0], [0.33, 0.04], [0.2, 0.13], [0.05, 0.17], [0.05, 0.16], [0.19, 0.115], [0.315, 0.035], [0.325, 0]], OLD_BRASS, { at: [0, 2.25, 0], sides: 30 });
  for (let i = 0; i < 3; i++) m.ball(0.045, M.glow(0xffd9a0, 2.6), { at: onRing(0.16, i * 120, 2.27) });
  m.light([0, 2.15, 0], 0xffd2a0, 1.8, 6, [0, -1, 0]);
  m.solid(1.36, 1.5, 1.36).solid(1.0, 0.76, 1.9).solid(1.9, 0.76, 1.0);
});

// ---------------------------------------------------------------- the helm

/** Ship's wheel, 1.3 m across, hub at the origin, facing +Z. Use it as an actor on `helmStand` for a wheel that still turns. */
export const helmWheel = prop((m) => {
  const r = 0.46;
  m.geo(wheelRim(r, 0.03, 44), WALNUT, {});
  m.lathe([[r + 0.018, -0.012], [r + 0.018, 0.012], [r - 0.018, 0.012], [r - 0.018, -0.012]], BRASS, { at: [0, 0, 0.026], rot: [90, 0, 0], sides: 44, scale: [1, 0.4, 1] });
  m.lathe([[0.095, -0.05], [0.1, -0.03], [0.1, 0.03], [0.085, 0.05], [0.045, 0.06], [0.04, 0.085], [0.02, 0.1], [0, 0.102]], BRASS, { rot: [90, 0, 0], sides: 22 });
  for (let i = 0; i < 8; i++) {
    const a = i * 45;
    // Spoke with its handle outside the rim; the king spoke has a brass turk's head
    m.lathe([[0.016, 0.08], [0.022, 0.13], [0.013, 0.17], [0.021, 0.27], [0.013, 0.37], [0.022, 0.41], [0.02, 0.5], [0.014, 0.52], [0.019, 0.57], [0.02, 0.61], [0.012, 0.645], [0, 0.65]], i ? WALNUT : WALNUT_DARK, { rot: [0, 0, a], sides: 10, crease: 50 });
    if (i === 0) m.lathe([[0.014, 0.52], [0.024, 0.53], [0.024, 0.545], [0.014, 0.555]], BRASS, { sides: 10 });
    m.lathe([[0.03, 0], [0.026, 0.006], [0, 0.007]], BRASS, { at: [Math.sin((-a * Math.PI) / 180) * r, Math.cos((-a * Math.PI) / 180) * r, 0.034], rot: [90, 0, 0], sides: 8 });
  }
});
/** Height of the hub over the deck, and how far in front of the stand's middle it sits: where `helmWheel` goes */
export const HELM_HUB: V3 = [0, 1.12, 0.2];

/** The helm: teak grating, brass-bound pedestal with a compass under glass, and the wheel (leave it off to turn it yourself) */
export const helmStand = prop((m, wheel: boolean = true) => {
  // Grating to stand on
  const teak = M.wood(0x6a4a2a, { wear: 0.7 });
  m.box(1.7, 0.03, 0.05, teak, { at: [0, 0.03, -0.5] }).box(1.7, 0.03, 0.05, teak, { at: [0, 0.03, 1.2] });
  for (let i = 0; i < 12; i++) m.box(0.055, 0.035, 1.76, teak, { at: [(i - 5.5) * 0.146, 0.045, 0.35], bevel: 0.006 });
  for (let i = 0; i < 7; i++) m.box(1.72, 0.045, 0.045, teak, { at: [0, 0, -0.42 + i * 0.257], bevel: 0.006 });
  m.lathe([[0, 0.05], [0.33, 0.05], [0.33, 0.09], [0.27, 0.13], [0.22, 0.2], [0.2, 0.5], [0.21, 0.92], [0.25, 0.98], [0, 0.98]], ENAMEL, { at: [0, 0, -0.1], sides: 26 });
  for (const [y, r] of [[0.2, 0.226], [0.56, 0.206], [0.92, 0.216]]) m.lathe([[r - 0.006, 0], [r + 0.01, 0.006], [r + 0.01, 0.024], [r - 0.006, 0.03]], BRASS, { at: [0, y, -0.1], sides: 26 });
  // Axle housing for the wheel
  m.cyl(0.13, 0.34, ENAMEL, { at: [0, 1.12, -0.2], rot: [90, 0, 0], bevel: 0.03 });
  m.cyl(0.05, 0.12, BRASS, { at: [0, 1.12, 0.1], rot: [90, 0, 0] });
  m.box(0.26, 0.2, 0.3, ENAMEL, { at: [0, 0.96, -0.1], bevel: 0.03 });
  // Compass bowl on top, tilted to the helmsman, with a lamp hood behind it
  m.lathe([[0, 0], [0.1, 0], [0.13, 0.05], [0.19, 0.1], [0.2, 0.14], [0.185, 0.155]], BRASS, { at: [0, 1.22, -0.12], sides: 26 });
  tilted(m, [0, 1.375, -0.12], [-72, 0, 0], (p) => {
    printDisc(p, COMPASS, 0.178, { glow: 0.45, sides: 28 });
    p.lathe([[0.2, 0], [0.198, 0.022], [0.176, 0.03], [0.176, 0.004]], BRASS, { rot: [90, 0, 0], sides: 28 });
    p.lathe([[0.178, 0.012], [0.12, 0.036], [0, 0.05]], M.glass(0xbfd6d8, 0.14), { rot: [90, 0, 0], sides: 20, crease: 60 });
  });
  m.lathe([[0.2, 0], [0.19, 0.1], [0.12, 0.18], [0, 0.21]], BRASS, { at: [0, 1.4, -0.14], rot: [0, 90, 0], arc: 180, sides: 12, crease: 60 });
  // The two iron spheres every compass needs
  for (const s of [-1, 1]) {
    m.tube([[s * 0.16, 1.26, -0.12], [s * 0.3, 1.3, -0.12]], 0.014, BRASS);
    m.ball(0.075, M.paint(s < 0 ? 0x6b2418 : 0x274a34, { wear: 0.4 }), { at: [s * 0.33, 1.33, -0.12], sides: 16 });
    m.lathe([[0.076, -0.006], [0.079, 0], [0.076, 0.006]], BRASS, { at: [s * 0.33, 1.33, -0.12], sides: 16 });
  }
  m.print(engraved(['Aegis-IX', 'Mind the middle spoke']), 0.24, 0.092, { at: [0, 0.75, 0.112], bend: 0.205 });
  if (wheel) m.add(helmWheel(), { at: HELM_HUB, rot: [0, 0, 8] });
  m.light([0, 1.55, 0.15], DIAL_LIGHT, 0.6, 2.5);
  m.solid(0.66, 1.5, 0.6, [0, 0, -0.08]).solid(1.2, 1.7, 0.16, [0, 0, 0.24]);
});

/** Engine order telegraph on a brass column, 1.2 m high. `order` 0 to 9 is where the handle was left; 5 is "Finished with engines". */
export const telegraph = prop((m, order: number = 5) => {
  m.lathe([[0, 0], [0.21, 0], [0.21, 0.025], [0.17, 0.05], [0.1, 0.09], [0.075, 0.16], [0.068, 0.6], [0.075, 0.72], [0.11, 0.76], [0.11, 0.79], [0, 0.8]], BRASS, { sides: 24 });
  m.cyl(0.21, 0.16, BRASS, { at: [0, 0.99, -0.08], rot: [90, 0, 0], sides: 34, bevel: 0.03 });
  for (const s of [1, -1]) {
    tilted(m, [0, 0.99, s * 0.081], [0, s > 0 ? 0 : 180, 0], (p) => {
      printDisc(p, TELEGRAPH, 0.19, { glow: 0.3, sides: 34 });
      p.lathe([[0.212, 0], [0.21, 0.018], [0.188, 0.022], [0.186, 0.002]], BRASS, { rot: [90, 0, 0], sides: 34 });
    });
  }
  const a = order * (360 / ORDERS.length);
  tilted(m, [0, 0.99, 0], [0, 0, -a], (p) => {
    for (const s of [-1, 1]) p.plate([[-0.012, -0.03], [0.012, -0.03], [0.018, 0.1], [0.012, 0.26], [-0.012, 0.26], [-0.018, 0.1]], 0.008, CHROME, { at: [0, 0, s * 0.108 - 0.004], bevel: 0.002 });
    p.tube([[0, 0.25, -0.115], [0, 0.29, -0.09], [0, 0.29, 0.09], [0, 0.25, 0.115]], 0.009, CHROME, { corner: 0.03 });
    p.lathe([[0.012, -0.05], [0.02, -0.03], [0.022, 0.03], [0.012, 0.05]], WALNUT_DARK, { at: [0, 0.29, 0], rot: [90, 0, 0], sides: 10 });
  });
  m.cyl(0.035, 0.03, BRASS, { at: [0, 0.99, 0.1], rot: [90, 0, 0] }).cyl(0.035, 0.03, BRASS, { at: [0, 0.99, -0.13], rot: [90, 0, 0] });
  // Bell on top
  m.lathe([[0.055, 0], [0.05, 0.012], [0.036, 0.04], [0.012, 0.052], [0, 0.054]], M.polished(TINT.brass), { at: [0, 1.2, 0], sides: 18 });
  m.solid(0.4, 1.25, 0.3);
});

// ---------------------------------------------------------------- seats

/** Vacuum flask, 0.3 m high. The captain's is red (0x7a1a10). */
export const thermos = prop((m, color: number = 0x7a1a10) => {
  m.lathe([[0, 0], [0.044, 0], [0.047, 0.006], [0.047, 0.2], [0.04, 0.222], [0, 0.222]], M.paint(color, { rough: 0.28, wear: 0.55, metal: 0.1 }), { sides: 20 });
  for (const y of [0.004, 0.196]) m.lathe([[0.0475, 0], [0.0492, 0.004], [0.0475, 0.012]], CHROME, { at: [0, y, 0], sides: 20 });
  m.lathe([[0.038, 0.218], [0.043, 0.224], [0.041, 0.288], [0.034, 0.298], [0, 0.299]], M.gloss(0xc6bda2), { sides: 18 });
  m.tube([[0.041, 0.28, 0], [0.066, 0.272, 0], [0.066, 0.24, 0], [0.042, 0.232, 0]], 0.005, M.gloss(0xc6bda2), { corner: 0.012 });
});

/** The captain's chair (hero): buttoned oxblood leather in a walnut shell on a brass column and a low dais, switches in both arms, a red thermos in the holder */
export const captainsChair = prop((m) => {
  // Dais, 1.6 m across, one step
  m.lathe([[0, 0], [0.82, 0], [0.82, 0.1], [0.8, 0.12], [0, 0.12]], WALNUT_DARK, { sides: 48 });
  m.lathe([[0.822, 0.085], [0.83, 0.09], [0.83, 0.118], [0.8, 0.128], [0.78, 0.121]], BRASS, { sides: 48 });
  m.cyl(0.6, 0.006, M.rubber(0x1a1c1e), { at: [0, 0.12, 0], sides: 36, bevel: 0.002 });
  m.lathe([[0, 0], [0.26, 0], [0.26, 0.02], [0.2, 0.045], [0.1, 0.075], [0.072, 0.12], [0.072, 0.26], [0.11, 0.3], [0, 0.31]], BRASS, { at: [0, 0.12, 0], sides: 26 });
  const Y = 0.43;
  // Foot rest on two brass arms
  for (const s of [-1, 1]) m.tube([[s * 0.16, Y, 0.18], [s * 0.18, 0.32, 0.44], [s * 0.18, 0.25, 0.52]], 0.014, BRASS);
  m.box(0.5, 0.022, 0.16, BRASS, { at: [0, 0.235, 0.56], rot: [22, 0, 0], bevel: 0.006 });
  for (let i = 0; i < 3; i++) m.box(0.46, 0.008, 0.02, M.rubber(0x17191b), { at: [0, 0.262 - i * 0.017, 0.515 + i * 0.044], rot: [22, 0, 0] });
  // Seat pan and seat
  m.plate(roundRect(0.68, 0.66, 0.1), 0.07, WALNUT, { at: [0, Y, 0], rot: [-90, 0, 0], bevel: 0.02 });
  cushion(m, 0.6, 0.62, 0.15, OXBLOOD, { at: [0, Y + 0.065, 0.02], rot: [-90, 0, 0] });
  m.tube([[-0.29, Y + 0.12, 0.29], [0, Y + 0.125, 0.325], [0.29, Y + 0.12, 0.29]], 0.013, OXBLOOD, { segments: 10 });
  // Back: walnut shell, buttoned leather, wings at the head
  tilted(m, [0, Y + 0.05, -0.27], [-11, 0, 0], (p) => {
    const outline: V2[] = [[-0.31, 0], [0.31, 0], [0.33, 0.5], [0.3, 0.72], ...arc(0, 0.7, 0.29, 10, 170, 12), [-0.3, 0.72], [-0.33, 0.5]];
    p.plate(outline, 0.05, WALNUT, { at: [0, 0, -0.07], bevel: 0.018 });
    p.plate(outline.map(([x, y]): V2 => [x * 0.93, 0.02 + y * 0.965]), 0.03, OXBLOOD, { at: [0, 0, -0.025], bevel: 0.012 });
    cushion(p, 0.56, 0.62, 0.12, OXBLOOD, { at: [0, 0.38, 0.0], buttons: [4, 5] });
    cushion(p, 0.44, 0.2, 0.13, OXBLOOD, { at: [0, 0.82, 0.0] });
    for (const s of [-1, 1]) cushion(p, 0.13, 0.42, 0.1, OXBLOOD, { at: [s * 0.265, 0.7, 0.035], rot: [0, -s * 48, 0] });
    // Brass nails round the edge
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const q: V2 = t < 0.3 ? [-0.315, 0.05 + (t / 0.3) * 0.6] : t > 0.7 ? [0.315, 0.05 + ((1 - t) / 0.3) * 0.6] : [-Math.cos(((t - 0.3) / 0.4) * Math.PI) * 0.285, 0.71 + Math.sin(((t - 0.3) / 0.4) * Math.PI) * 0.27];
      p.lathe([[0.009, 0], [0.006, 0.005], [0, 0.006]], BRASS, { at: [q[0], q[1], -0.02], rot: [90, 0, 0], sides: 6 });
    }
    p.print(engraved(['R. Strand', 'Captain']), 0.2, 0.077, { at: [0, 0.55, -0.0725], rot: [0, 180, 0] });
  });
  // Arms
  for (const s of [-1, 1]) {
    const x = s * 0.395;
    profileBody(m, [[-0.24, Y + 0.02], [0.2, Y + 0.02], [0.32, Y + 0.16], [0.35, Y + 0.24], [-0.27, Y + 0.24]], 0.1, WALNUT, x, 0.018);
    profileBody(m, [[-0.2, Y + 0.05], [0.18, Y + 0.05], [0.27, Y + 0.16], [0.29, Y + 0.2], [-0.21, Y + 0.2]], 0.106, ENAMEL, x, 0.004);
    m.box(0.14, 0.035, 0.6, ENAMEL, { at: [x, Y + 0.235, 0.06], bevel: 0.012 });
    cushion(m, 0.13, 0.34, 0.045, OXBLOOD, { at: [x, Y + 0.265, -0.06], rot: [-90, 0, 0] });
  }
  // Left arm: a small screen on a stalk, right arm: keys, ball and thermos
  m.tube([[-0.43, Y + 0.26, 0.26], [-0.5, Y + 0.36, 0.34], [-0.44, Y + 0.44, 0.38]], 0.011, BRASS);
  tilted(m, [-0.4, Y + 0.52, 0.4], [-22, 152, 0], (p) => {
    p.box(0.28, 0.21, 0.05, ENAMEL, { mid: true, at: [0, 0, -0.024], bevel: 0.015 });
    tube(p, SCREENS.course, 0.27, 0.2, { rim: 0.02 });
  });
  tilted(m, [-0.395, Y + 0.271, 0.2], [-90, 0, 0], (p) => toggles(p, 0, 0, 3, 0.036, 0, 5, 1.1));
  tilted(m, [0.395, Y + 0.271, 0.17], [-90, 0, 0], (p) => keys(p, 0, 0, 3, 3, 0.034, { lit: 0.3 }));
  tilted(m, [0.395, Y + 0.271, 0.29], [-90, 0, 0], (p) => jewel(p, 0, 0, 0.022, 0xb5281a, 0));
  m.lathe([[0.075, 0], [0.08, 0.004], [0.08, 0.018], [0.058, 0.02], [0.056, 0.0]], BRASS, { at: [0.55, Y + 0.23, 0.12], sides: 20 });
  m.lathe([[0, -0.1], [0.05, -0.1], [0.054, -0.09], [0.056, 0]], BRASS, { at: [0.55, Y + 0.23, 0.12], sides: 16 });
  m.box(0.06, 0.02, 0.05, BRASS, { at: [0.47, Y + 0.225, 0.12] });
  m.add(thermos(0x7a1a10), { at: [0.55, Y + 0.135, 0.12], rot: [0, 40, 0] });
  m.light([-0.35, Y + 0.6, 0.15], PHOSPHOR, 0.35, 1.6);
  m.solid(0.95, 0.72, 0.75, [0, 0, 0]).solid(0.7, 0.85, 0.24, [0, 0.72, -0.36]);
});

/** Officer's swivel chair in leather and brass, seat at 0.46 m. `turn` swings the seat on its fixed foot. */
export const officersChair = prop((m, leather: number = 0x1f3a2c, turn: number = 0) => {
  const L = M.leather(leather, { rough: 0.45, wear: 0.65 });
  m.lathe([[0, 0], [0.25, 0], [0.25, 0.015], [0.2, 0.035], [0.06, 0.06], [0.042, 0.1], [0.042, 0.3], [0.07, 0.35], [0, 0.36]], IRON, { sides: 22 });
  m.lathe([[0.045, 0.14], [0.06, 0.15], [0.06, 0.18], [0.045, 0.19]], BRASS, { sides: 16 });
  tilted(m, [0, 0, 0], [0, turn, 0], (p) => {
    p.plate(roundRect(0.5, 0.48, 0.08), 0.04, ENAMEL, { at: [0, 0.35, 0], rot: [-90, 0, 0], bevel: 0.012 });
    cushion(p, 0.48, 0.47, 0.09, L, { at: [0, 0.385, 0.01], rot: [-90, 0, 0] });
    tilted(p, [0, 0.5, -0.235], [-12, 0, 0], (q) => {
      q.plate([[-0.22, 0.02], [0.22, 0.02], [0.24, 0.3], ...arc(0.16, 0.36, 0.08, 0, 90, 4), ...arc(-0.16, 0.36, 0.08, 90, 180, 4), [-0.24, 0.3]], 0.03, ENAMEL, { at: [0, 0, -0.035], bevel: 0.012 });
      cushion(q, 0.45, 0.41, 0.07, L, { at: [0, 0.235, -0.006], buttons: [3, 2], fine: 0.8 });
    });
    p.box(0.07, 0.2, 0.03, IRON, { at: [0, 0.37, -0.26], rot: [-12, 0, 0] });
    for (const s of [-1, 1]) {
      p.tube([[s * 0.24, 0.38, 0.12], [s * 0.3, 0.42, 0.14], [s * 0.3, 0.63, 0.16], [s * 0.3, 0.64, -0.12], [s * 0.24, 0.62, -0.25]], 0.012, BRASS, { corner: 0.05 });
      p.box(0.05, 0.028, 0.24, WALNUT, { at: [s * 0.3, 0.64, 0.02], bevel: 0.012 });
    }
  });
  m.solid(0.56, 0.5, 0.54);
});

/** High stool for standing consoles, seat at 0.72 m */
export const bridgeStool = prop((m, leather: number = 0x4c1f17) => {
  m.lathe([[0, 0], [0.22, 0], [0.22, 0.015], [0.1, 0.04], [0.032, 0.07], [0.028, 0.62], [0.06, 0.65], [0, 0.66]], BRASS, { sides: 20 });
  m.lathe([[0, 0], [0.17, 0], [0.18, 0.012], [0.18, 0.03], [0.165, 0.055], [0.08, 0.066], [0, 0.066]], M.leather(leather, { rough: 0.45, wear: 0.7 }), { at: [0, 0.66, 0], sides: 24, crease: 50 });
  m.geo(wheelRim(0.17, 0.01, 26), BRASS, { at: [0, 0.24, 0], rot: [90, 0, 0] });
  for (const a of [0, 90]) m.tube([[-0.17, 0.24, 0], [0.17, 0.24, 0]], 0.007, BRASS, { rot: [0, a, 0] });
  m.solid(0.36, 0.73, 0.36);
});

// ---------------------------------------------------------------- the holo table

/** The holo table (hero), 3 m long: enamel drum, walnut rim, black glass with a ring of light, key panels all round. Put `holoShip` over it as an actor. */
export const holoTable = prop((m) => {
  const flat = (w: number, d: number, y: number, h: number, mat: typeof ENAMEL, hole?: V2, bevel = 0.012): void =>
    void m.plate(oval(w, d, 56), h, mat, { at: [0, y, 0], rot: [-90, 0, 0], bevel, holes: hole ? [oval(hole[0], hole[1], 56)] : [] });
  flat(1.9, 0.9, 0, 0.09, IRON);
  flat(1.98, 0.98, 0.08, 0.5, ENAMEL);
  flat(2.02, 1.02, 0.3, 0.03, BRASS, undefined, 0.006);
  flat(2.5, 1.36, 0.58, 0.09, ENAMEL_DARK, undefined, 0.03);
  flat(2.86, 1.66, 0.66, 0.16, ENAMEL, undefined, 0.02);
  flat(2.92, 1.72, 0.735, 0.025, BRASS, undefined, 0.006);
  flat(3.0, 1.8, 0.81, 0.05, WALNUT, [2.3, 1.1], 0.016);
  flat(2.34, 1.14, 0.8, 0.045, BRASS, [2.22, 1.02], 0.008);
  flat(2.24, 1.04, 0.79, 0.018, M.gloss(0x05080a, { rough: 0.08 }), undefined, 0);
  flat(2.12, 0.92, 0.814, 0.005, M.glow(0x3f7f6c, 3.4), [2.05, 0.85], 0);
  flat(1.5, 0.5, 0.814, 0.005, M.glow(0x3f7f6c, 1.6), [1.46, 0.46], 0);
  // Lenses that throw the picture
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.38;
    m.lathe([[0.06, 0], [0.056, 0.012], [0.046, 0.014]], BRASS, { at: [x, 0.808, 0], sides: 18 });
    m.lathe([[0.046, 0.004], [0.03, 0.016], [0, 0.021]], M.glow(0xb8ffe6, i === 2 ? 2.2 : 1.4), { at: [x, 0.808, 0], sides: 14, crease: 60 });
  }
  // Ribs on the drum, foot rail
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    m.box(0.05, 0.47, 0.03, ENAMEL_DARK, { at: [Math.cos(a) * 0.985, 0.1, Math.sin(a) * 0.485], rot: [0, 90 - (Math.atan2(Math.sin(a) / 0.485, Math.cos(a) / 0.985) * 180) / Math.PI, 0], bevel: 0.006 });
  }
  m.tube(oval(2.3, 1.24, 30).map(([x, z]): V3 => [x, 0.16, z]), 0.018, BRASS, { closed: true, segments: 56 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    m.tube([[Math.cos(a) * 0.97, 0.16, Math.sin(a) * 0.47], [Math.cos(a) * 1.15, 0.16, Math.sin(a) * 0.62]], 0.011, BRASS);
  }
  // Key panels in the skirt, one for each place
  const places: Array<[number, number]> = [[-0.72, 1], [0, 1], [0.72, 1], [-0.72, -1], [0, -1], [0.72, -1]];
  places.forEach(([x, s], i) => {
    const z = s * 0.83 * Math.sqrt(1 - (x / 1.43) ** 2);
    const turn = (Math.atan2(x / 1.43 ** 2, (s * Math.sqrt(1 - (x / 1.43) ** 2)) / 0.83) * 180) / Math.PI;
    tilted(m, [x, 0.7, z], [-14, turn, 0], (p) => {
      p.box(0.52, 0.1, 0.04, ENAMEL_DARK, { mid: true, bevel: 0.008 });
      keys(p, -0.15, 0, 5, 2, 0.032, { z: 0.02, lit: 0.25 });
      toggles(p, 0.06, 0.005, 4, 0.034, 0.02, i + 2, 1.1);
      jewel(p, 0.17, 0, 0.012, 0xffb45a, i % 2 ? 1.6 : 0, 'steady', 0.02);
      jewel(p, 0.215, 0, 0.012, 0x8fd4c0, 1.2, 'steady', 0.02);
    });
  });
  m.light([0, 1.3, 0], 0x8fe8c8, 1.3, 5);
  m.solid(2.3, 0.86, 1.6).solid(2.96, 0.86, 0.9);
});

/** Half width, top and bottom of the ship's hull at `t` 0 (stern) to 1 (bow), for a length of 1 */
export const hullAt = (t: number): { w: number; up: number; down: number; y: number } => {
  const k = (a: number, b: number): number => {
    const q = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return q * q * (3 - 2 * q);
  };
  const fore = k(0.56, 0.76);
  const nose = Math.max(0, (t - 0.78) / 0.22);
  const taper = Math.pow(Math.max(0, 1 - Math.pow(nose, 2.1)), 0.72);
  const aft = 1 + 0.2 * (1 - k(0.05, 0.22)) - 0.3 * (1 - k(0, 0.05));
  return { w: (0.0245 * aft + 0.036 * fore) * taper, up: (0.0235 * aft + 0.016 * fore) * taper, down: (0.0235 * aft + 0.015 * fore) * taper, y: -0.007 * nose * nose };
};
/** The three wheels of the ship, as shares of its length, and their radius */
export const SHIP_RINGS = [0.262, 0.4, 0.538];
export const SHIP_RING_R = 0.102;

/** The ship drawn in light, `len` metres long, bow to +X, centred on the origin: an actor over the holo table. One amber spark is awake. */
export const holoShip = prop((m, len: number = 2.3) => {
  const line = M.glow(0x2c5e4e, 5, 'screen');
  const faint = M.glow(0x1c4438, 3.2, 'screen');
  const X = (t: number): number => (t - 0.5) * len;
  const hull = (t: number, a: number): V3 => {
    const h = hullAt(t);
    const s = Math.sin(a);
    return [X(t), (h.y + (s > 0 ? h.up : h.down) * Math.sign(s) * Math.pow(Math.abs(s), 0.85)) * len, Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.85) * h.w * len];
  };
  const T = Math.PI * 2;
  for (let i = 0; i < 12; i++) m.tube(Array.from({ length: 26 }, (_, k) => hull(k / 25, (i / 12) * T + 0.0001)), 0.0021, i % 3 ? faint : line, { sides: 3, segments: 30 });
  for (let k = 0; k <= 22; k++) m.tube(Array.from({ length: 16 }, (_, i) => hull(0.004 + (k / 22) * 0.985, (i / 16) * T)), 0.0018, k % 4 ? faint : line, { sides: 3, closed: true, segments: 20 });
  m.surface(30, 14, (u, v) => hull(1 - u, v * T), { ...M.glow(0x1a4a3c, 2.2, 'screen'), opacity: 0.07 }, {});
  for (const [n, t] of SHIP_RINGS.entries()) {
    for (const [r, dx, mat] of [[1.06, -0.012, line], [1.06, 0.012, line], [0.92, 0, faint]] as const)
      m.tube(Array.from({ length: 28 }, (_, i): V3 => [X(t + dx), Math.cos((i / 28) * T) * SHIP_RING_R * r * len, Math.sin((i / 28) * T) * SHIP_RING_R * r * len]), 0.0024, mat, { sides: 3, closed: true, segments: 44 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * T + n * 0.3;
      m.tube([[X(t), Math.cos(a) * 0.025 * len, Math.sin(a) * 0.025 * len], [X(t), Math.cos(a) * SHIP_RING_R * 0.93 * len, Math.sin(a) * SHIP_RING_R * 0.93 * len]], 0.002, line, { sides: 3 });
    }
  }
  // Citadel with the bridge wing, the glass dome, the engines
  const d = hullAt(0.72);
  const top = d.up * len;
  for (const s of [-1, 1]) m.tube([[X(0.63), top * 0.95, s * 0.01 * len], [X(0.7), top + 0.03 * len, s * 0.012 * len], [X(0.725), top + 0.048 * len, s * 0.014 * len], [X(0.77), top + 0.03 * len, s * 0.01 * len], [X(0.8), top * 0.9, 0]], 0.0022, line, { sides: 3 });
  m.tube([[X(0.715), top + 0.05 * len, -0.04 * len], [X(0.735), top + 0.053 * len, 0], [X(0.715), top + 0.05 * len, 0.04 * len]], 0.003, line, { sides: 4 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    m.tube(Array.from({ length: 9 }, (_, k): V3 => [X(0.86) + Math.cos(a) * Math.cos((k / 8) * Math.PI) * 0.022 * len, hullAt(0.86).up * 0.92 * len + Math.sin((k / 8) * Math.PI) * 0.02 * len, Math.sin(a) * Math.cos((k / 8) * Math.PI) * 0.022 * len]), 0.0018, line, { sides: 3 });
  }
  for (const [y, z] of [[0, 0.012], [0, -0.012], [0.012, 0], [-0.012, 0]]) m.lathe([[0.006, 0], [0.009, 0.012], [0.011, 0.03]], line, { at: [X(0) + 0.002, y * len, z * len], rot: [0, 0, 90], scale: len, sides: 10 });
  m.ball(0.011, M.glow(0xffb040, 3.2, 'pulse'), { at: [X(0.72), top + 0.02 * len, 0], sides: 8 });
  m.tube([[X(0.72), top + 0.03 * len, 0], [X(0.72), top + 0.13 * len, 0]], 0.0016, M.glow(0xffb040, 1.2), { sides: 3 });
  m.print(tapeLabel('Patch', '#0a0702'), 0.12, 0.034, { at: [X(0.72) + 0.066, top + 0.13 * len, 0], glow: 1.1 });
});
