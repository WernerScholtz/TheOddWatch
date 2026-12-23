import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from './kit';

/** Height of the captive star, in the core's own units */
export const CORE_MID = 3.75;
/** Top of the plinth, where broken pieces come to rest */
const PLINTH_TOP = 0.72;
const GRAVITY = 12;
const HOP_SECONDS = 0.34;
const TAU = Math.PI * 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

type Geo = <T extends THREE.BufferGeometry>(g: T) => T;
type Mat = <T extends THREE.Material>(m: T) => T;

interface Piece {
  mesh: THREE.InstancedMesh;
  index: number;
  ring: THREE.Object3D;
  /** Where it sits on its ring while the ring holds */
  seat: THREE.Matrix4;
  /** Core damage, 0 to 1, at which it comes off */
  breaksAt: number;
  block: boolean;
  /** Which way it is bent out of line before it goes */
  warp: THREE.Vector3;
  phase: number;
  state: 'held' | 'loose' | 'down';
  /** Seconds since it came off; negative while it hangs on by a thread */
  age: number;
  fallSeconds: number;
  hop: number;
  from: THREE.Vector3;
  fromQ: THREE.Quaternion;
  rest: THREE.Vector3;
  restQ: THREE.Quaternion;
  spin: THREE.Vector3;
}

/** Each ring: radius, arcs of bar, stator blocks, and the damage at which its first and last arcs go */
const RINGS = [
  { r: 2.28, arcs: 14, blocks: 14, first: 0.4, last: 1.35, blockFirst: 0.12, blockLast: 0.95 },
  { r: 2.62, arcs: 18, blocks: 9, first: 0.2, last: 1.12, blockFirst: 0.015, blockLast: 0.6 },
] as const;

/**
 * The two gimbal rings, built from pieces that come off one by one as the core is hurt, fall to the
 * plinth and stay there. Which piece goes at which damage is fixed, so a restored save shows the same wreck.
 */
export class BreakawayRings {
  public readonly pivots: THREE.Object3D[] = [];
  private readonly pieces: Piece[] = [];
  private readonly turn = [0, 0];

  private readonly m = new THREE.Matrix4();
  private readonly pos = new THREE.Vector3();
  private readonly quat = new THREE.Quaternion();
  private readonly spinQ = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private static readonly ONE = new THREE.Vector3(1, 1, 1);

  /** `onBreak` gets the place a piece came off, in the parent's space */
  constructor(parent: THREE.Object3D, material: THREE.Material, geo: Geo, private readonly onBreak: (at: THREE.Vector3) => void) {
    const rnd = seededRandom(57);
    const instanced = (g: THREE.BufferGeometry, n: number): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geo(g), material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      // The pieces never leave the dais
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, CORE_MID - 0.5, 0), 5.2);
      parent.add(mesh);
      return mesh;
    };
    const blocks = instanced(new THREE.BoxGeometry(0.2, 0.34, 0.24), RINGS[0].blocks + RINGS[1].blocks);
    let blockIndex = 0;

    for (const spec of RINGS) {
      const ring = new THREE.Object3D();
      ring.position.y = CORE_MID;
      parent.add(ring);
      this.pivots.push(ring);

      // A bar with rounded ends, so a gap in the ring never shows a hollow tube
      const span = TAU / spec.arcs;
      const ends = [0, span].map((a) => new THREE.IcosahedronGeometry(0.06, 1).translate(spec.r, 0, 0).rotateZ(a));
      const bar = [new THREE.TorusGeometry(spec.r, 0.06, 8, Math.ceil(72 / spec.arcs), span), ...ends].map((g) => (g.index ? g.toNonIndexed() : g));
      const arcs = instanced((mergeGeometries(bar, false) as THREE.BufferGeometry).rotateZ(-span / 2).translate(-spec.r, 0, 0), spec.arcs);

      const seat = (a: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(spec.r, 0, 0));
      // The ring opens at one place and the gap eats its way round from there
      const weak = Math.floor(rnd() * spec.arcs);
      const arcBreaks = Array.from({ length: spec.arcs }, (_, i) => {
        const away = Math.abs(((i - weak + spec.arcs * 1.5) % spec.arcs) - spec.arcs / 2) / (spec.arcs / 2);
        return lerp(spec.first, spec.last, away) + (rnd() - 0.5) * 0.05;
      });
      for (let i = 0; i < spec.arcs; i++) this.addPiece(arcs, i, ring, seat((i / spec.arcs) * TAU), arcBreaks[i], false, rnd);

      const order = Array.from({ length: spec.blocks }, (_, i) => ({ i, k: rnd() })).sort((a, b) => a.k - b.k);
      order.forEach(({ i }, rank) => {
        const a = i / spec.blocks;
        const under = arcBreaks[Math.round(a * spec.arcs) % spec.arcs];
        const at = lerp(spec.blockFirst, spec.blockLast, rank / (spec.blocks - 1));
        this.addPiece(blocks, blockIndex++, ring, seat(a * TAU), Math.min(at, under - 0.03), true, rnd);
      });
    }
  }

  private addPiece(mesh: THREE.InstancedMesh, index: number, ring: THREE.Object3D, seat: THREE.Matrix4, breaksAt: number, block: boolean, rnd: () => number): void {
    this.pieces.push({
      mesh, index, ring, seat, breaksAt, block,
      warp: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5),
      phase: rnd() * TAU,
      state: 'held',
      age: 0,
      fallSeconds: 1,
      hop: 0.12 + rnd() * 0.22,
      from: new THREE.Vector3(),
      fromQ: new THREE.Quaternion(),
      rest: new THREE.Vector3(),
      restQ: new THREE.Quaternion(),
      spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
    });
  }

  /** Lets go of everything that this much damage breaks. `instant` lays it on the plinth straight away. */
  public breakTo(damage: number, instant: boolean): number {
    let broke = 0;
    for (const p of this.pieces) {
      if (instant) p.state = 'held';
      if (p.state !== 'held' || damage < p.breaksAt) continue;
      broke++;
      if (instant) {
        this.chooseRest(p, p.phase);
        p.state = 'down';
      } else {
        p.state = 'loose';
        p.age = -(broke - 1) * 0.09;
      }
    }
    return broke;
  }

  /** A spot on the plinth between the feed pipes and the rim, clear of the three arms */
  private chooseRest(p: Piece, azimuth: number): void {
    const third = TAU / 3;
    const clear = p.block ? 0.2 : 0.3;
    const near = Math.round(azimuth / third) * third;
    const gap = azimuth - near;
    const a = Math.abs(gap) < clear ? near + (gap < 0 ? -clear : clear) : azimuth;
    const r = 3.28 + (Math.sin(p.phase * 7) * 0.5 + 0.5) * 0.4;
    p.rest.set(Math.cos(a) * r, PLINTH_TOP + (p.block ? 0.1 : 0.07), Math.sin(a) * r);
    // Bars lie flat along the rim, blocks any way round
    const yaw = -a + p.warp.x * (p.block ? 6 : 0.5);
    p.restQ.setFromEuler(this.euler.set(p.block ? 0 : Math.PI / 2 + p.warp.y * 0.12, yaw, p.block ? Math.PI / 2 + p.warp.y * 0.2 : 0, 'YXZ'));
  }

  public update(t: number, dt: number, damage: number): void {
    // The drive loses its grip: slower, in fits and starts, and hanging lower
    const failing = smoothstep(damage, 0.35, 1);
    const stutter = 1 - failing * (0.55 + 0.45 * Math.sin(t * 2.3 + Math.sin(t * 5.1) * 1.6));
    const drive = lerp(1, 0.4, damage) * Math.max(0.05, stutter);
    this.turn[0] += dt * 0.42 * drive;
    this.turn[1] -= dt * 0.3 * drive;
    const shake = failing * 0.018;
    const [inner, outer] = this.pivots;
    inner.rotation.set(Math.PI / 2 + Math.sin(t * 0.31) * 0.7 + Math.sin(t * 31) * shake, this.turn[0], 0);
    outer.rotation.set(Math.PI / 2 + lerp(Math.cos(t * 0.24) * 0.5, 0.42, failing) + Math.sin(t * 27) * shake, this.turn[1], 0.3 * (1 - failing));
    inner.position.y = CORE_MID - failing * 0.08;
    outer.position.y = CORE_MID - failing * 0.3;
    inner.updateMatrix();
    outer.updateMatrix();

    const bent = smoothstep(damage, 0.08, 1);
    const touched = new Set<THREE.InstancedMesh>();
    for (const p of this.pieces) {
      if (p.state === 'loose') {
        const before = p.age;
        p.age += dt;
        if (before <= 0 && p.age > 0) this.release(p, bent);
      }
      if (p.state === 'held' || p.age <= 0 && p.state === 'loose') this.heldPose(p, t, bent, p.state === 'loose');
      else if (p.state === 'loose') this.fallingPose(p);
      else this.m.compose(p.rest, p.restQ, BreakawayRings.ONE);
      p.mesh.setMatrixAt(p.index, this.m);
      touched.add(p.mesh);
    }
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
  }

  private heldPose(p: Piece, t: number, bent: number, going: boolean): void {
    // The closer a piece is to going, the further out of line it is
    const strain = bent * (0.35 + 0.65 * smoothstep(bent, p.breaksAt - 0.35, p.breaksAt)) + (going ? 0.4 : 0);
    const rattle = strain * 0.05 * Math.sin(t * 38 + p.phase);
    this.pos.set(strain * 0.16 * (0.4 + Math.abs(p.warp.x)), rattle * 0.4, p.warp.z * strain * 0.3);
    this.quat.setFromEuler(this.euler.set(p.warp.x * strain * 0.9 + rattle, p.warp.y * strain * 0.7, p.warp.z * strain * 0.35, 'XYZ'));
    this.m.compose(this.pos, this.quat, BreakawayRings.ONE);
    this.m.premultiply(p.seat).premultiply(p.ring.matrix);
  }

  private release(p: Piece, bent: number): void {
    this.heldPose(p, 0, bent, true);
    this.m.decompose(p.from, p.fromQ, this.pos);
    this.chooseRest(p, Math.atan2(p.from.z, p.from.x));
    const drop = Math.max(0.1, p.from.y - p.rest.y);
    p.fallSeconds = (1.4 + Math.sqrt(1.4 * 1.4 + 2 * GRAVITY * drop)) / GRAVITY;
    this.onBreak(p.from);
  }

  private fallingPose(p: Piece): void {
    const k = Math.min(1, p.age / p.fallSeconds);
    const s = p.age;
    const hop = clamp((p.age - p.fallSeconds) / HOP_SECONDS, 0, 1);
    if (hop >= 1) p.state = 'down';
    this.pos.lerpVectors(p.from, p.rest, k);
    this.pos.y = k < 1 ? Math.max(p.rest.y, p.from.y + 1.4 * s - 0.5 * GRAVITY * s * s) : p.rest.y + p.hop * 4 * hop * (1 - hop);
    this.quat.slerpQuaternions(p.fromQ, p.restQ, k * k);
    this.quat.premultiply(this.spinQ.setFromAxisAngle(p.spin, k * TAU));
    this.m.compose(this.pos, this.quat, BreakawayRings.ONE);
  }
}

const MOTES = 90;

interface Mote {
  life: number;
  span: number;
  smoke: boolean;
  size: number;
  p: THREE.Vector3;
  v: THREE.Vector3;
}

/** Smoke and embers leaking out of the cracked vessel, plus the sparks when a piece goes. One draw call. */
export class CoreLeaks {
  private readonly motes: Mote[] = Array.from({ length: MOTES }, () => ({ life: 0, span: 1, smoke: false, size: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  private readonly points: THREE.Points;
  private readonly position: THREE.BufferAttribute;
  /** x: size, y: opacity, z: 1 for smoke and 0 for a spark */
  private readonly look: THREE.BufferAttribute;
  private next = 0;
  private smokeDue = 0;
  private emberDue = 0;

  constructor(parent: THREE.Object3D, geo: Geo, mat: Mat, color: { value: THREE.Color }, scale: number) {
    const g = geo(new THREE.BufferGeometry());
    this.position = new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.look = new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.position);
    g.setAttribute('aLook', this.look);
    const uniforms = { uColor: color, uHeight: { value: 900 }, uScale: { value: scale } };
    const material = mat(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
        vertexShader: /* glsl */ `
          uniform float uHeight, uScale; attribute vec3 aLook; varying vec3 vLook;
          void main() {
            vLook = aLook;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = aLook.x * uScale * projectionMatrix[1][1] * uHeight * 0.5 / max(0.1, -mv.z);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying vec3 vLook;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float soft = exp(-d * d * 3.6) * smoothstep(1.0, 0.7, d);
            float a = soft * vLook.y;
            if (a < 0.002) discard;
            vec3 smoke = mix(vec3(0.07, 0.068, 0.075), uColor, 0.05) * a;
            vec3 spark = mix(uColor, vec3(1.0, 0.72, 0.4), 0.6) * a * 2.6;
            gl_FragColor = vec4(mix(spark, smoke, vLook.z), a * vLook.z);
          }`,
      })
    );
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.onBeforeRender = (renderer) => {
      const target = renderer.getRenderTarget();
      uniforms.uHeight.value = target ? target.height : renderer.domElement.height;
    };
    parent.add(this.points);
  }

  private spawn(smoke: boolean, size: number, span: number): Mote {
    const m = this.motes[this.next];
    this.next = (this.next + 1) % MOTES;
    m.smoke = smoke;
    m.size = size;
    m.life = m.span = span;
    return m;
  }

  public burst(at: THREE.Vector3): void {
    for (let i = 0; i < 7; i++) {
      const m = this.spawn(false, 0.1 + Math.random() * 0.1, 0.4 + Math.random() * 0.6);
      m.p.copy(at);
      m.v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(6);
    }
  }

  public update(dt: number, damage: number): void {
    this.smokeDue += dt * smoothstep(damage, 0.2, 1) * 10;
    this.emberDue += dt * smoothstep(damage, 0.1, 1) * 16;
    for (; this.smokeDue >= 1; this.smokeDue--) {
      const m = this.spawn(true, 0.9 + Math.random() * 0.6, 2.4 + Math.random() * 1.4);
      const a = Math.random() * TAU;
      m.p.set(Math.cos(a) * 1.5, 4.7 + Math.random() * 1.1, Math.sin(a) * 1.5);
      m.v.set(Math.cos(a) * 0.35, 0.8 + Math.random() * 0.5, Math.sin(a) * 0.35);
    }
    for (; this.emberDue >= 1; this.emberDue--) {
      const m = this.spawn(false, 0.07 + Math.random() * 0.08, 0.8 + Math.random() * 1.1);
      const a = Math.random() * TAU;
      m.p.set(Math.cos(a), CORE_MID + (Math.random() - 0.4) * 1.4, Math.sin(a));
      m.v.set(Math.cos(a) * 1.7, 0.4 + Math.random() * 1.6, Math.sin(a) * 1.7);
    }

    let live = false;
    this.motes.forEach((m, i) => {
      m.life = Math.max(0, m.life - dt);
      if (m.life > 0) {
        live = true;
        if (!m.smoke) m.v.y -= dt * 2.4;
        m.p.addScaledVector(m.v, dt);
        this.position.setXYZ(i, m.p.x, m.p.y, m.p.z);
      }
      const k = 1 - m.life / m.span;
      if (m.smoke) this.look.setXYZ(i, m.size * (1 + k * 2), m.life > 0 ? Math.sin(Math.sqrt(k) * Math.PI) * (0.3 + damage * 0.35) : 0, 1);
      else this.look.setXYZ(i, m.size, m.life > 0 ? (1 - k) * (1 - k) : 0, 0);
    });
    this.points.visible = live;
    if (live) this.position.needsUpdate = this.look.needsUpdate = true;
  }
}
