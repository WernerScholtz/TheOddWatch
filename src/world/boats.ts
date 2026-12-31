import * as THREE from 'three';
import { DrawnSurfaces, type SurfaceTouch } from './drawnSurfaces';
import type { Lake } from './lake';
import type { SectorTerrain } from './terrain';

/** Metres a second and radians a second: as fast as a shot, or many, can make one go */
const FASTEST = 2.5;
const SPIN = 1.2;
/** Share of its way it loses in a second, roughly */
const DRAG = 0.6;
const TURN_DRAG = 0.8;
/** What a shot of power 1 gives a boat of one square metre */
const KICK = 1.3;
/** Where its outline is felt for banks and piers, in halves of its length and width */
const OUTLINE: ReadonlyArray<[number, number]> = [[1, 0], [-1, 0], [0.6, 0.9], [0.6, -0.9], [-0.6, 0.9], [-0.6, -0.9], [0, 0.9], [0, -0.9]];

interface Boat {
  o: THREE.Object3D;
  /** Where the dressing moored it */
  mooring: { x: number; z: number; yaw: number };
  x: number;
  z: number;
  yaw: number;
  /** East and south, metres a second */
  way: THREE.Vector2;
  turn: number;
  /** Rocking about its own long axis and across it, with how fast that goes */
  roll: number;
  rolling: number;
  pitch: number;
  pitching: number;
  phase: number;
  /** Its own triangles, in the axes of the model */
  drawn: DrawnSurfaces;
  box: THREE.Box3;
  /** Its plan in square metres: how heavy it is */
  mass: number;
  /** Seconds until it next disturbs the water */
  wake: number;
  /** What touched it where it lies now, if that has been felt: one bit for every place on the outline */
  aground: number | null;
}

export interface BoatHit {
  boat: number;
  touch: SurfaceTouch;
}

const back = new THREE.Matrix4();
const from = new THREE.Vector3();
const way = new THREE.Vector3();
const at = new THREE.Vector3();
const lean = new THREE.Vector2();

/**
 * What floats on the lake. It rides the waves and drifts a little by itself; shots and blasts push it about, and it
 * bumps into banks, piers and the other boats. Nothing in the game depends on where one is.
 */
export class Boats {
  private readonly boats: Boat[];
  private clock = 0;

  constructor(objects: THREE.Object3D[]) {
    this.boats = objects.map((o, i) => {
      const meshes: Array<{ mesh: THREE.Mesh; glass: boolean }> = [];
      const box = new THREE.Box3();
      o.traverse((c) => {
        const mesh = c as THREE.Mesh;
        // Decals are paint on something else that is there already
        if (!mesh.isMesh || mesh.renderOrder === 1) return;
        meshes.push({ mesh, glass: mesh.renderOrder === 2 });
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        box.union(mesh.geometry.boundingBox!);
      });
      const { x, z } = o.position;
      const yaw = o.rotation.y;
      return {
        o, mooring: { x, z, yaw }, x, z, yaw, way: new THREE.Vector2(), turn: 0, roll: 0, rolling: 0, pitch: 0, pitching: 0, phase: i * 2.1,
        drawn: new DrawnSurfaces(meshes, {}), box, mass: (box.max.x - box.min.x) * (box.max.z - box.min.z), wake: 0, aground: null,
      };
    });
  }

  /** Back to their moorings, and still */
  reset(): void {
    for (const b of this.boats) {
      Object.assign(b, b.mooring);
      b.way.set(0, 0);
      b.aground = null;
      b.turn = b.roll = b.rolling = b.pitch = b.pitching = 0;
    }
  }

  /** The first boat on the way from `origin` along the unit vector `dir`, no further than `far` */
  hit(origin: THREE.Vector3, dir: THREE.Vector3, far: number): BoatHit | null {
    let best: BoatHit | null = null;
    let near = far;
    for (let i = 0; i < this.boats.length; i++) {
      const { o, box, drawn } = this.boats[i];
      // Not worth a closer look if the line passes well clear of it
      const reach = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z, box.max.y) * 1.5;
      at.copy(o.position).sub(origin);
      const along = THREE.MathUtils.clamp(at.dot(dir), 0, near);
      if (at.addScaledVector(dir, -along).lengthSq() > reach * reach) continue;
      o.updateWorldMatrix(true, false);
      back.copy(o.matrixWorld).invert();
      from.copy(origin).applyMatrix4(back);
      way.copy(dir).transformDirection(back);
      const touch = drawn.touch(from, way, near);
      if (!touch) continue;
      near = touch.distance;
      touch.point.applyMatrix4(o.matrixWorld);
      touch.normal.transformDirection(o.matrixWorld);
      touch.moving = true;
      best = { boat: i, touch };
    }
    return best;
  }

  /** Something strikes boat `i` at `point`, going `dir`. `power` about 1 for a pistol, 8 for a grenade */
  push(i: number, point: THREE.Vector3, dir: THREE.Vector3, power: number, lake?: Lake | null): void {
    const b = this.boats[i];
    if (!b) return;
    const j = power * KICK;
    b.way.x += (dir.x * j) / b.mass;
    b.way.y += (dir.z * j) / b.mass;
    b.way.clampLength(0, FASTEST);
    // Off the middle it turns as well
    const inertia = (b.mass * ((b.box.max.x - b.box.min.x) ** 2 + (b.box.max.z - b.box.min.z) ** 2)) / 12;
    const [rx, rz] = [point.x - b.o.position.x, point.z - b.o.position.z];
    b.turn = THREE.MathUtils.clamp(b.turn + ((rz * dir.x - rx * dir.z) * j * 0.6) / inertia, -SPIN, SPIN);
    const [cos, sin] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    b.rolling = THREE.MathUtils.clamp(b.rolling + ((dir.x * sin + dir.z * cos) * j * 0.9) / b.mass, -0.9, 0.9);
    b.pitching = THREE.MathUtils.clamp(b.pitching - ((dir.x * cos - dir.z * sin) * j * 0.25) / b.mass, -0.35, 0.35);
    lake?.stir(point.x, point.z, 0.5, Math.min(0.12, 0.025 * power), 0.3);
  }

  /** Something goes off at `x, y, z` */
  blast(x: number, y: number, z: number, radius: number, lake?: Lake | null): void {
    const reach = radius * 1.8;
    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      const { position } = b.o;
      const gap = Math.max(0, Math.hypot(position.x - x, position.z - z) - b.box.max.z);
      if (gap >= reach || Math.abs(position.y - y) > reach + b.box.max.y) continue;
      way.set(position.x - x, 0, position.z - z).normalize();
      // It takes it on the near side
      at.copy(position).addScaledVector(way, -b.box.max.z);
      this.push(i, at, way, 9 * (1 - gap / reach), lake);
    }
  }

  update(dt: number, lake: Lake, terrain: SectorTerrain, scenery: DrawnSurfaces | null): void {
    const step = Math.min(dt, 0.05);
    this.clock += dt;
    this.jostle(step);
    const k = 1 + lake.unrest * 3;
    for (const b of this.boats) {
      if (b.way.lengthSq() > 1e-5 || Math.abs(b.turn) > 0.003) this.sail(b, step, lake, terrain, scenery);
      b.rolling += (-7 * b.roll - 1.2 * b.rolling) * step;
      b.roll += b.rolling * step;
      b.pitching += (-9 * b.pitch - 1.4 * b.pitching) * step;
      b.pitch += b.pitching * step;
      const t = this.clock * (0.7 + 0.5 * lake.unrest) + b.phase;
      const x = b.x + Math.sin(t * 0.31) * 0.5 * k;
      const z = b.z + Math.cos(t * 0.27) * 0.5 * k;
      const yaw = b.yaw + Math.sin(t * 0.19) * 0.14;
      b.o.position.set(x, lake.heightAt(x, z, lean) + Math.sin(t) * 0.02 * k, z);
      // They are longer than the short waves, and do not follow every one of them
      const { x: east, y: south } = lean.clampLength(0, 0.3);
      b.o.rotation.set(Math.sin(t * 0.9) * 0.012 * k - south * 0.6, yaw, Math.cos(t * 0.7) * 0.015 * k + (east * Math.cos(yaw) - south * Math.sin(yaw)) * 0.6);
      b.o.rotateX(b.roll).rotateZ(b.pitch);
    }
  }

  /** Under way: on it goes, unless a bank, a pier or a jetty is there */
  private sail(b: Boat, dt: number, lake: Lake, terrain: SectorTerrain, scenery: DrawnSurfaces | null): void {
    // One bit for every place on the outline that is aground there
    const aground = (x: number, z: number, yaw: number): number => {
      const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
      let bits = 0;
      for (let i = 0; i < OUTLINE.length; i++) {
        const [u, v] = OUTLINE[i];
        const lx = u > 0 ? u * b.box.max.x : -u * b.box.min.x;
        const lz = v > 0 ? v * b.box.max.z : -v * b.box.min.z;
        const [px, pz] = [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
        if (terrain.kindAt(px, pz) !== 'pit') bits |= 1 << i;
        else if (scenery) {
          // Only the last bit of the way out to there: it creeps, and a long probe costs
          const far = Math.hypot(px - x, pz - z);
          const near = Math.max(0, far - 0.5);
          way.set((px - x) / far, 0, (pz - z) / far);
          if (scenery.touch(from.set(x, lake.level + 0.25, z).addScaledVector(way, near), way, far - near)) bits |= 1 << i;
        }
      }
      return bits;
    };
    // Whatever already touches does not hold it, or it could never get away
    const was = (b.aground ??= aground(b.x, b.z, b.yaw));
    let there = was;
    const free = (x: number, z: number, yaw: number): boolean => {
      const bits = aground(x, z, yaw);
      if (bits & ~was) return false;
      there = bits;
      return true;
    };
    const [x, z, yaw] = [b.x + b.way.x * dt, b.z + b.way.y * dt, b.yaw + b.turn * dt];
    if (free(x, z, yaw)) {
      b.x = x;
      b.z = z;
      b.yaw = yaw;
    } else {
      // Along the bank if it can, back off it if not
      if (free(b.x, b.z, yaw)) b.yaw = yaw;
      else b.turn *= -0.4;
      if (free(x, b.z, b.yaw)) b.x = x;
      else b.way.x *= -0.4;
      if (free(b.x, z, b.yaw)) b.z = z;
      else b.way.y *= -0.4;
    }
    b.aground = there;
    b.way.multiplyScalar(Math.exp(-DRAG * dt));
    b.turn *= Math.exp(-TURN_DRAG * dt);
    const speed = b.way.length();
    if (speed > 0.12 && (b.wake -= dt) <= 0) {
      b.wake = 0.16;
      const bow = b.box.max.z / speed;
      lake.stir(b.x + b.way.x * bow, b.z + b.way.y * bow, b.box.max.z * 0.6, Math.min(0.06, speed * 0.04), Math.min(0.4, speed * 0.3));
    }
  }

  /** Two that run into each other share their way. A hull is three circles in a row. */
  private jostle(dt: number): void {
    const moves = (b: Boat): boolean => b.way.lengthSq() > 4e-4;
    for (let i = 0; i < this.boats.length; i++) {
      for (let j = i + 1; j < this.boats.length; j++) {
        const a = this.boats[i];
        const b = this.boats[j];
        if (!moves(a) && !moves(b)) continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) > a.box.max.x + b.box.max.x + 1) continue;
        const [ra, rb] = [a.box.max.z, b.box.max.z];
        let deep = 0;
        let nx = 0;
        let nz = 0;
        for (let m = -1; m <= 1; m++) {
          for (let n = -1; n <= 1; n++) {
            const [sa, sb] = [m * Math.max(0, a.box.max.x - ra), n * Math.max(0, b.box.max.x - rb)];
            const dx = b.x + sb * Math.cos(b.yaw) - a.x - sa * Math.cos(a.yaw);
            const dz = b.z - sb * Math.sin(b.yaw) - a.z + sa * Math.sin(a.yaw);
            const d = Math.hypot(dx, dz);
            if (ra + rb - d > deep && d > 0) {
              deep = ra + rb - d;
              nx = dx / d;
              nz = dz / d;
            }
          }
        }
        if (deep === 0) continue;
        const closing = (b.way.x - a.way.x) * nx + (b.way.y - a.way.y) * nz;
        const give = (closing < 0 ? (-1.4 * closing) / (1 / a.mass + 1 / b.mass) : 0) + deep * dt * Math.min(a.mass, b.mass);
        a.way.x -= (nx * give) / a.mass;
        a.way.y -= (nz * give) / a.mass;
        b.way.x += (nx * give) / b.mass;
        b.way.y += (nz * give) / b.mass;
      }
    }
  }
}
