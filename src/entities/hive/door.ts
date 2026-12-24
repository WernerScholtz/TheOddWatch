import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { fbm, noise, smooth } from '../../world/props/organic';
import { Flesh, type V3, fleshMesh, fleshUniforms } from './flesh';

/**
 * What keeps the later parts of a mission shut: a valve of living skin across a throat, or a hedge of horns that draws
 * back into the ground. Drawn for the hole it stands in.
 */
export interface DoorRig {
  root: THREE.Group;
  /** `now`: without the show */
  set(open: boolean, now: boolean): void;
  update(dt: number): void;
  dispose(): void;
}

export interface DoorShape {
  w: number;
  h: number;
  look: 'valve' | 'thorns';
}

const TAU = Math.PI * 2;
const FLAPS = 7;

function valve(tex: TextureLibrary, { w, h }: DoorShape): DoorRig {
  const root = new THREE.Group();
  const u = fleshUniforms(0x46e0ec);
  u.uBreath.value = 0.035;
  const [cy, rx, ry] = [h * 0.42, w / 2 + 0.7, h * 0.62];
  const f = new Flesh();
  const rim = (a: number, k = 1): V3 => [Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, 0];
  for (let i = 0; i < FLAPS; i++) {
    const a0 = (i / FLAPS) * TAU + 0.3;
    const half = Math.PI / FLAPS;
    const [hx, hy] = rim(a0);
    // The way the rim runs there is what the flap turns about
    const axis: V3 = [-Math.sin(a0) * rx, Math.cos(a0) * ry, 0];
    f.surface(
      14,
      16,
      (s, v) => {
        const side = s * 2 - 1;
        // Neighbours lie over each other like the leaves of a heart valve, and the tips cross in the middle
        const a = a0 + side * half * (1.22 - 0.3 * v);
        const k = 1.04 - v * 1.12;
        const p = rim(a, k);
        const fold = 0.1 * Math.sin(side * 9 + i) * v;
        p[2] = 0.25 * (i % 2 ? 1 : -1) * (0.4 + v) + 0.75 * Math.sin(v * 2.6) + fold + 0.1 * (fbm(p[0], p[1], i) - 0.5);
        return p;
      },
      {
        hinge: { at: [hx, hy, 0], axis, swing: 1.72 },
        uv: [2, 2],
        tint: (s, v) => {
          const side = Math.abs(s * 2 - 1);
          const k = 0.5 + 0.5 * (1 - side) + 0.5 * smooth(0.86, 1, side);
          return [k * (1 - v * 0.2), k * 0.62, k * 0.7];
        },
        glow: (s, v) => {
          const side = s * 2 - 1;
          const vein = Math.min(Math.abs(side + 0.1 * Math.sin(v * 7)), Math.abs(Math.abs(side) - 0.2 - 0.55 * v), Math.abs(Math.abs(side) - 0.75 * v));
          return 0.75 * Math.exp(-vein * 20) * (1 - v * 0.5);
        },
        phase: (_s, v) => v,
      }
    );
  }
  const flaps = fleshMesh(f.build(), { tex: tex.paleBioFlesh, color: 0xa04a68, rough: 0.28, coat: 1, bump: 1, thin: 0.3, side: THREE.DoubleSide }, u, Math.hypot(w, h) * 1.4);
  // The ring it grows from
  const lips = new Flesh().surface(
    72,
    12,
    (s, v) => {
      const a = s * TAU;
      const b = v * TAU;
      const fat = 0.75 + 0.22 * Math.cos(a * 11 + 2 * Math.sin(a * 3)) + 0.3 * (noise(Math.cos(a) * 3, Math.sin(a) * 3, 5) - 0.5);
      const p = rim(a);
      const out = Math.cos(b) * fat;
      return [p[0] + Math.cos(a) * out, p[1] + Math.sin(a) * out, Math.sin(b) * fat * 1.15];
    },
    {
      closed: true,
      flip: false,
      uv: [14, 2],
      tint: (s) => {
        const k = 0.5 + 0.4 * Math.cos(s * TAU * 11 + 2 * Math.sin(s * TAU * 3));
        return [k * 1.05, k * 0.75, k * 0.8];
      },
    }
  );
  const ring = fleshMesh(lips.build(), { tex: tex.paleBioFlesh, color: 0x7a3850, rough: 0.32, coat: 0.9, bump: 1.2, side: THREE.DoubleSide }, fleshUniforms(0x46e0ec), Math.hypot(w, h));
  root.add(ring, flaps);
  let open = 0;
  let want = 0;
  return {
    root,
    set(o, now) {
      want = o ? 1 : 0;
      if (now) open = want;
    },
    update(dt) {
      // Holds on for a moment, then lets go all at once
      open += Math.min(Math.abs(want - open), dt * (0.12 + 1.5 * Math.min(open, 1 - open) * 2 + 0.2)) * Math.sign(want - open);
      u.uTime.value += dt * (1 + 3 * Math.min(open, 1 - open));
      u.uOpen.value = open;
      u.uGlowLevel.value = 1 - 0.7 * open;
    },
    dispose() {
      for (const m of [flaps, ring]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    },
  };
}

function thorns(tex: TextureLibrary, { w, h }: DoorShape): DoorRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = fleshUniforms(0xff7a4a);
  const f = new Flesh();
  const n = Math.max(5, Math.round(w / 0.62));
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n - 0.5;
    const x = s * (w + 1.4) + (noise(i, 1) - 0.5) * 0.5;
    const tall = h * (0.55 + 0.6 * noise(i * 1.7, 4)) * (0.8 + 0.6 * Math.abs(s));
    const lean = (noise(i * 2.3, 8) - 0.5) * 2.4;
    const z = (i % 3) * 0.55 - 0.55;
    const deep = (noise(i * 0.9, 12) - 0.5) * 1.8;
    f.tube([[x, -0.9, z], [x + lean * 0.1, tall * 0.3, z + deep * 0.6], [x + lean * 0.5, tall * 0.7, z + deep], [x + lean, tall, z + deep * 0.6]], (t) => 0.27 * (1 - t) * (1 + 0.1 * Math.sin(t * 40)) + 0.012, {
      sides: 8,
      segs: 18,
      uv: [2, 4],
      tint: (_u, t) => 0.35 + 1.1 * t * t,
      glow: (_u, t) => 0.14 * smooth(0.24, 0.06, t),
      phase: () => i * 0.13,
    });
    if (i % 2) f.tube([[x + lean * 0.3, tall * 0.5, z + deep * 0.8], [x + lean * 0.3 + 0.5 * (i % 4 ? 1 : -1), tall * 0.62, z + deep + 0.3], [x + lean * 0.3 + 0.9 * (i % 4 ? 1 : -1), tall * 0.86, z + deep + 0.2]], (t) => 0.13 * (1 - t) + 0.008, { sides: 6, segs: 9, tint: (_u, t) => 0.5 + t });
  }
  const mesh = fleshMesh(f.build(), { tex: tex.juggernautCarapace, color: 0xe8cdb8, rough: 0.5, coat: 0.35, bump: 1.2, bright: 2.6 }, u, Math.hypot(w, h) + 2);
  body.add(mesh);
  let open = 0;
  let want = 0;
  let t = 0;
  return {
    root,
    set(o, now) {
      want = o ? 1 : 0;
      if (now) open = want;
    },
    update(dt) {
      t += dt;
      open += Math.min(Math.abs(want - open), dt * 0.42) * Math.sign(want - open);
      u.uTime.value += dt;
      const e = smooth(0, 1, open);
      const busy = open > 0 && open < 1 ? 0.05 : 0;
      body.position.set(Math.sin(t * 47) * busy, -e * (h * 1.35 + 0.8), Math.sin(t * 39) * busy);
      body.visible = open < 0.999;
    },
    dispose() {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    },
  };
}

export const createDoor = (tex: TextureLibrary, shape: DoorShape): DoorRig => (shape.look === 'valve' ? valve : thorns)(tex, shape);
