import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { fbm, noise, smooth } from '../../world/props/organic';
import { Flesh, type FleshLook, type FleshUniforms, type V3, fleshMesh, fleshUniforms, leanSpine, sharedFlesh, spineAlong, spineAt } from './flesh';
import { type RootedRig, asAlienRig, commonPose } from './rooted';

/**
 * What lives in the lake under Lantern hill. It came aboard as big as a tea cup, and nobody told it to stop. Patch has
 * blamed a heron for the missing carp for two hundred years, so that is its name now. It is on nobody's side.
 *
 * An arm is a body of its own, so that it can be shot at; the head is one large thing that looks over the roofs.
 */
export const HERON_ARM = { length: 34, thick: 1.85 } as const;

const TAU = Math.PI * 2;
const L = HERON_ARM.length;
const GLOW = 0x3fd8ff;
const SKIN: Omit<FleshLook, 'tex'> = { color: 0xb8d4dc, rough: 0.36, coat: 0.6, bump: 1.6, bright: 2.8 };
/** Lights in its skin: a field of soft round spots, every other row moved by half a step */
const spotsAt = (a: number, h: number, round: number, tall: number): number => {
  const row = Math.floor(h * tall);
  const x = (a / TAU) * round + (row % 2) * 0.5;
  const own = Math.abs(Math.sin(((Math.floor(x) + round) % round) * 12.9 + row * 78.2) * 43758.5) % 1;
  const d = Math.hypot(x - Math.floor(x) - 0.5, h * tall - row - 0.5);
  return own < 0.22 ? 0 : smooth(0.2 + own * 0.24, 0.04 + own * 0.14, d) * (0.5 + 0.6 * own);
};

const thick = (v: number): number => HERON_ARM.thick * Math.pow(1 - v, 0.7) + 0.1;

/** One arm, drawn along +Y: the pale side with the suckers looks towards +Z */
function arm(): Flesh {
  const f = new Flesh();
  f.surface(
    36,
    230,
    (u, v) => {
      const a = -u * TAU;
      const front = Math.max(0, Math.sin(a));
      const wart = 1 + 0.07 * (fbm(Math.cos(a) * 2.2, v * 60, Math.sin(a) * 2.2) - 0.5) * (1 - front);
      const r = thick(v) * (1 - 0.3 * front * front) * wart;
      return [Math.cos(a) * r, v * L, Math.sin(a) * r];
    },
    {
      closed: true,
      uv: [3, 22],
      tint: (u, v) => {
        const a = -u * TAU;
        const front = smooth(-0.15, 0.45, Math.sin(a));
        const spots = smooth(0.52, 0.66, noise(Math.cos(a) * 1.7 + 3, v * 34, Math.sin(a) * 1.7));
        const dark: V3 = [0.34 + 0.62 * spots, 0.62 + 0.5 * spots, 0.86 + 0.24 * spots];
        return [dark[0] + front * 0.95, dark[1] + front * 0.52, dark[2] + front * 0.22];
      },
      // Lights along both flanks, like a ship that has not switched anything off
      glow: (u, v) => {
        const a = -u * TAU;
        const r = thick(v);
        const round = Math.min(Math.abs(Math.asin(Math.sin(a)) + 0.15), 1) * r;
        const step = v * 30;
        const size = 0.2 + 0.17 * r;
        return 1.5 * smooth(size, size * 0.45, Math.hypot(round, ((step - Math.floor(step) - 0.5) * L) / 30)) * smooth(0.02, 0.2, v);
      },
      phase: (_u, v) => v * 3.2,
    }
  );
  // Suckers in two rows, as large as a table at the shoulder and as a coin at the tip
  let y = 1.6;
  let i = 0;
  while (y < L * 0.965) {
    const v = y / L;
    const r = thick(v);
    const size = r * 0.36;
    const s = i++ % 2 ? 1 : -1;
    const [cx, cy, cz] = [s * r * 0.4, y, r * 0.66];
    f.surface(
      14,
      5,
      (u, w) => {
        const a = u * TAU;
        const [k, z] = [[1.12, -0.14], [1.04, 0.1], [0.86, 0.16], [0.62, 0.08], [0.4, -0.08], [0.02, -0.12]][Math.round(w * 5)];
        return [cx + Math.cos(a) * size * k, cy + Math.sin(a) * size * k, cz + z * r];
      },
      { closed: true, tint: (_u, w) => (w < 0.5 ? [1.5, 1.08, 0.86] : [0.62, 0.24, 0.22]), glow: (_u, w) => (w > 0.75 ? 0.55 : 0), phase: () => v * 3.2 }
    );
    y += size * 1.24;
  }
  return f;
}

const DOWN: V3[] = [[0, -L - 6, 0], [0, -L * 0.75 - 6, 0], [0, -L * 0.5 - 6, 0], [0, -L * 0.25 - 6, 0], [0, -6, 0]];

/** An arm that somebody else moves: the points of its spine, in its own frame, and how quickly it gets there */
export interface HeronArmRig extends RootedRig {
  /** Slides the spine towards five other points; `sway` metres of slow swinging on top */
  reach(dt: number, to: readonly V3[], quick: number, sway: number, seed: number): void;
  /** At once, for a new start */
  hide(): void;
  /** A point of it, 0 at the shoulder and 1 at the tip, in world space */
  at(t: number, out: THREE.Vector3): THREE.Vector3;
  glow: number;
}

export function createHeronArm(tex: TextureLibrary): HeronArmRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = fleshUniforms(GLOW, L);
  const mesh = fleshMesh(sharedFlesh(tex, 'heron-arm', arm), { tex: tex.squidMantle, ...SKIN, spine: true }, u, 60);
  mesh.frustumCulled = false;
  body.add(mesh);
  const calm = DOWN.map((p): V3 => [...p]);
  leanSpine(u, DOWN, 1);
  const rig: HeronArmRig = {
    ...asAlienRig('heron', root, body),
    glow: 1,
    pose(dt, p) {
      commonPose(u, dt, p);
    },
    reach(dt, to, quick, sway, seed) {
      const k = 1 - Math.exp(-dt * quick);
      const t = u.uTime.value;
      to.forEach((p, i) => {
        calm[i][0] = p[0] + Math.sin(t * 0.9 + seed - i * 0.8) * sway * (i / 4) ** 1.4;
        calm[i][1] = p[1] + Math.sin(t * 0.7 + seed * 2 - i) * sway * 0.35 * (i / 4);
        calm[i][2] = p[2] + Math.cos(t * 0.8 + seed * 3 - i * 0.7) * sway * 0.6 * (i / 4);
      });
      // The tip follows the shoulder, never the other way round
      u.uSpine.value.forEach((p, i) => p.lerp(tmp.set(...calm[i]), Math.min(1, k * (1.5 - i * 0.12))));
      u.uGlowLevel.value += (rig.glow - u.uGlowLevel.value) * Math.min(1, dt * 5);
      mesh.visible = u.uSpine.value.some((p) => p.y > -4);
    },
    hide() {
      leanSpine(u, DOWN, 1);
      mesh.visible = false;
    },
    at(t, out) {
      return spineAt(u, t, out).applyMatrix4(root.matrixWorld);
    },
    mouth(out) {
      const dir = spineAlong(u, 1, new THREE.Vector3());
      return spineAt(u, 1, out).addScaledVector(dir, 0.4).applyMatrix4(root.matrixWorld);
    },
  };
  return rig;
}
const tmp = new THREE.Vector3();
export const HERON_DOWN: readonly V3[] = DOWN;

// ================================================================== the head

/** Where the eyes sit, either side */
const EYE: V3 = [4.1, 8.4, 4.35];
const EYE_R = 1.75;

function mantle(): Flesh {
  const f = new Flesh();
  /** Width, depth and height of the bag, from the water up */
  f.surface(
    132,
    120,
    (u, v) => {
      const a = -u * TAU;
      const h = v;
      // Shoulders, a neck with the eyes in it, and the bag above, leaning back
      const w = h < 0.42 ? 6.9 - 1.5 * Math.sin((h / 0.42) * Math.PI) : 6.9 * Math.pow(Math.max(0, 1 - ((h - 0.42) / 0.58) ** 2.3), 0.5) * (1 + 0.16 * Math.sin(((h - 0.42) / 0.58) * Math.PI));
      const lean = -6.4 * smooth(0.34, 1, h);
      const y = -5 + h * 25;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const fold = 1 + 0.035 * Math.sin(a * 13 + 3 * Math.sin(h * 9)) * smooth(0.45, 0.2, h) + 0.1 * (fbm(c * 2.4 + 5, h * 9, s * 2.4) - 0.5);
      return [c * Math.max(0.02, w) * fold, y, s * Math.max(0.02, w) * 0.88 * fold + lean];
    },
    {
      closed: true,
      uv: [5, 5],
      tint: (u, v) => {
        const a = -u * TAU;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const spots = smooth(0.46, 0.62, fbm(c * 3.4 + 9, v * 15, d * 3.4));
        const rust = smooth(0.5, 0.7, noise(c * 1.9 + 2, v * 7, d * 1.9)) * smooth(0.95, 0.6, v);
        const belly = smooth(0.34, 0.1, v) * smooth(-0.2, 0.8, d);
        return [0.4 + 0.55 * spots + rust * 0.7 + belly * 0.9, 0.66 + 0.5 * spots + rust * 0.02 + belly * 0.5, 0.86 + 0.24 * spots - rust * 0.3 + belly * 0.2];
      },
      glow: (u, v) => 1.15 * spotsAt(u * TAU, v, 14, 15) * smooth(0.5, 0.62, v) * smooth(0.99, 0.9, v) * (0.35 + 0.65 * smooth(0.35, 0.6, noise(Math.cos(u * TAU) * 2, v * 6, Math.sin(u * TAU) * 2))),
      phase: (_u, v) => v * 2.4,
    }
  );
  // Brows, and warts on them that are older than the town
  for (const e of [-1, 1]) {
    f.tube([[e * 1.1, 10.1, 5.6], [e * 3.2, 11.1, 5.7], [e * 5.4, 10.3, 4.1], [e * 6.6, 8.4, 2]], (t) => (0.66 + 0.1 * Math.sin(t * 34 + e)) * Math.sin(Math.min(1, t + 0.12) * Math.PI * 0.92) + 0.12, { sides: 18, segs: 44, tint: (_u, t) => [0.46 + 0.16 * Math.sin(t * 40), 0.74, 0.92] });
    f.tube([[e * 1.6, 6.9, 5.7], [e * 3.8, 6.1, 5.9], [e * 5.8, 6.7, 4.4]], (t) => 0.6 * Math.sin(Math.min(1, t + 0.1) * Math.PI * 0.92) + 0.1, { sides: 12, segs: 20, tint: () => [0.56, 0.8, 0.94] });
    for (let i = 0; i < 7; i++) f.blob([e * (1.6 + i * 0.7), 11.4 + 0.5 * Math.sin(i * 2.1), 5.2 - i * 0.35], 0.34 + 0.2 * noise(i, e + 4), { sides: 9, rings: 6, tint: () => [0.5, 0.56, 0.5] });
  }
  // Shells that came along for the ride
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const h = 0.5 + 0.38 * noise(i * 1.7, 8);
    const w = 6.9 * Math.pow(Math.max(0, 1 - ((h - 0.42) / 0.58) ** 2.3), 0.5) * 1.1;
    const [x, y, z] = [Math.cos(a) * w, -5 + h * 25, Math.sin(a) * w * 0.88 - 6.4 * smooth(0.34, 1, h)];
    const s = 0.3 + 0.4 * noise(i, 3);
    f.tube([[x * 0.97, y, z], [x * 1.04 + 0.1, y + s * 0.5, z * 1.02]], (t) => s * (1 - 0.6 * t), { sides: 8, segs: 4, tint: () => [1.2, 1.1, 0.9] });
  }
  return f;
}

function eyeballs(): Flesh {
  const f = new Flesh();
  for (const e of [-1, 1]) f.blob([e * EYE[0], EYE[1], EYE[2]], [EYE_R, EYE_R * 0.95, EYE_R * 0.95], { sides: 26, rings: 18, uv: [1, 1], tint: () => [0.5, 0.34, 0.2], glow: () => 0.05, phase: () => 0 });
  return f;
}

/** Iris, and a long pupil that lies down, as they have. Drawn round the origin, looking along +Z. */
function iris(): Flesh {
  const f = new Flesh();
  const R = 1.36;
  /** 1 inside the pupil: a bar with round ends that sags in the middle */
  const bar = (x: number, y: number): number => smooth(0.3, 0.2, Math.hypot(Math.max(0, Math.abs(x) - 0.72), y - 0.1 + 0.16 * Math.cos(x * 2)));
  const at = (u: number, v: number): [number, number] => [Math.cos(u * TAU) * v * R, Math.sin(u * TAU) * v * R];
  f.surface(84, 26, (u, v) => {
    const [x, y] = at(u, v);
    return [x, y, Math.sqrt(Math.max(0, (EYE_R * 1.02) ** 2 - x * x - y * y))];
  }, {
    closed: true,
    flip: true,
    tint: (u, v) => {
      const [x, y] = at(u, v);
      const k = (1 - bar(x, y)) * (0.55 + 0.45 * noise(u * 60, v * 3, 2)) * smooth(1.04, 0.86, v);
      return [1.1 * k, 0.6 * k, 0.16 * k];
    },
    glow: (u, v) => {
      const [x, y] = at(u, v);
      return (1 - bar(x, y)) * smooth(1, 0.8, v) * (0.3 + 0.5 * smooth(0.95, 0.35, v)) * (0.6 + 0.4 * noise(u * 60, v * 3, 2));
    },
    phase: () => 0,
  });
  return f;
}

function lids(): Flesh {
  const f = new Flesh();
  for (const e of [-1, 1]) for (const up of [1, -1]) {
    f.surface(20, 10, (u, v) => {
      const a = (u - 0.5) * Math.PI * 1.06;
      const b = (0.66 + v * 1.1) * up;
      const k = EYE_R * 1.09;
      return [e * EYE[0] + Math.sin(a) * Math.cos(b) * k, EYE[1] + Math.sin(b) * k, EYE[2] + Math.cos(a) * Math.cos(b) * k];
    }, { flip: up < 0, hinge: { at: [e * EYE[0], EYE[1], EYE[2]], axis: [1, 0, 0], swing: up * 0.82 }, tint: () => [0.5, 0.74, 0.88], uv: [2, 1] });
  }
  return f;
}

/** The short arms round its mouth, that hold on to the hill */
function skirt(): Flesh {
  const f = new Flesh();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.1;
    const far = 11 + 4 * noise(i * 1.9, 5);
    const at = (r: number, y: number, w: number): V3 => [Math.cos(a + w) * r, y, Math.sin(a + w) * r * 0.9];
    f.tube([at(5, 2.4, 0), at(far * 0.62, 2.2, 0.1), at(far * 0.85, 0.2, 0.3 * Math.sin(i * 2)), at(far, -2.6, 0.5 * Math.sin(i * 3))], (t) => 1.35 * Math.pow(1 - t, 0.8) + 0.1, {
      sides: 14,
      segs: 30,
      hinge: { at: at(5, 2, 0), axis: [-Math.sin(a), 0, Math.cos(a)], swing: 0.12 },
      tint: (u, t) => {
        const under = smooth(0.1, 0.8, Math.sin(-u * TAU));
        return [0.36 + under * 0.7, 0.62 + under * 0.36 + 0.08 * Math.sin(t * 60), 0.84];
      },
      glow: (u, t) => 0.9 * Math.exp(-((Math.sin(-u * TAU) / 0.2) ** 2)) * Math.pow(0.5 + 0.5 * Math.sin(t * 60), 4),
      phase: (_u, t) => t * 2 + i * 0.3,
    });
  }
  return f;
}

export interface HeronHead {
  root: THREE.Group;
  /**
   * `up` 0 under the water, 1 out of it. `look` in world space. `shut` 0 wide awake, 1 eyes squeezed shut.
   * `flash` 0..1: something bright shines on it.
   */
  update(dt: number, up: number, look: THREE.Vector3, shut: number, flash: number): void;
  /** Two things hang on it that were on the lake once; put them here */
  hooks: THREE.Group[];
  dispose(): void;
}

/** Twenty metres of it, and there is more under the water. Its middle is the origin, the water at y = 0, its face +Z. */
export function createHeronHead(tex: TextureLibrary): HeronHead {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = fleshUniforms(GLOW);
  const eye = fleshUniforms(0xffb03a);
  const lid = fleshUniforms(GLOW);
  const own: FleshUniforms[] = [u, eye, lid];
  body.add(
    fleshMesh(sharedFlesh(tex, 'heron-mantle', mantle), { tex: tex.squidMantle, ...SKIN }, u, 30),
    fleshMesh(sharedFlesh(tex, 'heron-skirt', skirt), { tex: tex.squidMantle, ...SKIN }, u, 22),
    fleshMesh(sharedFlesh(tex, 'heron-eyes', eyeballs), { tex: tex.paleBioFlesh, color: 0xffd080, rough: 0.05, coat: 1, bump: 0.2 }, eye, 14, false),
    fleshMesh(sharedFlesh(tex, 'heron-lids', lids), { tex: tex.squidMantle, ...SKIN, side: THREE.DoubleSide }, lid, 14)
  );
  const irises = [-1, 1].map((e) => {
    const g = new THREE.Group();
    g.position.set(e * EYE[0], EYE[1], EYE[2]);
    g.add(fleshMesh(sharedFlesh(tex, 'heron-iris', iris), { tex: tex.paleBioFlesh, color: 0xffffff, rough: 0.05, coat: 1, bump: 0 }, eye, 3, false));
    body.add(g);
    return g;
  });
  const hooks = [0, 1].map((i) => {
    const g = new THREE.Group();
    g.position.set(...([[1.5, 18.7, -3.6], [-3.9, 13.2, 0.5]] as V3[])[i]);
    body.add(g);
    return g;
  });
  const to = new THREE.Vector3();
  let blink = 2;
  let height = 0;
  return {
    root,
    hooks,
    update(dt, up, look, shut, flash) {
      for (const o of own) o.uTime.value += dt;
      const t = u.uTime.value;
      // Slowly: there is a great deal of it
      height += THREE.MathUtils.clamp(up - height, -dt * 0.36, dt * 0.4);
      const out = height * height * (3 - 2 * height);
      body.position.y = -27 * (1 - out) + Math.sin(t * 0.6) * 0.35;
      body.rotation.set(Math.sin(t * 0.5) * 0.02 + 0.06, Math.sin(t * 0.31) * 0.05, Math.sin(t * 0.43) * 0.025);
      root.visible = height > 0.01;
      blink -= dt;
      if (blink < -0.16) blink = 3 + Math.random() * 5;
      const want = Math.max(shut, blink < 0 ? 1 : 0);
      // The lids were drawn wide open
      lid.uOpen.value += (want - lid.uOpen.value) * Math.min(1, dt * 14);
      u.uOpen.value = 0.4 * Math.sin(t * 0.7);
      eye.uGlowLevel.value = 1.1 - 0.5 * shut;
      u.uGlowLevel.value = 1 - flash * 0.4;
      for (const o of own) o.uFlash.value.setRGB(1, 0.62, 0.3).multiplyScalar(flash * 0.035);
      for (const g of irises) {
        root.worldToLocal(to.copy(look)).sub(body.position).sub(g.position);
        g.rotation.set(THREE.MathUtils.clamp(-Math.atan2(to.y, Math.hypot(to.x, to.z)), -0.5, 0.5), THREE.MathUtils.clamp(Math.atan2(to.x, to.z), -0.75, 0.75), 0);
      }
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.material) for (const q of [m.material].flat()) q.dispose();
        (m.customDepthMaterial as THREE.Material | undefined)?.dispose();
      });
    },
  };
}
