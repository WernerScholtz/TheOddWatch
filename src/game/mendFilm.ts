import * as THREE from 'three';
import { createPlayerRig, type PlayerVisualRig } from '../entities/player';
import type { PatchGround } from '../entities/patchGait';
import type { SectorTerrain } from '../world/terrain';

/**
 * A big repair as a camera on a tripod saw it, with one picture every few minutes. First the broken thing, with Patch
 * hurrying from place to place, sparks, and days and nights going by. Then a photograph is taken and laid over the
 * scene, the map is built anew behind it, and the photograph goes away piece by piece just where something has changed:
 * with every blow of the hammer there is a little more of the repaired thing. Nothing has to be told which part of a
 * map that is, the two pictures are compared.
 */

export interface MendFilmHost {
  canvas: HTMLCanvasElement;
  parent: THREE.Object3D;
  terrain(): SectorTerrain;
  ground(): PatchGround | null;
  sparks(at: THREE.Vector3, much: number): void;
  knock(at: THREE.Vector3): void;
}

export interface Tripod {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

/** How fast he gets about, and what he takes for one job (s) */
const HURRY = 15;
const AT_WORK = 0.55;
/** What the two pictures are compared in */
const COLS = 48;
const ROWS = 27;
/** Of 255, on average over the three colours: less is fog, a lamp that flickers, or a fan */
const CHANGED = 13;
const MOST_PIECES = 22;
/** Seconds from the first piece to the last, and for one of them to fade */
const ASSEMBLY = 3.1;
const FADES = 0.34;
/** The last of the photograph goes all at once, slowly */
const REST = 0.7;

interface Piece {
  /** 0..1 across and down the picture */
  u: number;
  v: number;
  r: number;
  turn: number;
  blot: HTMLCanvasElement;
  at: number;
  /** Where the sparks fly */
  spot: THREE.Vector3;
  begun: boolean;
}

/** A soft, torn blot: the edge of a piece is never seen as a shape */
function blot(seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d')!;
  const rnd = (i: number): number => {
    const s = Math.sin(seed * 91.7 + i * 47.3) * 43758.5;
    return s - Math.floor(s);
  };
  for (let i = 0; i < 17; i++) {
    const a = i * 2.39996 + rnd(i) * 1.4;
    const far = 42 * Math.sqrt(i / 17);
    const r = 20 + rnd(i + 40) * 20;
    const x = 80 + Math.cos(a) * far;
    const y = 80 + Math.sin(a) * far;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, 'rgba(0,0,0,0.9)');
    f.addColorStop(0.45, 'rgba(0,0,0,0.5)');
    f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

/** Lies over its fist with the head up, and swings about the hand */
function hammer(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6b3c, roughness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa9b0b4, roughness: 0.32, metalness: 0.88 });
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z = 0, lie = false): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, y, z);
    if (lie) m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    g.add(m);
  };
  put(new THREE.CylinderGeometry(0.016, 0.021, 0.46, 10), wood, 0.14);
  put(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 14), steel, 0.37, 0.045, true);
  put(new THREE.CylinderGeometry(0.03, 0.026, 0.05, 14), steel, 0.37, -0.02, true);
  put(new THREE.CylinderGeometry(0.014, 0.027, 0.1, 4), steel, 0.37, -0.085, true);
  return g;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const dir = new THREE.Vector3();

export class MendFilm {
  private readonly photo = document.createElement('canvas');
  /** Days and nights over a picture that stands still while the map is built */
  private readonly nights = document.createElement('div');
  private blots: HTMLCanvasElement[] = [];
  private rig: PlayerVisualRig | null = null;
  private tool: THREE.Group | null = null;
  /** The glow of the welding. It is moved with `flash`, the light itself is taken out of it by the pool */
  readonly lamp = new THREE.PointLight(0xcfe4ff, 0, 15, 1.6);
  readonly flash = new THREE.Group();
  private readonly spots: THREE.Vector3[] = [];
  private spot = 0;
  private stay = 0;
  private yaw = 0;
  private t = 0;
  private lap = 0;
  private nextBlow = 0;
  private wanted = false;
  private before: Uint8ClampedArray | null = null;
  private pieces: Piece[] | null = null;
  /** The new map stands, and how many pictures have been drawn of it */
  private rebuilt = false;
  private drawn = 0;
  private clock = 0;
  private tripod: Tripod | null = null;

  constructor(private readonly host: MendFilmHost) {
    this.photo.className = 'mend-photo';
    this.nights.className = 'mend-nights';
    this.flash.add(this.lamp);
  }

  get running(): boolean {
    return this.tripod !== null;
  }

  /** The photograph lies over the scene */
  get covered(): boolean {
    return this.photo.isConnected && !this.wanted;
  }

  begin(tripod: Tripod): void {
    this.end();
    this.tripod = tripod;
    if (this.blots.length === 0) this.blots = [1, 2, 3, 4].map(blot);
    if (!this.rig) {
      this.rig = createPlayerRig(this.host.ground);
      this.tool = hammer();
      this.rig.carry?.(this.tool);
      this.rig.muzzleLight.removeFromParent();
    }
    this.host.parent.add(this.rig.root);
    this.findSpots();
    this.rig.root.visible = this.spots.length > 0;
    if (this.spots.length === 0) return;
    this.rig.root.position.copy(this.spots[0]);
    this.stay = AT_WORK;
    this.yaw = this.toThing(this.spots[0]);
  }

  /** Places on the deck which the camera sees whole, and from one to the next nothing is in the way */
  private findSpots(): void {
    this.spots.length = 0;
    this.spot = 0;
    const { pos, look, fov } = this.tripod!;
    const terrain = this.host.terrain();
    const cam = new THREE.PerspectiveCamera(fov, this.host.canvas.width / Math.max(1, this.host.canvas.height), 0.1, 100);
    cam.position.copy(pos);
    cam.lookAt(look);
    cam.updateMatrixWorld();
    const p = new THREE.Vector3();
    const found: THREE.Vector3[] = [];
    for (let i = 0; i < 420; i++) {
      const a = i * 2.39996;
      const far = 3.4 + 17 * Math.sqrt(i / 420);
      const x = pos.x + Math.cos(a) * far;
      const z = pos.z + Math.sin(a) * far;
      if (!terrain.isWalkable(x, z) || terrain.edgeDistance(x, z) < 0.7 || terrain.wallDistance(x, z) < 0.7) continue;
      const y = terrain.heightAt(x, z);
      if (terrain.propDistance(x, z, y, y + 1.7, 1.2) < 0.55) continue;
      p.set(x, y + 1.5, z).project(cam);
      if (p.z > 1 || Math.abs(p.x) > 0.86 || p.y > 0.7) continue;
      // The black bar of a film hides what is lowest: at least from the belt up he is seen
      if (p.set(x, y + 0.7, z).project(cam).y < -0.76) continue;
      if (!this.sees(pos, x, y + 1.3, z) || !this.sees(pos, x, y + 0.6, z)) continue;
      found.push(new THREE.Vector3(x, y, z));
    }
    // Nearest to the thing first
    found.sort((a, b) => Math.hypot(a.x - look.x, a.z - look.z) - Math.hypot(b.x - look.x, b.z - look.z));
    for (const f of found) {
      if (this.spots.length >= 7) break;
      if (this.spots.some((s) => s.distanceTo(f) < 2.4)) continue;
      if (this.spots.length === 0 || this.clear(this.spots[this.spots.length - 1], f)) this.spots.push(f);
    }
  }

  private sees(from: THREE.Vector3, x: number, y: number, z: number): boolean {
    const terrain = this.host.terrain();
    dir.set(x - from.x, y - from.y, z - from.z);
    const d = dir.length();
    dir.divideScalar(d);
    return terrain.raycast(from.x, from.y, from.z, dir.x, dir.y, dir.z, d - 0.2) === null && terrain.raycastProps(from.x, from.y, from.z, dir.x, dir.y, dir.z, d - 0.2, true) === null;
  }

  private clear(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const terrain = this.host.terrain();
    const n = Math.ceil(a.distanceTo(b) / 0.4);
    let y = a.y;
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      const h = terrain.heightAt(x, z);
      if (!terrain.isWalkable(x, z) || Math.abs(h - y) > 0.5 || terrain.propDistance(x, z, h, h + 1.7, 0.8) < 0.42) return false;
      y = h;
    }
    return true;
  }

  private toThing(from: THREE.Vector3): number {
    return Math.atan2(this.tripod!.look.x - from.x, this.tripod!.look.z - from.z);
  }

  /** Somewhere on the thing, as far as anybody can tell from here */
  private somewhere(): THREE.Vector3 {
    const { pos, look } = this.tripod!;
    dir.subVectors(look, pos);
    const far = dir.length();
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    const reach = Math.min(2.4, far * 0.2);
    return look
      .clone()
      .addScaledVector(side, (Math.random() - 0.5) * 2 * reach)
      .add(new THREE.Vector3(0, (Math.random() - 0.5) * reach, 0))
      .addScaledVector(dir, -0.1);
  }

  private blow(at: THREE.Vector3, much: number): void {
    this.host.sparks(at, much);
    this.host.knock(at);
    this.flash.position.copy(at);
    this.lamp.intensity = 26 + Math.random() * 30;
  }

  /** The first half: the old thing, and Patch. `dt` is the time of the one who watches */
  work(dt: number): void {
    this.t += dt;
    this.lamp.intensity *= Math.exp(-dt * 13);
    if ((this.nextBlow -= dt) < 0) {
      this.nextBlow = Math.random() < 0.2 ? 0.5 : 0.13 + Math.random() * 0.16;
      this.blow(this.somewhere(), 9);
    }
    const { rig, tool } = this;
    if (!rig || !tool || this.spots.length === 0) return;
    const pos = rig.root.position;
    const to = this.spots[this.spot];
    dir.set(to.x - pos.x, 0, to.z - pos.z);
    const left = dir.length();
    let moving = 0;
    let want = this.toThing(pos);
    if (left > 0.08) {
      const go = Math.min(HURRY, 2 + left * 9);
      pos.addScaledVector(dir.divideScalar(left), Math.min(left, go * dt));
      want = Math.atan2(dir.x, dir.z);
      moving = 1;
      this.stay = AT_WORK * (0.7 + Math.random() * 0.7);
    } else if ((this.stay -= dt) < 0) {
      // There and back again along the same free ways
      const n = this.spots.length;
      const lap = Math.max(1, n * 2 - 2);
      this.lap = (this.lap + 1) % lap;
      this.spot = this.lap < n ? this.lap : lap - this.lap;
    }
    pos.y += (this.host.terrain().heightAt(pos.x, pos.z) - pos.y) * Math.min(1, dt * 20);
    this.yaw += wrap(want - this.yaw) * Math.min(1, dt * 16);
    rig.root.rotation.set(0, this.yaw, 0);
    const swing = moving ? 0 : Math.abs(Math.sin(this.t * 13));
    tool.rotation.set(0.5 - swing * 1.3, 0, 0.1);
    rig.setMood?.('idle');
    rig.updateAnim(this.t, dt, moving, false, moving ? 0 : 0.1, true, 0);
  }

  /** From the next picture on a photograph of it lies over the scene */
  takePhoto(): void {
    if (this.rig) this.rig.root.visible = false;
    this.lamp.intensity = 0;
    this.wanted = true;
  }

  /** Right after a picture has been drawn, while it is still on the canvas */
  afterDrawing(): void {
    if (this.wanted) {
      this.wanted = false;
      const { canvas } = this.host;
      this.photo.width = canvas.width;
      this.photo.height = canvas.height;
      this.photo.style.opacity = '1';
      this.photo.getContext('2d')!.drawImage(canvas, 0, 0);
      this.before = this.small();
      canvas.after(this.photo, this.nights);
      this.rebuilt = false;
      this.drawn = 0;
      this.clock = 0;
      this.pieces = null;
    } else if (this.photo.isConnected && this.rebuilt && ++this.drawn >= 4) this.pieces ??= this.compare();
  }

  private small(): Uint8ClampedArray {
    const c = document.createElement('canvas');
    c.width = COLS;
    c.height = ROWS;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.host.canvas, 0, 0, COLS, ROWS);
    return g.getImageData(0, 0, COLS, ROWS).data;
  }

  /** What is different now. Called right after drawing as well, when the map has settled */
  private compare(): Piece[] {
    const now = this.small();
    const was = this.before!;
    const cells: Array<{ c: number; r: number; d: number }> = [];
    for (let i = 0; i < COLS * ROWS; i++) {
      const d = (Math.abs(now[i * 4] - was[i * 4]) + Math.abs(now[i * 4 + 1] - was[i * 4 + 1]) + Math.abs(now[i * 4 + 2] - was[i * 4 + 2])) / 3;
      if (d > CHANGED) cells.push({ c: i % COLS, r: Math.floor(i / COLS), d });
    }
    cells.sort((a, b) => b.d - a.d);
    const picked: typeof cells = [];
    // Wide pieces if much has changed, or there would be no end to it
    const gap = THREE.MathUtils.clamp(Math.sqrt(cells.length / MOST_PIECES) * 1.15, 2, 8);
    for (const c of cells) {
      if (picked.length >= MOST_PIECES) break;
      if (!picked.some((p) => Math.hypot(p.c - c.c, p.r - c.r) < gap)) picked.push(c);
    }
    // From the deck upwards, as one builds, but not by the book
    picked.sort((a, b) => b.r - a.r + Math.sin(a.c * 7.1 + a.r * 3.3) * 5 - Math.sin(b.c * 7.1 + b.r * 3.3) * 5);
    const { pos, look, fov } = this.tripod!;
    const cam = new THREE.PerspectiveCamera(fov, this.host.canvas.width / Math.max(1, this.host.canvas.height), 0.1, 100);
    cam.position.copy(pos);
    cam.lookAt(look);
    cam.updateMatrixWorld();
    const far = pos.distanceTo(look) * 0.92;
    return picked.map((p, i) => {
      const [u, v] = [(p.c + 0.5) / COLS, (p.r + 0.5) / ROWS];
      const spot = new THREE.Vector3(u * 2 - 1, 1 - v * 2, 0.5).unproject(cam).sub(pos).normalize().multiplyScalar(far).add(pos);
      return { u, v, r: ((gap + 1.6) / COLS) * 1.5, turn: i * 2.4, blot: this.blots[i % this.blots.length], at: (ASSEMBLY * (i + 0.15)) / picked.length, spot, begun: false };
    });
  }

  /** Seconds the second half takes at most, so long as the map is there */
  static readonly SECONDS = ASSEMBLY + FADES + REST + 0.5;

  /** The second half: what is new comes out from under the photograph */
  assemble(dt: number): void {
    this.lamp.intensity *= Math.exp(-dt * 13);
    this.rebuilt = true;
    if (!this.photo.isConnected || !this.pieces) return;
    this.clock += dt;
    const g = this.photo.getContext('2d')!;
    g.globalCompositeOperation = 'destination-out';
    const { width: w, height: h } = this.photo;
    for (const p of this.pieces) {
      const k = (this.clock - p.at) / FADES;
      if (k < 0 || k > 1.3) continue;
      if (!p.begun) {
        p.begun = true;
        this.blow(p.spot, 14);
      }
      g.globalAlpha = Math.min(1, dt * 11);
      g.setTransform(Math.cos(p.turn), Math.sin(p.turn), -Math.sin(p.turn), Math.cos(p.turn), p.u * w, p.v * h);
      const r = p.r * w * (0.8 + 0.3 * Math.min(1, k));
      g.drawImage(p.blot, -r, -r, r * 2, r * 2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    const rest = (this.clock - ASSEMBLY - FADES) / REST;
    if (rest > 0) this.photo.style.opacity = String(Math.max(0, 1 - rest));
    if (rest >= 1) this.uncover();
  }

  private uncover(): void {
    this.photo.remove();
    this.nights.remove();
    // Gives the memory of a picture of this size back
    this.photo.width = this.photo.height = 0;
  }

  end(): void {
    if (!this.tripod) return;
    this.tripod = null;
    this.wanted = false;
    this.before = this.pieces = null;
    this.lamp.intensity = 0;
    this.lap = this.spot = 0;
    this.rig?.root.removeFromParent();
    this.uncover();
  }
}
