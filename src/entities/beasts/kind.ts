import * as THREE from 'three';
import type { AlienSpeciesId } from '../../types';
import type { Beast } from './beast';
import type { Complexion } from './hide';
import { Pelt } from './pelt';

/** The bones of a species at rest, all in the space of its body: the floor is y = 0 and it looks along +z */
export class Frame {
  readonly names: string[] = ['body'];
  readonly parents: number[] = [-1];
  readonly at: THREE.Vector3[] = [new THREE.Vector3()];

  add(name: string, parent: string, x: number, y: number, z: number): number {
    const p = this.names.indexOf(parent);
    if (p < 0) throw new Error(`No bone called ${parent}`);
    this.names.push(name);
    this.parents.push(p);
    this.at.push(new THREE.Vector3(x, y, z));
    return this.names.length - 1;
  }
  n(name: string): number {
    const i = this.names.indexOf(name);
    if (i < 0) throw new Error(`No bone called ${name}`);
    return i;
  }
}

/** A leg that steps: hip, knee and, if it has one, an ankle. The first two also fall limp when it dies. */
export interface LegPlan {
  /** A tentacle that it walks on has no joints: this names its chain, and `ankle` is not used */
  chain?: string;
  upper: number;
  lower: number;
  /** The last joint keeps its angle to the floor while the foot stands */
  foot?: number;
  /** Where the lower part ends, and where the sole is, at rest */
  ankle: THREE.Vector3;
  toe: THREE.Vector3;
  /** When it lifts, as a part of one cycle */
  phase: number;
  side: number;
  radius: number;
  /** An arm that it also walks on */
  arm?: boolean;
}

/** An arm that only its species moves: still falls limp when it dies */
export interface ArmPlan {
  upper: number;
  lower: number;
  tip: THREE.Vector3;
  side: number;
  radius: number;
}

/** Something that trails, whips or hangs: one bone after the other, all of them children of the body */
export interface ChainPlan {
  name: string;
  bones: number[];
  tip: THREE.Vector3;
  /** The bone it grows from */
  root: number;
  /** How strongly it wants its own shape, at the root and at the tip, per second */
  stiff: [number, number];
  /** How much of its swing is left after a second */
  swing: number;
  /** How much of the way it simply goes along with the body, 0 to 1 */
  carry: number;
  /** Part of gravity that it feels while alive */
  heavy: number;
  /** Half as thick as it is: it lies on the floor with that */
  radius: [number, number];
}

export interface Gait {
  /** Metres that the body travels over one foot, slow and fast */
  stride: [number, number];
  /** Metres a second at which the stride is at its longest */
  top: number;
  /** Part of a cycle that a foot stands */
  duty: number;
  lift: number;
  /** Seconds a step takes at least and at most */
  step: [number, number];
  /** How far a foot may be off before it steps by itself */
  slack: number;
  /** How far the feet come in under the body at full speed */
  tuck: number;
  /** Lays a little chance into where a foot goes down */
  loose: number;
  /** How far the body leans over the feet that carry it, and dips where one is missing */
  follow: number;
  dip: number;
  /** When in its swing a foot is highest: under 1 is early, over 1 late */
  snap: number;
}

/** A piece with a material of its own, for a body that was not grown from a pelt */
export interface Garment {
  geo: { near: THREE.BufferGeometry; far: THREE.BufferGeometry };
  /** Every alien gets a copy of it */
  mat: THREE.Material;
  cast: boolean;
  /** For its shadow, if it has holes */
  depth?: THREE.Material;
  name?: string;
  /** It shines this strongly, and answers when the alien is hit */
  glows?: number;
  /** Takes on heat, cold and the colours of a strain */
  status?: boolean;
  /** Hair that trails: has an attribute `sway` */
  fur?: boolean;
}

export interface Kind {
  species: AlienSpeciesId;
  frame: Frame;
  /** Either a skin, and what goes with it, or `wear` */
  skin?: { near: THREE.BufferGeometry; far: THREE.BufferGeometry };
  coat?: { near: THREE.BufferGeometry; far: THREE.BufferGeometry };
  /** Skin that one can look through, over what it holds */
  veil?: { near: THREE.BufferGeometry; far: THREE.BufferGeometry };
  wear?: Garment[];
  complexion: Complexion;
  /** What glows, and how strongly when nothing is the matter */
  glow: number;
  shine: number;
  coatRough: number;
  legs: LegPlan[];
  arms: ArmPlan[];
  chains: ChainPlan[];
  gait?: Gait;
  head?: number;
  headTip?: THREE.Vector3;
  /** The height of the body over the deck, for what flies */
  baseY: number;
  /** What it tips and turns about */
  pivot: THREE.Vector3;
  /** How far it can get down, in metres */
  crouch: number;
  /** How quickly the body answers, per second, and how much it overshoots (1 is not at all) */
  answer: [number, number];
  /** Breaths a minute at rest */
  breath: number;
  /** Metres from the eye from which the coarse version will do */
  farFrom: number;
  /** Bones that keep their place when it dies, because limbs that hang on the body belong to them */
  trunk?: number[];
  spheres: Array<{ center: THREE.Vector3; radius: number }>;
  support: THREE.Vector3[];
  move: (b: Beast, dt: number) => void;
  step?: (b: Beast, leg: number, hard: number) => void;
  /** Once, when one of it is made */
  fit?: (b: Beast) => void;
  /** While it dies: `left` goes from 1 to 0 */
  faint?: (b: Beast, dt: number, left: number) => void;
}

/** Points that the body can come to rest on: the outermost of everything but limbs and tails */
export function supportPoints(skin: Pelt, core: (bone: number) => boolean): THREE.Vector3[] {
  const dirs: THREE.Vector3[] = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) dirs.push(new THREE.Vector3(x, y, z).normalize());
  const best = dirs.map(() => -Infinity);
  const pts = dirs.map(() => new THREE.Vector3());
  const v = new THREE.Vector3();
  for (let i = 0; i < skin.count; i += 3) {
    let w = 0;
    for (let c = 0; c < 4; c++) if (core(skin.boneI[i * 4 + c])) w += skin.boneW[i * 4 + c];
    if (w < 0.6) continue;
    v.fromArray(skin.pos, i * 3);
    for (let d = 0; d < dirs.length; d++) {
      const s = v.dot(dirs[d]);
      if (s > best[d]) {
        best[d] = s;
        pts[d].copy(v);
      }
    }
  }
  const out: THREE.Vector3[] = [];
  for (let d = 0; d < dirs.length; d++) if (best[d] > -Infinity && !out.some((q) => q.distanceToSquared(pts[d]) < 0.0064)) out.push(pts[d]);
  return out;
}
