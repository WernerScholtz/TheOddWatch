import * as THREE from 'three';
import { type Crumb, createCrumb } from '../entities/hive/crumb';
import { createPlayerRig, type PlayerVisualRig } from '../entities/player';
import type { CupboardView } from '../game/cinematics';
import { mop, setMopDown } from '../game/characters/caretaker';
import { giveShadowMap } from '../graphics/sectorLight';
import type { TextureLibrary } from '../graphics/textures';
import { cageLamp, crate, stool } from './props/basics';
import { broom, bucket, dustpan, featherDuster, floorCloth, label, patchNote, polishTin, retiredMops, sponge, sprayBottle, wetFloorSign } from './props/patch';
import { lostButtonsBox, lostSocksBox } from './props/patchNook';
import { M } from './stage/matter';
import { type Model, type Pose, type V3, clearShelves, prop } from './stage/model';
import { raiseProps } from './stage/stage';
import { atOnce } from './steps';

/**
 * Patch's broom cupboard and the bit of corridor before it, for the film in which Crumb is found. A scene of its own
 * like the ship from outside: it is on no map, costs nothing until a film cuts to it, and is raised with the map after
 * which it is needed. Metres; the door is at z = 0, the cupboard behind it (z < 0), the corridor before it.
 */

const W = 2.1;
const DEEP = 1.95;
const HIGH = 2.36;
/** The doorway, and the hinge on its left */
const GAP = 1.1;
const LINTEL = 2.06;
/** Where the bucket stands, and how large it is against the one with legs in chapter two */
const TUB: V3 = [-0.18, 0, -1.02];
const SMALL = 0.66;
const RIM = 0.6;

const WALL = M.paint(0x6d7468, { wear: 0.35, rough: 0.6 });
const LOWER = M.paint(0x3f4a48, { wear: 0.5, rough: 0.5 });
const STEEL = M.steel(0x7f8688, { wear: 0.5 });
const PLANK = M.wood(0x7c5838, { wear: 0.55 });

/** A steel hoop, lying or facing the corridor */
const ring = (m: Model, r: number, thick: number, [x, y, z]: V3, lying: boolean): void => {
  const at = (i: number): V3 => {
    const [a, b] = [Math.cos((i / 28) * Math.PI * 2) * r, Math.sin((i / 28) * Math.PI * 2) * r];
    return lying ? [x + a, y, z + b] : [x + a, y + b, z];
  };
  m.tube(Array.from({ length: 28 }, (_, i) => at(i)), thick, STEEL, { closed: true, sides: 8 });
};

/** Walls, floor and ceiling of both. The ceiling and the far wall throw no shadow, they are raised apart */
const shell = prop((m) => {
  const deck = M.stone(0x5c6460, { wear: 0.5, rough: 0.5 });
  m.box(W + 0.3, 0.1, DEEP + 0.2, deck, { at: [0, -0.1, -DEEP / 2], bevel: 0 });
  m.box(9, 0.1, 5, deck, { at: [0, -0.1, 2.5], bevel: 0 });
  // The threshold, worn bright in the middle
  m.box(GAP, 0.012, 0.16, STEEL, { at: [0, 0, 0], bevel: 0.004 });
  // Inside: planks up to the shoulder, paint above
  for (const s of [-1, 1]) m.box(0.1, HIGH, DEEP, WALL, { at: [s * (W / 2 + 0.05), 0, -DEEP / 2], bevel: 0 });
  m.box(W + 0.2, HIGH, 0.1, WALL, { at: [0, 0, -DEEP - 0.05], bevel: 0 });
  for (let i = 0; i < 9; i++) m.box(W / 9 - 0.012, 0.98, 0.02, PLANK, { at: [-W / 2 + (i + 0.5) * (W / 9), 0, -DEEP + 0.01], bevel: 0.004 });
  // The wall it is in, seen from the corridor
  for (const s of [-1, 1]) {
    const w = 4.5 - GAP / 2;
    const x = s * (GAP / 2 + w / 2);
    m.box(w, 1.12, 0.14, LOWER, { at: [x, 0, 0], bevel: 0 });
    m.box(w, 0.05, 0.17, STEEL, { at: [x, 1.12, 0], bevel: 0.01 });
    m.box(w, 1.9, 0.14, WALL, { at: [x, 1.17, 0], bevel: 0 });
    m.box(w, 0.09, 0.19, M.rubber(0x23282a), { at: [x, 0, 0], bevel: 0.01 });
  }
  m.box(GAP, 3.07 - LINTEL, 0.14, WALL, { at: [0, LINTEL, 0], bevel: 0 });
  // Its frame
  for (const s of [-1, 1]) m.box(0.09, LINTEL + 0.07, 0.24, STEEL, { at: [s * (GAP / 2 + 0.03), 0, 0], bevel: 0.012 });
  m.box(GAP + 0.15, 0.09, 0.24, STEEL, { at: [0, LINTEL, 0], bevel: 0.012 });
  // Pipes along the corridor, and what holds them
  for (const [y, r, c] of [[2.62, 0.06, 0x8a5a3a], [2.8, 0.045, 0x5d6a6c], [2.46, 0.03, 0x9a8f74]]) m.tube([[-4.5, y, 0.16], [4.5, y, 0.16]], r, M.paint(c, { wear: 0.6 }), { sides: 14 });
  for (const x of [-2.6, -1, 0.9, 2.5]) m.box(0.05, 0.5, 0.17, STEEL, { at: [x, 2.4, 0.12], bevel: 0.01 });
});

const shade = prop((m) => {
  m.box(W + 0.3, 0.1, DEEP + 0.2, WALL, { at: [0, HIGH, -DEEP / 2 - 0.12], bevel: 0 });
  m.box(9, 0.1, 5, M.paint(0x3c4442), { at: [0, 3.07, 2.5], bevel: 0 });
  m.box(9, 1.12, 0.1, LOWER, { at: [0, 0, 4.7], bevel: 0 });
  m.box(9, 0.05, 0.16, STEEL, { at: [0, 1.12, 4.7], bevel: 0.01 });
  m.box(9, 1.9, 0.1, WALL, { at: [0, 1.17, 4.7], bevel: 0 });
  // A round window with nobody in it
  for (const x of [-1.7, 1.6]) {
    ring(m, 0.34, 0.05, [x, 1.86, 4.63], false);
    m.cyl(0.32, 0.01, M.glow(0x9cc4d8, 0.35), { at: [x, 1.86, 4.64], rot: [-90, 0, 0], sides: 30 });
  }
});

/** Hinge at x = 0, the leaf runs to +X, its outside faces +Z */
const door = prop((m) => {
  const paint = M.paint(0xb98a2a, { wear: 0.6, rough: 0.42 });
  const w = GAP - 0.02;
  m.box(w, LINTEL - 0.03, 0.05, paint, { at: [w / 2, 0.015, 0], bevel: 0.012 });
  for (const y of [0.32, 1.22]) m.box(w - 0.24, 0.62, 0.066, M.paint(0xa87c24, { wear: 0.7, rough: 0.45 }), { at: [w / 2, y, 0], bevel: 0.02 });
  for (const s of [-1, 1]) {
    m.tube([[w - 0.1, 0.94, s * 0.03], [w - 0.1, 0.94, s * 0.085], [w - 0.24, 0.94, s * 0.085]], 0.011, STEEL, { corner: 0.02, sides: 8 });
    m.box(0.07, 0.2, 0.012, STEEL, { at: [w - 0.1, 0.86, s * 0.031], bevel: 0.004 });
  }
  for (const y of [0.25, 1.05, 1.82]) m.cyl(0.018, 0.12, STEEL, { at: [0, y, 0.03] });
  m.add(label('BROOMS', 0.46, 0), { at: [w / 2, 1.62, 0.036], rot: [0, 0, -1.5] });
  m.add(label('PLEASE KNOCK. THEY ARE RESTING.', 0.34, 1), { at: [w / 2 + 0.05, 1.32, 0.036], rot: [0, 0, 2] });
});

/** The bucket before anybody welded legs to it: the same pressed steel, the same dent */
const tub = prop((m) => {
  const yellow = M.paint(0xc8961e, { wear: 0.7, rough: 0.36 });
  m.lathe([[0, 0.07], [0.29, 0.07], [0.335, 0.1], [0.338, 0.33], [0.39, 0.54], [0.415, 0.57], [0.41, 0.6], [0.385, 0.6], [0.32, 0.34], [0.27, 0.11], [0, 0.11]], yellow, { sides: 40 });
  ring(m, 0.4, 0.016, [0, 0.595, 0], true);
  for (const a of [0.78, 2.36, 3.93, 5.5]) {
    m.box(0.05, 0.05, 0.05, STEEL, { at: [Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24] });
    m.ball(0.036, M.rubber(0x26282a), { at: [Math.cos(a) * 0.26, 0.036, Math.sin(a) * 0.26] });
  }
  m.box(0.36, 0.05, 0.13, M.paint(0x5d666a, { wear: 0.6 }), { at: [0, 0.57, -0.38], bevel: 0.012 });
  for (const s of [-1, 1]) m.cyl(0.032, 0.26, M.rubber(0x26282a), { at: [-0.13, 0.65, -0.38 + s * 0.036], rot: [0, 0, -90], sides: 14 });
  m.tube([[-0.4, 0.55, 0.02], [-0.43, 0.42, 0.2], [0, 0.3, 0.46], [0.43, 0.42, 0.2], [0.4, 0.55, 0.02]], 0.009, STEEL, { sides: 6 });
  m.print(patchNote('BUCKET 9\nPLEASE KNOCK', 144, 96, 1), 0.24, 0.16, { at: [0.2, 0.45, 0.327], rot: [12, 30, 0] });
});

const shelves = prop((m) => {
  for (const y of [1.12, 1.52, 1.9]) {
    m.box(0.3, 0.03, 1.5, PLANK, { at: [0, y, 0], bevel: 0.006 });
    for (const z of [-0.6, 0.6]) m.tube([[-0.14, y - 0.2, z], [-0.14, y - 0.01, z], [0.12, y - 0.01, z], [-0.14, y - 0.2, z]], 0.008, STEEL, { corner: 0.01, sides: 5 });
  }
  const on = (what: Model, y: number, z: number, yaw = 90, x = 0): void => void m.add(what, { at: [x, y + 0.03, z], rot: [0, yaw, 0] });
  [0, 1, 2, 0, 1].forEach((k, i) => on(polishTin(k), 1.52, -0.62 + i * 0.13, 70 + i * 11, 0.02));
  on(polishTin(2, true), 1.12, 0.55, 100);
  [0, 1, 2, 0].forEach((k, i) => on(sprayBottle(k), 1.12, -0.55 + i * 0.16, 80 + i * 14));
  [0, 1, 2].forEach((i) => on(sponge([0xa88a2e, 0x7a8a4e, 0x9a5a4a][i]), 1.52, 0.22 + i * 0.17, 84 + i * 9));
  on(floorCloth(0x7c8a90), 1.12, 0.26, 90);
  on(floorCloth(0x9a8a6a), 1.9, 0.3, 80);
  on(crate(0.34, 0.24, 0.26, 0x6a5a3c, 1), 1.9, -0.36, 92);
});

const place = (at: V3, yaw = 0, rest: Partial<Pose> = {}): THREE.Matrix4 => {
  const [rx, , rz] = rest.rot ?? [0, 0, 0];
  const k = Math.PI / 180;
  const s = (rest.scale as number | undefined) ?? 1;
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * k, yaw * k, rz * k, 'YXZ')), new THREE.Vector3(s, s, s));
};

const flat = { heightAt: () => 0, treadHeightAt: () => 0, treadNormalAt: (): V3 => [0, 1, 0] };

export class CupboardSet {
  public readonly scene = new THREE.Scene();
  /** The light in the corridor. It throws the shadows */
  public readonly sun = new THREE.DirectionalLight(0xffe2b8, 1.75);
  /** What the film does with it */
  public readonly view: CupboardView;
  /** Ears for what is heard in here */
  public readonly heard = new THREE.Vector3(TUB[0], 0.55, TUB[2]);
  private readonly trash: Array<{ dispose(): void }> = [];
  private readonly leaf: THREE.Group;
  private readonly tub: THREE.Group;
  private readonly crumb: Crumb;
  private readonly rig: PlayerVisualRig;
  private readonly tool = mop();
  /** Comes on with the door, like the one in a fridge */
  private readonly bulb = new THREE.PointLight(0xffb566, 0, 6, 1.6);
  private readonly shine = new THREE.PointLight(0x58ffd2, 0, 2.2, 2);
  private readonly stand = { x: 0.5, z: 1.75, yaw: Math.PI };
  private opened = 0;
  private want = { shy: 1, sing: 0 };
  private jolt = 9;
  private last = -1;

  constructor(tex: TextureLibrary, env: THREE.Texture | null, sounds: { sneeze(): void; hum(): void }) {
    const { scene, sun } = this;
    scene.background = new THREE.Color(0x05070a);
    scene.environment = env;
    scene.environmentIntensity = 0.22;
    scene.add(new THREE.HemisphereLight(0x9fb4c4, 0x5a4a38, 1.1));
    // Slants in through the doorway, past whoever stands on the right of it
    sun.position.set(-0.95, 3.55, 4.4);
    sun.target.position.set(-0.1, 0.35, -0.9);
    sun.castShadow = true;
    sun.shadow.normalBias = 0.015;
    sun.shadow.bias = -0.0006;
    const lens = sun.shadow.camera;
    lens.left = lens.bottom = -3.4;
    lens.right = lens.top = 3.4;
    lens.near = 0.2;
    lens.far = 10;
    giveShadowMap(sun, 2048);
    this.bulb.position.set(0.42, 2.02, -1.15);
    this.shine.position.set(TUB[0], 0.72, TUB[2] + 0.28);
    scene.add(sun, sun.target, this.bulb, this.shine);

    const keep = <T extends { dispose(): void }>(x: T): void => void this.trash.push(x);
    const still: Array<[Model, THREE.Matrix4]> = [
      [shell(), place([0, 0, 0])],
      [retiredMops(5), place([0.12, 0.42, -DEEP + 0.03])],
      [shelves(), place([-W / 2 + 0.17, 0, -0.98])],
      [broom(1), place([W / 2 - 0.16, 0, -1.62], 20, { rot: [0, 0, -5] })],
      [broom(0), place([W / 2 - 0.13, 0, -1.2], 82, { rot: [-4, 0, 0] })],
      [featherDuster(), place([W / 2 - 0.1, 0.9, -0.7], -90, { rot: [0, 0, 172] })],
      [dustpan(), place([W / 2 - 0.06, 0.62, -0.42], -90, { rot: [-82, 0, 0] })],
      [lostSocksBox(), place([0.62, 0, -1.42], -28)],
      [lostButtonsBox(), place([0.72, 0, -0.62], -62, { scale: 0.9 })],
      [label('LOST PROPERTY. BACK TO ITS OWNER. ALWAYS.', 0.44, 0), place([W / 2 - 0.005, 1.5, -1.0], -90)],
      [cageLamp(0xffb566, 1.2), place([0.42, HIGH - 0.02, -1.15], 0, { rot: [90, 0, 0] })],
      [bucket(1), place([0.98, 0, 0.36], 40)],
      [stool(0x8a4a3a), place([1.62, 0, 0.42], 15)],
      [wetFloorSign(12), place([-1.32, 0, 0.62], 24)],
      [crate(0.7, 0.6, 0.55, 0x5d6a4c, 2), place([-2.4, 0, 0.5], 4)],
      [crate(0.8, 0.7, 0.6, 0x7a5c34, 3), place([2.7, 0, 4.2], 184)],
    ];
    // What is over their heads would keep the light of the corridor out
    const above: Array<[Model, THREE.Matrix4]> = [
      [shade(), place([0, 0, 0])],
      [label('THIS IS A WALL', 0.36, 0), place([0.35, 1.52, 4.64], 180)],
    ];
    const [room, over, leaf, pail] = atOnce(raiseProps([still, above, [[door(), place([0, 0, 0])]], [[tub(), place([0, 0, 0])], [floorCloth(0x8a5a4a), place([0.33, 0.6, 0.12], 80, { rot: [0, 0, -34], scale: 0.7 })]]], tex.noise, 0.35, { geo: keep, mat: keep, tex: keep }));
    clearShelves();
    over.traverse((o) => void (o.castShadow = false));
    this.leaf = leaf;
    leaf.position.set(-GAP / 2 + 0.01, 0, 0.03);
    this.tub = pail;
    pail.position.set(...TUB);
    pail.scale.setScalar(SMALL);
    this.crumb = createCrumb(tex);
    this.crumb.root.position.set(0, RIM + 0.07, 0.13);
    this.crumb.root.scale.setScalar(1.3);
    pail.add(this.crumb.root);
    scene.add(room, over, leaf, pail);

    this.rig = createPlayerRig(() => flat);
    this.rig.carry?.(this.tool);
    this.rig.muzzleLight.removeFromParent();
    scene.add(this.rig.root);

    this.view = {
      door: (k) => void (this.opened = k),
      sneeze: () => {
        this.jolt = 0;
        sounds.sneeze();
      },
      shy: (k) => void (this.want.shy = k),
      sing: (k) => void (this.want.sing = k),
      patch: (x, z, yaw, mood) => {
        Object.assign(this.stand, { x, z, yaw });
        this.rig.setMood?.(mood);
        if (mood === 'happy') this.rig.triggerHappyBounce?.();
      },
      hum: sounds.hum,
      at: (x, y, z) => new THREE.Vector3(x, y, z),
    };
    this.update(0);
  }

  private readonly eyes = new THREE.Vector3();

  public update(t: number): void {
    const dt = this.last < 0 ? 0.016 : THREE.MathUtils.clamp(t - this.last, 0.0001, 0.05);
    this.last = t;
    this.jolt += dt;
    const shake = Math.exp(-this.jolt * 9) * Math.sin(this.jolt * 58);
    // It opens towards the corridor
    this.leaf.rotation.y = -this.opened * 1.95 - Math.abs(shake) * 0.05 * (1 - this.opened);
    this.leaf.position.y = Math.abs(shake) * 0.006;
    this.tub.rotation.set(shake * 0.05, 0.12, shake * 0.03);
    const lit = THREE.MathUtils.smoothstep(this.opened, 0.1, 0.35);
    this.bulb.intensity = 5.2 * lit * (lit < 1 && Math.sin(t * 71) > 0.4 ? 0.3 : 1);

    const { rig, stand, tool, crumb } = this;
    const { root } = rig;
    root.position.set(stand.x, 0, stand.z);
    root.rotation.y = stand.yaw;
    const close = stand.z < 1.2;
    rig.updateAnim(t, dt, 0, false, close ? -0.34 : -0.08, true, 0);
    tool.rotation.set(-0.24, 0, 0.1);
    setMopDown(tool, 0);

    // He looks up at whoever has opened his door
    crumb.root.updateWorldMatrix(true, false);
    const look = close ? crumb.root.worldToLocal(this.eyes.set(stand.x, 1.25, stand.z)) : null;
    crumb.update({ t, dt, fear: this.want.shy, look, sing: this.want.sing, walk: 0 });
    this.shine.intensity = lit * (0.25 + 0.5 * this.want.sing);
  }

  public dispose(): void {
    for (const x of this.trash) x.dispose();
    this.sun.shadow.map?.dispose();
  }
}
