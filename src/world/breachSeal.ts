import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { injectSectorLight } from '../graphics/sectorLight';
import { fbmTileable, type TextureLibrary } from '../graphics/textures';
import type { BreachRelief } from './breachRelief';
import { placeAt, tubeThrough } from './kit';
import type { SectorTerrain } from './terrain';

/** Middle of every mouth, above the deck */
export const MOUTH_Y = 3.5;
const RADIUS = 4.1;
/** How long the hull groans before it gives way */
export const STRAIN_SECONDS = 0.55;
/** Until the skin has torn back to the lips */
const TEAR_SECONDS = 0.5;
const GRAVITY = 15;

/** Outline of the hole: never the same twice, never round */
export function holeRadius(angle: number, seed: number): number {
  const u = (angle / (Math.PI * 2) + 1) % 1;
  const lobes = fbmTileable(u, 0.5, 5, 3, 300 + seed * 17);
  // Flatter towards the deck, so walkers step straight out
  const floor = Math.max(0, -Math.sin(angle));
  return RADIUS * (0.78 + lobes * 0.42) * (1 + floor * 0.04);
}

/** Whether a spot of the wall (local X, height above the deck) lies in the hole */
export function inHole(x: number, y: number, seed: number, margin = 0): boolean {
  return Math.hypot(x, y - MOUTH_Y) < holeRadius(Math.atan2(y - MOUTH_Y, x), seed) + margin;
}

/** How far whatever is behind the hull has pushed it out; `rho` runs from the middle (0) to the rim (1) */
const bulge = (rho: number): number => 0.3 + 0.8 * Math.max(0, 1 - rho * rho);

/** Buckled hull plate with clipped corners, a visible edge and rivets */
function plateGeometry(w: number, h: number, rnd: () => number): THREE.BufferGeometry {
  const nx = 8;
  const ny = 7;
  const bendX = (rnd() - 0.35) * 0.3;
  const bendY = (rnd() - 0.35) * 0.26;
  const twist = (rnd() - 0.5) * 0.22;
  const phase = rnd() * 9;
  const lift = (u: number, v: number): number =>
    -bendX * u * u - bendY * v * v + twist * u * v + 0.025 * Math.sin(u * 5 + phase) * Math.sin(v * 4 + phase * 2);
  // Two opposite edges are torn, the others still straight from the yard
  const rag = Array.from({ length: Math.max(nx, ny) + 1 }, () => rnd() * 0.16);
  const spot = (i: number, j: number): [number, number, number] => {
    let u = (i / nx) * 2 - 1;
    let v = (j / ny) * 2 - 1;
    const corner = Math.max(0, Math.abs(u) + Math.abs(v) - 1.72);
    u -= Math.sign(u) * corner * 0.5;
    v -= Math.sign(v) * corner * 0.5;
    if (i === nx) u -= rag[j];
    if (j === 0) v += rag[i] * 0.8;
    return [(u * w) / 2, (v * h) / 2, lift(u, v)];
  };
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const THICK = 0.1;
  for (const back of [0, 1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const [x, y, z] = spot(i, j);
        pos.push(x, y, z - back * THICK);
        uv.push(x * 0.3 + 0.5, y * 0.3 + 0.5);
      }
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i;
        const b = a + 1;
        const c = a + nx + 1;
        const d = c + 1;
        if (back) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
  }
  const rim: Array<[number, number]> = [];
  for (let i = 0; i < nx; i++) rim.push([i, 0]);
  for (let j = 0; j < ny; j++) rim.push([nx, j]);
  for (let i = nx; i > 0; i--) rim.push([i, ny]);
  for (let j = ny; j > 0; j--) rim.push([0, j]);
  rim.forEach(([i, j], k) => {
    const [x0, y0, z0] = spot(i, j);
    const [x1, y1, z1] = spot(...rim[(k + 1) % rim.length]);
    const base = pos.length / 3;
    pos.push(x0, y0, z0, x1, y1, z1, x0, y0, z0 - THICK, x1, y1, z1 - THICK);
    for (let n = 0; n < 4; n++) uv.push((k % 4) * 0.2 + (n % 2) * 0.1, n < 2 ? 0 : 0.04);
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  });
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sheet.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  sheet.setIndex(idx);
  sheet.computeVertexNormals();

  const parts = [sheet];
  const rivet = new THREE.SphereGeometry(0.055, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6);
  for (let k = 0; k < 6; k++) {
    for (const v of [-0.82, 0.82]) {
      const u = -0.78 + (k / 5) * 1.46;
      parts.push(rivet.clone().translate((u * w) / 2, (v * h) / 2, lift(u, v)));
    }
  }
  const out = mergeGeometries(parts) as THREE.BufferGeometry;
  for (const g of [...parts, rivet]) g.dispose();
  return out;
}

function paint(geo: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const n = geo.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(c, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

interface Debris {
  mesh: THREE.Mesh;
  /** Where the plate sat while the hull held */
  seat: THREE.Vector3;
  seatQ: THREE.Quaternion;
  out: THREE.Vector3;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  /** Seconds it has been lying still; negative in the air */
  down: number;
  linger: number;
}

export interface SealSite {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  glow: THREE.ColorRepresentation;
}

/**
 * A breach that has not happened yet: the ship's own plating, bulging and crusted over with resin, with a skin
 * behind it. `burst` throws the plates into the room and tears the skin back to the lips. All of it is drawn with
 * materials that were already on screen, so nothing has to be compiled when it goes.
 */
export class BreachSeal {
  public readonly group = new THREE.Group();
  private readonly skin: THREE.Mesh;
  private readonly plates: THREE.Mesh;
  private readonly debris: Debris[] = [];
  private readonly uniforms;
  private phase: 'shut' | 'strain' | 'open' = 'shut';
  private age = 0;
  private readonly frame: THREE.Matrix4;

  private readonly q = new THREE.Quaternion();
  private readonly up = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();

  constructor(
    tex: TextureLibrary,
    private readonly terrain: SectorTerrain,
    private readonly site: SealSite,
    private readonly seed: number,
    plateMat: THREE.Material,
    rnd: () => number,
    track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }
  ) {
    this.frame = placeAt(site.x, site.y, site.z, 1, 1, 1, 0, Math.atan2(site.nx, site.nz), 0);
    this.uniforms = {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uStir: { value: 0 },
      uHeat: { value: 0 },
      uNoise: { value: tex.noise },
      uGlow: { value: new THREE.Color(site.glow) },
    };

    // ---- hull plates, pushed out from behind
    const tones = [0x8f9aa4, 0x7b8790, 0xa39a88, 0x6d7982, 0x9a7434];
    const sheets: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        const x = (col - 1.5 + (row % 2 ? 0.28 : -0.22)) * 2.2 + (rnd() - 0.5) * 0.3;
        const y = 0.75 + row * 1.62 + (rnd() - 0.5) * 0.2;
        const rho = Math.hypot(x, y - MOUTH_Y) / holeRadius(Math.atan2(y - MOUTH_Y, x), seed);
        const w = 2.35 + rnd() * 0.35;
        const h = 1.7 + rnd() * 0.25;
        const tone = new THREE.Color(tones[Math.floor(rnd() * tones.length)]).multiplyScalar(0.8 + rnd() * 0.35);
        // The gaps show the skin underneath
        if (rho > 1.02 || (rho < 0.7 && rnd() < 0.12)) continue;
        const slope = (1.6 / RADIUS) * rho * 0.8;
        const a = Math.atan2(y - MOUTH_Y, x);
        const seat = placeAt(x, Math.max(h / 2 + 0.02, y), bulge(rho) + 0.14 + ((row + col) % 2) * 0.07, 1, 1, 1, -Math.sin(a) * slope + (rnd() - 0.5) * 0.16, Math.cos(a) * slope + (rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.12);
        const sheet = paint(plateGeometry(w, h, rnd), tone);
        track.geo(sheet);
        sheets.push(sheet.clone().applyMatrix4(seat));

        const mesh = new THREE.Mesh(sheet, plateMat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.visible = false;
        this.group.add(mesh);
        const world = this.frame.clone().multiply(seat);
        const d: Debris = {
          mesh,
          seat: new THREE.Vector3(),
          seatQ: new THREE.Quaternion(),
          out: new THREE.Vector3(x * 0.55 + (rnd() - 0.5) * 2, 1.5 + (y - MOUTH_Y) * 0.75 + rnd() * 2.6, 6.5 + rnd() * 6.5),
          vel: new THREE.Vector3(),
          spin: new THREE.Vector3((rnd() - 0.5) * 11, (rnd() - 0.5) * 7, (rnd() - 0.5) * 6),
          down: -1,
          linger: 5 + rnd() * 5,
        };
        world.decompose(d.seat, d.seatQ, new THREE.Vector3());
        d.out.transformDirection(this.frame).multiplyScalar(8 + rnd() * 6);
        this.debris.push(d);
      }
    }
    const plateGeo = mergeGeometries(sheets) as THREE.BufferGeometry;
    for (const g of sheets) g.dispose();
    track.geo(plateGeo);
    this.plates = new THREE.Mesh(plateGeo, plateMat);
    this.plates.castShadow = this.plates.receiveShadow = true;
    this.plates.applyMatrix4(this.frame);
    this.group.add(this.plates);

    // ---- the skin, and the cords that glue the plates down
    const skinGeo = this.skinGeometry(rnd);
    track.geo(skinGeo);
    const mat = this.skinMaterial(tex);
    track.mat(mat);
    this.skin = new THREE.Mesh(skinGeo, mat);
    this.skin.receiveShadow = true;
    this.skin.applyMatrix4(this.frame);
    this.group.add(this.skin);
  }

  private skinGeometry(rnd: () => number): THREE.BufferGeometry {
    const rings = 12;
    const spokes = 64;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let k = 0; k <= rings; k++) {
      const rho = k / rings;
      for (let i = 0; i <= spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const r = (holeRadius(a, this.seed) + 0.28) * rho;
        const x = Math.cos(a) * r;
        const y = Math.max(0.01, MOUTH_Y + Math.sin(a) * r);
        const folds = (fbmTileable((i % spokes) / spokes, rho * 0.5, 9, 3, 700 + this.seed) - 0.5) * 0.5 * rho * (1.2 - rho);
        pos.push(x, y, bulge(rho) - 0.12 + folds);
        uv.push(x * 0.16, y * 0.16);
        if (k < rings && i < spokes) {
          const p = k * (spokes + 1) + i;
          idx.push(p, p + spokes + 1, p + 1, p + 1, p + spokes + 1, p + spokes + 2);
        }
      }
    }
    const sheet = new THREE.BufferGeometry();
    sheet.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sheet.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sheet.setIndex(idx);
    sheet.computeVertexNormals();
    const parts = [sheet];
    // Strands of resin: thick where they leave the lips, thin where they meet over the plates
    const over = (x: number, y: number, lift: number): THREE.Vector3 =>
      new THREE.Vector3(x, Math.max(-0.3, MOUTH_Y + y), bulge(Math.min(1, Math.hypot(x, y) / holeRadius(Math.atan2(y, x), this.seed))) + lift);
    const strand = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, sunk: number) => {
      const bow = (rnd() - 0.5) * 0.9;
      const phase = rnd() * 6;
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const side = Math.sin(u * Math.PI) * (bow + 0.16 * Math.sin(u * 9 + phase));
        const p = over(x0 + (x1 - x0) * u - ((y1 - y0) / len) * side, y0 + (y1 - y0) * u + ((x1 - x0) / len) * side, 0.24);
        p.z -= sunk * Math.max(0, 1 - u * 3.5) ** 2;
        pts.push(p);
      }
      parts.push(tubeThrough(pts, r0, r1, 30, 8));
    };
    const knots = Array.from({ length: 5 }, (_, k) => {
      const a = (k / 5) * Math.PI * 2 + rnd() * 0.9;
      const r = 0.6 + rnd() * 1.5;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    const anchors = 17;
    for (let k = 0; k < anchors; k++) {
      const a = ((k + (rnd() - 0.5) * 0.7) / anchors) * Math.PI * 2;
      const r = holeRadius(a, this.seed) + 0.75;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const near = [...knots].sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
      const to = near[rnd() < 0.75 ? 0 : 1];
      strand(x, y, to[0], to[1], 0.2 + rnd() * 0.2, 0.07 + rnd() * 0.04, 0.55);
    }
    knots.forEach(([x, y], k) => {
      const next = knots[(k + 1) % knots.length];
      strand(x, y, next[0], next[1], 0.12, 0.1, 0);
      const c = over(x, y, 0.2);
      parts.push(new THREE.SphereGeometry(1, 14, 10).applyMatrix4(placeAt(c.x, c.y, c.z, 0.3 + rnd() * 0.22, 0.26 + rnd() * 0.2, 0.17, 0, 0, rnd() * 3)));
    });
    const geo = mergeGeometries(parts) as THREE.BufferGeometry;
    for (const g of parts) g.dispose();
    const p = geo.getAttribute('position');
    const rho = new Float32Array(p.count);
    const cord = new Float32Array(p.count).fill(1).fill(0, 0, (rings + 1) * (spokes + 1));
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) - MOUTH_Y;
      rho[i] = Math.hypot(p.getX(i), y) / (holeRadius(Math.atan2(y, p.getX(i)), this.seed) + 0.28);
    }
    geo.setAttribute('aRho', new THREE.BufferAttribute(rho, 1));
    geo.setAttribute('aCord', new THREE.BufferAttribute(cord, 1));
    return geo;
  }

  private skinMaterial(tex: TextureLibrary): THREE.MeshPhysicalMaterial {
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex.obsidianChitin.map,
      normalMap: tex.obsidianChitin.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      color: 0x7d7068,
      roughness: 0.32,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
    });
    mat.customProgramCacheKey = () => 'xenocrypt-breach-skin';
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aRho, aCord;
          varying float vRho, vCord;
          varying vec2 vWall;
          uniform float uTime, uOpen, uStir;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vRho = aRho;
          vCord = aCord;
          vWall = position.xy;
          // Something leans on it from the other side
          float bsMid = max(0.0, 1.0 - aRho);
          vec2 bsHand = vec2(sin(uTime * 0.7) * 1.7, ${MOUTH_Y.toFixed(1)} + cos(uTime * 0.93) * 1.5);
          float bsNear = exp(-dot(position.xy - bsHand, position.xy - bsHand) * 0.7);
          transformed.z += uStir * bsMid * (0.42 * bsNear * (0.5 + 0.5 * sin(uTime * 2.6)) + 0.1 * sin(uTime * 1.7));
          transformed.z += uOpen * (1.0 - uOpen) * bsMid * 5.0;`
        );
      injectSectorLight(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vRho, vCord;
          varying vec2 vWall;
          uniform sampler2D uNoise;
          uniform float uTime, uOpen, uHeat;
          uniform vec3 uGlow;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec4 bsBig = texture2D(uNoise, vWall * 0.043);
          vec4 bsFine = texture2D(uNoise, vWall * 0.19 + 0.31);
          // It gives way in the middle first and hangs in rags from the lips afterwards
          float bsHold = vRho + (bsBig.r - 0.5) * 0.7 + (bsFine.g - 0.5) * 0.34;
          float bsCut = mix(-1.0, 0.98, uOpen);
          if (bsHold < bsCut) discard;
          float bsRim = (1.0 - smoothstep(0.0, 0.16, bsHold - bsCut)) * step(0.001, uOpen);
          float bsVein = (1.0 - smoothstep(0.0, 0.055, abs(bsFine.r - 0.5))) * (1.0 - vCord);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.034, 0.024) * (0.5 + bsBig.g), 0.55 * (1.0 - vCord));
          diffuseColor.rgb *= 1.0 - 0.45 * vCord;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.008, 0.008), max(bsVein * 0.7, bsRim * 0.6));`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float bsBeat = 0.6 + 0.4 * sin(uTime * 2.6 - vRho * 3.0);
          totalEmissiveRadiance += uGlow * uHeat * bsBeat * (0.05 + 0.35 * bsVein) * (1.15 - vRho * 0.8) * (1.0 - vCord * 0.75);
          totalEmissiveRadiance += uGlow * bsRim * (1.0 - uOpen) * 2.2;`
        );
    };
    return mat;
  }

  /** The shut hull as something solid */
  public addTo(relief: BreachRelief): void {
    relief.add(this.plates.geometry, new THREE.Matrix4());
    relief.add(this.skin.geometry, new THREE.Matrix4());
  }

  public get shut(): boolean {
    return this.phase !== 'open';
  }

  /** Straight to a state, without a show */
  public snap(open: boolean): void {
    this.phase = open ? 'open' : 'shut';
    this.age = 99;
    this.uniforms.uOpen.value = open ? 1 : 0;
    this.plates.visible = !open;
    for (const d of this.debris) d.mesh.visible = false;
  }

  public burst(): void {
    if (this.phase !== 'shut') return;
    this.phase = 'strain';
    this.age = 0;
  }

  /** `next`: 0..1, how badly something wants to come through. Returns true in the frame the hull gives way. */
  public update(t: number, dt: number, next: number): boolean {
    this.age += dt;
    const strain = this.phase === 'strain' ? Math.min(1, this.age / STRAIN_SECONDS) : 0;
    this.uniforms.uTime.value = t;
    this.uniforms.uStir.value = Math.max(next, strain * 2.4);
    this.uniforms.uHeat.value = Math.max(next, strain * 4);
    if (this.phase === 'open') {
      if (this.age < TEAR_SECONDS + 1) this.uniforms.uOpen.value = THREE.MathUtils.smoothstep(this.age, 0, TEAR_SECONDS);
      this.updateDebris(dt);
      return false;
    }
    // Knocks every few seconds while it waits; a hard rattle when it goes
    const beat = (t * 0.37 + this.seed * 0.31) % 1;
    const knock = Math.exp(-beat * 16) * next * 0.05;
    const shake = strain * 0.07;
    const { nx, nz, x, y, z } = this.site;
    const push = knock + shake * (1 + Math.sin(t * 67)) + strain * 0.16;
    this.plates.position.set(x + nx * push - nz * shake * Math.sin(t * 91), y + shake * 0.4 * Math.abs(Math.sin(t * 77)), z + nz * push + nx * shake * Math.sin(t * 91));
    if (strain < 1) return false;

    this.phase = 'open';
    this.age = 0;
    this.plates.visible = false;
    for (const d of this.debris) {
      d.mesh.visible = true;
      d.mesh.position.copy(d.seat);
      d.mesh.quaternion.copy(d.seatQ);
      d.vel.copy(d.out);
      d.down = -1;
    }
    return true;
  }

  private updateDebris(dt: number): void {
    for (const d of this.debris) {
      const { mesh, vel } = d;
      if (!mesh.visible) continue;
      const p = mesh.position;
      if (d.down >= 0) {
        d.down += dt;
        // Lies about for a while, then sinks through the deck once nobody is looking for it
        if (d.down > d.linger) p.y -= dt * 0.12;
        if (d.down > d.linger + 3) mesh.visible = false;
        continue;
      }
      vel.y -= GRAVITY * dt;
      const x = p.x + vel.x * dt;
      const z = p.z + vel.z * dt;
      if (this.terrain.kindAt(x, z) === 'solid') {
        vel.x *= -0.3;
        vel.z *= -0.3;
      } else {
        p.x = x;
        p.z = z;
      }
      p.y += vel.y * dt;
      const speed = d.spin.length();
      this.axis.copy(d.spin).divideScalar(speed || 1);
      mesh.quaternion.premultiply(this.q.setFromAxisAngle(this.axis, speed * dt));
      const floor = this.terrain.heightAt(p.x, p.z) + 0.14;
      if (p.y < floor - 25) mesh.visible = false;
      if (p.y > floor + 0.5 || this.terrain.kindAt(p.x, p.z) === 'pit') continue;

      // Slaps down flat: ease its face to the nearest vertical while it skids
      this.up.set(0, 0, 1).applyQuaternion(mesh.quaternion);
      const side = this.up.y >= 0 ? 1 : -1;
      this.q.setFromUnitVectors(this.up, this.axis.set(0, side, 0));
      mesh.quaternion.premultiply(new THREE.Quaternion().slerp(this.q, Math.min(1, dt * 14)));
      if (p.y > floor) continue;
      p.y = floor;
      if (vel.y < -3) vel.y *= -0.22;
      else vel.y = 0;
      const grip = Math.exp(-dt * 7);
      vel.x *= grip;
      vel.z *= grip;
      d.spin.multiplyScalar(Math.exp(-dt * 9));
      if (vel.lengthSq() < 0.05 && Math.abs(this.up.y) > 0.995) d.down = 0;
    }
  }
}
