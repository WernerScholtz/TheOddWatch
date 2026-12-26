import * as THREE from 'three';

/**
 * Pooled camera-facing multi-strand lightning renderer.
 * Draws all combat arc discharges (parallel braided arcs + branching filaments)
 * and idle/charging pylon micro-arcs in ONE dynamic draw call with zero per-frame
 * geometry or material allocations.
 */

const UP = new THREE.Vector3(0, 1, 0);
const ALT_UP = new THREE.Vector3(1, 0, 0);
const vDir = new THREE.Vector3();
const vSide = new THREE.Vector3();
const vLift = new THREE.Vector3();
const vPt = new THREE.Vector3();
const vPrev = new THREE.Vector3();
const vNext = new THREE.Vector3();
const vTang = new THREE.Vector3();
const vRight = new THREE.Vector3();
const vForkFrom = new THREE.Vector3();
const vForkTo = new THREE.Vector3();
const cCore = new THREE.Color();
const cOuter = new THREE.Color();
const cWhite = new THREE.Color(0xffffff);

export interface LightningBoltOptions {
  color?: string | number;
  /** Number of parallel braided arcs between endpoints (default 3) */
  strands?: number;
  /** Number of branching mini-filaments splitting off mid-arc (default 2) */
  forks?: number;
  /** Width of the core ribbon in metres (default 0.2) */
  width?: number;
  /** Radial spread of parallel outer arcs around the axis (default 0.5) */
  spread?: number;
  /** Jagged displacement amplitude in metres (default 0.5) */
  jitter?: number;
  /** Bolt lifetime in seconds (default 0.24) */
  maxLife?: number;
  /** Intensity multiplier for additive glow (default 1.0) */
  intensity?: number;
}

interface ActiveBolt {
  from: THREE.Vector3;
  to: THREE.Vector3;
  life: number;
  maxLife: number;
  strands: number;
  forks: number;
  width: number;
  spread: number;
  jitter: number;
  intensity: number;
  color: THREE.Color;
  seed: number;
  stepTimer: number;
}

interface IdleArc {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  width: number;
  jitter: number;
  r: number;
  g: number;
  b: number;
  seed: number;
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hashSigned(n: number): number {
  return hash01(n) * 2 - 1;
}

function createLightningTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 64;
  const g = cv.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, 'rgb(0,0,0)');
  grad.addColorStop(0.14, 'rgb(8,22,64)');
  grad.addColorStop(0.32, 'rgb(42,132,230)');
  grad.addColorStop(0.45, 'rgb(168,236,255)');
  grad.addColorStop(0.5, 'rgb(255,255,255)');
  grad.addColorStop(0.55, 'rgb(168,236,255)');
  grad.addColorStop(0.68, 'rgb(42,132,230)');
  grad.addColorStop(0.86, 'rgb(8,22,64)');
  grad.addColorStop(1.0, 'rgb(0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LightningArcPool {
  readonly mesh: THREE.Mesh;

  private static readonly SEG = 10;
  private static readonly MAX_STRIPS = 380;
  private static readonly MAX_BOLTS = 64;
  private static readonly MAX_IDLE = 160;
  private static readonly REFORK_INTERVAL = 0.032;

  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly map: THREE.CanvasTexture;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;

  private readonly bolts: ActiveBolt[] = [];
  private readonly idleArcs: IdleArc[] = [];
  private idleCount = 0;
  private nextSeed = 1;

  // Scratch polyline points for one strip (SEG + 1 vectors, zero allocations)
  private readonly linePts: THREE.Vector3[];

  constructor() {
    const { SEG, MAX_STRIPS, MAX_IDLE } = LightningArcPool;
    const vertsPerStrip = (SEG + 1) * 2;
    const totalVerts = MAX_STRIPS * vertsPerStrip;

    this.pos = new Float32Array(totalVerts * 3);
    this.col = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const indices = new Uint16Array(MAX_STRIPS * SEG * 6);

    let idx = 0;
    for (let s = 0; s < MAX_STRIPS; s++) {
      const base = s * vertsPerStrip;
      for (let i = 0; i <= SEG; i++) {
        const k = base + i * 2;
        const u = i / SEG;
        uv[k * 2] = u;
        uv[k * 2 + 1] = 0;
        uv[(k + 1) * 2] = u;
        uv[(k + 1) * 2 + 1] = 1;
        if (i < SEG) {
          indices[idx++] = k;
          indices[idx++] = k + 1;
          indices[idx++] = k + 2;
          indices[idx++] = k + 2;
          indices[idx++] = k + 1;
          indices[idx++] = k + 3;
        }
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.posAttr);
    this.geo.setAttribute('color', this.colAttr);
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geo.setDrawRange(0, 0);

    this.map = createLightningTexture();
    this.mat = new THREE.MeshBasicMaterial({
      map: this.map,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;

    this.linePts = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
    for (let i = 0; i < MAX_IDLE; i++) {
      this.idleArcs.push({
        fromX: 0,
        fromY: 0,
        fromZ: 0,
        toX: 0,
        toY: 0,
        toZ: 0,
        width: 0.08,
        jitter: 0.14,
        r: 1,
        g: 1,
        b: 1,
        seed: 1,
      });
    }
  }

  /** Clears queued per-frame idle/charge micro-arcs before towers submit fresh ones */
  beginFrame(): void {
    this.idleCount = 0;
  }

  /** Spawns a persistent multi-strand combat lightning discharge with parallel arcs and forks */
  spawnBolt(from: THREE.Vector3, to: THREE.Vector3, opts: LightningBoltOptions = {}): void {
    if (this.bolts.length >= LightningArcPool.MAX_BOLTS) {
      this.bolts.shift();
    }
    const color = new THREE.Color(opts.color ?? '#5ce6ff');
    this.bolts.push({
      from: from.clone(),
      to: to.clone(),
      life: 0,
      maxLife: opts.maxLife ?? 0.24,
      strands: Math.max(1, opts.strands ?? 3),
      forks: Math.max(0, opts.forks ?? 2),
      width: opts.width ?? 0.2,
      spread: opts.spread ?? 0.5,
      jitter: opts.jitter ?? 0.52,
      intensity: opts.intensity ?? 1.0,
      color,
      seed: this.nextSeed++ * 13.73,
      stepTimer: LightningArcPool.REFORK_INTERVAL,
    });
  }

  /** Queues a single-frame idle/charge crackling micro-arc (zero allocations) */
  addIdleArc(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    width: number,
    jitter: number,
    r: number,
    g: number,
    b: number,
    seed: number
  ): void {
    if (this.idleCount >= LightningArcPool.MAX_IDLE) return;
    const slot = this.idleArcs[this.idleCount++];
    slot.fromX = fromX;
    slot.fromY = fromY;
    slot.fromZ = fromZ;
    slot.toX = toX;
    slot.toY = toY;
    slot.toZ = toZ;
    slot.width = width;
    slot.jitter = jitter;
    slot.r = r;
    slot.g = g;
    slot.b = b;
    slot.seed = seed;
  }

  /** Advances active bolts and uploads all ribbon quads in one draw call */
  update(dt: number, eye: THREE.Vector3): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life += safeDt;
      if (b.life >= b.maxLife) {
        this.bolts.splice(i, 1);
        continue;
      }
      b.stepTimer -= safeDt;
      if (b.stepTimer <= 0) {
        b.stepTimer = LightningArcPool.REFORK_INTERVAL * (0.8 + Math.random() * 0.45);
        b.seed += 17.31;
      }
    }

    let stripCount = 0;

    // 1. Render combat discharge bolts (core + braided parallel arcs + branching forks)
    for (let bi = 0; bi < this.bolts.length && stripCount < LightningArcPool.MAX_STRIPS; bi++) {
      const b = this.bolts[bi];
      const t = b.life / b.maxLife;
      // Sharp electric flash at birth, brief intense sustain, crisp crackling decay
      const envelope = t < 0.14 ? 1.0 + (1 - t / 0.14) * 0.55 : Math.pow(Math.max(0, 1 - (t - 0.14) / 0.86), 1.35);
      const strobe = 0.78 + 0.36 * hash01(b.seed * 3.1 + Math.floor(b.life * 75));
      const gain = envelope * strobe * b.intensity;

      vDir.subVectors(b.to, b.from);
      const len = vDir.length();
      if (len < 0.02) continue;
      vDir.divideScalar(len);
      vSide.crossVectors(vDir, Math.abs(vDir.y) > 0.92 ? ALT_UP : UP).normalize();
      vLift.crossVectors(vSide, vDir).normalize();

      const lenScale = Math.min(1.6, Math.max(0.35, len / 7.5));
      const baseAmp = b.jitter * lenScale;

      cCore.copy(b.color).lerp(cWhite, 0.58);
      cOuter.copy(b.color);

      // Parallel braided strands: s === 0 is thick blazing core, s >= 1 are wild outer arcs
      for (let s = 0; s < b.strands && stripCount < LightningArcPool.MAX_STRIPS; s++) {
        const isCore = s === 0;
        const strandSeed = b.seed + s * 29.17;
        const angle = isCore ? 0 : ((s - 1) / Math.max(1, b.strands - 1)) * Math.PI * 2 + hash01(strandSeed) * 1.4;
        const twist = isCore ? 0 : (s % 2 === 0 ? 1 : -1) * (1.2 + hash01(strandSeed + 4.3) * 1.6);
        const bow = isCore ? 0 : b.spread * lenScale * (0.65 + 0.55 * hash01(strandSeed + 9.1));
        const amp = baseAmp * (isCore ? 0.58 : 1.32);

        const segs = LightningArcPool.SEG;
        let offA = 0;
        let offB = 0;
        for (let i = 0; i <= segs; i++) {
          const k = i / segs;
          const free = Math.sin(k * Math.PI);
          if (i === 0 || i === segs) {
            offA = 0;
            offB = 0;
          } else {
            offA = offA * 0.32 + hashSigned(strandSeed + i * 7.13) * amp;
            offB = offB * 0.32 + hashSigned(strandSeed + i * 11.47 + 50.3) * amp;
          }
          const aNow = angle + twist * k;
          const bowA = Math.cos(aNow) * bow * free;
          const bowB = Math.sin(aNow) * bow * free;

          this.linePts[i]
            .lerpVectors(b.from, b.to, k)
            .addScaledVector(vSide, bowA + offA * free)
            .addScaledVector(vLift, bowB + offB * free);
        }

        const w = b.width * (isCore ? 1.25 : 0.62 + 0.25 * hash01(strandSeed + 2.7)) * (0.68 + 0.32 * envelope);
        const bright = gain * (isCore ? 2.35 : 1.55);
        const col = isCore ? cCore : cOuter;
        this.emitRibbon(stripCount++, eye, w, col.r * bright, col.g * bright, col.b * bright, false);

        // Save mid-points from primary core for branching mini-filaments
        if (isCore && b.forks > 0) {
          for (let f = 0; f < b.forks && stripCount < LightningArcPool.MAX_STRIPS; f++) {
            const fSeed = b.seed + 211.3 + f * 41.9;
            const segIdx = Math.min(segs - 2, Math.max(2, Math.floor((0.2 + hash01(fSeed) * 0.58) * segs)));
            vForkFrom.copy(this.linePts[segIdx]);
            const fAng = hash01(fSeed + 3.7) * Math.PI * 2;
            const fLen = (0.75 + hash01(fSeed + 7.2) * 1.45) * lenScale;
            const fwd = 0.25 + hash01(fSeed + 12.1) * 0.55;
            vForkTo
              .copy(vForkFrom)
              .addScaledVector(vDir, fLen * fwd)
              .addScaledVector(vSide, Math.cos(fAng) * fLen * 0.85)
              .addScaledVector(vLift, Math.sin(fAng) * fLen * 0.85);
            this.buildSimplePolyline(vForkFrom, vForkTo, baseAmp * 0.65, fSeed);
            const fw = b.width * 0.52 * (0.65 + 0.35 * envelope);
            const fb = gain * 1.4;
            this.emitRibbon(stripCount++, eye, fw, cOuter.r * fb, cOuter.g * fb, cOuter.b * fb, true);
          }
        }
      }
    }

    // 2. Render per-frame idle/charging pylon micro-arcs
    for (let ii = 0; ii < this.idleCount && stripCount < LightningArcPool.MAX_STRIPS; ii++) {
      const a = this.idleArcs[ii];
      vForkFrom.set(a.fromX, a.fromY, a.fromZ);
      vForkTo.set(a.toX, a.toY, a.toZ);
      this.buildSimplePolyline(vForkFrom, vForkTo, a.jitter, a.seed);
      this.emitRibbon(stripCount++, eye, a.width, a.r, a.g, a.b, false);
    }

    const active = stripCount > 0;
    this.mesh.visible = active;
    if (active) {
      this.geo.setDrawRange(0, stripCount * LightningArcPool.SEG * 6);
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
    }
  }

  private buildSimplePolyline(from: THREE.Vector3, to: THREE.Vector3, jitter: number, seed: number): void {
    vDir.subVectors(to, from);
    const len = vDir.length() || 0.001;
    vDir.divideScalar(len);
    vSide.crossVectors(vDir, Math.abs(vDir.y) > 0.92 ? ALT_UP : UP).normalize();
    vLift.crossVectors(vSide, vDir).normalize();

    const segs = LightningArcPool.SEG;
    let oa = 0;
    let ob = 0;
    for (let i = 0; i <= segs; i++) {
      const k = i / segs;
      const free = Math.sin(k * Math.PI);
      if (i === 0 || i === segs) {
        oa = 0;
        ob = 0;
      } else {
        oa = oa * 0.28 + hashSigned(seed + i * 9.31) * jitter;
        ob = ob * 0.28 + hashSigned(seed + i * 15.17 + 31.4) * jitter;
      }
      this.linePts[i]
        .lerpVectors(from, to, k)
        .addScaledVector(vSide, oa * free)
        .addScaledVector(vLift, ob * free);
    }
  }

  private emitRibbon(
    stripIndex: number,
    eye: THREE.Vector3,
    halfWidth: number,
    r: number,
    g: number,
    b: number,
    taperEnd: boolean
  ): void {
    const segs = LightningArcPool.SEG;
    let o = stripIndex * (segs + 1) * 6;
    for (let i = 0; i <= segs; i++) {
      const k = i / segs;
      vPt.copy(this.linePts[i]);
      vPrev.copy(this.linePts[Math.max(0, i - 1)]);
      vNext.copy(this.linePts[Math.min(segs, i + 1)]);
      vTang.subVectors(vNext, vPrev);
      if (vTang.lengthSq() < 1e-8) vTang.set(0, 1, 0);
      else vTang.normalize();

      vRight.subVectors(eye, vPt).cross(vTang);
      if (vRight.lengthSq() < 1e-8) vRight.set(1, 0, 0);
      else vRight.normalize();

      const profile = taperEnd ? (1 - k * 0.88) : (0.58 + 0.42 * Math.sin(k * Math.PI));
      const w = halfWidth * profile;
      const rx = vRight.x * w;
      const ry = vRight.y * w;
      const rz = vRight.z * w;

      const fade = taperEnd ? 1 - k * 0.65 : 1;
      const cr = r * fade;
      const cg = g * fade;
      const cb = b * fade;

      this.pos[o] = vPt.x - rx;
      this.pos[o + 1] = vPt.y - ry;
      this.pos[o + 2] = vPt.z - rz;
      this.col[o] = cr;
      this.col[o + 1] = cg;
      this.col[o + 2] = cb;

      this.pos[o + 3] = vPt.x + rx;
      this.pos[o + 4] = vPt.y + ry;
      this.pos[o + 5] = vPt.z + rz;
      this.col[o + 3] = cr;
      this.col[o + 4] = cg;
      this.col[o + 5] = cb;
      o += 6;
    }
  }

  clear(): void {
    this.bolts.length = 0;
    this.idleCount = 0;
    this.geo.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  dispose(): void {
    this.clear();
    this.geo.dispose();
    this.mat.dispose();
    this.map.dispose();
  }
}
