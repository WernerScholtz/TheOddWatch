import * as THREE from 'three';
import { createSoftBeamMaterial } from '../graphics/softLight';
import { HullBuilder, along, createHullMaterial, remember, steps, superArc, track, type Surface } from './hullSurface';
import { seededRandom } from './kit';

type ArkMat = 'hull' | 'metal' | 'glow' | 'glass' | 'decal';

/** Nose tip and stern of the pressure hull, in metres along X */
const BOW = 236;
const STERN = -214;
const RINGS = [-96, -34, 28];
const RING_R = 46;

const PAINT = 0xa3a8a8;
const SLATE = 0x565d63;
const COAL = 0x272c31;
const AMBER = 0xc26f1a;

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// The hull is two smooth shells, upper and lower, with a lit gallery running between them.
const halfWidth = track([[STERN, 9], [-190, 13], [-150, 13.5], [-118, 11], [42, 11], [66, 17.5], [98, 25], [130, 27.5], [165, 26], [BOW, 25]]);
const crown = track([[STERN, 9], [-190, 12.5], [-150, 12.5], [-118, 10.5], [42, 10.5], [66, 13], [98, 17], [130, 18], [165, 16.5], [BOW, 15]]);
const keel = track([[STERN, 9], [-190, 12.5], [-150, 12.5], [-118, 10.5], [42, 10.5], [66, 14], [98, 18], [130, 17.5], [165, 14.5], [BOW, 12]]);
const square = track([[STERN, 2.1], [-150, 2.5], [42, 2.5], [90, 3], [150, 2.8], [BOW, 2.2]]);
const gallery = track([[STERN, 0.9], [-120, 1.1], [42, 1.1], [80, 1.9], [170, 1.7], [BOW, 0.5]]);
const NOSE = 138;
const noseQ = (x: number): number => THREE.MathUtils.clamp((x - NOSE) / (BOW - NOSE), 0, 1);
const width = (x: number): number => halfWidth(x) * Math.pow(1 - Math.pow(noseQ(x), 2.1), 0.72);
const rise = (x: number): number => Math.pow(1 - Math.pow(noseQ(x), 2.4), 0.62);
/** The bow droops a little, like a whale's */
const sheer = (x: number): number => -3.4 * Math.pow(noseQ(x), 2);

type Shell = 1 | -1;
const ARC = 40;
const arcCache = new Map<number, Array<[number, number]>>();

/** Quarter section from the gallery edge (f = 0) to the centreline (f = 1) */
function quarter(x: number, shell: Shell): Array<[number, number]> {
  const key = Math.round(x * 512) * 2 + (shell > 0 ? 1 : 0);
  let arc = arcCache.get(key);
  if (!arc) {
    const g = gallery(x);
    const h = ((shell > 0 ? crown(x) : keel(x)) - g) * rise(x);
    arc = superArc(width(x), h, square(x), 0, Math.PI / 2, ARC).map(([z, y]) => [z, (y + g) * shell + sheer(x)]);
    arcCache.set(key, arc);
  }
  return arc;
}

const hullSkin =
  (shell: Shell, side: number): Surface =>
  (x, f) => {
    // Plates sample the same few stations over and over, so blend between cached ones
    const x0 = Math.floor(x);
    const t = x - x0;
    const a = along(quarter(x0, shell), f);
    const b = along(quarter(Math.min(BOW, x0 + 1), shell), f);
    return V(x, a[1] + (b[1] - a[1]) * t, (a[0] + (b[0] - a[0]) * t) * side);
  };
const hullCore = (x: number): THREE.Vector3 => V(x, sheer(x), 0);

/** Skin of a wheel round the X axis; `b` runs once round its section from the outer rim, fore side first */
function wheel(x: number, radius: number, halfW: number, halfH: number, n: number): { skin: Surface; core: (a: number) => THREE.Vector3 } {
  const sec = superArc(halfH, halfW, n, 0, Math.PI * 2, 96);
  return {
    skin: (a, b) => {
      const [r, dx] = along(sec, b - Math.floor(b) || (b === 1 ? 1 : 0));
      return V(x + dx, (radius + r) * Math.cos(a), (radius + r) * Math.sin(a));
    },
    core: (a) => V(x, radius * Math.cos(a), radius * Math.sin(a)),
  };
}

const TAU = Math.PI * 2;
/** Outline of a rounded-off cylinder, [along, radius], centred on 0 */
const capsule = (len: number, r: number): Array<[number, number]> => {
  const half = len / 2 - r;
  return [
    ...steps(0, Math.PI / 2, 8).map((t): [number, number] => [-half - Math.cos(t) * r, Math.sin(t) * r]),
    ...steps(Math.PI / 2, 0, 8).map((t): [number, number] => [half + Math.cos(t) * r, Math.sin(t) * r]),
  ];
};

/** The USV Aegis-IX. The bow points to +X. */
export class ArkShip {
  public readonly group = new THREE.Group();
  private readonly trash: Array<{ dispose(): void }> = [];
  private readonly drums: THREE.Object3D[] = [];
  private readonly plumes: THREE.ShaderMaterial[] = [];
  private readonly beacons: THREE.Sprite[] = [];
  private readonly rnd = seededRandom(4);
  private readonly mats: Record<ArkMat, THREE.Material>;
  private readonly halo: THREE.Texture;

  constructor() {
    this.mats = {
      hull: this.keep(createHullMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.22 })),
      metal: this.keep(createHullMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.72 }, 0.45)),
      glow: this.keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })),
      glass: this.keep(new THREE.MeshStandardMaterial({ color: 0x9fd8d0, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false })),
      decal: this.keep(new THREE.MeshStandardMaterial({ map: this.keep(this.nameTexture()), transparent: true, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })),
    };
    this.halo = this.keep(this.glowTexture());
    const b = new HullBuilder<ArkMat>();
    this.buildHull(b);
    this.buildCitadel(b);
    this.buildAtrium(b);
    this.buildSpine(b);
    this.buildEngines(b);
    b.build(this.mats, this.group, (g) => this.trash.push(g), ['glow', 'glass', 'decal']);
    this.buildRings();
    this.buildLights();
    arcCache.clear();
  }

  private keep<T extends { dispose(): void }>(x: T): T {
    this.trash.push(x);
    return x;
  }

  private buildHull(b: HullBuilder<ArkMat>): void {
    // Stations crowd together toward the nose, where the curve is tightest
    const xs = [...steps(STERN, 170, 150), ...steps(0, Math.PI / 2, 40).slice(1).map((t) => 170 + (BOW - 170) * Math.sin(t))];
    for (const shell of [1, -1] as Shell[])
      for (const side of [1, -1]) {
        b.grid('hull', xs.map((x) => quarter(x, shell).filter((_, j) => j % 2 === 0).map(([z, y]) => V(x, y, z * side))), { color: PAINT, dim: 0.72 });
        // Rolled lip, then the wall of the gallery set back into the hull
        b.grid(
          'metal',
          xs.map((x) => {
            const w = width(x);
            const y = gallery(x) * shell + sheer(x);
            return [V(x, y, w * side), V(x, y - 0.05 * shell, Math.max(0, w - 0.4) * side), V(x, y - 0.05 * shell, Math.max(0, w - 2.2) * side)];
          }),
          { color: SLATE, dim: 0.7 }
        );
      }
    for (const side of [1, -1])
      b.grid('metal', xs.map((x) => steps(-1, 1, 4).map((k) => V(x, k * gallery(x) + sheer(x), Math.max(0, width(x) - 2) * side))), { color: COAL, windows: [30, 443, 0, 5] });

    // Armour: raked plates in three strakes, with a shadow gap between neighbours
    const strakes: Array<[number, number, number]> = [[0.05, 0.31, 0.75], [0.35, 0.62, 0.6], [0.66, 0.9, 0.5]];
    for (const shell of [1, -1] as Shell[]) {
      for (const [row, [f0, f1, thick]] of strakes.entries()) {
        let x = -206 + row * 9;
        const last = 212 - row * 8;
        while (x < last - 6) {
          const fore = x > 52;
          const len = (fore ? 17 : 11) + this.rnd() * (fore ? 19 : 12);
          const end = Math.min(x + len, last);
          const bare = this.rnd() < (fore ? 0.12 : 0.3);
          const tint = this.rnd();
          // The flank beside the name stays one clean sheet
          const name = shell > 0 && row === 0 && end > 94 && x < 160;
          if (!bare && !name && end - x > 6)
            for (const side of [1, -1]) {
              const lit = row === 1 && fore && tint < 0.55;
              b.plate('hull', hullSkin(shell, side), hullCore, [x, end], [f0, f1], thick, {
                color: PAINT,
                dim: tint > 0.88 ? 0.55 : 0.84 + tint * 0.18,
                rake: 2.6 * shell,
                windows: lit ? [2, end - x - 2, 2, 6.2] : undefined,
              });
            }
          x = end + 0.9;
        }
      }
    }
    for (const side of [1, -1]) {
      const skin = hullSkin(1, side);
      b.plate('hull', skin, hullCore, [94, 166], [0.05, 0.31], 0.75, { color: PAINT, rake: 2.6 });
      // An amber pinstripe under the name, swept up at the bow
      b.plate('hull', skin, hullCore, [60, 214], [0.012, 0.034], 0.55, { color: AMBER, bevel: 0.15, cells: [60, 1] });
      const text = (a: number, f: number): THREE.Vector3 => skin(side > 0 ? a : 252 - a, f);
      b.plate('decal', text, hullCore, [102, 150], [0.085, 0.265], 0.8, { bevel: 0, unitUv: true, cells: [40, 8] });
      // Amber collars where the hull necks down to the rings
      for (const shell of [1, -1] as Shell[])
        for (const x of [55, 58.4]) b.plate('hull', hullSkin(shell, side), hullCore, [x, x + 2], [0.04, 0.995], 0.7, { color: AMBER, dim: 0.9, bevel: 0.25, cells: [1, 16] });
      // Escape pods: a row of round hatches below the gallery
      const low = hullSkin(-1, side);
      for (let k = 0; k < 13; k++) {
        const x = 92 + k * 6.2;
        const p = low(x, 0.18);
        const n = low(x + 0.5, 0.18).sub(low(x - 0.5, 0.18)).cross(low(x, 0.2).sub(low(x, 0.16))).normalize();
        if (n.z * side < 0) n.negate();
        b.revolve('metal', [[-0.5, 2.1], [0.95, 2.1], [1.15, 1.95], [1.15, 1.65], [0.85, 1.55]], p, n, 20, { color: SLATE });
        b.revolve('hull', [[0.8, 1.55], [1.25, 1.35], [1.6, 0.9], [1.75, 0]], p, n, 18, { color: k % 4 === 1 ? AMBER : PAINT, dim: 0.8 });
      }
    }
    // Dorsal and ventral ridges close the seam where the strakes meet
    for (const shell of [1, -1] as Shell[]) {
      const top = (x: number): number => quarter(x, shell)[ARC][1];
      const sec = steps(0, Math.PI, 10);
      const rx = steps(-204, 196, 130);
      b.grid(
        'metal',
        rx.map((x) => {
          const swell = Math.pow(Math.sin(Math.PI * THREE.MathUtils.clamp((x + 204) / 400, 0, 1)), 0.4);
          return sec.map((t) => V(x, top(x) + shell * (Math.sin(t) * 1.5 * swell - 0.3), Math.cos(t) * 2.5 * swell));
        }),
        { color: SLATE, dim: 0.95 }
      );
    }
  }

  /** Command citadel: a raked fairing that grows out of the deck and carries the bridge */
  private buildCitadel(b: HullBuilder<ArkMat>): void {
    const w = track([[56, 0.2], [66, 4.5], [84, 8.6], [104, 10], [120, 9], [136, 6], [152, 0.2]]);
    const h = track([[56, 0], [66, 3], [84, 11], [100, 19.5], [112, 21], [122, 15], [136, 6], [152, 0]]);
    const deck = (x: number): number => quarter(x, 1)[ARC][1] - 1.6;
    const frame = remember((x) => superArc(Math.max(0.05, w(x)), Math.max(0.05, h(x) + 1.6), 2.5, 0, Math.PI / 2, 24).map(([z, y]): [number, number] => [z, y + deck(x)]));
    const skin = (side: number): Surface => (x, f) => {
      const [z, y] = along(frame(x), f);
      return V(x, y, z * side);
    };
    const core = (x: number): THREE.Vector3 => V(x, deck(x), 0);
    for (const side of [1, -1]) {
      b.surface('hull', skin(side), steps(56, 152, 64), steps(0, 1, 20), { color: PAINT, dim: 0.74 });
      for (const [x0, x1, f0, f1, lit] of [[74, 87, 0.12, 0.44, 0], [88, 101, 0.12, 0.5, 1], [102, 116, 0.12, 0.5, 1], [117, 131, 0.12, 0.46, 1], [80, 93, 0.5, 0.84, 0], [94, 106, 0.55, 0.84, 1]] as const)
        b.plate('hull', skin(side), core, [x0, x1], [f0, f1], 0.5, { color: PAINT, dim: 0.9 + 0.08 * lit, rake: -3.4, windows: lit ? [1.5, x1 - x0 - 1.5, 2, 8.2] : undefined });
      b.plate('hull', skin(side), core, [76, 130], [0.045, 0.085], 0.35, { color: AMBER, bevel: 0.12, cells: [30, 1] });
    }

    // The bridge is a slim swept wing. Section parameter: leading edge, over the top, back underneath.
    const deckY = deck(110) + 25;
    const span = 17;
    const rib = remember((z) => {
      const k = Math.min(1, Math.abs(z) / span);
      const tip = Math.pow(Math.max(0, 1 - Math.pow(k, 3.4)), 0.5);
      const chord = (7.6 - 3.2 * k) * (0.25 + 0.75 * tip);
      const thick = (2.7 - 1.3 * k) * tip;
      return superArc(chord, thick, 2.4, 0, TAU, 64).map(([x, y]): [number, number] => [110 - k * k * 5.5 + x, deckY - k * 0.9 + y]);
    });
    const wing: Surface = (z, f) => {
      const [x, y] = along(rib(z), f);
      return V(x, y, z);
    };
    const wingCore = (z: number): THREE.Vector3 => V(110 - 5.5 * (z / span) ** 2, deckY, z);
    b.surface('hull', wing, steps(-1, 1, 48).map((t) => span * Math.sin((t * Math.PI) / 2)), steps(0, 1, 48), { color: PAINT, dim: 0.92, closed: true });
    // Wraparound glazing: smoked band, then the lit panes set into it
    b.plate('metal', wing, wingCore, [-14.6, 14.6], [0.012, 0.125], 0.14, { color: COAL, dim: 0.5, bevel: 0.1, cells: [40, 6] });
    for (let k = -10; k <= 10; k++) {
      const z = k * 1.34;
      b.plate('glow', wing, wingCore, [z - 0.55, z + 0.55], [0.032, 0.1], 0.2, { color: 0xffc98a, dim: Math.abs(k) % 5 === 3 ? 0.35 : 1.7, bevel: 0.05, cells: [2, 3] });
    }
    b.plate('hull', wing, wingCore, [-9, 9], [0.17, 0.34], 0.3, { color: SLATE, dim: 1, bevel: 0.25, cells: [16, 4] });

    // Mast and dish behind the wing
    b.bar('metal', V(103, deckY + 1, 0), V(99, deckY + 17, 0), 0.75, 0.16, 12, { color: PAINT, dim: 0.7 });
    for (const [y, len] of [[6, 5.5], [9.5, 3.8], [12.6, 2.4]]) {
      const x = 103 - (y / 16) * 4;
      b.bar('metal', V(x, deckY + 1 + y, -len), V(x, deckY + 1 + y, len), 0.13, 0.13, 6, { color: SLATE });
    }
    for (const [x, z, top] of [[105, 9, 9], [105, -9, 9], [107, 12, 5.5], [107, -12, 5.5]]) b.bar('metal', V(x, deckY, z), V(x - 1.4, deckY + top, z), 0.16, 0.05, 6, { color: SLATE });
    const aim = V(0.45, 0.72, 0.53).normalize();
    const dish = V(88, deck(88) + 16.5, 0);
    b.bar('metal', V(88, deck(88) + 9, 0), dish, 1.1, 0.6, 14, { color: SLATE });
    b.revolve('hull', steps(0, 1, 12).map((t): [number, number] => [t * t * 2.1, t * 5.4]), dish, aim, 40, { color: PAINT });
    b.revolve('metal', [[1.98, 5.2], [2.2, 5.45], [2.34, 5.3], [2.16, 5.1]], dish, aim, 40, { color: SLATE });
    b.bar('metal', dish, dish.clone().addScaledVector(aim, 3.4), 0.12, 0.3, 8, { color: SLATE });
  }

  /** Starlight Atrium: a garden under glass on the foredeck */
  private buildAtrium(b: HullBuilder<ArkMat>): void {
    const x = 172;
    const y = quarter(x, 1)[ARC][1] - 1.1;
    const at = V(x, y, 0);
    const up = V(-0.09, 1, 0).normalize();
    const r = 10;
    b.revolve('hull', [[-3, r + 3.6], [0.4, r + 2.4], [1.1, r + 1.9], [1.3, r + 1.2], [1.2, r + 0.3], [0.5, r - 0.3]], at, up, 56, { color: PAINT });
    b.revolve('glow', [[0.55, r - 0.4], [0.75, r - 0.7]], at, up, 48, { color: 0xffc37a, dim: 1.6 });
    b.revolve('metal', [[0.5, r - 0.6], [0.5, 0]], at, up, 40, { color: 0x24361f, dim: 0.7 });
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up);
    const dome = (az: number, el: number): THREE.Vector3 => V(Math.cos(az) * Math.cos(el) * r, 1 + Math.sin(el) * r * 0.82, Math.sin(az) * Math.cos(el) * r).applyQuaternion(q).add(at);
    b.surface('glass', dome, steps(0, TAU, 48), steps(0, Math.PI / 2, 14), {});
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const els = steps(0, Math.PI / 2, 12);
      for (let i = 0; i < 12; i++) b.bar('metal', dome(a, els[i]), dome(a, els[i + 1]), 0.13, 0.13, 5, { color: PAINT, dim: 0.8 });
    }
    for (const el of [0.42, 0.86]) for (let k = 0; k < 36; k++) b.bar('metal', dome((k / 36) * TAU, el), dome(((k + 1) / 36) * TAU, el), 0.1, 0.1, 5, { color: PAINT, dim: 0.8 });
    // Tree crowns, lit from the lamps round the rim
    for (let k = 0; k < 60; k++) {
      const a = this.rnd() * TAU;
      const d = Math.sqrt(this.rnd()) * 7.6;
      const s = 0.5 + this.rnd() * 0.8;
      const p = V(Math.cos(a) * d, 0.8 + s + this.rnd() * (3.6 - d * 0.25), Math.sin(a) * d).applyQuaternion(q).add(at);
      b.revolve('glow', steps(0, Math.PI, 7).map((t): [number, number] => [-Math.cos(t) * s * 0.8, Math.sin(t) * s]), p, up, 10, { color: k % 4 ? 0x4c7040 : 0x9a8a48, dim: 0.06 + this.rnd() * 0.2 });
    }
  }

  /** Bearings, tanks and conduits along the thin middle the rings turn round */
  private buildSpine(b: HullBuilder<ArkMat>): void {
    const as = steps(0, TAU, 72);
    const bs = steps(0, 1, 28);
    for (const x of RINGS)
      for (const s of [-1, 1]) b.surface('metal', wheel(x + s * 12.2, 13.6, 1.9, 2.6, 4).skin, as, bs, { color: SLATE, closed: true });
    for (const x of [-65, -3]) {
      for (const s of [-1, 1]) b.surface('metal', wheel(x + s * 7.5, 13.2, 0.8, 1.7, 4).skin, as, bs, { color: COAL, dim: 1.5, closed: true });
      for (let k = 0; k < 9; k++) {
        const a = ((k + 0.5) / 9) * TAU;
        const p = V(x, Math.cos(a) * 18.2, Math.sin(a) * 18.2);
        b.revolve('hull', capsule(27, 4.7), p, V(1, 0, 0), 28, { color: PAINT, dim: 0.88 });
        for (const s of [-7.5, 7.5]) b.revolve('metal', [[s - 0.9, 4.65], [s - 0.75, 4.98], [s + 0.75, 4.98], [s + 0.9, 4.65]], p, V(1, 0, 0), 28, { color: k % 3 ? SLATE : AMBER });
      }
    }
    // Coolant lines hug the hull from the tanks to the reactor
    for (const [a, r] of [[0.32, 0.5], [0.44, 0.32], [-0.32, 0.5], [-0.44, 0.32], [2.75, 0.45], [-2.75, 0.45]])
      b.bar('metal', V(-196, Math.cos(a) * 13.2, Math.sin(a) * 13.2), V(-110, Math.cos(a) * 11.6, Math.sin(a) * 11.6), r, r, 10, { color: PAINT, dim: 0.6 });
  }

  private buildEngines(b: HullBuilder<ArkMat>): void {
    const fwd = V(1, 0, 0);
    const bell = (p: THREE.Vector3, r: number): void => {
      b.revolve('metal', [[4, r * 0.86], [1, r * 0.8], [0, r * 0.7], [-1.5, r * 0.68], [-4, r * 0.8], [-8, r * 0.95], [-13, r * 1.04], [-13.5, r * 1.04], [-13.6, r * 0.99]], p, fwd, 56, { color: SLATE, dim: 1.1 });
      b.revolve('metal', [[-13.6, r * 0.99], [-8, r * 0.88], [-4, r * 0.7], [-2, r * 0.5]], p, fwd, 56, { color: COAL, dim: 1.2 });
      for (const x of [-5.2, -8, -10.8]) {
        const at = r * (x === -5.2 ? 0.86 : x === -8 ? 0.95 : 1);
        b.revolve('metal', [[x - 0.4, at], [x - 0.22, at + 0.32], [x + 0.22, at + 0.32], [x + 0.4, at]], p, fwd, 56, { color: SLATE });
      }
      // White-hot throat, cooling toward blue up the wall
      const hot = new THREE.Color(0xdff0ff);
      for (let k = 0; k < 9; k++) {
        const c = hot.clone().lerp(new THREE.Color(0x2f78e0), Math.pow(k / 8, 0.6));
        b.revolve('glow', [[-2 - k * 0.02, (r * 0.56 * k) / 9], [-2 - (k + 1) * 0.02, (r * 0.56 * (k + 1)) / 9]], p, fwd, 32, { color: c, dim: 3.4 * Math.pow(1 - k / 10, 1.6) });
      }
      b.revolve('glow', [[-5.2, r * 0.76], [-5.8, r * 0.79]], p, fwd, 48, { color: 0x3f7fd8, dim: 0.5 });
    };
    b.revolve('metal', [[1, 9.2], [-3, 9], [-6, 8.4], [-6, 0]], V(STERN, 0, 0), fwd, 48, { color: SLATE });
    bell(V(STERN - 7, 0, 0), 9);

    // Four nacelles faired into the stern
    const outline = track([[-226, 6.9], [-214, 8.2], [-190, 9], [-168, 8.4], [-152, 5.4]]);
    const nose = steps(0, Math.PI / 2, 8).map((t): [number, number] => [-152 + Math.sin(t) * 7.5, 5.4 * Math.pow(Math.cos(t), 0.8)]);
    for (const sy of [1, -1])
      for (const sz of [1, -1]) {
        const c = V(0, sy * 15, sz * 25);
        b.revolve('hull', [...steps(-226, -152, 28).map((x): [number, number] => [x, outline(x)]), ...nose.slice(1)], c, fwd, 48, { color: PAINT, dim: 0.76 });
        const pod: Surface = (x, a) => V(x, c.y + Math.cos(a) * outline(x), c.z + Math.sin(a) * outline(x));
        const axis = (x: number): THREE.Vector3 => V(x, c.y, c.z);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          b.plate('hull', pod, axis, [-198, -166], [a + 0.05, a + TAU / 6 - 0.05], 0.55, { color: PAINT, dim: 0.95, cells: [10, 8] });
          b.plate('hull', pod, axis, [-222, -205], [a + 0.05, a + TAU / 6 - 0.05], 0.55, { color: k % 3 ? PAINT : SLATE, dim: 0.9, cells: [6, 8] });
        }
        b.plate('hull', pod, axis, [-203.4, -199.8], [0, TAU * 0.999], 0.4, { color: AMBER, bevel: 0.2, cells: [1, 44] });
        bell(V(-226, c.y, c.z), 8);
        // Pylon: a streamlined strut from the hull to the pod
        const root = V(0, sy * 5, sz * 8);
        b.grid(
          'hull',
          steps(0, 1, 10).map((t) => {
            const flare = 1 + 0.35 * Math.pow(Math.abs(t * 2 - 1), 3);
            const mid = root.clone().lerp(c, t);
            const out = V(0, -c.z, c.y).normalize();
            return superArc(24 * flare, 2.3 * flare, 2, 0, TAU, 40).map(([x, y]) => V(-186 - t * 5 + x, mid.y + out.y * y, mid.z + out.z * y));
          }),
          { color: PAINT, dim: 0.68, closed: true }
        );
      }

    // Radiator fins: thin swept sails, dorsal, ventral and to each side
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const flat = k % 2 === 1;
      const reach = flat ? 62 : 54;
      const out = V(0, Math.cos(a), Math.sin(a));
      const across = V(0, -Math.sin(a), Math.cos(a));
      const lead = track([[8, -128], [20, -146], [reach, -186]]);
      const trail = track([[8, -200], [reach, -214]]);
      const fin =
        (s: number): Surface =>
        (r, f) => {
          const tip = Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (r - reach + 5) / 5), 2)), 0.5);
          const x0 = lead(r);
          const x1 = trail(r);
          const mid = (x0 + x1) / 2;
          const x = mid + (x0 - mid) * (1 - 2 * f) * (0.6 + 0.4 * tip);
          const thick = (1.5 - 1.05 * (r / reach)) * Math.pow(Math.sin(Math.PI * THREE.MathUtils.clamp(f, 0, 1)), 0.6) * tip;
          return out.clone().multiplyScalar(r).addScaledVector(across, thick * s).setX(x);
        };
      const spine = (r: number): THREE.Vector3 => out.clone().multiplyScalar(r).setX((lead(r) + trail(r)) / 2);
      for (const s of [1, -1]) {
        b.surface('hull', fin(s), [...steps(6, reach - 5, 24), ...steps(reach - 5, reach, 8).slice(1)], steps(0, 1, 24), { color: PAINT, dim: 0.7 });
        for (let i = 0; i < 6; i++) {
          const w = (reach - 24) / 6;
          const r0 = 17 + i * w;
          b.plate('metal', fin(s), spine, [r0, r0 + w - 0.8], [0.2, 0.88], 0.16, { color: 0x39434d, dim: 0.95, bevel: 0.1, cells: [3, 12] });
          // Waste heat shows as a dull line in the gap between panels
          if (i) b.plate('glow', fin(s), spine, [r0 - 0.55, r0 - 0.25], [0.24, 0.84], 0.12, { color: 0xff5a22, dim: 0.75 - i * 0.09, bevel: 0, cells: [1, 12] });
        }
      }
    }
  }

  /** Cryo rings: three slowly turning wheels that hold the sleepers */
  private buildRings(): void {
    const b = new HullBuilder<ArkMat>();
    const body = wheel(0, RING_R, 10.5, 4.1, 4.2);
    b.surface('metal', body.skin, steps(0, TAU, 144), steps(0, 1, 56), { color: SLATE, dim: 0.85, closed: true });
    const segs = 18;
    const step = TAU / segs;
    for (let i = 0; i < segs; i++) {
      const a = i * step;
      const span: [number, number] = [a + 0.012, a + step - 0.012];
      const amber = i % 6 === 0;
      b.plate('hull', body.skin, body.core, span, [-0.165, 0.165], 0.8, { color: PAINT, dim: 0.86 + this.rnd() * 0.14, cells: [8, 12] });
      if (amber) b.plate('hull', body.skin, body.core, [a + 0.05, a + step - 0.05], [-0.15, -0.12], 0.92, { color: AMBER, bevel: 0.1, cells: [8, 2] });
      if (amber) b.plate('hull', body.skin, body.core, [a + 0.05, a + step - 0.05], [0.12, 0.15], 0.92, { color: AMBER, bevel: 0.1, cells: [8, 2] });
      // Sleeper galleries face fore and aft
      for (const m of [0.25, 0.75]) b.plate('metal', body.skin, body.core, span, [m - 0.055, m + 0.055], 0.3, { color: COAL, windows: [0.8, 15.6, 0, 6.5], cells: [8, 4] });
      // Skylights in the inner rim look in at the spine
      b.plate('glow', body.skin, body.core, [a + 0.03, a + step - 0.03], [0.485, 0.515], 0.25, { color: 0x86d8ea, dim: 0.3 + this.rnd() * 0.45, bevel: 0.1, cells: [8, 1] });
    }
    // Tapered spokes with a lift shaft's worth of flare at each end
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + step / 2;
      const out = V(0, Math.cos(a), Math.sin(a));
      const side = V(0, -Math.sin(a), Math.cos(a));
      const flare = track([[17, 1.7], [22, 1.08], [32, 0.8], [38, 1], [43.5, 1.75]]);
      b.grid(
        'hull',
        steps(17, 43.5, 18).map((r) => superArc(4 * flare(r), 1.55 * flare(r), 2.5, 0, TAU, 32).map(([x, z]) => out.clone().multiplyScalar(r).addScaledVector(side, z).setX(x))),
        { color: PAINT, dim: 0.86, closed: true }
      );
      for (const s of [-1, 1]) {
        const p = (r: number, z: number): THREE.Vector3 => out.clone().multiplyScalar(r).addScaledVector(side, z).setX(s * 6.5);
        b.bar('metal', p(20, 1), p(42.6, 11), 0.16, 0.16, 6, { color: PAINT, dim: 0.7 });
        b.bar('metal', p(20, -1), p(42.6, -11), 0.16, 0.16, 6, { color: PAINT, dim: 0.7 });
      }
    }
    const hub = wheel(0, 17.2, 9.4, 3, 3.6);
    b.surface('hull', hub.skin, steps(0, TAU, 84), steps(0, 1, 40), { color: PAINT, dim: 0.72, closed: true });
    for (let k = 0; k < 6; k++) b.plate('hull', hub.skin, hub.core, [(k / 6) * TAU + step / 2 + 0.28, ((k + 1) / 6) * TAU + step / 2 - 0.28], [-0.17, 0.17], 0.5, { color: SLATE, dim: 1.1, cells: [6, 8] });
    const wheelRig = new THREE.Group();
    b.build(this.mats, wheelRig, (g) => this.trash.push(g), ['glow']);
    // One wheel, three times over: turned to different angles they never look alike
    RINGS.forEach((x, i) => {
      const drum = i ? wheelRig.clone() : wheelRig;
      drum.position.x = x;
      this.group.add(drum);
      this.drums.push(drum);
    });
  }

  private buildLights(): void {
    // Engine glow: soft beams, never hard cones
    const plume = this.keep(new THREE.CylinderGeometry(3, 6.5, 130, 40, 1, true));
    const sprite = (color: number, x: number, y: number, z: number, opacity = 1): THREE.Sprite => {
      const s = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: this.halo, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false })));
      s.position.set(x, y, z);
      this.group.add(s);
      return s;
    };
    for (const [y, z, x] of [[0, 0, STERN - 7], [15, 25, -226], [15, -25, -226], [-15, 25, -226], [-15, -25, -226]]) {
      const mat = this.keep(createSoftBeamMaterial({ color: 0x6fb8ff, opacity: 0.34, source: 'top', sourceFade: 0.16, tailFade: 0.7, tailLevel: 0.02, phase: y + z }));
      this.plumes.push(mat);
      const p = new THREE.Mesh(plume, mat);
      p.rotation.z = -Math.PI / 2;
      p.position.set(x - 3 - 65, y, z);
      this.group.add(p);
      sprite(0x6fb0ff, x - 13, y, z, 0.5).scale.setScalar(44);
    }
    const mast = quarter(110, 1)[ARC][1] - 1.6 + 25;
    const marks: Array<[number, number, number, number]> = [
      [99, mast + 17.4, 0, 0xff3020],
      [BOW + 0.8, sheer(BOW), 0, 0xffffff],
      [104, mast - 0.6, 17.4, 0x40ff70],
      [104, mast - 0.6, -17.4, 0xff3020],
      [-200, 54.4, 0, 0xff3020],
      [-200, 0, 62.4, 0x40ff70],
      [-200, 0, -62.4, 0xff3020],
    ];
    for (const [x, y, z, c] of marks) this.beacons.push(sprite(c, x, y, z));
  }

  private nameTexture(): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 128;
    const g = cv.getContext('2d')!;
    // The plate's second parameter climbs the hull, and canvas textures are flipped, so this reads upright
    g.fillStyle = '#23282d';
    g.textBaseline = 'middle';
    g.font = '800 118px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    g.letterSpacing = '14px';
    g.fillText('AEGIS-IX', 6, 68, 700);
    g.fillStyle = '#c4741c';
    g.fillRect(740, 18, 10, 92);
    g.fillStyle = '#23282d';
    g.font = '700 40px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    g.letterSpacing = '4px';
    g.fillText('COLONY ARK', 774, 42, 240);
    g.fillText('40,000 SOULS', 774, 92, 240);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  private glowTexture(): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    // Falls away like real glare and reaches nothing well before the rim, so no disc shows
    for (let k = 0; k <= 16; k++) r.addColorStop(k / 16, `rgba(255,255,255,${(Math.exp(-6.5 * Math.pow(k / 16, 1.3)) * (1 - k / 16)).toFixed(4)})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }

  public update(t: number): void {
    this.drums.forEach((d, i) => (d.rotation.x = i * 0.9 + t * 0.06 * (i % 2 ? -1 : 1)));
    this.beacons.forEach((s, i) => s.scale.setScalar(1.5 + 7 * Math.pow(Math.max(0, Math.sin(t * 2.1 + i * 1.3)), 12)));
    for (const m of this.plumes) m.uniforms.uTime.value = t;
  }

  public dispose(): void {
    for (const x of this.trash) x.dispose();
  }
}
