import { M } from '../stage/matter';
import { type Model, type V3, arc, prop } from '../stage/model';
import { print, text } from '../stage/prints';
import type { Samples } from './library';
import { type V2, brass, crescent } from './medicalParts';

/** The loudspeakers Solaris sings through. Every map has one, always with the same amber crescent moon. */

const ENAMEL = 0xa69a7c;
const AMBER = 0xffa23c;

const badge = print('lullaby-badge', 320, 96, (g, w, h) => {
  g.fillStyle = '#2a2018';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b98d45';
  g.lineWidth = 3;
  g.strokeRect(6, 6, w - 12, h - 12);
  text(g, 'Lullaby', w / 2, 48, 40, '#d9b26a', { align: 'center', weight: 700, track: 3 });
  text(g, 'Please leave me on', w / 2, 78, 24, '#c0a06a', { align: 'center', weight: 400 });
});

/** Cabinet outline with an arched top, standing on y = 0 */
const arch = (w: number, h: number, r: number, inset = 0): V2[] => {
  const a = w / 2 - inset;
  const spring = h - w / 2;
  return [...arc(-a + r, inset + r, r, 180, 270, 4), ...arc(a - r, inset + r, r, 270, 360, 4), ...arc(0, spring, a, 0, 180, 18)];
};

/** Arched enamel box with a brass bezel, speaker cloth and brass rays, for both sizes. Stands on y = 0. */
function cabinet(m: Model, w: number, h: number, d: number, cloth: boolean): void {
  m.plate(arch(w, h, w * 0.1), d, M.paint(ENAMEL, { wear: 0.45, rough: 0.34 }), { bevel: w * 0.045 });
  m.plate(arch(w, h, w * 0.08, w * 0.045), 0.012, M.paint(0x6b4f34, { wear: 0.5 }), { at: [0, 0, d - 0.004], bevel: 0.004 });
  if (!cloth) return;
  const cx = 0;
  const cy = h - w / 2;
  const r = w * 0.36;
  m.cyl(r, 0.014, M.cloth(0x5a3d26, { wear: 0.6 }), { at: [cx, cy, d + 0.002], rot: [90, 0, 0], sides: 30, bevel: 0 });
  m.lathe([[r - 0.004, 0], [r - 0.004, 0.022], [r + 0.01, 0.03], [r + 0.024, 0.02], [r + 0.026, 0]], brass(), { at: [cx, cy, d + 0.007], rot: [90, 0, 0], sides: 30, crease: 60 });
}

/** The lit crescent: a shallow brass dish with the moon in it */
function moon(m: Model, x: number, y: number, z: number, r: number): void {
  m.lathe([[0, 0], [r * 1.45, 0], [r * 1.5, r * 0.18], [r * 1.36, r * 0.26], [r * 1.28, r * 0.1], [0, r * 0.08]], brass({ color: 0x4a3620 }), { at: [x, y, z], rot: [90, 0, 0], sides: 20 });
  m.plate(crescent(r), r * 0.16, M.glow(AMBER, 2.6, 'battery'), { at: [x + r * 0.12, y, z + r * 0.1], bevel: r * 0.05 });
}

/** Gramophone horn that opens towards +Z: scalloped petals, cream outside, brass inside, a rolled lip */
function horn(m: Model, at: V3, rot: V3, len: number, r0: number, r1: number, petals: number): void {
  const sides = petals * 6;
  const rows = 12;
  const at2 = (u: number, v: number, off: number): V3 => {
    const a = u * Math.PI * 2;
    const flare = r0 + (r1 - r0) * Math.pow(v, 3.1);
    const wave = Math.abs(Math.cos((a * petals) / 2));
    const r = flare * (1 - (1 - wave) * 0.12 * Math.pow(v, 2.2)) + off;
    return [Math.cos(a) * r, Math.sin(a) * r, v * len - (1 - wave) * 0.05 * len * Math.pow(v, 4)];
  };
  // Seen from outside and from inside: two skins, wound opposite ways
  m.surface(sides, rows, (u, v) => at2(u, v, 0.006), M.paint(ENAMEL, { wear: 0.5, rough: 0.36 }), { at, rot, closeU: true });
  m.surface(sides, rows, (u, v) => at2(1 - u, v, 0), brass({ color: 0x8e6a3a, rough: 0.4, metal: 0.5 }), { at, rot, closeU: true });
  m.tube(Array.from({ length: sides }, (_, i) => at2(i / sides, 1, 0.003)), r1 * 0.018, brass(), { at, rot, closed: true, segments: sides * 2, sides: 5 });
  for (const v of [0.3, 0.55]) {
    const r = r0 + (r1 - r0) * Math.pow(v, 3.1) + 0.004;
    m.lathe([[r, -0.012], [r + 0.012, -0.008], [r + 0.012, 0.008], [r + 0.004, 0.014]], brass(), { at, rot: [rot[0] + 90, rot[1], rot[2]], sides: 20, crease: 60 });
  }
}

/**
 * Lullaby loudspeaker for a wall, back at z = 0, centred on y = 0. `small` is a cabinet 0.44 m wide for cabins and
 * corridors, `large` a gramophone horn 1.5 m across for halls: hang it 4 to 7 m up.
 */
export const lullabySpeaker = prop((m, size: 'small' | 'large') => {
  const steel = M.paint(0x3a3630, { wear: 0.6 });
  if (size === 'small') {
    const [w, h, d] = [0.44, 0.62, 0.17];
    const s: V3 = [0, -h / 2, 0.02];
    m.box(0.16, 0.34, 0.03, steel, { at: [0, -0.17, 0], bevel: 0.006 });
    const c = lullabyBox(w, h, d);
    m.add(c, { at: s });
    // Conduit down from the ceiling
    m.tube([[0, h / 2 - 0.03, 0.07], [0, h / 2 + 0.06, 0.07], [0, h / 2 + 0.1, 0.02], [0, h / 2 + 0.34, 0.02]], 0.011, steel, { corner: 0.04 });
    m.cyl(0.02, 0.035, brass(), { at: [0, h / 2 - 0.012, 0.07], sides: 10 });
    m.light([0, -0.12, 0.4], AMBER, 0.7, 3);
    return;
  }
  const [w, h, d] = [0.92, 1.7, 0.28];
  m.box(0.4, 1.2, 0.05, steel, { at: [0, -0.6, 0], bevel: 0.012 });
  m.add(lullabyBase(w, h, d), { at: [0, -h / 2, 0.05] });
  const tip: V3 = [12, 0, 0];
  m.lathe([[0.2, 0], [0.24, 0.02], [0.24, 0.05], [0.17, 0.09], [0.13, 0.16], [0.125, 0.2]], brass({ wear: 0.6 }), { at: [0, 0.36, d + 0.05], rot: [90 + tip[0], 0, 0], sides: 24 });
  horn(m, [0, 0.33, d + 0.2], tip, 0.8, 0.12, 0.7, 9);
  // The driver's lamp deep in the throat
  m.ball(0.1, M.glow(AMBER, 0.7, 'battery'), { at: [0, 0.325, d + 0.24], scale: [1, 1, 0.4], sides: 12 });
  // Stays from the wall to the bell of the horn
  for (const s of [-1, 1]) m.tube([[s * 0.4, 0.86, 0.06], [s * 0.34, 0.62, d + 0.66]], 0.012, steel);
  for (const s of [-1, 1]) m.cyl(0.035, 0.03, steel, { at: [s * 0.4, 0.86, 0.045], rot: [90, 0, 0], sides: 10 });
  m.tube([[0.3, h / 2 - 0.2, 0.1], [0.3, h / 2 + 0.1, 0.1], [0.3, h / 2 + 0.18, 0.03], [0.3, h / 2 + 0.7, 0.03]], 0.022, steel, { corner: 0.06 });
  m.light([0, -0.5, 1.2], AMBER, 1.6, 6);
});

const lullabyBox = prop((m, w: number, h: number, d: number) => {
  cabinet(m, w, h, d, true);
  const cy = h - w / 2;
  // Sun rays over the cloth
  const r = w * 0.36;
  for (let i = -2; i <= 2; i++) {
    const a = (i * 26 * Math.PI) / 180;
    const len = (r * 2 - 0.02) * (0.99 - Math.abs(i) * 0.115);
    m.box(0.012, len, 0.01, brass(), { at: [0, cy - r + 0.012, d + 0.02], rot: [0, 0, (-a * 180) / Math.PI], bevel: 0.003 });
  }
  moon(m, 0, cy - r + 0.012, d + 0.022, 0.036);
  m.print(badge, 0.22, 0.066, { at: [0.055, 0.062, d + 0.0095] });
  m.lathe([[0.028, 0], [0.025, 0.006], [0.021, 0.028], [0.016, 0.031], [0, 0.031]], M.plastic(0x2a1c12, { rough: 0.3 }), { at: [-0.125, 0.062, d + 0.007], rot: [90, 0, 0], sides: 12 });
  for (const x of [-1, 1]) m.cyl(0.007, 0.004, brass(), { at: [x * (w / 2 - 0.035), 0.035, d + 0.006], rot: [90, 0, 0], sides: 8 });
});

const lullabyBase = prop((m, w: number, h: number, d: number) => {
  cabinet(m, w, h, d, false);
  // Louvres either side of the lamp, a kick plate and the badge
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.box(0.16, 0.014, 0.02, brass(), { at: [s * 0.3, 0.27 + i * 0.045, d + 0.004], rot: [-24, 0, 0], bevel: 0.004 });
  moon(m, 0, 0.36, d + 0.006, 0.125);
  m.print(badge, 0.36, 0.108, { at: [0, 0.135, d + 0.0095] });
  for (const x of [-1, 1]) for (const y of [0.06, h - w / 2]) m.cyl(0.014, 0.01, brass(), { at: [x * (w / 2 - 0.05), y, d + 0.004], rot: [90, 0, 0], sides: 8 });
});

export const samples = (): Samples => ({
  'lullaby speaker small': lullabySpeaker('small'),
  'lullaby speaker large': lullabySpeaker('large'),
});
