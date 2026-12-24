import { M } from '../stage/matter';
import { type V3, arc, prop } from '../stage/model';
import { FONT } from '../stage/prints';
import type { Spot } from '../stage/stage';
import {
  BRASS, CHROME, DIAL_LIGHT, ENAMEL, IRON, OAK, OLD_BRASS, PANEL, WALNUT, WALNUT_DARK,
  cushion, drawerFront, engraved, knob, onRing, printDisc, profileBody, scrap, tilted, toggles, turnedLeg, wrapPrint,
} from './commandKit';
import { CHARTS, CHART_ENDS, COMPASS, GLOBE_SKY } from './commandPrints';
import { wheelRim } from './commandStations';

/** How they knew where they were: globe, orrery, telescope, periscope, charts. Metres, front to +Z, standing on y = 0. */

type V2 = [number, number];

// ---------------------------------------------------------------- the sky in brass

/** Star globe, 0.9 m across, in a brass meridian and a walnut horizon ring on four turned legs; 1.35 m high */
export const starGlobe = prop((m, turn: number = 40) => {
  const y = 0.82;
  const r = 0.43;
  for (let i = 0; i < 4; i++) {
    const [x, , z] = onRing(0.47, 45 + i * 90);
    turnedLeg(m, x, z, y - 0.03, 0.042);
  }
  for (const d of [45, 135]) {
    const [a, b] = [onRing(0.46, d, 0.2), onRing(0.46, d + 180, 0.2)];
    m.tube([a, b], 0.016, WALNUT_DARK);
  }
  m.lathe([[0.04, 0], [0.08, 0.01], [0.07, 0.05], [0.03, 0.09], [0.02, 0.18], [0.03, 0.2]], BRASS, { at: [0, 0.19, 0], sides: 16 });
  // Horizon ring with a brass edge
  m.lathe([[0.6, 0], [0.6, 0.03], [0.585, 0.04], [0.475, 0.04], [0.475, 0], [0.6, 0]], WALNUT, { at: [0, y - 0.03, 0], sides: 44 });
  m.lathe([[0.602, 0.006], [0.61, 0.012], [0.61, 0.024], [0.602, 0.03]], BRASS, { at: [0, y - 0.03, 0], sides: 44 });
  m.lathe([[0.5, 0.0405], [0.49, 0.044], [0.476, 0.0405]], BRASS, { at: [0, y - 0.03, 0], sides: 44 });
  for (let i = 0; i < 36; i++) {
    const p = onRing(0.545, i * 10, y + 0.0115);
    m.box(i % 3 ? 0.003 : 0.006, 0.002, i % 3 ? 0.03 : 0.06, BRASS, { at: p, rot: [0, i * 10, 0], bevel: 0 });
  }
  // Meridian and globe, leaning 23 degrees
  tilted(m, [0, y, 0], [0, 25, 23], (p) => {
    p.lathe([[0.468, -0.014], [0.468, 0.014], [0.445, 0.014], [0.445, -0.014], [0.468, -0.014]], BRASS, { rot: [90, 0, 0], sides: 48 });
    wrapPrint(p, GLOBE_SKY, 36, 18, (u, v) => {
      const a = u * Math.PI * 2;
      const b = (v - 0.5) * Math.PI;
      return [Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r];
    }, { rot: [0, turn, 0], mat: M.gloss(0xffffff, { rough: 0.24 }) });
    for (const s of [-1, 1]) {
      p.lathe([[0.03, 0], [0.022, 0.02], [0.012, 0.03], [0.012, 0.055], [0.02, 0.06], [0, 0.075]], BRASS, { at: [0, s * r * 0.995, 0], rot: [s > 0 ? 0 : 180, 0, 0], sides: 12 });
    }
    p.lathe([[0.075, 0], [0.07, 0.004], [0.05, 0.004]], BRASS, { at: [0, 0.432, 0], sides: 20 });
  });
  m.solid(1.0, 1.25, 1.0);
});

/** Outline of a cog wheel */
const cog = (r: number, teeth: number, deep: number): V2[] =>
  Array.from({ length: teeth * 4 }, (_, i) => {
    const a = ((Math.floor(i / 4) + [0, 0.22, 0.5, 0.72][i % 4]) / teeth) * Math.PI * 2;
    const q = i % 4 === 1 || i % 4 === 2 ? r : r - deep;
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
/** Cog wheel lying flat, brass, with five windows and a hub; teeth are 12 mm deep */
export const cogWheel = prop((m, r: number, teeth: number, thick: number = 0.02) => {
  const holes = r > 0.09 ? Array.from({ length: 5 }, (_, i): V2[] => {
    const a = i * 72;
    return [...arc(0, 0, r * 0.76, a + 7, a + 65, 5), ...arc(0, 0, r * 0.34, a + 56, a + 16, 3)];
  }) : [];
  m.plate(cog(r, teeth, 0.012), thick, BRASS, { rot: [-90, 0, 0], bevel: 0, holes });
  m.lathe([[0, -0.006], [r * 0.24, -0.006], [r * 0.24, thick + 0.01], [r * 0.16, thick + 0.018], [0, thick + 0.018]], OLD_BRASS, { sides: 14 });
});

/** Orrery (hero), the fixed part: walnut plinth, brass column, clockwork, and a lit sun at 2.75 m. Add six `orreryArm`s, or use `placeOrrery`. */
export const orreryBase = prop((m) => {
  m.lathe([[0, 0], [0.98, 0], [0.98, 0.08], [0.93, 0.1], [0.9, 0.12], [0.9, 0.34], [0.94, 0.37], [0.94, 0.42], [0, 0.42]], WALNUT, { sides: 40 });
  for (const [r, y] of [[0.985, 0.03], [0.905, 0.22], [0.945, 0.385]]) m.lathe([[r - 0.004, 0], [r + 0.008, 0.005], [r + 0.008, 0.02], [r - 0.004, 0.025]], BRASS, { at: [0, y, 0], sides: 40 });
  m.lathe([[0.7, 0], [0.69, 0.008], [0.62, 0.008], [0.61, 0]], BRASS, { at: [0, 0.42, 0], sides: 40 });
  for (let i = 0; i < 60; i++) m.box(0.004, 0.003, i % 5 ? 0.03 : 0.055, M.paint(0x14100a), { at: onRing(0.655, i * 6, 0.4285), rot: [0, i * 6, 0], bevel: 0 });
  m.print(engraved(['Where we are going', 'one turn of the handle is a month'], false, 320, 62), 0.62, 0.12, { at: [0, 0.27, 0.905], bend: 0.905 });
  // Column on a collar with six fins
  m.lathe([[0.34, 0], [0.33, 0.03], [0.2, 0.08], [0.13, 0.16], [0.1, 0.3], [0.095, 0.62], [0.12, 0.68], [0.12, 0.73], [0.09, 0.78], [0.085, 0.95], [0.24, 1.0], [0.24, 1.03], [0, 1.04]], BRASS, { at: [0, 0.42, 0], sides: 26 });
  for (let i = 0; i < 6; i++) m.plate([[0.09, 0], [0.3, 0], [0.24, 0.06], [0.14, 0.1], [0.1, 0.24], [0.09, 0.24]], 0.016, OLD_BRASS, { at: onRing(0, 0, 0.45), rot: [0, i * 60, 0] });
  // Clockwork between two plates on pillars
  m.lathe([[0, 0], [0.34, 0], [0.34, 0.016], [0, 0.016]], BRASS, { at: [0, 1.92, 0], sides: 30 });
  for (let i = 0; i < 5; i++) {
    const p = onRing(0.3, i * 72 + 20, 1.46);
    m.lathe([[0.014, 0], [0.014, 0.02], [0.009, 0.04], [0.012, 0.23], [0.009, 0.42], [0.014, 0.44], [0.014, 0.46]], BRASS, { at: p, sides: 8 });
  }
  const gears: Array<[number, number, number, number]> = [[0, 0, 0.22, 1.5], [0, 0, 0.17, 1.58], [0, 0, 0.13, 1.66], [0, 0, 0.19, 1.74], [0, 0, 0.1, 1.82], [0.235, 0.05, 0.06, 1.5], [0.235, 0.05, 0.11, 1.58], [-0.2, 0.13, 0.1, 1.66], [-0.2, 0.13, 0.055, 1.74], [0.06, -0.24, 0.12, 1.82], [0.06, -0.24, 0.07, 1.74]];
  gears.forEach(([x, z, r, y], i) => m.add(cogWheel(r, Math.round(r * 230), 0.018), { at: [x, y, z], rot: [0, i * 11, 0] }));
  for (const [x, z] of [[0.235, 0.05], [-0.2, 0.13], [0.06, -0.24]]) m.cyl(0.009, 0.46, CHROME, { at: [x, 1.46, z], sides: 8 });
  m.cyl(0.05, 0.5, OLD_BRASS, { at: [0, 1.46, 0], sides: 14 });
  // Crank for turning it by hand
  m.tube([[0.09, 1.12, 0], [0.34, 1.12, 0], [0.36, 1.12, 0]], 0.012, CHROME);
  m.box(0.02, 0.2, 0.026, BRASS, { at: [0.36, 1.02, 0] });
  m.lathe([[0.012, 0], [0.02, 0.02], [0.021, 0.08], [0.012, 0.1], [0, 0.102]], WALNUT_DARK, { at: [0.37, 1.035, 0], rot: [0, 0, -90], sides: 10 });
  // The sun, a lamp globe in a brass cage
  m.lathe([[0.03, 0], [0.028, 0.55], [0.05, 0.58], [0.09, 0.62], [0.1, 0.65]], BRASS, { at: [0, 1.93, 0], sides: 14 });
  m.ball(0.17, M.glow(0xffc070, 2.2, 'battery'), { at: [0, 2.75, 0], sides: 24 });
  for (const a of [0, 60, 120]) m.geo(wheelRim(0.2, 0.005, 36), BRASS, { at: [0, 2.75, 0], rot: [0, a, 0] });
  for (const y of [-0.09, 0.09]) m.geo(wheelRim(Math.sqrt(0.2 ** 2 - y * y), 0.004, 36), BRASS, { at: [0, 2.75 + y, 0], rot: [90, 0, 0] });
  m.lathe([[0.03, 0], [0.016, 0.03], [0.02, 0.05], [0, 0.09]], BRASS, { at: [0, 2.945, 0], sides: 10 });
  m.light([0, 2.75, 0], 0xffc27a, 2.6, 8);
  m.solid(1.7, 0.42, 1.7).solid(0.7, 1.5, 0.7, [0, 0.42, 0]);
});

/** Distances of the six planets from the sun, and how long one round takes (seconds at speed 1) */
const ORBITS: Array<{ r: number; size: number; color: number; year: number; y: number }> = [
  { r: 0.62, size: 0.05, color: 0x7a5a42, year: 40, y: 2.44 },
  { r: 0.95, size: 0.085, color: 0xb08a55, year: 66, y: 2.37 },
  { r: 1.34, size: 0.1, color: 0x2f5f74, year: 105, y: 2.3 },
  { r: 1.72, size: 0.07, color: 0x8a3f28, year: 150, y: 2.23 },
  { r: 2.1, size: 0.18, color: 0xa88a68, year: 260, y: 2.16 },
  { r: 2.5, size: 0.13, color: 0x4a6a78, year: 420, y: 2.09 },
];
export const ORRERY_ARMS = ORBITS.length;

/** One arm of the orrery with its planet, 0 inner to 5 outer (2.5 m long). Origin on the axis at the deck: turn it about Y. Arm 2 carries Ilse Brandt's paper tag. */
export const orreryArm = prop((m, i: number) => {
  const o = ORBITS[i];
  const Y = 2.75;
  m.lathe([[0.034, 0], [0.055, 0.004], [0.055, 0.05], [0.034, 0.055]], BRASS, { at: [0, o.y - 0.027, 0], sides: 14 });
  // Tapered arm, counterweight behind, a brace of thin wire
  m.tube([[0, o.y, 0.03], [0, o.y, o.r]], 0.011, BRASS, { r2: 0.007 });
  const back = -Math.min(0.55, 0.2 + o.r * 0.14);
  m.tube([[0, o.y, -0.03], [0, o.y, back]], 0.009, BRASS);
  m.lathe([[0, 0], [0.03 + o.size * 0.2, 0.01], [0.036 + o.size * 0.2, 0.04], [0.03 + o.size * 0.2, 0.07], [0, 0.08]], OLD_BRASS, { at: [0, o.y, back + 0.02], rot: [-90, 0, 0], sides: 14 });
  if (o.r > 1.2) m.tube([[0, o.y + 0.03, 0.03], [0, o.y + 0.13, 0.14], [0, o.y + 0.012, o.r * 0.75]], 0.0035, CHROME, { corner: 0.02 });
  m.lathe([[0.012, 0], [0.018, 0.008], [0.018, 0.024], [0.007, 0.034], [0.006, Y - o.y - o.size * 0.9]], BRASS, { at: [0, o.y, o.r], sides: 8 });
  const skin = M.gloss(o.color, { rough: 0.36, wear: 0.5 });
  m.ball(o.size, skin, { at: [0, Y, o.r], sides: 22 });
  m.lathe([[o.size * 1.004, -0.003], [o.size * 1.016, 0], [o.size * 1.004, 0.003]], BRASS, { at: [0, Y, o.r], rot: [i * 6, 0, 12], sides: 24 });
  // Moons on wires, a ring for the big one
  const moons = [0, 0, 1, 2, 3, 1][i];
  for (let k = 0; k < moons; k++) {
    const a = k * 130 + i * 40;
    const [x, , z] = onRing(o.size + 0.075 + k * 0.035, a);
    m.tube([[0, Y - o.size * 0.8, o.r], [x * 0.9, Y - 0.05, o.r + z * 0.9], [x, Y - 0.01, o.r + z]], 0.0025, CHROME, { segments: 6, sides: 4 });
    m.ball(0.013 + k * 0.004, M.gloss(0xb3aa94), { at: [x, Y, o.r + z], sides: 10 });
  }
  if (i === 4) {
    m.lathe([[o.size * 1.75, -0.002], [o.size * 1.75, 0.002], [o.size * 1.3, 0.002], [o.size * 1.3, -0.002], [o.size * 1.75, -0.002]], BRASS, { at: [0, Y, o.r], rot: [14, 0, 18], sides: 44 });
  }
  if (i === 2) {
    // The one they are going to
    m.tube([[0, Y - o.size, o.r], [0.012, Y - 0.2, o.r + 0.01], [0, Y - 0.28, o.r]], 0.0012, M.cloth(0xb03a2a), { sides: 3 });
    for (const s of [0, 180]) m.print(scrap(['This one!', 'I.B.'], { size: 26, w: 150 }), 0.17, 0.099, { at: [0, Y - 0.33, o.r + (s ? -0.002 : 0.002)], rot: [0, s, 5] });
  }
});

/** Puts the whole orrery at `x`, `z` with its planets slowly turning. Six actors. Keep 2.6 m free round it. */
export function placeOrrery(s: Spot, x: number, z: number, yaw = 0, speed = 1): void {
  s.put(orreryBase(), x, z, yaw);
  ORBITS.forEach((o, i) => {
    const start = 0.7 + i * 1.9;
    s.actor(orreryArm(i), x, z, yaw, (arm, t) => {
      arm.rotation.y = start + (t * speed * Math.PI * 2) / o.year;
    });
  });
}

// ---------------------------------------------------------------- looking out

/** Brass telescope, 2.1 m long, on a walnut tripod; it looks up towards +Z, the eyepiece is on the other side. `up` in degrees. */
export const telescope = prop((m, up: number = 32) => {
  const top = 1.28;
  for (let i = 0; i < 3; i++) {
    const [x, , z] = onRing(0.62, 60 + i * 120);
    for (const d of [-1, 1]) {
      const [ox, , oz] = onRing(0.035 * d, 150 + i * 120);
      m.tube([[x + ox * 0.35, 0.05, z + oz * 0.35], [x * 0.12 + ox * 1.6, top - 0.08, z * 0.12 + oz * 1.6]], 0.016, WALNUT, { sides: 6 });
    }
    m.lathe([[0, 0], [0.006, 0], [0.024, 0.05], [0.024, 0.13], [0.018, 0.14]], BRASS, { at: [x, 0, z], sides: 10 });
    m.lathe([[0.038, 0], [0.042, 0.01], [0.042, 0.035], [0.038, 0.045]], BRASS, { at: [x * 0.56, 0.62, z * 0.56], sides: 10 });
    m.tube([[x * 0.56, 0.63, z * 0.56], [0, 0.56, 0]], 0.007, BRASS);
  }
  m.lathe([[0, 0], [0.05, 0], [0.05, 0.012], [0.02, 0.03]], BRASS, { at: [0, 0.545, 0], sides: 12 });
  m.lathe([[0.11, 0], [0.12, 0.02], [0.12, 0.05], [0.06, 0.08], [0.045, 0.14], [0.06, 0.2], [0, 0.21]], BRASS, { at: [0, top - 0.12, 0], sides: 20 });
  // Fork and slow-motion wheels
  for (const s of [-1, 1]) m.plate([[-0.04, 0], [0.04, 0], [0.03, 0.2], ...arc(0, 0.2, 0.04, 0, 180, 6), [-0.03, 0.2]], 0.018, BRASS, { at: [s * 0.13 + 0.009, top + 0.05, 0], rot: [0, -90, 0] });
  m.box(0.3, 0.03, 0.09, BRASS, { at: [0, top + 0.05, 0], bevel: 0.01 });
  m.tube([[-0.2, top + 0.25, 0], [0.2, top + 0.25, 0]], 0.014, CHROME);
  for (const s of [-1, 1]) m.geo(wheelRim(0.045, 0.006, 18), BRASS, { at: [s * 0.2, top + 0.25, 0], rot: [0, 90, 0] });
  tilted(m, [0, top + 0.25, 0], [90 - up, 0, 0], (p) => {
    // Turned along Y: eyepiece below, objective above
    p.lathe([[0.018, -0.98], [0.03, -0.97], [0.03, -0.94], [0.02, -0.92], [0.024, -0.8], [0.034, -0.79], [0.034, -0.76], [0.03, -0.75], [0.031, -0.56], [0.042, -0.55], [0.042, -0.5], [0.075, -0.45], [0.08, -0.42], [0.08, 0.84], [0.09, 0.85], [0.09, 0.88], [0.105, 0.9], [0.105, 1.12], [0.112, 1.125], [0.112, 1.15], [0.1, 1.15], [0.098, 0.95]], BRASS, { sides: 24, crease: 28 });
    p.lathe([[0, 0], [0.098, 0]], M.gloss(0x0d1a24, { rough: 0.05 }), { at: [0, 1.0, 0], sides: 24 });
    p.lathe([[0.0815, -0.18], [0.084, -0.17], [0.084, 0.17], [0.0815, 0.18]], M.leather(0x26160d), { sides: 24 });
    for (const y of [-0.22, 0.2, 0.55]) p.lathe([[0.08, 0], [0.09, 0.004], [0.09, 0.022], [0.08, 0.026]], OLD_BRASS, { at: [0, y, 0], sides: 24 });
    // Finder and its rings, focus knob, counterweight
    p.lathe([[0.012, -0.72], [0.018, -0.7], [0.014, -0.64], [0.018, -0.5], [0.018, -0.24], [0.024, -0.2], [0.024, -0.1]], BRASS, { at: [0, 0, -0.115], sides: 12 });
    for (const y of [-0.48, -0.26]) p.box(0.012, 0.014, 0.05, BRASS, { at: [0, y, -0.09], mid: true });
    knob(p, 0.034, -0.68, 0.018, 0, 0.02, BRASS);
    p.lathe([[0, 0], [0.05, 0.004], [0.055, 0.03], [0.05, 0.06], [0, 0.064]], OLD_BRASS, { at: [0, 0.44, 0.12], rot: [0, 0, 0], sides: 16 });
    p.box(0.014, 0.05, 0.05, BRASS, { at: [0, 0.445, 0.09] });
  });
  m.print(scrap(['Do not wave.', 'They cannot see you.'], { size: 17 }), 0.12, 0.049, { at: [0.0, top - 0.02, 0.128] });
  m.solid(0.5, 1.7, 0.5);
});

/** Big twin glasses on a post for looking out of a window, with a step for whoever is seven. Faces -Z: you stand at +Z. */
export const viewingGlasses = prop((m, step: boolean = true) => {
  m.lathe([[0, 0], [0.23, 0], [0.23, 0.02], [0.17, 0.05], [0.08, 0.1], [0.06, 0.2], [0.055, 0.86], [0.08, 0.92], [0.08, 0.96], [0, 0.97]], ENAMEL, { sides: 22 });
  for (const y of [0.22, 0.8]) m.lathe([[0.056, 0], [0.068, 0.006], [0.068, 0.026], [0.056, 0.032]], BRASS, { at: [0, y, 0], sides: 18 });
  for (const s of [-1, 1]) m.plate([[-0.05, 0], [0.05, 0], [0.04, 0.28], ...arc(0, 0.3, 0.05, 0, 180, 6), [-0.04, 0.28]], 0.02, BRASS, { at: [s * 0.24 + 0.01, 0.95, 0], rot: [0, -90, 0] });
  m.box(0.5, 0.03, 0.12, BRASS, { at: [0, 0.935, 0], bevel: 0.01 });
  tilted(m, [0, 1.26, 0], [-6, 0, 0], (p) => {
    p.box(0.4, 0.19, 0.3, ENAMEL, { mid: true, bevel: 0.05 });
    p.cyl(0.03, 0.52, BRASS, { at: [-0.26, 0, 0], rot: [0, 0, -90] });
    for (const s of [-1, 1]) {
      p.lathe([[0.075, 0], [0.078, 0.02], [0.078, 0.2], [0.1, 0.26], [0.1, 0.36], [0.088, 0.36], [0.086, 0.3]], ENAMEL, { at: [s * 0.1, 0, -0.12], rot: [-90, 0, 0], sides: 22 });
      p.lathe([[0.1, 0.34], [0.106, 0.345], [0.106, 0.365], [0.086, 0.365]], BRASS, { at: [s * 0.1, 0, -0.12], rot: [-90, 0, 0], sides: 22 });
      p.lathe([[0, 0.31], [0.088, 0.31]], M.gloss(0x10212c, { rough: 0.04 }), { at: [s * 0.1, 0, -0.12], rot: [-90, 0, 0], sides: 20 });
      p.lathe([[0.034, 0], [0.034, 0.05], [0.026, 0.06], [0.036, 0.09], [0.03, 0.1], [0.02, 0.08], [0, 0.08]], M.rubber(0x15171a), { at: [s * 0.045, 0.02, 0.14], rot: [90, 0, 0], sides: 14 });
      p.tube([[s * 0.2, -0.03, 0.06], [s * 0.27, -0.06, 0.16], [s * 0.27, -0.06, 0.26]], 0.013, BRASS);
    }
    p.lathe([[0.03, 0], [0.03, 0.03], [0, 0.032]], BRASS, { at: [0, 0.09, 0.05], sides: 14 });
  });
  m.print(engraved(['One coin, three minutes', 'Free on Sundays']), 0.22, 0.085, { at: [0, 0.6, 0.066], bend: 0.06 });
  if (step) {
    m.box(0.42, 0.03, 0.26, OAK, { at: [0, 0.17, 0.45], bevel: 0.008 });
    for (const s of [-1, 1]) m.plate([[0, 0], [0.24, 0], [0.22, 0.17], [0.02, 0.17]], 0.025, OAK, { at: [s * 0.17 + 0.0125, 0, 0.33], rot: [0, -90, 0] });
    m.print(scrap(['Pim'], { size: 34, w: 96, color: '#d3b84a', ink: '#4a2a10', font: FONT.marker }), 0.12, 0.081, { at: [0, 0.09, 0.5815], rot: [0, 0, -4] });
  }
  m.solid(0.4, 1.45, 0.5);
});

/** Periscope that comes down from the ceiling: `top` is where its tube ends, eyepieces at 1.55 m. Handles folded down or up. */
export const periscope = prop((m, top: number = 3.6, folded: boolean = false) => {
  m.cyl(0.095, top - 1.75, M.steel(0x8f9696, { rough: 0.2, wear: 0.3 }), { at: [0, 1.75, 0], sides: 24, bevel: 0 });
  m.lathe([[0.1, 0], [0.16, 0.02], [0.17, 0.05], [0.17, 0.1], [0.1, 0.14]], BRASS, { at: [0, top - 0.14, 0], sides: 24 });
  m.lathe([[0, 0], [0.06, 0], [0.1, 0.03], [0.125, 0.08], [0.125, 0.6], [0.11, 0.66], [0.095, 0.68]], ENAMEL, { at: [0, 1.1, 0], sides: 26 });
  for (const y of [1.2, 1.66]) m.lathe([[0.125, 0], [0.137, 0.006], [0.137, 0.03], [0.125, 0.036]], BRASS, { at: [0, y, 0], sides: 26 });
  // Eyepiece box
  m.box(0.22, 0.17, 0.2, ENAMEL, { at: [0, 1.47, 0.12], bevel: 0.03 });
  m.box(0.17, 0.11, 0.05, M.rubber(0x15171a), { at: [0, 1.5, 0.235], bevel: 0.02 });
  for (const s of [-1, 1]) {
    m.lathe([[0.03, 0], [0.036, 0.03], [0.03, 0.035], [0.022, 0.012], [0, 0.012]], M.rubber(0x15171a), { at: [s * 0.04, 1.555, 0.255], rot: [90, 0, 0], sides: 14 });
    // Handles hinge at the sides
    m.cyl(0.03, 0.05, BRASS, { at: [s * 0.12, 1.36, 0.03], rot: [0, 0, -s * 90] });
    tilted(m, [s * 0.165, 1.36, 0.03], [folded ? 85 : 0, 0, 0], (p) => {
      p.tube([[0, 0, 0], [s * 0.06, 0, 0.02], [s * 0.3, 0, 0.05]], 0.012, BRASS, { corner: 0.03 });
      p.lathe([[0.014, 0], [0.02, 0.01], [0.021, 0.11], [0.014, 0.125], [0, 0.126]], M.rubber(0x1c1f22), { at: [s * 0.2, 0, 0.037], rot: [0, -s * 7, -s * 90], sides: 12 });
    });
  }
  printDisc(m, COMPASS, 0.04, { at: [0, 1.4, 0.222], glow: 0.5, sides: 16 });
  knob(m, 0.075, 1.4, 0.016, 40, 0.13);
  m.tube([[0, 1.1, 0], [0.01, 0.98, 0.02], [0.03, 0.9, 0.0]], 0.012, M.rubber(0x15171a));
  m.solid(0.42, top - 1.0, 0.42, [0, 1.0, 0]);
});

/** Round platform for a periscope, 2.6 m across and 0.32 m high, open to +Z with one step: tread plate, brass edge, rail behind */
export const periscopePlatform = prop((m, rail: boolean = true) => {
  m.lathe([[0, 0], [1.24, 0], [1.24, 0.24], [1.3, 0.26], [1.3, 0.3], [1.28, 0.315], [0, 0.315]], ENAMEL, { sides: 48 });
  m.lathe([[1.3, 0.255], [1.312, 0.262], [1.312, 0.3], [1.27, 0.321], [1.2, 0.3165]], BRASS, { sides: 48 });
  m.lathe([[1.19, 0.3165], [0.24, 0.3165]].map(([r, y]): V2 => [r, y]), M.rubber(0x212528), { sides: 40 });
  for (const r of [0.45, 0.7, 0.95]) m.lathe([[r + 0.012, 0.316], [r, 0.321], [r - 0.012, 0.316]], M.rubber(0x15181a), { sides: 40 });
  m.lathe([[0.26, 0.316], [0.25, 0.335], [0.15, 0.335], [0.14, 0.316]], BRASS, { sides: 28 });
  for (let i = 0; i < 16; i++) if (i % 16 > 0) m.box(0.16, 0.12, 0.01, M.paint(0x0b1016), { at: onRing(1.236, i * 22.5, 0.07), rot: [0, i * 22.5, 0], bevel: 0.002 });
  m.box(0.9, 0.16, 0.34, ENAMEL, { at: [0, 0, 1.42], bevel: 0.015 });
  m.box(0.86, 0.008, 0.3, M.rubber(0x212528), { at: [0, 0.158, 1.42] });
  m.box(0.92, 0.02, 0.02, BRASS, { at: [0, 0.146, 1.585], bevel: 0.006 });
  if (rail) {
    const posts = Array.from({ length: 8 }, (_, i) => 45 + (i * 270) / 7);
    for (const y of [0.78, 1.24]) m.tube(posts.flatMap((d, i) => (i < 7 ? [d, d + 135 / 7] : [d])).map((d) => onRing(1.2, d, y)), y > 1 ? 0.02 : 0.012, BRASS, { segments: 44 });
    for (const d of posts) m.lathe([[0.034, 0], [0.03, 0.012], [0.016, 0.03], [0.016, 0.88], [0.028, 0.9], [0.028, 0.945], [0.016, 0.965]], BRASS, { at: onRing(1.2, d, 0.316), sides: 10 });
    for (const d of posts) if (d > 45 && d < 315) m.solid(0.5, 1.25, 0.08, onRing(1.22, d), d);
  }
  m.solid(1.84, 0.316, 1.84).solid(1.1, 0.316, 2.5).solid(2.5, 0.316, 1.1);
});

/** Sextant, 0.3 m, standing on its walnut box */
export const sextant = prop((m) => {
  m.box(0.3, 0.09, 0.26, WALNUT, { bevel: 0.012 });
  m.box(0.304, 0.006, 0.264, BRASS, { at: [0, 0.058, 0], bevel: 0.002 });
  m.box(0.03, 0.03, 0.008, BRASS, { at: [0, 0.045, 0.131] });
  tilted(m, [0, 0.1, 0], [-8, 0, 0], (p) => {
    const R = 0.21;
    const web = (a: number, b: number): V2[] => [...arc(0, 0.225, R, 180 + a, 180 + b, 14), ...arc(0, 0.225, R - 0.022, 180 + b, 180 + a, 14)];
    p.plate(web(55, 125), 0.01, BRASS, { at: [0, 0, -0.005] });
    for (let i = 0; i <= 24; i++) {
      const a = ((236 + i * 2.8) * Math.PI) / 180;
      p.box(0.0012, i % 4 ? 0.006 : 0.012, 0.001, M.paint(0x1a140a), { at: [Math.cos(a) * (R - 0.012), 0.225 + Math.sin(a) * (R - 0.012), 0.0055], rot: [0, 0, (a * 180) / Math.PI - 270], mid: true, bevel: 0 });
    }
    for (const a of [235, 270, 305]) {
      const r = (a * Math.PI) / 180;
      p.tube([[0, 0.225, 0], [Math.cos(r) * (R - 0.01), 0.225 + Math.sin(r) * (R - 0.01), 0]], 0.0045, BRASS);
    }
    p.tube([[-0.07, 0.125, 0], [0.07, 0.125, 0]], 0.004, BRASS);
    // Index arm, mirrors, shades, small telescope
    const q = (252 * Math.PI) / 180;
    p.tube([[0, 0.225, 0.01], [Math.cos(q) * (R + 0.01), 0.225 + Math.sin(q) * (R + 0.01), 0.01]], 0.005, CHROME);
    p.box(0.034, 0.026, 0.014, BRASS, { at: [Math.cos(q) * R, 0.225 + Math.sin(q) * R, 0.012], rot: [0, 0, -18], mid: true });
    p.box(0.05, 0.042, 0.006, M.gloss(0x9fb0b6, { rough: 0.04, metal: 1 }), { at: [0, 0.24, 0.02], rot: [0, 25, 0], mid: true });
    p.box(0.036, 0.036, 0.006, M.gloss(0x9fb0b6, { rough: 0.04, metal: 1 }), { at: [-0.085, 0.165, 0.02], rot: [0, 70, 0], mid: true });
    for (const [k, c] of [0x7a2418, 0x2c5a3a, 0x5a4a1c].entries()) p.cyl(0.015, 0.003, M.glass(c, 0.7), { at: [-0.055 + k * 0.008, 0.215, 0.012 + k * 0.004], rot: [90, 60, 0], bevel: 0 });
    p.lathe([[0.012, 0], [0.012, 0.05], [0.017, 0.06], [0.017, 0.13], [0.02, 0.135], [0.02, 0.145], [0.015, 0.145]], BRASS, { at: [0.12, 0.17, 0.02], rot: [0, 0, 90], sides: 12 });
    p.tube([[0.02, 0.17, -0.02], [0.0, 0.13, -0.05], [0.03, 0.09, -0.02]], 0.011, WALNUT_DARK);
  });
});

// ---------------------------------------------------------------- charts

/** Rolled chart, lying along X, `len` long */
export const chartRoll = prop((m, len: number = 0.9, ribbon: number = 0x7a2a1c) => {
  // One loose turn of paper, open at the end
  const paper = M.paper(0xb8ab86, { rough: 0.9 });
  m.surface(22, 1, (u, v) => {
    const a = u * Math.PI * 3.3;
    const r = 0.034 - u * 0.008;
    return [(0.5 - v) * len, 0.035 + Math.sin(a) * r, Math.cos(a) * r];
  }, paper, { leaf: true });
  if (ribbon) m.lathe([[0.0355, 0], [0.037, 0.004], [0.037, 0.014], [0.0355, 0.018]], M.cloth(ribbon), { at: [0.05, 0.035, 0], rot: [0, 0, 90], sides: 12 });
});

/** Chart lying open on a table, 0.9 m wide, one corner curling: `n` 0 to 2 picks the sheet, 3 is the contact chart that ends */
export const chartSpread = prop((m, n: number = 0, w: number = 0.9) => {
  const ref = n >= 3 ? CHART_ENDS : CHARTS[n % CHARTS.length];
  const h = (w * ref.h) / ref.w;
  wrapPrint(m, ref, 16, 10, (u, v) => {
    const lift = Math.pow(Math.max(0, u + v - 1.55) / 0.45, 2) * 0.07 + Math.pow(Math.max(0, 0.16 - u) / 0.16, 2) * 0.012;
    return [(u - 0.5) * w - lift * 0.35, 0.004 + lift, -(v - 0.5) * h + lift * 0.35];
  }, { both: true, mat: M.paper(0xffffff) });
});

/** Brass chart weight with a knob, 7 cm */
export const chartWeight = prop((m) => {
  m.lathe([[0, 0], [0.036, 0], [0.036, 0.016], [0.03, 0.022], [0.009, 0.026], [0.007, 0.038], [0.014, 0.046], [0.012, 0.058], [0, 0.062]], BRASS, { sides: 16 });
});

/** Dividers and a parallel rule, left lying as they were */
export const chartTools = prop((m) => {
  for (const s of [-1, 1]) m.tube([[0, 0.008, -0.07], [s * 0.022, 0.006, 0.0], [s * 0.03, 0.004, 0.08]], 0.0035, BRASS, { r2: 0.0012, corner: 0.01 });
  m.lathe([[0, 0], [0.009, 0.002], [0.009, 0.01], [0, 0.012]], BRASS, { at: [0, 0.003, -0.07], sides: 10 });
  for (const s of [0, 1]) m.box(0.3, 0.005, 0.032, WALNUT_DARK, { at: [0.2 + s * 0.02, 0, 0.0 + s * 0.045], rot: [0, 12, 0], bevel: 0.002 });
  for (const s of [-1, 1]) m.box(0.008, 0.003, 0.07, BRASS, { at: [0.21 + s * 0.09, 0.005, 0.022 - s * 0.02], rot: [0, -20, 0], bevel: 0 });
  m.cyl(0.0035, 0.15, M.wood(0xb08a2c), { at: [0.02, 0.004, 0.13], rot: [90, 74, 0], sides: 6, bevel: 0 });
});

/** Chart table, 1.9 x 1.15 m: walnut on turned legs with brass corners, charts spread and weighted, rolls on the shelf below. `bare` leaves the top empty. */
export const chartTable = prop((m, bare: boolean = false) => {
  const [w, d, h] = [1.9, 1.15, 0.9];
  m.box(w, 0.045, d, WALNUT, { at: [0, h - 0.045, 0], bevel: 0.012 });
  for (const s of [-1, 1]) {
    m.box(w, 0.022, 0.022, WALNUT_DARK, { at: [0, h - 0.002, s * (d / 2 - 0.011)], bevel: 0.007 });
    m.box(0.022, 0.022, d, WALNUT_DARK, { at: [s * (w / 2 - 0.011), h - 0.002, 0], bevel: 0.007 });
    m.box(w - 0.2, 0.11, 0.025, WALNUT_DARK, { at: [0, h - 0.155, s * (d / 2 - 0.1)] });
    m.box(0.025, 0.11, d - 0.2, WALNUT_DARK, { at: [s * (w / 2 - 0.1), h - 0.155, 0] });
    for (const t of [-1, 1]) {
      turnedLeg(m, s * (w / 2 - 0.1), t * (d / 2 - 0.1), h - 0.045, 0.045, WALNUT_DARK);
      m.box(0.09, 0.05, 0.09, BRASS, { at: [s * (w / 2 - 0.042), h - 0.047, t * (d / 2 - 0.042)], bevel: 0.012 });
    }
  }
  for (const s of [-1, 1]) drawerFront(m, s * 0.4, h - 0.1, 0.62, 0.1, WALNUT, { z: d / 2 - 0.086, pull: 'bar' });
  // Slatted shelf full of rolls
  for (let i = 0; i < 7; i++) m.box(w - 0.24, 0.018, 0.09, WALNUT_DARK, { at: [0, 0.24, (i - 3) * 0.13], bevel: 0.004 });
  for (let i = 0; i < 9; i++) {
    const layer = i > 5 ? 1 : 0;
    m.add(chartRoll(0.7 + m.random() * 0.6, [0x7a2a1c, 0x27384e, 0][i % 3]), { at: [(m.random() - 0.5) * 0.3, 0.258 + layer * 0.055, layer ? (i - 7) * 0.09 : (i - 2.5) * 0.1], rot: [0, (m.random() - 0.5) * 8, 0] });
  }
  if (!bare) {
    m.add(chartSpread(0, 1.05), { at: [-0.3, h + 0.002, 0.02], rot: [0, 6, 0] });
    m.add(chartSpread(1, 0.86), { at: [0.42, h + 0.007, -0.1], rot: [0, -11, 0] });
    for (const [x, z] of [[-0.74, 0.3], [-0.2, -0.34], [0.2, 0.2], [0.78, -0.3]]) m.add(chartWeight(), { at: [x, h + 0.008, z] });
    m.add(chartTools(), { at: [-0.32, h + 0.01, 0.16], rot: [0, 24, 0] });
    m.add(chartRoll(0.8), { at: [0.45, h, 0.46], rot: [0, 4, 0] });
  }
  m.solid(w, h, d);
});

/** Plan chest for charts, 1.25 x 0.85 m, 1.0 m high: nine shallow drawers with brass pulls. `open` 0 to 8 pulls one out, -1 none. */
export const chartDrawers = prop((m, open: number = 2) => {
  const [w, d, h] = [1.25, 0.85, 1.0];
  m.box(w, 0.09, d - 0.06, WALNUT_DARK, { at: [0, 0, -0.02] });
  m.box(w, h - 0.12, d - 0.02, WALNUT, { at: [0, 0.08, -0.01], bevel: 0.01 });
  m.box(w + 0.06, 0.04, d + 0.05, WALNUT, { at: [0, h - 0.04, 0], bevel: 0.014 });
  const n = 9;
  const dh = (h - 0.14) / n;
  for (let i = 0; i < n; i++) {
    const y = 0.09 + (i + 0.5) * dh;
    const out = i === open ? 0.34 : 0;
    if (out) {
      m.box(w - 0.09, 0.01, out + 0.02, OAK, { at: [0, y - dh * 0.4, d / 2 + out / 2 - 0.01], bevel: 0 });
      for (const s of [-1, 1]) m.box(0.012, dh * 0.7, out, OAK, { at: [s * (w / 2 - 0.045), y - dh * 0.4, d / 2 + out / 2], bevel: 0.003 });
      m.add(chartSpread(2, 1.05), { at: [0, y - dh * 0.36, d / 2 + 0.02] });
    }
    m.box(w - 0.05, dh - 0.01, 0.022, WALNUT, { at: [0, y, d / 2 + out], mid: true, bevel: 0.005 });
    for (const s of [-1, 1]) m.lathe([[0.04, 0], [0.037, 0.014], [0.024, 0.024], [0, 0.026]], BRASS, { at: [s * w * 0.27, y - 0.012, d / 2 + out + 0.011], rot: [0, 90, 90], arc: 180, sides: 8 });
    m.box(0.09, 0.034, 0.003, BRASS, { at: [0, y, d / 2 + out + 0.0115], mid: true, bevel: 0 });
    m.box(0.078, 0.024, 0.002, M.paper(0xc2b793), { at: [0, y, d / 2 + out + 0.0135], mid: true, bevel: 0 });
  }
  m.solid(w, h, d);
});

/** Bin of rolled charts, 0.8 m high */
export const chartBin = prop((m, n: number = 9) => {
  m.lathe([[0, 0], [0.17, 0], [0.18, 0.02], [0.2, 0.44], [0.21, 0.46], [0.195, 0.46], [0.17, 0.03], [0, 0.03]], M.leather(0x33200f, { wear: 0.7 }), { sides: 22 });
  for (const y of [0.05, 0.4]) m.lathe([[0.178 + y * 0.05, 0], [0.19 + y * 0.05, 0.005], [0.19 + y * 0.05, 0.022], [0.178 + y * 0.05, 0.027]], BRASS, { at: [0, y, 0], sides: 22 });
  for (let i = 0; i < n; i++) {
    const [x, , z] = onRing(0.03 + (i % 3) * 0.045, i * 137);
    m.add(chartRoll(0.6 + m.random() * 0.25, i % 2 ? 0 : 0x27384e), { at: [x * 1.5, 0.4, z * 1.5], rot: [z * 60, 0, 90 - x * 60] });
  }
});

/** The machine that drew the course for two hundred years: a sloping table 1.7 m wide with the contact chart on it and the pen still standing where Earth stopped answering */
export const coursePlotter = prop((m) => {
  const w = 1.7;
  for (const s of [-1, 1]) {
    profileBody(m, [[-0.42, 0], [0.38, 0], [0.38, 0.05], [0.1, 0.12], [0.14, 0.7], [-0.3, 0.98], [-0.42, 0.98], [-0.24, 0.12], [-0.42, 0.05]], 0.07, ENAMEL, s * (w / 2 - 0.16), 0.014);
  }
  m.tube([[-w / 2 + 0.16, 0.3, -0.05], [w / 2 - 0.16, 0.3, -0.05]], 0.025, BRASS);
  tilted(m, [0, 0.94, 0], [-52, 0, 0], (p) => {
    p.box(w, 1.12, 0.05, WALNUT, { mid: true, bevel: 0.014, at: [0, 0, -0.03] });
    p.box(w - 0.1, 1.02, 0.01, PANEL, { mid: true, at: [0, 0, -0.002] });
    p.print(CHART_ENDS, 1.42, 0.932, { at: [0, 0, 0.0045] });
    for (const s of [-1, 1]) {
      p.box(w - 0.06, 0.026, 0.03, BRASS, { at: [0, s * 0.515, 0.012], mid: true, bevel: 0.006 });
      p.cyl(0.028, w - 0.2, M.paper(0xb3a680), { at: [-(w - 0.2) / 2, s * 0.555, 0.02], rot: [0, 0, -90], sides: 14 });
    }
    // Gantry and pen at year 201: 294 px along and 137 px up in a print of 512 x 336
    const px = ((294.3 - 256) / 512) * 1.42;
    const py = ((168 - 148.6) / 336) * 0.932;
    p.box(0.045, 1.06, 0.02, BRASS, { at: [px + 0.05, 0, 0.034], mid: true, bevel: 0.006 });
    for (const s of [-1, 1]) p.box(0.1, 0.05, 0.05, ENAMEL, { at: [px + 0.05, s * 0.515, 0.036], mid: true, bevel: 0.01 });
    p.box(0.1, 0.075, 0.04, ENAMEL, { at: [px + 0.045, py + 0.01, 0.052], mid: true, bevel: 0.01 });
    p.tube([[px + 0.02, py + 0.01, 0.06], [px, py, 0.045], [px, py, 0.007]], 0.005, CHROME, { corner: 0.012 });
    p.lathe([[0.001, 0], [0.007, 0.018], [0.009, 0.05], [0, 0.055]], M.gloss(0x7a1a10), { at: [px, py, 0.006], rot: [90, 0, 0], sides: 8 });
  });
  // Lamp along the top, switches at the side
  m.tube([[-0.5, 1.33, -0.42], [-0.5, 1.6, -0.36], [-0.5, 1.66, -0.12]], 0.012, BRASS, { corner: 0.08 });
  m.tube([[0.5, 1.33, -0.42], [0.5, 1.6, -0.36], [0.5, 1.66, -0.12]], 0.012, BRASS, { corner: 0.08 });
  m.lathe([[0.06, 0], [0.066, 0.02], [0.066, 1.18], [0.06, 1.2]], ENAMEL, { at: [0.6, 1.66, -0.1], rot: [-90, -90, 0], arc: 180, sides: 10 });
  m.cyl(0.02, 1.1, M.glow(DIAL_LIGHT, 2.2), { at: [-0.55, 1.65, -0.1], rot: [0, 0, -90], sides: 8 });
  m.light([0, 1.6, -0.05], DIAL_LIGHT, 1.4, 3.4, [0, -1, 0.2]);
  toggles(m, 0.55, 0.62, 3, 0.05, 0.15, 3, 1.1);
  m.solid(w, 1.2, 0.8);
});

/** Reading lamp with a green glass shade on a brass stem, 0.42 m high */
export const bankersLamp = prop((m, lit: boolean = true) => {
  m.lathe([[0, 0], [0.085, 0], [0.085, 0.012], [0.06, 0.028], [0.018, 0.045], [0.01, 0.07], [0.009, 0.3], [0, 0.3]], BRASS, { sides: 20 });
  m.tube([[0, 0.28, 0], [0, 0.38, -0.005], [0, 0.4, 0.05]], 0.008, BRASS);
  m.tube([[-0.05, 0.3, 0.05], [0, 0.31, 0.05], [0.05, 0.3, 0.05]], 0.005, BRASS);
  // Half-round shade, green outside, white in
  const shade = (r: number, mat: ReturnType<typeof M.paint>, k: number): void =>
    void m.surface(12, 8, (u, v) => {
      const a = (v - 0.5) * Math.PI * 1.02;
      const e = 0.82 + 0.18 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u * 0.96 + 0.02))), 0.35);
      return [(u - 0.5) * 0.26 * (k > 0 ? 1 : -1), 0.33 + Math.cos(a) * r * e, 0.05 + Math.sin(a) * r * 1.05 * e * (k > 0 ? -1 : -1)];
    }, mat);
  shade(0.074, lit ? { ...M.gloss(0x0f4a2c, { rough: 0.1 }), glow: 1.1 } : M.gloss(0x0f4a2c, { rough: 0.1 }), 1);
  shade(0.071, lit ? M.glow(0xffe2b0, 1.6) : M.gloss(0xb9b5a4), -1);
  m.lathe([[0.012, 0], [0.012, 0.012], [0.005, 0.02], [0, 0.022]], BRASS, { at: [0, 0.402, 0.05], sides: 10 });
  if (lit) m.light([0, 0.3, 0.07], 0xffd9a0, 1.3, 3.6, [0, -1, 0.15]);
  m.tube([[0.03, 0.28, 0.06], [0.03, 0.2, 0.06]], 0.0015, BRASS, { sides: 4 });
  m.ball(0.005, BRASS, { at: [0.03, 0.197, 0.06], sides: 6 });
});

/** A paper star on a thread, `drop` metres long, hanging from y = 0: Ilse Brandt folded one for every light year */
export const paperStar = prop((m, drop: number = 1, size: number = 0.09, color: number = 0xc9c0a4) => {
  m.tube([[0, 0, 0], [0, -drop, 0]], 0.0012, M.cloth(0x8a8474), { sides: 3 });
  const pts = Array.from({ length: 10 }, (_, i): V3 => {
    const a = (i * Math.PI) / 5;
    const r = i % 2 ? size * 0.42 : size;
    return [Math.sin(a) * r, -drop - size + Math.cos(a) * r, 0];
  });
  const c: V3 = [0, -drop - size, 0];
  const paper = M.paper(color, { wear: 0.1 });
  // Folded like a real one: a ridge to every point, a valley between
  for (const s of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const [a, b] = [pts[i], pts[(i + 1) % 10]];
      const mid: V3 = [c[0], c[1], s * size * 0.22];
      m.surface(1, 1, (u, v) => (v > 0.5 ? mid : u > 0.5 ? (s > 0 ? b : a) : s > 0 ? a : b), paper, { leaf: true });
    }
});

/** Leather-topped window seat cushion for reading charts on, 1.2 m */
export const navigatorsCouch = prop((m) => {
  m.box(1.5, 0.3, 0.7, WALNUT, { at: [0, 0.04, 0], bevel: 0.014 });
  m.box(1.42, 0.05, 0.62, IRON, {});
  cushion(m, 1.46, 0.68, 0.14, M.leather(0x1f3a2c, { wear: 0.6 }), { at: [0, 0.33, 0], rot: [-90, 0, 0], buttons: [8, 3] });
  m.cyl(0.11, 0.62, M.leather(0x1f3a2c, { wear: 0.6 }), { at: [-0.6, 0.55, -0.31], rot: [90, 0, 0], bevel: 0.03 });
  for (const s of [-1, 1]) drawerFront(m, s * 0.36, 0.19, 0.68, 0.22, WALNUT, { z: 0.345, pull: 'cup' });
  m.solid(1.5, 0.45, 0.7);
});

/** Brass-framed tray that keeps a model or an instrument from sliding off a desk in rough weather */
export const fiddleRail = prop((m, w: number = 0.8, d: number = 0.4) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.lathe([[0.009, 0], [0.006, 0.01], [0.005, 0.05], [0.009, 0.056], [0, 0.066]], BRASS, { at: [(x * w) / 2, 0, (z * d) / 2], sides: 8 });
  m.tube([[-w / 2, 0.05, -d / 2], [w / 2, 0.05, -d / 2], [w / 2, 0.05, d / 2], [-w / 2, 0.05, d / 2]], 0.004, BRASS, { corner: 0.001, closed: false });
  m.tube([[-w / 2, 0.05, -d / 2], [-w / 2, 0.05, d / 2]], 0.004, BRASS);
});
