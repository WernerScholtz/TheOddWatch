import * as THREE from 'three';

/** What the abilities draw in the world: Oona's arc, the hunter's line, the marks and pins on aliens */

const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const side = new THREE.Vector3();
const lift = new THREE.Vector3();

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------------------------------------------- arc

export interface ArcRun {
  from: THREE.Vector3;
  to: THREE.Vector3;
  /** 1 = the full current */
  power: number;
}

/** An electric arc as ribbons that face the camera, soft at the edges and white in the middle; jumps every frame */
export class ArcBeam {
  readonly mesh: THREE.Mesh;
  private static readonly SEG = 14;
  private static readonly RUNS = 5;
  private static readonly STRANDS = 3;
  private readonly pos: Float32Array;
  private readonly geo = new THREE.BufferGeometry();

  constructor() {
    const { SEG, RUNS, STRANDS } = ArcBeam;
    const strips = RUNS * STRANDS;
    const verts = strips * (SEG + 1) * 2;
    this.pos = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2);
    const index: number[] = [];
    for (let s = 0; s < strips; s++) {
      for (let i = 0; i <= SEG; i++) {
        const k = (s * (SEG + 1) + i) * 2;
        uv.set([i / SEG, 0, i / SEG, 1], k * 2);
        if (i < SEG) index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(index);
    const map = canvasTexture(8, 64, (g) => {
      const grad = g.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, 'rgb(0,0,0)');
      grad.addColorStop(0.3, 'rgb(18,40,74)');
      grad.addColorStop(0.44, 'rgb(96,168,255)');
      grad.addColorStop(0.5, 'rgb(255,255,255)');
      grad.addColorStop(0.56, 'rgb(96,168,255)');
      grad.addColorStop(0.7, 'rgb(18,40,74)');
      grad.addColorStop(1, 'rgb(0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 8, 64);
    });
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.9, 2.1, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  hide(): void {
    this.mesh.visible = false;
  }

  draw(runs: ArcRun[], eye: THREE.Vector3): void {
    const { SEG, RUNS, STRANDS } = ArcBeam;
    this.mesh.visible = runs.length > 0;
    if (!runs.length) return;
    let o = 0;
    for (let r = 0; r < RUNS; r++) {
      const run = runs[r];
      for (let s = 0; s < STRANDS; s++) {
        if (!run) {
          this.pos.fill(0, o, o + (SEG + 1) * 6);
          o += (SEG + 1) * 6;
          continue;
        }
        v1.subVectors(run.to, run.from);
        const len = v1.length() || 0.001;
        v1.divideScalar(len);
        // A frame across the arc to throw it about in
        side.crossVectors(v1, Math.abs(v1.y) > 0.9 ? v2.set(1, 0, 0) : UP).normalize();
        lift.crossVectors(side, v1);
        const amp = Math.min(0.5, 0.05 + len * 0.035) * (s === 0 ? 0.6 : 1.5);
        const width = (s === 0 ? 0.17 : 0.07) * (0.7 + 0.3 * run.power) * (0.75 + Math.random() * 0.5);
        let a = 0;
        let b = 0;
        for (let i = 0; i <= SEG; i++) {
          const k = i / SEG;
          const free = Math.sin(k * Math.PI);
          a = a * 0.55 + (Math.random() - 0.5) * amp * 1.6;
          b = b * 0.55 + (Math.random() - 0.5) * amp * 1.6;
          v2.lerpVectors(run.from, run.to, k).addScaledVector(side, a * free).addScaledVector(lift, b * free);
          v3.subVectors(eye, v2).cross(v1).normalize().multiplyScalar(width * (0.55 + 0.45 * free));
          this.pos[o++] = v2.x - v3.x;
          this.pos[o++] = v2.y - v3.y;
          this.pos[o++] = v2.z - v3.z;
          this.pos[o++] = v2.x + v3.x;
          this.pos[o++] = v2.y + v3.y;
          this.pos[o++] = v2.z + v3.z;
        }
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------------------------------- line

/** A line of plaited sinew with a barb of bone on its end */
export class HunterLine {
  readonly group = new THREE.Group();
  private readonly rope: THREE.InstancedMesh;
  private readonly barb: THREE.Mesh;
  private static readonly SEG = 18;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();

  constructor() {
    const geo = new THREE.CylinderGeometry(0.021, 0.021, 1, 7, 1);
    geo.rotateX(Math.PI / 2);
    this.rope = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x9a7bb5, roughness: 0.75, emissive: 0x5a2f8a, emissiveIntensity: 0.7 }), HunterLine.SEG);
    this.rope.frustumCulled = false;
    this.rope.castShadow = true;
    const parts = new THREE.LatheGeometry([[0.0, 0.34], [0.03, 0.2], [0.075, 0.06], [0.03, 0.09], [0.026, -0.12], [0.036, -0.14], [0.0, -0.16]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
    parts.rotateX(Math.PI / 2);
    this.barb = new THREE.Mesh(parts, new THREE.MeshStandardMaterial({ color: 0xe6dcc2, roughness: 0.55 }));
    this.barb.castShadow = true;
    this.group.add(this.rope, this.barb);
    this.group.visible = false;
  }

  hide(): void {
    this.group.visible = false;
  }

  /** `slack` in metres is how far the middle hangs or whips */
  draw(from: THREE.Vector3, to: THREE.Vector3, slack: number, t: number): void {
    this.group.visible = true;
    const n = HunterLine.SEG;
    const at = (k: number, out: THREE.Vector3): THREE.Vector3 => {
      const free = Math.sin(k * Math.PI);
      out.lerpVectors(from, to, k);
      out.y -= free * slack;
      out.x += Math.sin(k * 14 - t * 40) * slack * 0.22 * free;
      return out;
    };
    for (let i = 0; i < n; i++) {
      at(i / n, v1);
      at((i + 1) / n, v2);
      v3.subVectors(v2, v1);
      const len = v3.length();
      this.q.setFromUnitVectors(side.set(0, 0, 1), v3.divideScalar(len || 1));
      this.m.compose(v1.add(v2).multiplyScalar(0.5), this.q, this.s.set(1, 1, len));
      this.rope.setMatrixAt(i, this.m);
    }
    this.rope.instanceMatrix.needsUpdate = true;
    this.barb.position.copy(to);
    this.barb.quaternion.setFromUnitVectors(side.set(0, 0, 1), v3.subVectors(to, from).normalize());
  }
}

// ---------------------------------------------------------------------------------------------------- marks

export interface Marked {
  x: number;
  y: number;
  z: number;
  /** 0 to 1: how fresh */
  life: number;
}

/** Four narrow eyes over whatever the hunter has hit, drawn over walls */
export class HuntMarks {
  readonly group = new THREE.Group();
  private readonly pool: THREE.Sprite[] = [];

  constructor() {
    const map = canvasTexture(128, 128, (g) => {
      g.translate(64, 64);
      g.shadowColor = '#a05cff';
      g.shadowBlur = 12;
      g.fillStyle = '#e9d6ff';
      for (const s of [-1, 1]) {
        for (const [x, y, w, h, tilt] of [[25, -10, 20, 7, 0.38], [18, 13, 13, 5, 0.3]]) {
          g.save();
          g.translate(s * x, y);
          g.rotate(s * -tilt);
          g.beginPath();
          g.moveTo(-w, 0);
          g.quadraticCurveTo(0, -h * 1.3, w, 0);
          g.quadraticCurveTo(0, h * 1.1, -w, 0);
          g.fill();
          g.restore();
        }
      }
      g.lineWidth = 4;
      g.strokeStyle = '#b98aff';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(0, 0, 54, s > 0 ? -0.55 : Math.PI - 0.55, s > 0 ? 0.55 : Math.PI + 0.55);
        g.stroke();
      }
    });
    for (let i = 0; i < 28; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      s.visible = false;
      s.renderOrder = 40;
      this.pool.push(s);
      this.group.add(s);
    }
  }

  draw(list: Marked[], eye: THREE.Vector3): void {
    this.pool.forEach((s, i) => {
      const m = list[i];
      s.visible = m !== undefined;
      if (!m) return;
      s.position.set(m.x, m.y, m.z);
      const d = Math.hypot(eye.x - m.x, eye.y - m.y, eye.z - m.z);
      s.scale.setScalar(0.55 + Math.max(0, d - 8) * 0.024 + Math.max(0, m.life - 0.9) * 6);
      s.material.opacity = Math.min(0.9, m.life * 5);
    });
  }
}

/** Rivets and thorns that hold an alien to the deck */
export class Pins {
  readonly group = new THREE.Group();
  private readonly free: Record<'rivet' | 'thorn', THREE.Mesh[]> = { rivet: [], thorn: [] };
  private readonly used: Array<{ mesh: THREE.Mesh; kind: 'rivet' | 'thorn'; until: number }> = [];
  private readonly make: Record<'rivet' | 'thorn', () => THREE.Mesh>;

  constructor() {
    const rivet = new THREE.LatheGeometry([[0, 0.12], [0.05, 0.11], [0.088, 0.075], [0.1, 0.03], [0.1, 0.0], [0.045, 0.0], [0.045, -0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    const hot = new THREE.MeshStandardMaterial({ color: 0x7a4a38, roughness: 0.5, metalness: 0.7, emissive: 0xff5a1c, emissiveIntensity: 1.3 });
    const thorn = new THREE.CylinderGeometry(0.012, 0.07, 1.5, 8, 5);
    const p = thorn.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.pow((p.getY(i) + 0.75) / 1.5, 2) * 0.16);
    thorn.computeVertexNormals();
    const bone = new THREE.MeshStandardMaterial({ color: 0x4a2f5e, roughness: 0.42, metalness: 0.2, emissive: 0x9a50ff, emissiveIntensity: 0.8 });
    const of = (geo: THREE.BufferGeometry, mat: THREE.Material) => (): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      return m;
    };
    this.make = { rivet: of(rivet, hot), thorn: of(thorn, bone) };
  }

  put(kind: 'rivet' | 'thorn', x: number, y: number, z: number, lean: THREE.Vector3, until: number, scale = 1): void {
    const mesh = this.free[kind].pop() ?? this.make[kind]();
    mesh.position.set(x, y, z);
    mesh.quaternion.setFromUnitVectors(UP, v1.copy(lean).normalize());
    mesh.rotateY(Math.random() * 6);
    mesh.scale.setScalar(scale);
    this.group.add(mesh);
    this.used.push({ mesh, kind, until });
  }

  update(now: number): void {
    for (let i = this.used.length - 1; i >= 0; i--) {
      const u = this.used[i];
      if (now < u.until) continue;
      this.used.splice(i, 1);
      this.group.remove(u.mesh);
      this.free[u.kind].push(u.mesh);
    }
  }

  clear(): void {
    this.update(Infinity);
  }
}

/** Lemon soap, as it lies on a deck: a film with bubbles, thin at the edge */
/** Deck plates that have had a forklift jump on them */
export function crackTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    const rnd = ((n) => () => (n = (n * 16807) % 2147483647) / 2147483647)(7741);
    const dust = g.createRadialGradient(256, 256, 10, 256, 256, 250);
    dust.addColorStop(0, 'rgba(24,20,17,0.62)');
    dust.addColorStop(0.35, 'rgba(38,33,28,0.3)');
    dust.addColorStop(1, 'rgba(38,33,28,0)');
    g.fillStyle = dust;
    g.fillRect(0, 0, 512, 512);
    g.lineCap = 'round';
    const crack = (x: number, y: number, way: number, wide: number, left: number): void => {
      while (left > 0 && wide > 0.4) {
        const step = 7 + rnd() * 17;
        way += (rnd() - 0.5) * 0.85;
        const nx = x + Math.cos(way) * step;
        const ny = y + Math.sin(way) * step;
        // A lit lip beside the dark, or it is only a line
        g.strokeStyle = 'rgba(214,200,180,0.32)';
        g.lineWidth = wide * 0.8;
        g.beginPath();
        g.moveTo(x + 1.6, y + 1.8);
        g.lineTo(nx + 1.6, ny + 1.8);
        g.stroke();
        g.strokeStyle = 'rgba(10,8,7,0.92)';
        g.lineWidth = wide;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        if (rnd() < 0.24) crack(nx, ny, way + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.5), wide * 0.6, left * 0.5);
        x = nx;
        y = ny;
        left -= step;
        wide *= 0.93;
      }
    };
    // Where each fork went in
    for (const fx of [214, 298]) {
      g.fillStyle = 'rgba(8,6,5,0.9)';
      g.fillRect(fx - 15, 222, 11, 66);
      g.fillRect(fx + 5, 222, 11, 66);
      for (let i = 0; i < 9; i++) crack(fx + (rnd() - 0.5) * 20, 256 + (rnd() - 0.5) * 60, (i / 9) * Math.PI * 2 + rnd() * 0.5, 5.4 + rnd() * 2.4, 90 + rnd() * 120);
    }
  });
}

export function soapTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 256, (g) => {
    const blob = (x: number, y: number, r: number, a: number): void => {
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(225,246,255,${a})`);
      grad.addColorStop(0.75, `rgba(214,240,250,${a * 0.75})`);
      grad.addColorStop(1, 'rgba(214,240,250,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    };
    blob(128, 128, 104, 0.42);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const r = 48 + (i % 4) * 15;
      blob(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 24 + (i % 3) * 11, 0.3);
    }
    for (let i = 0; i < 150; i++) {
      const a = i * 2.39996;
      const d = Math.sqrt(i / 150) * 106;
      const r = 2 + ((i * 7) % 11) * 0.85;
      const x = 128 + Math.cos(a) * d;
      const y = 128 + Math.sin(a) * d;
      g.strokeStyle = `rgba(255,255,255,${0.35 + ((i * 3) % 5) * 0.1})`;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.arc(x - r * 0.35, y - r * 0.4, Math.max(0.7, r * 0.18), 0, 7);
      g.fill();
    }
  });
}
