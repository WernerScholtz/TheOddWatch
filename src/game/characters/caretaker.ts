import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createPlayerRig, type PlayerVisualRig } from '../../entities/player';
import type { PatchGround } from '../../entities/patchGait';
import type { SectorTerrain } from '../../world/terrain';

/**
 * Patch when somebody else has the shift: he mops round the core. Between two waves he goes from spot to spot, he
 * looks up when whoever is on shift comes by, and while there is a fight he stays close to the core and does not mop.
 * Nobody can walk into him and no alien minds him; he has been told to keep out of it, and he is trying.
 *
 * On a landing the core is a bucket on legs. He mops round that, trots behind it to the next camp, and runs after
 * whoever carries it off.
 */

export interface CaretakerHost {
  parent: THREE.Object3D;
  terrain(): SectorTerrain;
  ground(): PatchGround | null;
  /** Middle of the core on this map */
  core(): [number, number];
  /** What he has to keep up with, while it is on its way somewhere */
  lead(): THREE.Vector3 | null;
  /** Metres he keeps from the middle of the core */
  room(): number;
  /** Tiles nobody should stand on: where the shift starts */
  keepOff(): THREE.Vector3;
}

const WALK = 3.1;
const RUN = 7;
/** Metres between two footprints he follows, and how many he stays behind */
const PRINTS = 0.8;
const BEHIND = 4;
const HANDLE = 1.62;
/** From the hand down to the ends of the strings, before the hand slides along the handle */
const REACH = 1.34;

/** The hand slides along the handle, so that the strings lie on a floor at height `floor` */
export function setMopDown(tool: THREE.Group, floor: number): void {
  tool.updateWorldMatrix(true, false);
  const m = tool.matrixWorld.elements;
  const high = m[13] - floor;
  tool.children[0].position.y = REACH - high / Math.max(0.5, m[5]);
}

export function mop(): THREE.Group {
  const hold = new THREE.Group();
  const g = new THREE.Group();
  hold.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0xa9824e, roughness: 0.75 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xaeb6ba, roughness: 0.35, metalness: 0.85 });
  const tape = new THREE.MeshStandardMaterial({ color: 0xd9a92c, roughness: 0.6 });
  const cotton = new THREE.MeshStandardMaterial({ color: 0xc9c5b6, roughness: 1 });
  const at = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
  };
  // The hand holds it at y = 0; the head is HANDLE below the top
  at(new THREE.CylinderGeometry(0.019, 0.021, HANDLE, 10), wood, HANDLE / 2 - 1.12);
  at(new THREE.SphereGeometry(0.026, 10, 8), wood, HANDLE - 1.12);
  // It broke in year 88
  at(new THREE.CylinderGeometry(0.026, 0.027, 0.15, 10), tape, -0.55);
  at(new THREE.CylinderGeometry(0.034, 0.05, 0.09, 10), steel, -1.13);
  const strings: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996;
    const r = 0.035 + 0.1 * Math.sqrt(i / 26);
    const low = 0.2 + ((i * 7) % 5) * 0.012;
    strings.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03), new THREE.Vector3(Math.cos(a) * r, -low * 0.45, Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * r * 1.55, -low, Math.sin(a) * r * 1.55)]), 6, 0.012, 5));
  }
  at(mergeGeometries(strings)!, cotton, -1.16);
  return hold;
}

export class Caretaker {
  private rig: PlayerVisualRig | null = null;
  private tool: THREE.Group | null = null;
  private readonly spots: THREE.Vector3[] = [];
  private spot = 0;
  private stay = 0;
  private yaw = 0;
  private t = 0;
  private met = 0;
  private busy = 0;
  /** Middle of the core when the spots were chosen */
  private readonly round = new THREE.Vector2();
  private readonly prints: THREE.Vector3[] = [];

  constructor(private readonly host: CaretakerHost) {}

  /** Built when he is first asked for, and not seen until `place` */
  body(): PlayerVisualRig {
    if (!this.rig) {
      this.rig = createPlayerRig(this.host.ground);
      this.tool = mop();
      this.rig.carry?.(this.tool);
      this.rig.muzzleLight.removeFromParent();
      this.rig.root.visible = false;
      this.host.parent.add(this.rig.root);
    }
    return this.rig;
  }

  /** A new map, or somebody else has the shift */
  place(on: boolean): void {
    this.spots.length = 0;
    this.prints.length = 0;
    if (!on) {
      if (this.rig) this.rig.root.visible = false;
      return;
    }
    const rig = this.body();
    this.findSpots();
    rig.root.visible = this.spots.length > 0;
    if (this.spots.length === 0) return;
    this.stay = 3;
    rig.root.position.copy(this.spots[0]);
    this.yaw = Math.atan2(this.round.x - this.spots[0].x, this.round.y - this.spots[0].z);
    rig.root.rotation.set(0, this.yaw, 0);
  }

  private findSpots(): void {
    this.spots.length = 0;
    this.spot = 0;
    const terrain = this.host.terrain();
    const [cx, cz] = this.host.core();
    this.round.set(cx, cz);
    const off = this.host.keepOff();
    const y = terrain.heightAt(cx, cz);
    // Round the core on its own deck, a little way out of the traffic
    for (let i = 0; i < 40 && this.spots.length < 7; i++) {
      const a = i * 2.39996;
      const r = this.host.room() + 0.6 + (i % 5) * 0.8;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (!terrain.isWalkable(x, z) || terrain.edgeDistance(x, z) < 1.2 || terrain.wallDistance(x, z) < 1) continue;
      const h = terrain.heightAt(x, z);
      if (Math.abs(h - y) > 1.4 || terrain.propDistance(x, z, h, h + 1.6, 1.4) < 1.1 || Math.hypot(x - off.x, z - off.z) < 2.6) continue;
      if (this.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.6)) continue;
      this.spots.push(new THREE.Vector3(x, h, z));
    }
    // Neighbours one after the other, so that he goes round
    this.spots.sort((p, q) => Math.atan2(p.z - cz, p.x - cx) - Math.atan2(q.z - cz, q.x - cx));
  }

  get at(): THREE.Vector3 | null {
    return this.rig?.root.visible ? this.rig.root.position : null;
  }

  update(dt: number, player: THREE.Vector3, fight: boolean): void {
    const { rig, tool } = this;
    if (!rig?.root.visible || !tool || dt <= 0) return;
    this.t += dt;
    const terrain = this.host.terrain();
    const pos = rig.root.position;
    const near = Math.hypot(player.x - pos.x, player.z - pos.z);
    const [cx, cz] = this.host.core();
    let want = this.yaw;
    let moving = 0;
    this.stay -= dt;
    this.met = Math.max(0, this.met - dt);
    const look = near < 4.6 && Math.abs(player.y - pos.y) < 2;
    if (look && this.met === 0 && !fight) {
      rig.triggerHappyBounce?.();
      this.met = 25;
    }
    const lead = this.host.lead();
    if (lead) this.follow(lead);
    else this.prints.length = 0;
    if (!lead && Math.hypot(cx - this.round.x, cz - this.round.y) > 3) {
      // A new camp. He is there already, unless somebody has begun in the middle
      this.findSpots();
      if (this.spots.length === 0) this.spots.push(pos.clone());
      if (Math.hypot(cx - pos.x, cz - pos.z) > 25) pos.copy(this.spots[0]);
    }
    const late = this.prints.length - BEHIND;
    const to = lead ? (late > 0 ? this.prints[0] : pos) : this.spots[this.spot];
    dir.set(to.x - pos.x, 0, to.z - pos.z);
    const left = dir.length();
    if (left > 0.25) {
      want = Math.atan2(dir.x, dir.z);
      const turn = Math.abs(wrap(want - this.yaw));
      // Turns on the spot first, then walks round the core instead of through it
      const go = lead ? Math.min(RUN, 1.2 + late * 1.1) : turn < 0.7 ? Math.min(WALK, left * 3) : 0;
      dir.divideScalar(left);
      const nx = pos.x + dir.x * go * dt;
      const nz = pos.z + dir.z * go * dt;
      const ox = nx - cx;
      const oz = nz - cz;
      const d = Math.hypot(ox, oz) || 1;
      const out = Math.max(d, this.host.room());
      pos.x = cx + (ox / d) * out;
      pos.z = cz + (oz / d) * out;
      if (!lead && !terrain.isWalkable(pos.x, pos.z)) pos.set(to.x, to.y, to.z);
      moving = go / 13.8;
      this.stay = Math.max(this.stay, 5 + (this.spot % 3) * 2.5);
    } else if (lead) {
      want = Math.atan2(lead.x - pos.x, lead.z - pos.z);
    } else if (this.stay <= 0 && !fight && !look) {
      this.spot = (this.spot + 1) % this.spots.length;
    } else {
      want = look ? Math.atan2(player.x - pos.x, player.z - pos.z) : fight ? Math.atan2(pos.x - cx, pos.z - cz) : this.yaw + Math.sin(this.t * 0.31) * 0.01;
    }
    pos.y += (terrain.heightAt(pos.x, pos.z) - pos.y) * Math.min(1, dt * 12);
    this.yaw += wrap(want - this.yaw) * Math.min(1, dt * 5);
    // Swings the mop from side to side with the whole body, unless there is something to look at
    const work = moving === 0 && left <= 0.25 && !look && !fight && !lead ? 1 : 0;
    this.busy += (work - this.busy) * Math.min(1, dt * 4);
    const stroke = Math.sin(this.t * 2.7);
    rig.root.rotation.y = this.yaw + stroke * 0.22 * this.busy;
    tool.rotation.set(-0.5 - 0.13 * Math.cos(this.t * 5.4) * this.busy + (1 - this.busy) * 0.28, 0, stroke * 0.42 * this.busy);
    rig.setMood?.(fight ? 'hit' : look ? 'happy' : 'idle');
    rig.updateAnim(this.t, dt, moving, false, 0.08 * this.busy, true, 0);
    if (lead) return;
    setMopDown(tool, pos.y);
  }

  /** Steps where it has stepped, so he never walks into anything it has walked round */
  private follow(lead: THREE.Vector3): void {
    const { prints, rig } = this;
    const last = prints[prints.length - 1];
    if (!last || last.distanceTo(lead) > PRINTS) prints.push(lead.clone());
    const pos = rig!.root.position;
    while (prints.length > BEHIND && Math.hypot(prints[0].x - pos.x, prints[0].z - pos.z) < 0.5) prints.shift();
  }
}

const dir = new THREE.Vector3();
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
