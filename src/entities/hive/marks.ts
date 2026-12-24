import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { noise, smooth } from '../../world/props/organic';
import { Tailor } from '../characters/tailor';
import { glowMaterial } from '../weaponKit';
import { Flesh, type V3, fleshMesh, fleshUniforms, leanSpine, sharedFlesh } from './flesh';

/** The things a mission is about: hooks to blow up, harps to tune, loudspeakers to set up */
export interface MarkPose {
  t: number;
  /** 0 untouched, 1 done */
  progress: number;
  /** Somebody is at it: the fuse burns, the harp is being tuned */
  busy: boolean;
  done: boolean;
  gone: number;
}

export interface MarkRig {
  root: THREE.Group;
  update(dt: number, p: MarkPose): void;
  /** A harp plays by itself */
  strum?(): void;
  dispose(): void;
}

export type MarkMaker = (tex: TextureLibrary) => MarkRig;

const TAU = Math.PI * 2;

const letGo = (root: THREE.Object3D): void =>
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of [mesh.material].flat()) m.dispose();
    if (!mesh.userData.shared) mesh.geometry.dispose();
  });

// ------------------------------------------------------------------ hook

const LONG = 11;
/** Out of the floor, over the top, and down through the plates of the ark */
const HOLDS: V3[] = [[0, -1.6, -3], [0, 4.4, -4], [0, 6.6, -0.4], [0, 4.4, 2.9], [0, -0.9, 2.4]];
const LIMP: V3[] = [[0, -1.6, -3], [0, 1.4, -3.4], [0, 1.2, -5], [0.8, 0.3, -6.4], [2.2, 0.15, -7.4]];

function talon(): Flesh {
  const f = new Flesh();
  const girth = (v: number): number => (0.92 - 0.42 * v) * (1 + 0.05 * Math.sin(v * 58)) * (v > 0.8 ? 1 - 0.55 * smooth(0.8, 1, v) : 1);
  f.surface(
    18,
    64,
    (u, v) => {
      const a = -u * TAU;
      const r = girth(v) * (1 + 0.12 * (noise(Math.cos(a) * 2, v * 9, Math.sin(a) * 2) - 0.5) + 0.13 * Math.pow(Math.max(0, Math.cos(a - Math.PI / 2)), 4));
      return [Math.cos(a) * r, v * LONG * 0.9, Math.sin(a) * r];
    },
    {
      closed: true,
      uv: [3, 12],
      tint: (u, v) => {
        const k = 0.45 + 0.35 * Math.sin(v * 58) + 0.5 * smooth(0.7, 1, v);
        return [k * 1.1, k * 0.8 + 0.25 * v, k * 0.86 + 0.2 * v + 0 * u];
      },
      glow: (u, v) => 0.8 * Math.exp(-Math.abs(Math.sin(u * TAU * 1.5 + 1.2 * Math.sin(v * 12))) * 7) * (1 - v),
      phase: (_u, v) => v * 2,
    }
  );
  // The claw itself, horn worn to a shine
  f.surface(
    14,
    14,
    (u, v) => {
      const a = -u * TAU;
      const r = 0.62 * Math.pow(1 - v, 0.7) + 0.01;
      return [Math.cos(a) * r, LONG * (0.83 + 0.17 * v), Math.sin(a) * r * 0.8];
    },
    { closed: true, uv: [2, 2], tint: (_u, v) => 0.8 + 1.4 * v }
  );
  return f;
}

function torn(): Flesh {
  const f = new Flesh();
  // Where it comes up: a mound of flesh round the root
  f.surface(
    30,
    8,
    (u, v) => {
      const a = -u * TAU;
      const r = 2.7 - 1.9 * v + 0.35 * (noise(Math.cos(a) * 2.4, Math.sin(a) * 2.4, 3) - 0.5);
      return [Math.cos(a) * r, -0.15 + 1.3 * Math.pow(v, 1.7), -3 + Math.sin(a) * r];
    },
    { closed: true, uv: [6, 2], tint: (u, v) => [0.7 + 0.3 * Math.cos(u * TAU * 7) * v, 0.55, 0.6] }
  );
  return f;
}

/** One of the claws the living ship holds on with. The charge goes where it bends. */
const hook: MarkMaker = (tex) => {
  const root = new THREE.Group();
  const u = fleshUniforms(0x46e0ec, LONG);
  const still = fleshUniforms(0x46e0ec);
  leanSpine(u, HOLDS, 1);
  const arm = fleshMesh(sharedFlesh(tex, 'hook-talon', talon), { tex: tex.juggernautCarapace, color: 0xf0c4d0, rough: 0.34, coat: 0.8, bump: 1.2, spine: true, bright: 2.8 }, u, 12);
  const foot = fleshMesh(sharedFlesh(tex, 'hook-foot', torn), { tex: tex.paleBioFlesh, color: 0x8a4058, rough: 0.3, coat: 0.9, bump: 1.2 }, still, 5);
  arm.userData.shared = foot.userData.shared = true;
  root.add(arm, foot);
  const plates = new THREE.Group();
  const bomb = new THREE.Group();
  root.add(plates, bomb);
  const eye = glowMaterial('#ff5a2a', 0);
  const s = new Tailor(root);
  s.hard(plates, (k) => {
    const { steel, frame, shell } = k.mats;
    // The keel of the ark, as far as it is down here: two frames and what is left of the plate between them
    for (const x of [-1.9, 1.9]) {
      k.block(0.3, 0.5, 5.4, frame, { x, y: 0.12, z: 2.4, cut: 0.04 });
      k.block(0.62, 0.07, 5.5, steel, { x, y: 0.4, z: 2.4, cut: 0.02 });
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const r = 1.25;
      k.prism([[-0.5, 0], [0.5, 0], [0.24, 0.95], [-0.1, 0.7]], 0.05, i % 3 ? steel : shell, { x: Math.cos(a) * r, y: 0.05, z: 2.4 + Math.sin(a) * r, ry: Math.PI / 2 - a, rx: -0.9 + 0.5 * noise(i, 3) });
    }
    for (const [x, z, r] of [[-1.1, 4.4, 0.1], [1.2, 4.2, -0.2], [-1.2, 0.5, -0.15], [1.1, 0.4, 0.2]]) k.block(1.3, 0.06, 1.3, steel, { x, y: 0.1, z, rx: r, rz: r * 0.7, cut: 0.02 });
  });
  s.hard(bomb, (k) => {
    const { yellow, frame, steel, rubber } = k.mats;
    k.turn([[0, 0.02], [0.01, 0.3], [0.05, 0.33], [0.16, 0.33], [0.2, 0.29], [0.21, 0.02]], yellow, { seg: 26 });
    k.turn([[0.06, 0.335], [0.09, 0.345], [0.12, 0.335]], rubber, { seg: 26 });
    k.block(0.24, 0.12, 0.06, frame, { z: 0.24, cut: 0.02 });
    k.turn([[0, 0.05], [0.04, 0.05], [0.07, 0.02]], eye as never, { x: 0.05, z: 0.26, seg: 14 });
    for (let i = 0; i < 4; i++) k.hose([[Math.cos(i * 1.57 + 0.8) * 0.3, Math.sin(i * 1.57 + 0.8) * 0.3, 0.05], [Math.cos(i * 1.57 + 0.8) * 0.5, Math.sin(i * 1.57 + 0.8) * 0.5, -0.02], [Math.cos(i * 1.57 + 0.8) * 0.62, Math.sin(i * 1.57 + 0.8) * 0.62, -0.25]], 0.03, steel);
  });
  s.finish();
  bomb.position.set(0, 1.45, -2.35);
  bomb.rotation.x = -0.35;
  bomb.visible = false;
  let blink = 0;
  let lost = 0;
  return {
    root,
    update(dt, p) {
      u.uTime.value += dt;
      still.uTime.value += dt;
      bomb.visible = p.progress > 0 && !p.done;
      blink += dt * (2 + 13 * p.progress);
      eye.emissiveIntensity = p.busy && Math.sin(blink * TAU) > 0 ? 5 : 0.3;
      if (p.done) {
        lost = Math.min(1, lost + dt / 1.6);
        leanSpine(u, LIMP, dt === 0 ? 1 : Math.min(1, dt * 3.2));
        u.uWilt.value = still.uWilt.value = dt === 0 ? 1 : lost;
      } else {
        // It feels for a better grip now and then
        const g = Math.sin(u.uTime.value * 0.7);
        u.uSpine.value[2].set(0.25 * g, 6.6 + 0.2 * Math.sin(u.uTime.value * 1.3), -0.4);
      }
    },
    dispose: () => letGo(root),
  };
};

// ------------------------------------------------------------------ harp

const STRINGS = 9;

function frame(): Flesh {
  const f = new Flesh();
  // Two ribs of a queen, leaning together
  const rib = (side: 1 | -1, tall: number, out: number): void => {
    f.tube([[side * 0.6, -1, 0], [side * out, 2.4, 0.2], [side * out * 0.96, tall * 0.55, -0.2], [side * out * 0.5, tall * 0.86, -0.7], [side * -0.5, tall, -1.4]], (t, a) => (0.44 - 0.33 * t) * (1 + 0.12 * Math.sin(t * 50) * Math.cos(a * TAU) + 0.1 * noise(t * 20, a * 4)), {
      sides: 14,
      segs: 60,
      flat: 0.7,
      uv: [3, 12],
      tint: (_u, t) => 0.65 + 0.6 * t,
    });
  };
  rib(1, 10.4, 3.1);
  rib(-1, 9, 2.7);
  // Lashed together with sinew, and a foot of stones
  for (let i = 0; i < 6; i++) {
    const y = 8.3 + i * 0.16;
    f.tube([[-1.4 + i * 0.1, y, -0.9], [-0.2, y + 0.24, -0.5], [1.1 - i * 0.05, y - 0.05, -0.85], [0.1, y - 0.1, -1.35], [-1.4 + i * 0.1, y, -0.9]], () => 0.05, { sides: 5, segs: 16, tint: 0.4 as never });
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const r = 0.5 + 0.35 * noise(i, 5);
    f.blob([Math.cos(a) * 2.2, r * 0.35 - 0.1, Math.sin(a) * 1.2], [r, r * 0.7, r * 0.9], { sides: 9, rings: 6, lump: (x, y, z) => 0.8 + 0.4 * noise(x * 2 + i, y * 2, z * 2), tint: () => 0.35 + 0.3 * noise(i, 9) });
  }
  return f;
}

function strings(): Flesh {
  const f = new Flesh();
  for (let i = 0; i < STRINGS; i++) {
    const s = (i + 0.5) / STRINGS - 0.5;
    const top = 8.2 - Math.abs(s) * 5.4;
    f.tube([[s * 4.6, 0.5 + Math.abs(s) * 1.4, 0.1], [s * 3.6, top * 0.55, -0.2], [s * 2.4, top, -0.7]], (t) => 0.022 + 0.05 * Math.sin(t * Math.PI), {
      sides: 6,
      segs: 24,
      // Each has a note of its own, and swings at it
      hinge: { at: [s * 3.4, 0.5, 0], axis: [0, 1, 0], swing: 0.05 },
      glow: (_u, t) => 0.6 + 0.6 * Math.sin(t * Math.PI),
      phase: () => i * 0.31,
      quick: 3 + i * 0.6,
      tint: () => 0.8,
    });
  }
  return f;
}

/** A harp of the hunters: two ribs of a queen and nine strings, taller than a house and long out of tune */
const harp: MarkMaker = (tex) => {
  const root = new THREE.Group();
  const u = fleshUniforms(0x7af0de);
  const bone = fleshMesh(sharedFlesh(tex, 'harp-frame', frame), { tex: tex.juggernautCarapace, color: 0xf4e6cc, rough: 0.6, coat: 0.2, bump: 1.2, bright: 3.4 }, fleshUniforms(0x7af0de), 12);
  const gut = fleshMesh(sharedFlesh(tex, 'harp-strings', strings), { tex: tex.paleBioFlesh, color: 0xbfe8dc, rough: 0.3, coat: 0.6, bump: 0.4 }, u, 12);
  bone.userData.shared = gut.userData.shared = true;
  const lampAt = new THREE.Group();
  const lamp = new THREE.PointLight(0x7af0de, 0, 20, 1.6);
  lampAt.position.set(0, 3.6, 0.8);
  lampAt.add(lamp);
  root.add(bone, gut, lampAt);
  let ring = 0;
  return {
    root,
    strum() {
      ring = 1;
    },
    update(dt, p) {
      ring = Math.max(0, ring - dt * 0.7);
      u.uTime.value += dt;
      const lit = p.done ? 1 : p.progress * 0.8;
      u.uGlowLevel.value = 0.12 + 1.5 * lit + 3 * ring + (p.busy ? 0.4 + 0.3 * Math.sin(p.t * 9) : 0);
      u.uBreath.value = 0.1 + 1.4 * (p.busy ? 1 - p.progress * 0.6 : 0) + 2 * ring;
      lamp.intensity = 3 + 40 * lit + 90 * ring;
    },
    dispose: () => letGo(root),
  };
};

// ------------------------------------------------------------------ loudspeaker

/** One of the ship's lullaby speakers on three legs. Folded until somebody sets it up. */
const speaker: MarkMaker = () => {
  const root = new THREE.Group();
  const horn = new THREE.Group();
  const legs = [0, 1, 2].map((i) => {
    const g = new THREE.Group();
    g.position.y = 1.1;
    g.rotation.y = (i / 3) * TAU;
    root.add(g);
    return g;
  });
  horn.position.y = 1.2;
  root.add(horn);
  const light = glowMaterial('#ffb45a', 0);
  const s = new Tailor(root);
  for (const g of legs)
    s.hard(g, (k) => {
      const { frame, steel, rubber } = k.mats;
      k.turn([[0, 0.03], [0.7, 0.026], [0.72, 0.02], [1.3, 0.018]], frame, { rx: Math.PI / 2, seg: 10 });
      k.turn([[0.66, 0.034], [0.74, 0.034]], steel, { rx: Math.PI / 2, seg: 12 });
      k.ball(0.04, rubber, { y: -1.3 });
    });
  s.hard(horn, (k) => {
    const { shell, brass, frame, steel, copper, bore } = k.mats;
    k.block(0.44, 0.34, 0.4, shell, { y: 0.1, cut: 0.05 });
    k.block(0.3, 0.05, 0.02, light as never, { y: 0.14, z: -0.21, cut: 0.005 });
    k.turn([[0, 0.06], [0.16, 0.09], [0.4, 0.2], [0.58, 0.36], [0.64, 0.46], [0.65, 0.47], [0.62, 0.44], [0.5, 0.26], [0.2, 0.08]], copper, { y: 0.32, z: 0.1, rx: -0.12, seg: 32 });
    k.turn([[0.2, 0.01], [0.21, 0.085]], bore, { y: 0.32, z: 0.1, rx: -0.12, seg: 20 });
    k.ring(0.465, 0.014, brass, { y: 0.4, z: 0.745, rx: -0.12, seg: 34 });
    k.ball(0.07, steel, { y: -0.1 });
    k.hose([[0.2, 0.02, -0.2], [0.34, -0.3, -0.24], [0.2, -0.8, -0.1], [0.42, -1.18, 0.1]], 0.014, frame);
  });
  s.finish();
  let up = 0;
  return {
    root,
    update(dt, p) {
      const want = p.progress > 0 || p.done ? 1 : 0;
      up = dt === 0 ? want : up + (want - up) * Math.min(1, dt * 4);
      for (const g of legs) g.rotation.x = -0.42 * up - 0.03;
      const h = 1.3 * Math.cos(0.42 * up);
      for (const g of legs) g.position.y = h;
      horn.position.y = h + 0.1;
      horn.rotation.x = 1.2 * (1 - up);
      light.emissiveIntensity = p.done ? 2.4 + Math.sin(p.t * 5) : p.busy ? 1.5 + 1.5 * Math.sin(p.t * 20) : 0.2;
      const sing = p.done ? 1 + 0.03 * Math.sin(p.t * 5) : 1;
      horn.scale.setScalar(sing);
    },
    dispose: () => letGo(root),
  };
};

export const MARKS: Record<'hook' | 'harp' | 'speaker', MarkMaker> = { hook, harp, speaker };
