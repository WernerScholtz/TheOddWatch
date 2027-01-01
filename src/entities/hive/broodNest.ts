import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { Clay } from '../beasts/clay';
import { Frame } from '../beasts/kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from '../beasts/noise';
import { paint, Pelt, shade, SKIN, type Look } from '../beasts/pelt';
import { unborn } from '../beasts/unborn';
import { grow, grown, heldAlong, heldBy, orb, pair, sheet, sweep } from '../beasts/weave';
import { Grown, grownOnce, type Growth } from './grown';
import type { RootedRig } from './rooted';

/**
 * A brood nest: petals of horn round a glowing sac, grown into the deck. Shut it is a clenched fist and hits slide
 * off; open it is a flower with teeth, and that is the moment to shoot.
 */
export const NEST = { height: 3.5, radius: 1.75, amber: 0xff8a2a } as const;

const PETALS = 5;
const ROOTS = 9;
const FEELERS = 9;
const TAU = Math.PI * 2;

const SOOT = 0x1c100e;
const UMBER = 0x4a2817;
const RUST = 0x86401f;
const BONE = 0xc6a684;
const MEAT = 0x6a1c1a;
const EGG = { skin: 0x8a3a1c, ripe: 0xc87a30, green: 0x9a4a30, vein: 0x5a1610, young: 0x1c0806 };

/** Outline of the shut nest: how far from the middle at a height share `v` */
const belly = (v: number): number => 1.3 * Math.pow(Math.sin(Math.PI * clamp01(0.2 + v * 0.76)), 0.75) + 0.05 - 0.27 * Math.pow(v, 7);

interface Petal {
  a: number;
  ring: 0 | 1;
  tall: number;
  wide: number;
  r: number;
  bones: number[];
  i: number;
}

/** A point of a shut petal: `s` from rim to rim (-1 to 1), `v` from the hip to the claw, `out` metres off its middle */
function petalAt(p: Petal, s: number, v: number, out: number, to: THREE.Vector3): THREE.Vector3 {
  // Broad at the hip, drawn out into a claw. One rim lies over the next petal, and the whole of it is wrung a little.
  const half = p.wide * Math.pow(Math.sin(Math.PI * clamp01(0.17 + 0.815 * v)), 0.6) * (1 - 0.14 * v);
  const a = p.a + s * half + 0.34 * v * v;
  const r = belly(v) * p.r + 0.055 * s * Math.sin(Math.PI * Math.min(1, v * 1.1)) + out;
  return to.set(Math.cos(a) * r, 0.24 + v * p.tall, Math.sin(a) * r);
}

function make(): Growth {
  const frame = new Frame();
  const petals: Petal[] = [];
  for (const ring of [0, 1] as const) {
    for (let k = 0; k < PETALS; k++) {
      const a = ((k + ring * 0.5) / PETALS) * TAU;
      const own = noise3(k * 3.1, ring * 5, 2) - 0.5;
      const p: Petal = { a, ring, tall: (ring ? 2.72 : 3.32) + own * 0.22, wide: ring ? 0.56 : 0.66, r: ring ? 0.8 : 1, bones: [], i: k + ring * PETALS };
      const name = `petal${p.i}`;
      const hip = V(Math.cos(a) * 1.02 * p.r, 0.42, Math.sin(a) * 1.02 * p.r);
      p.bones.push(frame.add(`${name}_0`, 'body', hip.x, hip.y, hip.z));
      for (const [i, v] of [0.36, 0.7].entries()) {
        const q = petalAt(p, 0, v, 0, V());
        p.bones.push(frame.add(`${name}_${i + 1}`, `${name}_${i}`, q.x, q.y, q.z));
      }
      petals.push(p);
    }
  }
  const sac = frame.add('sac', 'body', 0, 0.5, 0);
  /** From the bowl up along the sac: how far from the middle, how high */
  const TONGUE: Array<[number, number]> = [[0.82, 0.46], [0.97, 0.8], [1.0, 1.12], [0.96, 1.42], [0.86, 1.7], [0.7, 1.95]];
  const feelers = Array.from({ length: FEELERS }, (_, i) => {
    const a = ((i + 0.3 * noise3(i, 4, 4)) / FEELERS) * TAU + 0.2;
    const long = 0.8 + 0.4 * noise3(i * 2.3, 1, 6);
    const curve = TONGUE.map(([r, y]) => V(Math.cos(a) * r, 0.46 + (y - 0.46) * long, Math.sin(a) * r));
    const bones = curve.slice(0, 5).map((p, k) => frame.add(`feeler${i}_${k}`, k ? `feeler${i}_${k - 1}` : 'body', p.x, p.y, p.z));
    return { a, curve, bones };
  });

  const skin = new Pelt();
  const coat = new Pelt();
  const veil = new Pelt();

  const horn = (l: Look, p: THREE.Vector3, worn: number): void => {
    const w = fbm3(p.x * 3, p.y * 3, p.z * 3);
    paint(l, UMBER);
    paint(l, SOOT, clamp01(1.5 * (w - 0.3)));
    paint(l, RUST, 0.7 * smoothstep(0.45, 0.75, fbm3(p.x * 2.1 + 9, p.y * 2.1, p.z * 2.1)));
    paint(l, BONE, clamp01(worn + (noise3(p.x * 13, p.y * 13, p.z * 13) - 0.5) * 0.7 * Math.min(1, worn * 3)) * 0.85);
    l.rough = 0.42 + 0.2 * w;
    l.coat = 0.5;
  };

  // ------------------------------------------------------------------ the mound it stands in, and its roots
  const clay = new Clay();
  clay.egg(0, [0, -0.3, 0], [1.75, 0.62, 1.75], 0.2);
  const ways: THREE.Vector3[][] = [];
  for (let i = 0; i < 13; i++) {
    // A collar of knuckles that the petals come out of
    const a = (i / 13) * TAU + 0.16 * noise3(i, 2, 2);
    const big = 0.26 + 0.13 * noise3(i * 1.9, 7, 3);
    clay.egg(0, [Math.cos(a) * 1.17, 0.2 + 0.1 * noise3(i, 5, 1), Math.sin(a) * 1.17], [big, big * 1.15, big], 0.14, { tag: 1 });
  }
  for (let i = 0; i < ROOTS; i++) {
    const a = ((i + 0.5 * noise3(i, 3, 3)) / ROOTS) * TAU;
    const l = 2.55 + 1.1 * noise3(i * 1.7, 8, 2);
    const turn = (k: number): number => a + 0.3 * Math.sin(k * 3.2 + i * 2);
    const way = ([[1.05, 0.34, 0], [1.5, 0.3, 0.35], [mix(1.5, l, 0.4), 0.13, 0.65], [mix(1.5, l, 0.72), 0.03, 0.95], [l, -0.1, 1.25]] as const).map(([r, y, k]) => V(Math.cos(turn(k)) * r, y + (r > 1.2 && r < l ? 0.05 * Math.sin(i * 3 + r * 4) : 0), Math.sin(turn(k)) * r));
    ways.push(way);
    clay.cord(0, way.map((p) => p.toArray() as [number, number, number]), [0.27, 0.21, 0.135, 0.08, 0.025], 0.12, { tag: 1 });
    // and where it forks
    const from = way[2];
    const b = turn(0.65) + (i % 2 ? 0.55 : -0.5);
    clay.cord(0, [from.toArray() as [number, number, number], [from.x + Math.cos(b) * 0.45, 0.07, from.z + Math.sin(b) * 0.45], [from.x + Math.cos(b * 1.04) * 0.95, -0.07, from.z + Math.sin(b * 1.04) * 0.95]], [0.12, 0.07, 0.02], 0.08, { tag: 1 });
  }
  clay.egg(0, [0, 0.95, 0], [0.92, 0.72, 0.92], 0.14, { cut: true, tag: 2 });
  clay.fire(0.068);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.5);
  const mound = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.crust, b: SKIN.horn, tile: 0.9, bump: 1.2, reach: 0.55, far: 0.17,
      relief: (s) => {
        const { p } = s;
        const r = Math.hypot(p.x, p.z);
        const bowl = s.of(2);
        return (Math.sin(r * 30 + fbm3(p.x * 2.5, p.y * 2.5, p.z * 2.5) * 14) * 0.016 + (fbm3(p.x * 6, p.y * 6, p.z * 6) - 0.5) * 0.07) * (1 - bowl) * smoothstep(3.4, 2.2, r);
      },
      paint: (l, s) => {
        const { p } = s;
        horn(l, p, smoothstep(0.35, 0.9, s.edge) * 0.5);
        shade(l, 0.8 + 0.5 * s.edge);
        const bowl = smoothstep(0.2, 0.7, s.of(2));
        paint(l, MEAT, bowl);
        l.coat = mix(l.coat, 1, bowl);
        l.rough = mix(l.rough, 0.25, bowl);
        // Warmth sits in the cracks, close to the middle only
        l.glow = 0.5 * smoothstep(1.75, 1.05, Math.hypot(p.x, p.z)) * (1 - bowl) * smoothstep(0.35, 0.65, noise3(p.x * 1.7 + 4, p.y, p.z * 1.7)) + 0.25 * bowl;
        l.blend = 0.35 * smoothstep(1.3, 2.4, Math.hypot(p.x, p.z));
        l.phase = Math.hypot(p.x, p.z) * 1.5;
      },
    })
  );
  // Skin between the roots, where it has spread over the deck
  for (let i = 0; i < ROOTS; i++) {
    const a = new THREE.CatmullRomCurve3(ways[i]);
    const b = new THREE.CatmullRomCurve3(ways[(i + 1) % ROOTS]);
    const far = 0.44 + 0.2 * noise3(i * 2.9, 6, 6);
    sheet(skin, {
      nu: 14, nv: 14, thick: 0.02, front: true, a: SKIN.film, b: SKIN.veins, tile: [1.6, 2], bump: 1.1, hold: (_u, _v, o) => heldBy(0)(0, o, clayAt), open,
      at: (u, v, o) => {
        const q = u * far * (1 - 0.42 * Math.sin(Math.PI * v) - 0.07 * noise3(v * 9 + i * 7, 3, 1));
        o.copy(a.getPoint(q)).lerp(b.getPoint(q), v);
        const sag = Math.sin(Math.PI * v) ** 0.6;
        o.y = mix(o.y + 0.02, 0.035 + 0.2 * (1 - u) ** 2 + 0.03 * noise3(o.x * 4, 2, o.z * 4), sag);
        if (u > 0.96) o.y -= 0.06;
      },
      paint: (l, u, v, p) => {
        paint(l, 0x4a1c16);
        paint(l, SOOT, 0.8 * fbm3(p.x * 3, 1, p.z * 3));
        paint(l, 0xa0624a, 0.5 * smoothstep(0.86, 1, u));
        l.rough = 0.22;
        l.coat = 1;
        l.blend = 0.6;
        l.thin = 0.45;
        l.glow = 0.16 * (1 - u) + 0.1 * smoothstep(0.9, 1, u) * Math.sin(Math.PI * v);
        l.phase = u * 2;
      },
    });
  }

  // ------------------------------------------------------------------ petals
  const shells: Array<{ from: number; to: number }> = [];
  const tmp = V();
  for (const p of petals) {
    const hold = heldAlong(p.bones, [0, 0.36, 0.7], 0.3);
    const core = [0, 0.5, 1].map((v) => petalAt(p, 0, v, 0, V()));
    const rings = p.ring ? 46 : 62;
    const sides = p.ring ? 26 : 34;
    const thickness = p.ring ? 0.05 : 0.085;
    /** Where it has grown, year by year: rings that dip towards the rims, no two the same width */
    const year = (s: number, v: number): number => (v + 0.1 * s * s + 0.012 * noise3(s * 3, v * 5, p.i)) * (p.ring ? 15 : 21) + 1.6 * noise3(v * 7, p.i * 3, 1);
    const scar = (s: number, v: number): number => smoothstep(0.62, 0.7, noise3(s * 2.2 + p.i * 9, v * 7, 3));
    shells.push(
      grown(skin, () =>
        sweep(skin, {
          path: core, rings, sides, shut: true, size: () => 0.5, a: (_t, a) => (a > 0.01 && a < 0.49 ? (p.ring ? SKIN.veins : SKIN.crust) : SKIN.hide), b: p.ring ? SKIN.shell : SKIN.horn, tile: p.ring ? 1.8 : 1.15, bump: 1.1, hold, thin: [2, 2],
          bend: (q, v, a) => {
            const s = Math.cos(a * TAU);
            const f = Math.sin(a * TAU);
            const edge = Math.pow(Math.abs(f), 0.55);
            const mine = thickness * (1 - 0.5 * v) * edge;
            let off = f > 0 ? mine : -mine * 0.7;
            if (f > 0) {
              const y = year(s, v);
              const step = y - Math.floor(y);
              const keel = Math.pow(Math.max(0, 1 - Math.abs(s) * (1.7 + Math.sin(v * 9 + p.i) * 0.2)), 1.6);
              off += edge * ((0.05 * step * step - 0.01) * (p.ring ? 0.6 : 1) * smoothstep(1, 0.8, v) + 0.17 * keel * (0.35 + 0.65 * v) * (p.ring ? 0.5 : 1) - 0.035 * scar(s, v) * smoothstep(0, 0.1, v));
              // Warts along the keel
              off += 0.035 * edge * smoothstep(0.64, 0.82, noise3(s * 6 + p.i * 5, v * 17, 7)) * (p.ring ? 0.4 : 1);
            } else off += 0.02 * edge * Math.sin(s * 15 + 3 * Math.sin(v * 6)) * (1 - v);
            petalAt(p, s, v, off, q);
          },
          paint: (l, v, a, q) => {
            const s = Math.cos(a * TAU);
            const outer = smoothstep(-0.12, 0.2, Math.sin(a * TAU));
            const rim = smoothstep(0.84, 1, Math.abs(s));
            if (outer > 0.5) {
              const y = year(s, v);
              const step = y - Math.floor(y);
              horn(l, q, 0.55 * smoothstep(0.78, 1, step) * (0.35 + 0.65 * v) + 0.9 * rim + 0.9 * smoothstep(0.8, 1, v));
              shade(l, 0.9 + 0.5 * step);
              paint(l, 0x8a5a3a, 0.5 * scar(s, v));
              if (p.ring) {
                // Young horn, still half flesh, and lit from behind: it is what one sees between the outer ones
                paint(l, 0x9a3a22, 0.75 - 0.4 * v);
                l.thin = 0.35;
              }
              // Light leaks out through the cracks, low down where the horn is young
              l.glow = 0.52 * smoothstep(0.66, 0.16, v) * smoothstep(0.3, 0.62, noise3(s * 2.4 + 5, v * 7, p.i)) * (1 - rim) + 0.1 * rim * smoothstep(0.7, 0.3, v) + (p.ring ? 0.2 * (1 - 0.6 * v) * (0.4 + noise3(q.x * 5, q.y * 5, q.z * 5)) : 0);
              l.blend = p.ring ? 0.35 : mix(0.25, 1, smoothstep(0.2, 0.8, v + 0.5 * (noise3(s * 2, v * 6, p.i + 20) - 0.5)) + rim);
            } else {
              // Wet inside, and full of vessels that fork from the middle to the rim
              const m = Math.abs(s);
              const vein = Math.min(m, Math.abs(m - 0.15 - 0.5 * v), Math.abs(m - 0.62 * v), Math.abs(m - 0.34 + 0.18 * Math.sin(v * 9)));
              paint(l, 0xa83c26);
              paint(l, MEAT, 0.8 * fbm3(q.x * 4, q.y * 4, q.z * 4));
              paint(l, 0xe08a5a, 0.5 * Math.exp(-vein * 22));
              paint(l, BONE, 0.8 * rim);
              l.glow = (0.08 + 0.85 * Math.exp(-vein * 24)) * (1 - v * 0.7) * (1 - rim);
              l.rough = 0.26;
              l.coat = 1;
              l.thin = 0.3;
              l.blend = 0;
              l.bump = 0.6;
            }
            l.phase = v * 4 + p.i;
          },
        })
      )
    );
    // Rims that lock into one another: thorns on the outer petals, and lashes like those of a flytrap on the inner ones
    const many = p.ring ? 11 : 7;
    for (const side of [1, -1]) {
      for (let i = 0; i < many; i++) {
        const q = (i + 0.5 * noise3(i * 3, p.i, side + 3)) / many;
        const v = mix(0.3, 0.93, q);
        const own = 0.7 + 0.6 * noise3(i, p.i * 2, side * 4 + 9);
        const long = (p.ring ? 0.4 * Math.sin(Math.PI * (0.25 + 0.6 * q)) : 0.17 * (1 - 0.5 * q)) * own;
        const at = (s: number, dv: number, out: number): THREE.Vector3 => petalAt(p, side * s, Math.min(0.995, v + dv), out, V());
        const root = at(0.93, 0, 0);
        const way = at(1.25, 0.03, 0.02).sub(at(0.95, 0, 0)).normalize();
        const up = at(0.9, 0.05, 0).sub(at(0.9, 0, 0)).normalize();
        const off = at(0.9, 0, 0.1).sub(at(0.9, 0, 0)).normalize();
        sweep(skin, {
          path: [root, root.clone().addScaledVector(way, long * 0.5).addScaledVector(off, long * (p.ring ? 0.05 : 0.22)), root.clone().addScaledVector(way, long * 0.85).addScaledVector(up, long * 0.35).addScaledVector(off, long * (p.ring ? -0.06 : 0.1))],
          rings: p.ring ? 8 : 7, sides: 6, size: (t) => (p.ring ? 0.02 : 0.046) * own * (1 - t) ** 0.8 + 0.002, a: SKIN.horn, tile: 3, bump: 0.7, hold: (_t, o) => hold(v, o, tmp), closeOnly: Boolean(p.ring),
          paint: (l, t, _a, w) => { horn(l, w, 0.15 + t); l.glow = p.ring ? 0.5 * smoothstep(0.85, 1, t) : 0; l.coat = 0.8; l.phase = v * 4; },
        });
      }
    }
  }

  // ------------------------------------------------------------------ the sac and who is in it
  const bag = (u: number, a: number, o: THREE.Vector3, k: number): THREE.Vector3 => {
    const e = mix(0.08, 1, u) * Math.PI;
    const fat = 1 + 0.045 * Math.sin(a * 5 + u * 3) * Math.sin(Math.PI * u) + 0.1 * (noise3(Math.cos(a) * 2 + 5, Math.sin(a) * 2, u * 4) - 0.5);
    const r = Math.pow(Math.sin(e), 0.82) * 0.87 * fat * k;
    return o.set(Math.cos(a) * r, 1.2 - Math.cos(e) * 1.0 * k - 0.05 * Math.sin(e), Math.sin(a) * r);
  };
  sheet(veil, {
    nu: 26, nv: 40, thick: 0, round: true, front: true, a: SKIN.veins, b: SKIN.film, tile: [3, 5], bump: 0.9, hold: (_u, _v, o) => heldBy(sac)(0, o, clayAt),
    at: (u, v, o) => void bag(u, -v * TAU, o, 1),
    paint: (l, u) => {
      paint(l, 0xb0683c);
      paint(l, MEAT, 0.9 * (1 - smoothstep(0, 0.25, u)) + 0.6 * smoothstep(0.9, 1, u));
      l.thin = clamp01(0.88 - 0.8 * (1 - smoothstep(0.02, 0.25, u)) - 0.6 * smoothstep(0.93, 1, u));
      l.glow = 0.05;
      l.rough = 0.16;
      l.coat = 1;
      l.blend = 0.35;
      l.swell = 0.04;
      l.phase = u * 4;
    },
  });
  const golden = Math.PI * (3 - Math.sqrt(5));
  const EGGS = 40;
  const ball = V();
  for (let i = 0; i < EGGS; i++) {
    const y = 1 - ((i + 0.5) / EGGS) * 2;
    const r = Math.sqrt(1 - y * y);
    const d = V(Math.cos(i * golden) * r, y, Math.sin(i * golden) * r);
    if (d.y < -0.72) continue;
    const q = 0.14 + 0.15 * noise3(i * 3.1, 2, 7) ** 1.3;
    ball.set(d.x * (0.84 - q * 0.86), 1.2 + d.y * (0.97 - q * 0.9), d.z * (0.84 - q * 0.86));
    orb(skin, { at: ball.clone(), r: [q * 1.05, q * 1.14, q * 0.74], to: d, rings: 9, sides: 16, span: 0.62, a: SKIN.smooth, b: SKIN.veins, bump: 0.35, tile: 2.2, hold: sac, paint: (l, u, v) => unborn(l, u, v, i + 90, EGG) });
  }
  orb(skin, { at: V(0, 1.15, 0), r: [0.62, 0.62, 0.72], to: V(0, 1, 0.001), rings: 12, sides: 18, a: SKIN.veins, bump: 1, tile: 1, hold: sac, paint: (l) => { paint(l, 0x3a1008); l.glow = 0.22; l.rough = 0.4; l.coat = 0.6; } });
  // Cords that hold it up, and run over it
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.5 * noise3(i, 1, 9);
    const top = 0.55 + 0.35 * noise3(i * 2, 4, 4);
    const path = [0, 0.25, 0.5, 0.75, 1].map((t) => bag(mix(0.12, top, t), a + 0.35 * Math.sin(t * 4 + i), V(), 1.012));
    sweep(skin, {
      path, rings: 24, sides: 6, size: (t) => 0.034 * (1 - t) ** 0.7 + 0.003, a: SKIN.fibre, tile: 3, bump: 0.8, hold: sac,
      paint: (l, t) => { paint(l, 0x7a2a1c); paint(l, 0xd89060, 0.5 * t); l.rough = 0.25; l.coat = 1; l.glow = 0.3 * smoothstep(0.6, 1, Math.sin(t * 14 + i)); l.phase = t * 5; },
    });
  }
  // Slime that will not let go: strings from the sac to the petals, drawn out thin when those open
  for (let i = 0; i < 16; i++) {
    const p = petals[PETALS + (i % PETALS)];
    const s = (noise3(i * 2.7, 3, 8) - 0.5) * 1.3;
    const v = 0.34 + 0.4 * noise3(i * 1.9, 8, 1);
    const b = petalAt(p, s, v, -0.02, V());
    const a = Math.atan2(b.z, b.x) + (noise3(i, 9, 9) - 0.5) * 0.5;
    const from = bag(0.4 + 0.42 * noise3(i * 3.3, 1, 1), a, V(), 0.99);
    const hb = heldAlong(p.bones, [0, 0.36, 0.7], 0.3);
    const far = { i: [0, 0, 0, 0] as [number, number, number, number], w: [0, 0, 0, 0] as [number, number, number, number] };
    hb(v, far, tmp);
    const main = far.w[0] >= Math.max(far.w[1], far.w[2]) ? far.i[0] : far.w[1] > far.w[2] ? far.i[1] : far.i[2];
    const thin = 0.5 + 0.8 * noise3(i, 2, 6);
    sweep(skin, {
      path: [from, from.clone().lerp(b, 0.5), b], rings: 18, sides: 5, size: (t) => thin * (0.004 + 0.03 * Math.pow(Math.abs(t - 0.5) * 2, 3)), a: SKIN.smooth, tile: 2, bump: 0.2, closeOnly: true,
      hold: (t, o) => pair(o, sac, main, smoothstep(0.02, 0.98, t)),
      bend: (q, t) => void (q.y -= 0.06 * Math.sin(Math.PI * t)),
      paint: (l) => { paint(l, 0xd8a878); l.rough = 0.08; l.coat = 1; l.thin = 0.8; l.glow = 0.12; },
    });
  }

  // ------------------------------------------------------------------ tongues round the sac, that taste the air when it opens
  feelers.forEach((f, i) => {
    sweep(skin, {
      path: f.curve, rings: 26, sides: 8, size: (t) => { const w = mix(0.062, 0.016, t) * (1 + 0.1 * Math.sin(t * 60)) + 0.022 * Math.exp(-(((t - 0.95) / 0.05) ** 2)); return [w, w * 0.75]; }, up: V(Math.cos(f.a), 0, Math.sin(f.a)),
      a: SKIN.hide, b: SKIN.smooth, tile: 3, bump: 0.8, hold: heldAlong(f.bones, [0, 0.2, 0.4, 0.6, 0.8], 0.12), thin: [3, 2],
      paint: (l, t) => { paint(l, 0x7a201a); paint(l, 0xe0a070, 0.7 * t); l.rough = 0.24; l.coat = 1; l.thin = 0.35; l.blend = 0.7; l.glow = 0.16 + 0.8 * smoothstep(0.88, 1, t); l.phase = t * 4 + i; },
    });
  });

  // ------------------------------------------------------------------ bristles on the keels, threads on the roots
  const dark = new THREE.Color(0x1c0f0a);
  const pale = new THREE.Color(0xa07a52);
  shells.slice(0, PETALS).forEach((h, k) => {
    const mid = petals[k];
    grow(coat, skin, {
      ...h, count: 300, seed: 300 + k, width: 0.014, segs: 2, lift: 1.3, mess: 0.3, curl: 0.2, loose: 0.3, far: 4, root: 0.55, comb: (p, _n, o) => void o.set(p.x * 0.5, 1, p.z * 0.5).normalize(),
      len: (p, n) => {
        const a = Math.atan2(p.z, p.x);
        const v = (p.y - 0.24) / mid.tall;
        let off = a - mid.a - 0.34 * v * v;
        off -= Math.round(off / TAU) * TAU;
        return n.x * p.x + n.z * p.z > 0 && Math.abs(off) < 0.14 + 0.1 * v && v > 0.12 && v < 0.9 ? 0.2 * (1 - 0.4 * v) * smoothstep(0.3, 0.7, noise3(p.x * 6, p.y * 6, p.z * 6)) : 0;
      },
      col: (p, _n, o) => void o.copy(dark).lerp(pale, 0.15 + 0.75 * noise3(p.x * 15, p.y * 15, p.z * 15)),
    });
  });
  grow(coat, skin, {
    ...mound, count: 1700, seed: 330, width: 0.018, segs: 2, lift: 0.35, mess: 0.6, curl: 0.5, loose: 0.8, far: 4, root: 0.3, comb: (p, _n, o) => void o.set(p.x, 0.1, p.z).normalize(),
    len: (p, n) => { const r = Math.hypot(p.x, p.z); return r > 1.25 && r < 3 && p.y > 0.03 && n.y > -0.2 ? 0.14 * smoothstep(0.35, 0.6, noise3(p.x * 2.2, p.y * 2.2, p.z * 2.2)) : 0; },
    col: (p, _n, o) => void o.copy(dark).lerp(pale, 0.7 * noise3(p.x * 11, p.y * 11, p.z * 11)),
  });

  return {
    frame, skin: skin.bake(), coat: coat.bake(), veil: veil.bake(), complexion: { fuzz: 0xc07a48, fuzziness: 0.5, thin: 0xd0602a, inside: [SKIN.spawn, 1, 0.05] }, coatRough: 0.2, glow: NEST.amber, reach: 5.4, farFrom: 17, breath: 0.26,
  };
}
const clayAt = new THREE.Vector3();

export function createBroodNest(_tex: TextureLibrary): RootedRig {
  const g = new Grown(grownOnce('brood', make));
  const petals = Array.from({ length: PETALS * 2 }, (_, i) => {
    const ring = i >= PETALS ? 1 : 0;
    const a = (((i % PETALS) + ring * 0.5) / PETALS) * TAU;
    // A turn about this lays it outwards
    return { ring, reed: g.reed(`petal${i}`, 3, V(Math.sin(a), 0, -Math.cos(a)), 0.45), late: 0.16 * noise3(i * 3.7, 2, 2), own: 0.9 + 0.2 * noise3(i * 1.3, 5, 5), at: 0 };
  });
  const feelers = Array.from({ length: FEELERS }, (_, i) => {
    const a = ((i + 0.3 * noise3(i, 4, 4)) / FEELERS) * TAU + 0.2;
    return g.reed(`feeler${i}`, 5, V(Math.sin(a), 0, -Math.cos(a)), 0.5);
  });
  const sac = g.bone('sac');
  const lamp = new THREE.PointLight(NEST.amber, 0, 11, 1.9);
  lamp.position.y = 2;
  g.body.add(lamp);
  let open = 0;
  let since = 9;
  let was = 0;
  return {
    ...g.asAlien('brood'),
    pose(dt, p) {
      const t = g.time;
      const on = dt * p.pace;
      if (p.open !== was) [was, since] = [p.open, 0];
      since += on;
      open += (p.open - open) * (1 - Math.exp(-on * (p.open > open ? 7 : 3.4)));
      for (const [i, q] of petals.entries()) {
        // They do not go all at once; each goes a little too far and swings back
        if (since > q.late) q.at = p.open;
        // Dying, each one gives way at its own moment: some fall right out, some fold in over the sac
        const gone = smoothstep(0.11 * ((i * 7) % 5), 0.11 * ((i * 7) % 5) + 0.42, p.dead);
        const fate = q.ring ? i % 4 : 1;
        const wide = q.at * q.own * (1 - 0.5 * p.dead) + gone * (q.ring ? [1, 0.5, 0.12, 0.72][fate] : 0.3);
        const quick = p.dead ? 0.55 : p.open ? 1.5 : 0.95;
        const breath = (1 - p.dead) * (0.018 * Math.sin(t * 1.7 + i * 1.9) + 0.03 * q.at * Math.sin(t * 1.15 + i * 2.3));
        const swing = q.ring ? [0.56, 0.24, 0.42] : [0.84, 0.2, 0.52];
        // Its claws hang when it is dead
        q.reed.to(on, quick, p.dead ? 0.7 : p.open ? 0.42 : 0.6, (k) => swing[k] * wide + breath * (1 + k) + (fate === 2 ? [0, -0.5, -0.45][k] : k === 2 ? 0.42 : k ? 0.2 : 0) * gone, (k) => 0.05 * k * Math.sin(t * 0.9 + i * 2.1 - k) * q.at * (1 - p.dead));
      }
      for (const [i, f] of feelers.entries()) {
        const up = open * (1 - p.dead);
        f.to(on, 1.3, 0.35, (k, s) => up * (0.3 + 0.16 * Math.sin(t * 2.1 - s * 2.6 + i * 1.7)) + p.dead * [0.35, 0.35, 0.5, 0.6, 0.6][k], (_k, s) => up * 0.24 * Math.sin(t * 1.6 - s * 3 + i * 2.9));
      }
      // It strains while it gives birth
      const push = open * Math.max(0, Math.sin(t * 9)) * 0.05;
      const flat = 1 - 0.62 * p.dead;
      sac.scale.set((1 + 0.03 * Math.sin(t * 1.64) + push) * (1 + 0.16 * p.dead), (1 + 0.04 * open - push * 0.7 + 0.02 * Math.sin(t * 1.64 + 1)) * flat, (1 + 0.03 * Math.sin(t * 1.64) + push) * (1 + 0.16 * p.dead));
      sac.rotation.set(0.03 * Math.sin(t * 0.9) * (1 + open), 0, 0.03 * Math.cos(t * 0.7) * (1 + open));
      g.live(dt, p, 0.8 + open * 1.1 + 0.5 * (1 - p.health));
      lamp.intensity = (5 + open * 26) * (1 - p.dead) * (0.8 + 0.2 * Math.sin(t * 2.1));
      g.body.scale.set(1 + 0.05 * p.dead, 1 - 0.1 * p.dead, 1 + 0.05 * p.dead);
    },
    mouth: (out) => out.set(0, 2.5, 0).applyMatrix4(g.root.matrixWorld),
  };
}
