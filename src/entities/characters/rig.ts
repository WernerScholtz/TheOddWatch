import * as THREE from 'three';
import type { PatchMood } from '../../types';
import { getGooPalette, type GooEffectKind } from '../../graphics/gooVisuals';
import type { BodyAct, PlayerVisualRig } from '../player';
import type { Gunner } from './gunner';
import type { WalkPose, Walker } from './walker';

export interface RigFrame {
  t: number;
  dt: number;
  mood: PatchMood;
  pose: WalkPose;
  aim: number;
  dashing: boolean;
  grounded: boolean;
  velY: number;
  happy: number;
  /** A move that runs once: `k` from 0 to 1, and null when none does */
  act: { name: BodyAct | null; k: number; len: number };
}

export interface RigExtras {
  /** Lamps that burn brighter in a fight */
  lights?: Array<{ mat: THREE.MeshStandardMaterial; idle: number; combat: number }>;
  /** Before the arms are solved */
  before?: (f: RigFrame) => void;
  /** After everything stands */
  after?: (f: RigFrame) => void;
  airJump?: () => void;
  hook?: () => THREE.Vector3;
  /** Top of what they wear on their head, seen from the head */
  crown: [number, number, number];
}

/** Joins legs and upper body into what the engine calls a player */
export function assembleRig(walker: Walker, top: Gunner, extra: RigExtras): PlayerVisualRig {
  const { root } = walker;
  let mood: PatchMood = 'idle';
  let happy = 0;
  let goo = 0;
  let glow = 1;
  const act = { name: null as BodyAct | null, k: 0, len: 1 };

  /** What a splash of bile soaks: every cloth and plate, with the colour it has when clean */
  const soaked: Array<{ mat: THREE.MeshStandardMaterial; color: THREE.Color; rough: number }> = [];
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0) return;
    soaked.push({ mat, color: mat.color.clone(), rough: mat.roughness });
  });
  const wet = new THREE.Color();

  const rig: PlayerVisualRig = {
    root,
    muzzleWorldPos: () => top.muzzle(),
    muzzleLight: top.muzzleLight,
    setWeapon: (id) => top.setWeapon(id),
    putAway: () => top.putAway(),
    triggerRecoil: () => top.kick(),
    setMood: (m) => {
      mood = m;
    },
    triggerHappyBounce: () => {
      happy = 1.4;
    },
    triggerDoubleJump: () => {
      walker.leapAgain();
      extra.airJump?.();
    },
    setGooState: (intensity: number, kind: GooEffectKind, _t: number, dt: number) => {
      const goal = THREE.MathUtils.clamp(intensity, 0, 1);
      if (goal < 0.01 && goo < 0.01) return;
      goo += (goal - goo) * Math.min(1, dt * (goal > goo ? 12 : 4.2));
      wet.set(getGooPalette(kind).body);
      for (const s of soaked) {
        s.mat.color.copy(s.color).lerp(wet, goo * 0.62);
        s.mat.roughness = THREE.MathUtils.lerp(s.rough, 0.25, goo);
      }
    },
    playAct: (name, seconds) => {
      act.name = name;
      act.k = 0;
      act.len = Math.max(0.05, seconds);
    },
    setCharge: (k) => {
      top.charge = k;
    },
    hookWorldPos: extra.hook,
    crownWorldPos: () => (top.head.updateWorldMatrix(true, false), top.head.localToWorld(new THREE.Vector3(...extra.crown))),
    updateAnim: (t, dtRaw, moving, dashing, aim = 0, grounded = true, velY = 0) => {
      const dt = Math.min(0.05, Math.max(0.001, dtRaw));
      happy = Math.max(0, happy - dt);
      const pose = walker.update({ t, dt, moving: Math.min(1, Math.max(0, moving)), dashing, grounded, velY });
      if (act.name) {
        act.k += dt / act.len;
        if (act.k >= 1) act.name = null;
      }
      const f: RigFrame = { t, dt, mood, pose, aim, dashing, grounded, velY, happy, act };
      extra.before?.(f);
      top.update({ t, dt, aim, pose, dashing, building: mood === 'build', alert: mood === 'combat' || mood === 'hit', happy });
      const hot = mood === 'combat' || mood === 'hit' ? 1 : 0;
      glow += (hot - glow) * Math.min(1, dt * 5);
      for (const l of extra.lights ?? []) l.mat.emissiveIntensity = THREE.MathUtils.lerp(l.idle, l.combat, glow);
      extra.after?.(f);
    },
    updateDown: () => walker.updateShadow(),
    onFootPlant: null,
    gait: walker.gait,
  };
  walker.onPlant = (at, left, weight) => rig.onFootPlant?.(at, left, weight);
  top.setWeapon(top.weapons.keys().next().value!);
  return rig;
}
