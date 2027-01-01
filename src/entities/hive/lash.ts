import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { Clay } from '../beasts/clay';
import { Frame } from '../beasts/kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from '../beasts/noise';
import { paint, Pelt, shade, SKIN, type Look } from '../beasts/pelt';
import { grow, grown, heldAlong, heldEvenly, sweep } from '../beasts/weave';
import type { V3 } from './flesh';
import { Grown, grownOnce, Stem, type Growth } from './grown';
import type { RootedRig } from './rooted';
import { suckers } from './suckers';

/**
 * A lash: an arm that lives in a hole. It comes out when something walks past, draws itself up, and comes down flat
 * along the deck. After a blow it lies there for a moment, and that is when it can be cut. While it hides, the lips of
 * the hole lie shut over it, and breathe.
 */
export const LASH = { length: 9, reach: 8.6, width: 1.15, height: 6 } as const;

const TAU = Math.PI * 2;
const L = LASH.length;
const ARM = 22;
const LIPS = 7;
const PLATES = 30;

const TAR = 0x180c0e;
const WINE = 0x4a141a;
const RAW = 0x8a2a28;
const PALE = 0xc88a78;
const BONE = 0xcbb090;

/** Half its width: thick where it comes out, a waist, and a club before the blade */
const thick = (v: number): number => 0.47 * Math.pow(1 - v, 0.75) + 0.07 + 0.11 * Math.exp(-(((v - 0.9) / 0.065) ** 2));

const lipAngle = (i: number): number => ((i + 0.3 * (noise3(i, 3, 8) - 0.5)) / LIPS) * TAU;
/** A lip of the hole: `s` from rim to rim, `v` from its root to its tip in the middle. Each lies over the next one. */
function lipAt(i: number, s: number, v: number, out: number, to: THREE.Vector3): THREE.Vector3 {
  const r = 1.12 * (1 - v) + 0.02;
  const a = lipAngle(i) + s * 0.56 * (1 - 0.1 * v) + 0.5 * v * v;
  const y = 0.3 + 0.46 * Math.sin(Math.PI * Math.min(1, v * 0.6)) + 0.05 * s + out;
  return to.set(Math.cos(a) * r, y, Math.sin(a) * r);
}

function make(): Growth {
  const frame = new Frame();
  const arm = Array.from({ length: ARM }, (_, i) => frame.add(`arm${i}`, 'body', 0, (i / (ARM - 1)) * L, 0));
  const lips = Array.from({ length: LIPS }, (_, i) =>
    [0, 0.34, 0.66].map((v, k) => {
      const p = lipAt(i, 0, v, k ? 0 : -0.1, V());
      return frame.add(`lip${i}_${k}`, k ? `lip${i}_${k - 1}` : 'body', p.x, p.y, p.z);
    })
  );

  const skin = new Pelt();
  const coat = new Pelt();
  const meat = (l: Look, p: THREE.Vector3): void => {
    paint(l, WINE);
    paint(l, RAW, 0.8 * fbm3(p.x * 4, p.y * 4, p.z * 4));
    paint(l, TAR, 0.8 * smoothstep(0.48, 0.66, fbm3(p.x * 2.2 + 7, p.y * 2.2, p.z * 2.2)));
    l.rough = 0.32;
    l.coat = 0.8;
  };
  const plate = (l: Look, p: THREE.Vector3, worn: number): void => {
    const w = noise3(p.x * 9, p.y * 9, p.z * 9);
    paint(l, TAR);
    paint(l, 0x4a2a26, 0.9 * fbm3(p.x * 3, p.y * 3, p.z * 3));
    paint(l, BONE, clamp01(worn + (w - 0.5) * Math.min(1, worn * 2.5) * 0.8) * 0.85);
    l.rough = 0.36 + 0.2 * w;
    l.coat = 0.65;
  };

  // ------------------------------------------------------------------ the arm
  const along = heldEvenly(arm);
  const step = (v: number, a: number): number => {
    const y = v * PLATES + 0.22 * Math.cos(a * TAU * 2);
    return y - Math.floor(y);
  };
  /** How much of its back a point is: 1 on the ridge, 0 on the flanks and below */
  const back = (a: number): number => smoothstep(-0.02, 0.3, Math.sin(a * TAU));
  sweep(skin, {
    path: [V(0, 0, 0), V(0, L / 2, 0), V(0, L, 0)], rings: 240, sides: 24, up: V(0, 0, -1), size: thick, a: SKIN.hide, b: SKIN.shell, tile: 1.5, bump: 1.1, hold: along, thin: [4, 2],
    shape: (v, a) => {
      const top = back(a);
      const low = smoothstep(0.1, -0.9, Math.sin(a * TAU));
      const s = step(v, a);
      // Plates lie over one another on the back and jut out at the flanks; below it is flat, with a furrow between the rows
      const jut = top * (0.06 + 0.2 * Math.pow(s, 1.5) * (1 + 0.7 * smoothstep(0.35, 0.05, Math.sin(a * TAU))));
      const ridge = 0.1 * Math.pow(Math.max(0, Math.sin(a * TAU)), 12) * (0.4 + s);
      const fold = (1 - top) * (1 - low) * 0.06 * Math.sin(v * 190 + 2 * Math.sin(a * 20));
      return 1 + jut + ridge + fold - 0.26 * low - 0.1 * Math.exp(-(((a - 0.75) / 0.03) ** 2));
    },
    paint: (l, v, a, p) => {
      const top = back(a);
      const s = step(v, a);
      meat(l, p);
      paint(l, PALE, 0.75 * smoothstep(-0.25, -0.8, Math.sin(a * TAU)));
      // Lights along the flank, in the skin between back and belly, by twos and threes
      const q = v * 44 + (a > 0.25 && a < 0.75 ? 0.4 : 0);
      const spot = Math.exp(-((((q - Math.floor(q)) - 0.5) / 0.2) ** 2)) * Math.exp(-(((Math.sin(a * TAU) + 0.16) / 0.11) ** 2)) * smoothstep(0.35, 0.5, noise3(Math.floor(q) * 2.3, a > 0.25 && a < 0.75 ? 4 : 9, 1));
      const c = { ...l };
      plate(c, p, 0.6 * smoothstep(0.8, 1, s) * (0.3 + 0.7 * noise3(p.x * 6, p.y * 3, 2)) + 0.3 * Math.pow(Math.max(0, Math.sin(a * TAU)), 14));
      shade(c, 0.6 + 0.6 * s);
      l.r = mix(l.r, c.r, top); l.g = mix(l.g, c.g, top); l.b = mix(l.b, c.b, top);
      l.rough = mix(l.rough, c.rough, top);
      l.coat = mix(l.coat, c.coat, top);
      l.blend = top;
      l.glow = 0.95 * spot * (1 - top) + 0.28 * top * smoothstep(0.12, 0, s);
      l.thin = 0.2 * (1 - top);
      l.phase = v * 9;
      l.swell = 0.014 * (1 - top);
    },
  });
  suckers(skin, { long: L, radius: thick, hold: along, from: 0.13, to: 0.95, size: 0.37, side: 0.43, front: 0.62, teeth: 0.07, rim: 0xd09a88, pit: 0x3a0c12, glow: 0.35, phase: (v) => v * 9 });
  // Spines down the back, and the blade: a scythe with a sawn edge
  for (let i = 0; i < 20; i++) {
    const v = 0.2 + i * 0.037;
    const r = thick(v) * 1.15;
    const y = v * L;
    const big = (0.085 - i * 0.0026) * (0.75 + 0.5 * noise3(i, 5, 5));
    sweep(skin, {
      path: [V(0, y - 0.1, -r * 0.82), V(0, y + 0.02, -r - big * 1.1), V(0, y + big * 2, -r - big * 2.3), V(0, y + big * 4.4, -r - big * 2.6)], rings: 10, sides: 8, up: V(0, 0, -1), size: (t) => [big * 0.62 * (1 - t) ** 0.8 + 0.003, big * (1 - t) ** 0.7 + 0.003], a: SKIN.horn, tile: 3, bump: 0.8, hold: (_t, o) => along(v, o, V()),
      paint: (l, t, _a, p) => { plate(l, p, 0.15 + t); l.coat = 0.8; },
    });
  }
  sweep(skin, {
    path: [V(0, L * 0.94, -0.02), V(0, L + 0.3, -0.12), V(0, L + 0.85, -0.06), V(0, L + 1.3, 0.16), V(0, L + 1.55, 0.46)], rings: 44, sides: 14, up: V(1, 0, 0), size: (t) => { const q = Math.pow(1 - t, 0.62) * (0.5 + 0.75 * smoothstep(0, 0.25, t)); return [0.24 * q + 0.003, 0.055 * q + 0.003]; },
    shape: (t, a) => { const c = Math.max(Math.cos(a * TAU), -Math.cos(a * TAU) * 0); return 1 + smoothstep(0.4, 1, c) * 0.34 * Math.pow(Math.abs(Math.sin(t * Math.PI * 11)), 3) * smoothstep(0.12, 0.25, t) * smoothstep(0.9, 0.65, t); },
    a: SKIN.horn, b: SKIN.shell, tile: 2, bump: 1, hold: arm[ARM - 1],
    paint: (l, t, a, p) => { const cut = smoothstep(0.45, 0.95, Math.abs(Math.cos(a * TAU))); plate(l, p, 0.2 + 0.4 * t); paint(l, 0xe6d6bc, 0.9 * cut); l.rough = mix(0.36, 0.16, cut); l.coat = 1; l.glow = 0.3 * (1 - t) * (1 - cut) * smoothstep(0.4, 0, t); l.phase = 9; },
  });
  // The club has hooks besides
  for (let i = 0; i < 12; i++) {
    const v = 0.855 + 0.085 * ((i >> 1) / 5);
    const s = i % 2 ? 1 : -1;
    const r = thick(v);
    const at = V(s * r * 0.86, v * L, r * 0.25);
    sweep(skin, {
      path: [V(s * r * 0.6, v * L, r * 0.15), at.clone().add(V(s * 0.09, 0.05, 0.05)), at.clone().add(V(s * 0.1, 0.13, 0.17))], rings: 8, sides: 7, size: (t) => 0.036 * (1 - t) ** 0.75 + 0.002, a: SKIN.horn, tile: 3, bump: 0.7, hold: (_t, o) => along(v, o, V()),
      paint: (l, t, _a, p) => plate(l, p, 0.2 + t),
    });
  }

  // ------------------------------------------------------------------ the hole, pushed up through whatever was there
  const clay = new Clay();
  clay.cone(0, [0, -0.5, 0], [0, 0.08, 0], 1.9, 1.15, 0.2);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.2 * noise3(i, 2, 2);
    const big = 0.24 + 0.14 * noise3(i * 2, 4, 3);
    clay.egg(0, [Math.cos(a) * 1.28, 0.16 + 0.08 * noise3(i, 6, 1), Math.sin(a) * 1.28], [big, big * 1.05, big], 0.16, { tag: 1 });
    if (i % 2) continue;
    // Its root runs on under the deck and comes up again further out
    const l = 2.1 + 0.9 * noise3(i * 1.7, 5, 5);
    const b = a + (noise3(i, 9, 9) - 0.5) * 0.9;
    clay.cord(0, [[Math.cos(a) * 1.35, 0.14, Math.sin(a) * 1.35], [Math.cos((a + b) / 2) * 1.8, 0.1, Math.sin((a + b) / 2) * 1.8], [Math.cos(b) * l, -0.1, Math.sin(b) * l]], [0.24, 0.14, 0.03], 0.14, { tag: 1 });
  }
  clay.cone(0, [0, 1, 0], [0, -1.6, 0], 0.98, 0.7, 0.1, { cut: true, tag: 2 });
  clay.fire(0.068);
  const mound = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.hide, b: SKIN.crust, tile: 1.1, bump: 1.2, reach: 0.5, far: 0.15,
      relief: (s) => {
        const r = Math.hypot(s.p.x, s.p.z);
        const a = Math.atan2(s.p.z, s.p.x);
        return 0.03 * Math.sin(a * 34 + 4 * fbm3(s.p.x * 3, s.p.y * 3, s.p.z * 3)) * smoothstep(2.2, 1.3, r) * (1 - s.of(2) * 0.4) + (fbm3(s.p.x * 6, s.p.y * 6, s.p.z * 6) - 0.5) * 0.05;
      },
      paint: (l, s) => {
        meat(l, s.p);
        const r = Math.hypot(s.p.x, s.p.z);
        paint(l, TAR, 0.75 * smoothstep(1.3, 2.3, r));
        paint(l, PALE, 0.45 * smoothstep(0.4, 0.9, s.edge));
        shade(l, 0.8 + 0.45 * s.edge);
        const pit = s.of(2);
        paint(l, 0x2a060a, pit * smoothstep(0.3, -0.5, s.p.y));
        l.coat = mix(l.coat, 1, pit);
        l.glow = 0.3 * pit * smoothstep(-0.1, -0.9, s.p.y) + 0.16 * (1 - pit) * smoothstep(0.55, 0.3, s.ao) * smoothstep(2, 1.2, r);
        l.blend = 0.6 * smoothstep(1.5, 2.4, r);
        l.phase = r * 2;
        l.swell = 0.02 * smoothstep(1.9, 1.3, r);
      },
    })
  );
  const flaps = lips.map((bones, i) => {
    const hold = heldAlong(bones, [0, 0.34, 0.66], 0.3);
    const made = grown(skin, () =>
      sweep(skin, {
        path: [0, 0.5, 1].map((v) => lipAt(i, 0, v, 0, V())), rings: 30, sides: 26, shut: true, size: () => 0.2, a: (_t, a) => (a > 0.01 && a < 0.49 ? SKIN.hide : SKIN.veins), b: SKIN.fibre, tile: 2, bump: 1, hold, thin: [2, 2],
        bend: (q, v, a) => {
          const s = Math.cos(a * TAU);
          const f = Math.sin(a * TAU);
          const edge = Math.abs(f) ** 0.6;
          const fold = 0.022 * Math.sin(s * 12 + 3 * noise3(v * 4, i, 2)) * smoothstep(1, 0.5, v);
          lipAt(i, s * (1 - 0.3 * v ** 6), v, (f > 0 ? 0.07 : -0.055) * edge * (1 - 0.45 * v) + fold + 0.03 * smoothstep(0.75, 1, Math.abs(s)) * Math.sin(v * 22 + i), q);
        },
        paint: (l, v, a, p) => {
          const s = Math.cos(a * TAU);
          const rim = smoothstep(0.78, 1, Math.max(Math.abs(s), v));
          meat(l, p);
          if (Math.sin(a * TAU) > 0) {
            paint(l, TAR, 0.6 * (1 - v) * (1 - rim));
            paint(l, PALE, 0.6 * rim);
            l.glow = 0.3 * Math.exp(-((Math.abs(s) / 0.14) ** 2)) * (1 - v);
          } else {
            paint(l, 0xa83430, 0.6);
            l.glow = 0.2 * (1 - v);
            l.thin = 0.3;
            l.coat = 1;
            l.rough = 0.2;
          }
          l.blend = 0.3;
          l.swell = 0.016;
          l.phase = v * 2 + i * 0.4;
        },
      })
    );
    // A tooth at the end of each, and smaller ones along its rim
    for (let k = 0; k < 9; k++) {
      const s = k ? (k % 2 ? 1 : -1) : 0;
      const v = k ? 0.42 + 0.13 * ((k + 1) >> 1) : 0.97;
      const big = k ? 0.045 * (1.3 - v * 0.6) : 0.07;
      const root = lipAt(i, s * 0.82, v, 0.02, V());
      const to = V(-root.x, 0.55, -root.z).normalize();
      sweep(skin, {
        path: [root.clone().addScaledVector(to, -0.05), root.clone().addScaledVector(to, big * 1.3).add(V(0, big * 0.6, 0)), root.clone().addScaledVector(to, big * 3).add(V(0, big * 0.2, 0))], rings: 8, sides: 7, size: (t) => big * (1 - t) ** 0.8 + 0.002, a: SKIN.horn, tile: 3, bump: 0.6, hold: (_t, o) => hold(v, o, V()),
        paint: (l, t, _a, p) => { plate(l, p, 0.35 + t); l.coat = 1; l.rough = 0.2; },
      });
    }
    return made;
  });

  // ------------------------------------------------------------------ bristles round the hole
  const dark = new THREE.Color(0x1c0c0a);
  const pale = new THREE.Color(0xa07860);
  const col = (p: THREE.Vector3, _n: THREE.Vector3, o: THREE.Color): void => void o.copy(dark).lerp(pale, 0.1 + 0.7 * noise3(p.x * 13, p.y * 13, p.z * 13));
  grow(coat, skin, { ...mound, count: 1500, seed: 501, width: 0.016, segs: 2, lift: 0.8, mess: 0.6, curl: 0.4, loose: 0.7, far: 4, root: 0.3, comb: (p, _n, o) => void o.set(p.x, 0.5, p.z).normalize(), len: (p, n) => { const r = Math.hypot(p.x, p.z); return r > 1.15 && p.y > 0.02 && n.y > -0.1 ? 0.17 * smoothstep(0.35, 0.65, noise3(p.x * 3, p.y * 3, p.z * 3)) : 0; }, col });
  for (const f of flaps) grow(coat, skin, { ...f, count: 110, seed: 510 + f.from, width: 0.012, segs: 2, lift: 1, mess: 0.4, curl: 0.3, loose: 0.5, far: 4, root: 0.3, comb: (p, _n, o) => void o.set(-p.x, 0.3, -p.z).normalize(), len: (p, n) => (n.y > 0.3 ? 0.1 * smoothstep(0.4, 0.7, noise3(p.x * 6, p.y * 6, p.z * 6)) : 0), col });

  return {
    frame, skin: skin.bake(), coat: coat.bake(), complexion: { fuzz: 0xb06a58, fuzziness: 0.5, thin: 0xc04030 }, coatRough: 0.14, glow: 0xff5a3c, reach: 12, farFrom: 20, breath: 0.22,
  };
}

const HID: V3[] = [[0, -9.6, 0], [0, -7.4, 0], [0, -5.2, 0], [0, -3, 0], [0, -1.1, 0]];
const UP: V3[] = [[0, -1.2, 0], [0, 2.2, -0.4], [0, 5, -1.7], [0, 7.6, 0.6], [0, 5.6, 2.6]];
const RAISED: V3[] = [[0, -1.2, 0], [0, 2, -0.2], [0, 4.6, -2.6], [0, 7.4, -4.4], [0, 8.6, -2.2]];
const SLAMMED: V3[] = [[0, -1.2, 0], [0, 2.6, 0.3], [0, 0.15, 3.4], [0, 0.1, 5.4], [0, 0.48, 8]];
const LIMP: V3[] = [[0, -1.2, 0], [0.3, 2, 0.4], [1.9, 0.3, 2.2], [0.2, 0.14, 4.6], [-2.2, 0.46, 4.5]];

export function createLash(_tex: TextureLibrary): RootedRig {
  const g = new Grown(grownOnce('lash', make));
  const arm = new Stem(Array.from({ length: ARM }, (_, i) => g.bone(`arm${i}`)), L, HID);
  arm.hide();
  arm.leap = 0.6;
  const lips = Array.from({ length: LIPS }, (_, i) => g.reed(`lip${i}`, 3, V(Math.sin(lipAngle(i)), 0, -Math.cos(lipAngle(i))), 0.35));
  const dir = V();
  let shine = 0.9;
  return {
    ...g.asAlien('lash'),
    pose(dt, p) {
      const on = dt * Math.max(0.3, p.pace);
      const t = g.time;
      const { wave } = arm;
      const down = p.move === 'slam' || p.move === 'down';
      let calm = 0;
      if (p.dead > 0) {
        arm.lean(dt, LIMP, 0.85, 0.55, 0.3);
      } else if (down) {
        // Flat along the deck all at once, and it jumps once before it lies still
        arm.lean(on, SLAMMED, p.move === 'slam' ? 4.6 : 2.4, 0.62, 0.04);
        calm = p.move === 'down' ? 0.28 : 0;
        [wave.many, wave.hz] = [1.5, 0.7];
      } else if (p.move === 'raise') {
        arm.lean(on, RAISED, 0.95, 0.72, 0.3);
        calm = 0.35;
      } else if (p.open > 0.5) {
        arm.lean(on, UP, 0.62, 0.5, 0.3);
        calm = 1.25;
        [wave.many, wave.hz] = [0.95, 0.3];
      } else arm.lean(on, HID, 0.55, 1, 0);
      if (down || p.dead > 0) for (const i of [2, 3, 4]) arm.land(i, (p.dead > 0 ? LIMP : SLAMMED)[i][1]);
      wave.deep += (calm - wave.deep) * (1 - Math.exp(-dt * (down ? 9 : 2.5)));
      if (arm.points[4].y > -0.9) arm.set();
      else arm.hide();
      const out = p.dead > 0 ? 0.8 : p.open > 0.5 ? 1 : 0;
      for (const [i, l] of lips.entries()) {
        // They gape, and shiver while it winds itself up
        const breath = 0.05 * Math.sin(t * 1.5 + i * 0.5) + (p.move === 'raise' ? 0.07 * Math.sin(t * 19 + i * 2) * p.act : 0);
        l.to(on, out ? 1.5 : 0.8, 0.45, (k) => (1 - p.dead) * breath + out * [1.75, 0.35, 0.3][k] * (0.9 + 0.2 * noise3(i * 3, 2, 2)) + (down && !k && Math.cos(lipAngle(i)) < -0.72 ? 0.4 : 0), (k) => out * 0.1 * Math.sin(t * 1.1 + i * 2 - k));
      }
      shine += ((p.move === 'raise' ? 1 + 2 * p.act : p.move === 'down' ? 0.4 : 0.9) - shine) * (1 - Math.exp(-on * 8));
      // Light runs out to its tip while it draws itself up
      g.flesh.uRun.value.set(((t * 7) % 13) - 2, 1.4, p.move === 'raise' ? 2 : 0.6);
      g.live(dt, p, shine);
    },
    mouth: (out) => arm.at(1, out).addScaledVector(arm.along(1, dir), 0.4).applyMatrix4(g.root.matrixWorld),
  };
}
