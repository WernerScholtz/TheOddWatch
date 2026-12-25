import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SectorTerrain } from '../world/terrain';

// ---------------------------------------------------------------------------
// LED round counter on the back of every sentry
// ---------------------------------------------------------------------------

const GLYPHS = '0123456789- ';
/** Lit segments per glyph: top, top-left, top-right, middle, bottom-left, bottom-right, bottom */
const SEGMENTS: Record<string, string> = {
  '0': '1110111',
  '1': '0010010',
  '2': '1011101',
  '3': '1011011',
  '4': '0111010',
  '5': '1101011',
  '6': '1101111',
  '7': '1010010',
  '8': '1111111',
  '9': '1111011',
  '-': '0001000',
  ' ': '0000000',
};

let digitAtlas: THREE.CanvasTexture | null = null;

function getDigitAtlas(): THREE.CanvasTexture {
  if (digitAtlas) return digitAtlas;
  const cw = 48;
  const ch = 80;
  const cv = document.createElement('canvas');
  cv.width = cw * GLYPHS.length;
  cv.height = ch;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#050505';
  g.fillRect(0, 0, cv.width, ch);
  const bar = (x: number, y: number, horizontal: boolean): void => {
    const l = horizontal ? 24 : 26;
    const t = 3.6;
    g.beginPath();
    if (horizontal) {
      g.moveTo(x, y);
      g.lineTo(x + t, y - t);
      g.lineTo(x + l - t, y - t);
      g.lineTo(x + l, y);
      g.lineTo(x + l - t, y + t);
      g.lineTo(x + t, y + t);
    } else {
      g.moveTo(x, y);
      g.lineTo(x + t, y + t);
      g.lineTo(x + t, y + l - t);
      g.lineTo(x, y + l);
      g.lineTo(x - t, y + l - t);
      g.lineTo(x - t, y + t);
    }
    g.fill();
  };
  [...GLYPHS].forEach((ch2, i) => {
    const ox = i * cw + 12;
    const on = SEGMENTS[ch2];
    const segs: Array<[number, number, boolean]> = [
      [ox, 12, true], [ox, 13, false], [ox + 24, 13, false], [ox, 40, true], [ox, 41, false], [ox + 24, 41, false], [ox, 68, true],
    ];
    segs.forEach(([x, y, h], k) => {
      const lit = on[k] === '1';
      g.shadowBlur = lit ? 7 : 0;
      g.shadowColor = '#ffffff';
      g.fillStyle = lit ? '#ffffff' : '#141414';
      bar(x, y, h);
    });
  });
  digitAtlas = new THREE.CanvasTexture(cv);
  digitAtlas.colorSpace = THREE.SRGBColorSpace;
  digitAtlas.anisotropy = 4;
  return digitAtlas;
}

let digitMat: THREE.MeshBasicMaterial | null = null;
let housingMat: THREE.MeshStandardMaterial | null = null;
let housingGeo: THREE.BufferGeometry | null = null;

/**
 * Where the counter hangs on the head. The tail of the gun swings through 0.87 m round its pivot and reaches down in
 * front of the power pack when the gun looks up, so the counter stands clear behind all of that, on two arms. Any
 * closer and the tail covers the digits.
 */
const COUNTER = { y: 0.33, z: -1.02, tilt: 0.35 };

/** The box round the digits and the two arms that carry it, in the frame of the counter */
function counterHousing(): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(0.66, 0.38, 0.09);
  box.translate(0, 0, 0.05);
  // Level arms from the power pack to the sides of the box, wide enough apart for the tail to pass between them
  const from = -0.46;
  const to = COUNTER.z - 0.02;
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.BoxGeometry(0.05, 0.11, from - to);
    arm.translate(side * 0.352, 0.25 - COUNTER.y, (from + to) / 2 - COUNTER.z);
    arm.rotateX(-COUNTER.tilt);
    return arm;
  });
  const all = mergeGeometries([box, ...arms])!;
  for (const g of [box, ...arms]) g.dispose();
  return all;
}

export class AmmoCounter {
  public readonly root = new THREE.Group();
  private readonly geo = new THREE.BufferGeometry();
  private readonly uv: THREE.BufferAttribute;
  private readonly col: THREE.BufferAttribute;
  private text = '';
  private tint = -1;

  constructor() {
    digitMat ??= new THREE.MeshBasicMaterial({ map: getDigitAtlas(), vertexColors: true, fog: false });
    housingMat ??= new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.5, metalness: 0.7 });
    housingGeo ??= counterHousing();
    const pos: number[] = [];
    const idx: number[] = [];
    const w = 0.185;
    const h = 0.29;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.195;
      // Faces -Z, so it reads left to right for someone standing behind the gun
      pos.push(-x + w / 2, -h / 2, 0, -x - w / 2, -h / 2, 0, -x - w / 2, h / 2, 0, -x + w / 2, h / 2, 0);
      const b = i * 4;
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    this.uv = new THREE.BufferAttribute(new Float32Array(24), 2);
    this.col = new THREE.BufferAttribute(new Float32Array(36), 3);
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.geo.setAttribute('uv', this.uv);
    this.geo.setAttribute('color', this.col);
    this.geo.setIndex(idx);
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.castShadow = false;
    this.root.add(housing, new THREE.Mesh(this.geo, digitMat));
    this.root.position.set(0, COUNTER.y, COUNTER.z);
    this.root.rotation.x = COUNTER.tilt;
    this.show('---', 0);
  }

  /** tint: 0 red, 1 amber, 2 green */
  private show(text: string, tint: number): void {
    if (text === this.text && tint === this.tint) return;
    this.text = text;
    this.tint = tint;
    const c = tint === 0 ? [2.6, 0.16, 0.08] : tint === 1 ? [2.2, 1.0, 0.12] : [0.35, 2.0, 0.75];
    for (let i = 0; i < 3; i++) {
      const g = GLYPHS.indexOf(text[i] ?? ' ');
      const u0 = (g + 0.02) / GLYPHS.length;
      const u1 = (g + 0.98) / GLYPHS.length;
      const b = i * 4;
      this.uv.setXY(b, u0, 0);
      this.uv.setXY(b + 1, u1, 0);
      this.uv.setXY(b + 2, u1, 1);
      this.uv.setXY(b + 3, u0, 1);
      for (let k = 0; k < 4; k++) this.col.setXYZ(b + k, c[0], c[1], c[2]);
    }
    this.uv.needsUpdate = true;
    this.col.needsUpdate = true;
  }

  public update(ammo: number, max: number, reloading: boolean, time: number): void {
    if (reloading) {
      this.show(Math.sin(time * 9) > 0 ? '---' : '   ', 0);
      return;
    }
    const frac = ammo / Math.max(1, max);
    const low = frac <= 0.2;
    if (low && Math.sin(time * 14) < -0.55) {
      this.show('   ', 0);
      return;
    }
    this.show(String(Math.ceil(ammo)).padStart(3, '0'), low ? 0 : frac <= 0.5 ? 1 : 2);
  }

  public dispose(): void {
    this.root.removeFromParent();
    this.geo.dispose();
  }
}

// ---------------------------------------------------------------------------
// Laser sights
// ---------------------------------------------------------------------------

/** Thin red aiming lines for every sentry, drawn in one call */
export class LaserSights {
  public readonly group = new THREE.Group();
  private readonly max = 72;
  private readonly lineGeo = new THREE.BufferGeometry();
  private readonly dotGeo = new THREE.BufferGeometry();
  private readonly linePos: THREE.BufferAttribute;
  private readonly lineCol: THREE.BufferAttribute;
  private readonly dotPos: THREE.BufferAttribute;
  private count = 0;

  constructor() {
    this.linePos = new THREE.BufferAttribute(new Float32Array(this.max * 6), 3);
    this.lineCol = new THREE.BufferAttribute(new Float32Array(this.max * 6), 3);
    this.dotPos = new THREE.BufferAttribute(new Float32Array(this.max * 3), 3);
    this.linePos.setUsage(THREE.DynamicDrawUsage);
    this.lineCol.setUsage(THREE.DynamicDrawUsage);
    this.dotPos.setUsage(THREE.DynamicDrawUsage);
    this.lineGeo.setAttribute('position', this.linePos);
    this.lineGeo.setAttribute('color', this.lineCol);
    this.dotGeo.setAttribute('position', this.dotPos);
    const lines = new THREE.LineSegments(
      this.lineGeo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const g = cv.getContext('2d')!;
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,220,210,1)');
    r.addColorStop(0.25, 'rgba(255,50,30,0.9)');
    r.addColorStop(1, 'rgba(255,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
    const dots = new THREE.Points(
      this.dotGeo,
      new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 0.34, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    lines.frustumCulled = dots.frustumCulled = false;
    lines.renderOrder = dots.renderOrder = 6;
    this.group.add(lines, dots);
  }

  public begin(): void {
    this.count = 0;
  }

  public add(from: THREE.Vector3, to: THREE.Vector3, power: number): void {
    if (this.count >= this.max) return;
    const i = this.count++;
    this.linePos.setXYZ(i * 2, from.x, from.y, from.z);
    this.linePos.setXYZ(i * 2 + 1, to.x, to.y, to.z);
    this.lineCol.setXYZ(i * 2, power, power * 0.08, power * 0.05);
    this.lineCol.setXYZ(i * 2 + 1, power * 0.35, power * 0.02, power * 0.01);
    this.dotPos.setXYZ(i, to.x, to.y, to.z);
  }

  public end(): void {
    this.lineGeo.setDrawRange(0, this.count * 2);
    this.dotGeo.setDrawRange(0, this.count);
    this.linePos.needsUpdate = this.lineCol.needsUpdate = this.dotPos.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// Ejected brass
// ---------------------------------------------------------------------------

/** Spent casings that arc out of the breech, bounce on the deck and roll to rest */
export class CasingPool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly n = 180;
  private next = 0;
  private readonly p = new Float32Array(this.n * 3);
  private readonly v = new Float32Array(this.n * 3);
  private readonly rot = new Float32Array(this.n * 2);
  private readonly life = new Float32Array(this.n).fill(99);
  private readonly rest = new Uint8Array(this.n).fill(1);
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly s = new THREE.Vector3();
  private readonly t = new THREE.Vector3();
  private static readonly LIFE = 7;

  constructor(private readonly onBounce: (x: number, y: number, z: number) => void) {
    const geo = new THREE.CylinderGeometry(0.034, 0.038, 0.2, 7);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.28, metalness: 0.95 }), this.n);
    this.mesh.frustumCulled = false;
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.m);
  }

  public eject(from: THREE.Vector3, vx: number, vy: number, vz: number): void {
    const i = this.next;
    this.next = (this.next + 1) % this.n;
    this.p.set([from.x, from.y, from.z], i * 3);
    this.v.set([vx + (Math.random() - 0.5) * 0.9, vy + Math.random() * 1.2, vz + (Math.random() - 0.5) * 0.9], i * 3);
    this.rot[i * 2] = Math.random() * 6;
    this.rot[i * 2 + 1] = Math.random() * 6;
    this.life[i] = 0;
    this.rest[i] = 0;
  }

  public update(dt: number, terrain: SectorTerrain): void {
    let dirty = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] > CasingPool.LIFE) continue;
      dirty = true;
      this.life[i] += dt;
      const k = i * 3;
      if (!this.rest[i]) {
        this.v[k + 1] -= 17 * dt;
        this.p[k] += this.v[k] * dt;
        this.p[k + 1] += this.v[k + 1] * dt;
        this.p[k + 2] += this.v[k + 2] * dt;
        this.rot[i * 2] += 13 * dt;
        this.rot[i * 2 + 1] += 9 * dt;
        const floor = terrain.heightAt(this.p[k], this.p[k + 2]) + 0.045;
        if (this.p[k + 1] < floor && this.p[k + 1] > floor - 1.2) {
          this.p[k + 1] = floor;
          if (this.v[k + 1] < -1.6) {
            this.onBounce(this.p[k], floor, this.p[k + 2]);
            this.v[k + 1] *= -0.36;
            this.v[k] *= 0.6;
            this.v[k + 2] *= 0.6;
          } else {
            this.rest[i] = 1;
            this.rot[i * 2] = Math.PI / 2;
          }
        } else if (this.p[k + 1] < floor - 1.2) this.life[i] = 99;
      }
      const fade = Math.max(0, Math.min(1, (CasingPool.LIFE - this.life[i]) * 1.4));
      this.e.set(this.rot[i * 2], this.rot[i * 2 + 1], 0, 'YXZ');
      this.q.setFromEuler(this.e);
      this.m.compose(this.t.set(this.p[k], this.p[k + 1], this.p[k + 2]), this.q, this.s.setScalar(fade));
      this.mesh.setMatrixAt(i, this.m);
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
