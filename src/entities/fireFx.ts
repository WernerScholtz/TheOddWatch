import * as THREE from 'three';

/**
 * Fire: the jets of the Wall Incinerator, and the small flames that stay on whatever they have touched.
 *
 * A jet is burning gas under pressure: it leaves the nozzle as a thin hot spear, slows down in the air, swells into
 * rolling clouds, breaks up into tongues and ends in soot. Every puff of it is one instance that is written once and
 * then moved, torn and cooled by the shaders, so a jet costs one small upload per frame and no meshes or materials.
 *
 * A puff knows from a ray how far it can go and what it meets there: it spreads along a wall or the deck instead of
 * going into it, and melts into the surface without an edge. At a barricade it breaks: part of it runs along the steel,
 * and the rest is thrown over the top and round the open ends and burns on behind them.
 */

/** Something the player built that stands on the deck in the way of a flame: a box, turned about its foot */
export interface FireBlock {
  x: number;
  y: number;
  z: number;
  yaw: number;
  halfW: number;
  halfD: number;
  height: number;
}

/** Where a flame meets a block, and the edge of it that is the nearest way past */
interface Parting {
  distance: number;
  normal: THREE.Vector3;
  edge: THREE.Vector3;
  /** From the middle of the block towards that edge */
  away: THREE.Vector3;
  top: boolean;
}

export interface FireHost {
  /** What a flame runs into on its way, if anything */
  ray(from: THREE.Vector3, dir: THREE.Vector3, reach: number): { distance: number; normal: THREE.Vector3 } | null;
  /** What stands on the deck in the way of it. Asked once a frame while a jet burns */
  blocks(): FireBlock[];
  /** Height of the deck, or null where there is nothing to burn on */
  deck(x: number, z: number): number | null;
  eye(): THREE.Vector3;
}

/** What a burner on a wall has to say about its jet */
export interface JetOrder {
  /** The model on the wall: when it is gone, so is the fire */
  root: THREE.Object3D;
  /** Mouths of the nozzles in the space of the model, +Z out of the wall */
  mouths: readonly THREE.Vector3[];
  tier: 1 | 2 | 3;
  range: number;
  /** How far up or down it aims: rise per metre */
  slope: number;
  /** Seconds it keeps burning */
  lasts: number;
}

interface Jet extends JetOrder {
  /** 0 shut, 1 fully open */
  pressure: number;
  aim: number;
  age: number;
  seed: number;
  /** Puffs each nozzle still owes */
  owed: number[];
  world: THREE.Vector3[];
  out: THREE.Vector3;
  side: THREE.Vector3;
  light: THREE.PointLight | null;
  /** How far the middle of it got lately */
  long: number;
}

const TAU = Math.PI * 2;
const STRIDE = 20;
/** Nothing in the way */
const OPEN = 999;
const NO_DECK = -999;
/** A flame is so thick that it still breaks on a block this far under its middle */
const BRUSH = 0.25;
/** Puffs a second out of one nozzle, by tier: the more nozzles, the fewer each */
const RATE = { 1: 32, 2: 27, 3: 24 } as const;
const GIRTH = { 1: 0.95, 2: 1.08, 3: 1.22 } as const;
/** How far the outer nozzles look away from the middle */
const FAN = { 1: 0.035, 2: 0.075, 3: 0.1 } as const;

const enum Kind {
  Soot,
  Spark,
  /** Rolling on by itself */
  Puff,
  /** The same, out of a nozzle */
  Jet,
}

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
/** Somewhere near the middle, more often than not */
const near = (w: number): number => (Math.random() + Math.random() - 1) * w;

/**
 * Noise that fits onto itself, baked once: r billows with dark creases between them, g and b two soft fields that bend
 * whatever is read through them, a thin strings such as a flame is torn into.
 */
function bakeTurbulence(size = 128): THREE.DataTexture {
  const hash = (x: number, y: number, s: number): number => {
    let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(s + 1, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const soft = (u: number, v: number, n: number, s: number): number => {
    const x = u * n;
    const y = v * n;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const a = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const b = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const at = (i: number, j: number): number => hash((xi + i) % n, (yi + j) % n, s);
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
  };
  /** 1 in the middle of a cell, 0 in the crease between two */
  const cells = (u: number, v: number, n: number, s: number): number => {
    const x = u * n;
    const y = v * n;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let best = 9;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = (xi + i + n) % n;
        const cy = (yi + j + n) % n;
        const dx = xi + i + hash(cx, cy, s) - x;
        const dy = yi + j + hash(cx, cy, s + 50) - y;
        best = Math.min(best, dx * dx + dy * dy);
      }
    }
    return Math.max(0, 1 - Math.sqrt(best));
  };
  const layers = (u: number, v: number, n: number, s: number): number => soft(u, v, n, s) * 0.52 + soft(u, v, n * 2, s + 1) * 0.27 + soft(u, v, n * 4, s + 2) * 0.14 + soft(u, v, n * 8, s + 3) * 0.07;
  const field = new Float32Array(size * size * 4);
  const lo = [9, 9, 9, 9];
  const hi = [-9, -9, -9, -9];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const g = layers(u, v, 4, 10);
      const b = layers(u, v, 4, 20);
      // Bent before it is read, or the cells look like cells
      const wu = (u + (g - 0.5) * 0.16 + 1) % 1;
      const wv = (v + (b - 0.5) * 0.16 + 1) % 1;
      const r = cells(wu, wv, 5, 30) * 0.55 + cells(wu, wv, 10, 31) * 0.28 + cells(wu, wv, 20, 32) * 0.17;
      const fold = (n: number, s: number): number => 1 - Math.abs(soft(wu, wv, n, s) * 2 - 1);
      const a = Math.pow(fold(5, 40), 1.6) * 0.5 + Math.pow(fold(10, 41), 1.6) * 0.32 + Math.pow(fold(20, 42), 1.6) * 0.18;
      [r, g, b, a].forEach((k, c) => {
        field[(y * size + x) * 4 + c] = k;
        lo[c] = Math.min(lo[c], k);
        hi[c] = Math.max(hi[c], k);
      });
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i++) data[i] = Math.round((255 * (field[i] - lo[i % 4])) / (hi[i % 4] - lo[i % 4]));
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * iA origin and birth, iB velocity and life, iC first and last size, seed, kind (see `Kind`),
 * iD which way the surface faces that it meets, and how far off that is, iE height of the deck, drag, lift, heat
 */
function fireMaterial(uTime: { value: number }, uNoise: { value: THREE.Texture }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'Fire',
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime, uNoise },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 iA, iB, iC, iD, iE;
      varying vec2 vQ;
      varying vec4 vSoft; // over the deck, off the wall, from the eye, out of the nozzle
      flat varying vec4 vLife; // share of its life, seconds, seed, kind
      flat varying vec4 vShape; // how much longer than wide, heat, size, which step of the noise fits its size on screen
      #include <fog_pars_vertex>
      void main() {
        float t = uTime - iA.w;
        float k = clamp(t / iB.w, 0.0, 1.0);
        float seed = iC.z;
        float kind = iC.w;
        vQ = position.xy * 2.0;

        float speed = max(length(iB.xyz), 1e-4);
        vec3 dir = iB.xyz / speed;
        float slow = exp(-iE.y * t);
        float gone = speed * (1.0 - slow) / iE.y;
        float size = mix(iC.x, iC.y, 1.0 - pow(1.0 - k, kind < 0.5 ? 2.0 : 1.5));
        // Right before the eye each of them fills the picture: smaller ones show as much and hide less
        float off = -(viewMatrix * vec4(iA.xyz + dir * min(gone, iD.w), 1.0)).z;
        size *= mix(0.55, 1.0, smoothstep(0.5, 3.5, off));

        // As far as it can go, and from there along whatever stopped it
        float on = min(gone, iD.w);
        float over = gone - on;
        vec3 c = iA.xyz + dir * on;
        vec3 vel = dir * speed * slow;
        vec3 wall = iA.xyz + dir * iD.w;
        if (iD.w < ${OPEN}.0) {
          vec3 any = normalize(vec3(cos(seed * 51.0), sin(seed * 87.0), cos(seed * 131.0)));
          vec3 along = dir - iD.xyz * dot(dir, iD.xyz) + any * 0.55;
          along = normalize(along - iD.xyz * dot(along, iD.xyz) + 1e-4);
          c += along * over * 0.7;
          c += iD.xyz * size * 0.42 * smoothstep(iD.w - size * 2.0, iD.w, gone);
          vel = mix(vel, along * speed * slow * 0.7, step(1e-4, over));
        }
        // Hot gas climbs, the more the slower it is
        float climb = iE.z * t * t * 0.5;
        c.y += climb;
        vel.y += iE.z * t;
        // and rolls as it goes
        float sway = (kind > 1.5 ? 0.2 : 0.35) * size * k;
        c += vec3(sin(seed * 40.0 + t * 7.0), 0.6 * sin(seed * 70.0 + t * 6.1), cos(seed * 55.0 + t * 5.3)) * sway;

        vec3 eyeX = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 eyeY = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec2 flow = vec2(dot(vel, eyeX), dot(vel, eyeY));
        float pace = length(flow);
        vec2 up;
        float tall = size;
        if (kind < 0.5) {
          float spin = seed * 30.0 + t * (fract(seed * 7.0) - 0.5) * 1.2;
          up = vec2(cos(spin), sin(spin));
        } else if (kind < 1.5) {
          up = pace > 1e-3 ? flow / pace : vec2(0.0, 1.0);
          tall = size * (1.0 + pace * 0.45);
        } else {
          // Seen from in front there is no way it goes: then each lies any old how
          vec2 own = vec2(cos(seed * 91.0), sin(seed * 91.0));
          up = normalize(flow + own * (0.14 * length(vel) + 0.25));
          tall = size * 1.12 + pace * 0.021;
        }
        vec3 p = c + (eyeX * up.x + eyeY * up.y) * (vQ.y * tall) + (eyeX * up.y - eyeY * up.x) * (vQ.x * size);
        vec4 mvPosition = viewMatrix * vec4(p, 1.0);
        vSoft = vec4(p.y - iE.x, iD.w < ${OPEN}.0 ? dot(p - wall, iD.xyz) : 9.0, -mvPosition.z, kind > 2.5 ? dot(p - iA.xyz, dir) : 9.0);
        vLife = vec4(k, t, seed, kind);
        vShape = vec4(tall / size, iE.w, size, log2(256.0 * (0.55 + 0.25 * size) * max(vSoft.z, 0.1) / (size * projectionMatrix[1][1] * 640.0)));
        gl_Position = projectionMatrix * mvPosition;
        // Not lit yet, or burnt out
        if (t < 0.0 || t > iB.w || vSoft.z < 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise;
      varying vec2 vQ;
      varying vec4 vSoft;
      flat varying vec4 vLife;
      flat varying vec4 vShape;
      #include <fog_pars_fragment>

      /** Colour of burning soot: 0 about to go out, 1 fresh from the nozzle */
      vec3 glow(float h) {
        vec3 c = mix(vec3(0.03, 0.006, 0.003), vec3(0.5, 0.045, 0.004), smoothstep(0.0, 0.26, h));
        c = mix(c, vec3(1.15, 0.165, 0.007), smoothstep(0.2, 0.46, h));
        c = mix(c, vec3(1.95, 0.5, 0.024), smoothstep(0.4, 0.72, h));
        return mix(c, vec3(2.5, 1.04, 0.11), smoothstep(0.7, 1.0, h));
      }

      void main() {
        float k = vLife.x;
        float t = vLife.y;
        float seed = vLife.z;
        float kind = vLife.w;
        vec3 col = vec3(0.0);
        float a = 0.0;
        vec2 lot = vec2(fract(seed * 17.31), fract(seed * 43.7));
        // Against the deck, against the wall it meets, and right before the eye it melts away
        float melt = smoothstep(-0.04, 0.03 + 0.2 * vShape.z, vSoft.x) * smoothstep(-0.04, 0.22, vSoft.y) * smoothstep(0.5, 2.4, vSoft.z) * smoothstep(0.0, 0.16, vSoft.w);

        if (kind < 0.5) {
          vec4 n = texture2D(uNoise, vQ * 0.17 + lot + vec2(0.0, t * 0.05));
          vec4 m = texture2D(uNoise, vQ * 0.4 - lot + (n.gb - 0.5) * 0.3);
          float d = 1.0 - length(vQ + (n.gb - 0.5) * 0.7) + (m.r * 0.6 + m.a * 0.4 - 0.5) * 0.9 - 0.25 * k;
          a = smoothstep(0.0, 0.6, d) * smoothstep(0.0, 0.18, k) * pow(1.0 - k, 1.5) * vShape.y * melt;
          // The last of the fire still shines through it
          col = (vec3(0.034, 0.028, 0.026) * (0.6 + 0.8 * m.r) + vec3(0.9, 0.17, 0.02) * pow(1.0 - k, 6.0) * m.r) * a;
        } else if (kind < 1.5) {
          float d = exp(-vQ.x * vQ.x * 5.0) * pow(max(1.0 - vQ.y * vQ.y, 0.0), 1.4) * (1.0 - smoothstep(0.75, 1.0, abs(vQ.x)));
          a = d * (1.0 - smoothstep(0.5, 1.0, k)) * smoothstep(-0.05, 0.02, vSoft.y);
          col = glow(1.0 - 0.62 * k) * a * 1.5;
          a *= 0.3;
        } else {
          // Out of a nozzle it holds together for a while, anywhere else it is in shreds from the start
          bool jet = kind > 2.5;
          float torn = jet ? smoothstep(0.16, 1.0, k) : 0.3 + 0.7 * smoothstep(0.0, 0.9, k);
          float gain = 0.55 + 1.5 * torn;
          // Nothing is left of it by the end
          float wear = 0.95 * torn * torn + 1.5 * smoothstep(0.66, 1.0, k);
          float top = 0.4 * gain - wear;
          // Much of every puff is empty. What cannot show anything is not worked out: fire is many layers deep
          if (melt > 0.004 && (1.25 - length(vQ)) * 1.25 + top > 0.0) {
            vec2 q = vec2(vQ.x, vQ.y * vShape.x) * (0.55 + 0.25 * vShape.z);
            // It rolls back over itself while it flies
            vec4 n = textureLod(uNoise, q * vec2(0.24, 0.17) + lot + vec2(0.0, t * 0.42), vShape.w - 2.1);
            vec2 bend = n.gb - 0.5;
            // Blunt in front, drawn out behind
            vec2 body = vec2(vQ.x * (1.0 + 0.34 * clamp(-vQ.y, 0.0, 1.0)), vQ.y) + bend * (0.25 + 0.5 * k);
            float full = (1.0 - length(body)) * 1.25;
            if (full + top > 0.0) {
              vec4 m = textureLod(uNoise, q * vec2(0.5, 0.33) - lot.yx + bend * 0.34 + vec2(0.0, t * 0.8), vShape.w - 1.0);
              vec4 f = textureLod(uNoise, q * vec2(1.15, 0.7) + lot.yx + bend * 0.55 + vec2(0.0, t * 1.5), vShape.w + 0.2);
              float rough = m.r * 0.5 + f.a * 0.3 + f.r * 0.2;
              float d = full + (rough - 0.46) * gain - wear;
              float rim = 1.0 - smoothstep(0.66, 1.0, dot(vQ, vQ));
              a = smoothstep(0.0, 0.2 + 0.1 * torn, d) * rim * melt * smoothstep(0.0, jet ? 0.035 : 0.2, k);
              float heat = (0.22 + d * 0.6 + (rough - 0.5) * 1.75) * mix(1.1, 0.58, smoothstep(0.0, 1.0, k)) * vShape.y;
              col = glow(clamp(heat, 0.0, 1.0));
              // Gas burns blue before it burns yellow
              float root = 1.0 - smoothstep(0.2, 0.85, vSoft.w + bend.x);
              col = mix(col, vec3(0.03, 0.2, 0.72) * (0.4 + rough), root);
              a *= 1.0 - 0.62 * root;
              col *= a;
              a *= mix(0.9, 0.78, torn);
            }
          }
        }
        if (a < 0.004 && dot(col, vec3(1.0)) < 0.006) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        ${THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', 'fogColor * gl_FragColor.a, fogFactor')}
      }
    `,
  });
}

/** A ring of instances that the shader runs by itself once they are written */
class FirePool {
  public readonly mesh: THREE.Mesh;
  private readonly rows: THREE.InstancedInterleavedBuffer;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly until: Float32Array;
  private head = 0;
  private used = 0;

  constructor(mat: THREE.Material, private readonly cap: number, order: number) {
    // Eight corners: those of a square would only be drawn to stay empty
    const quad = new THREE.CircleGeometry(0.5 / Math.cos(Math.PI / 8), 8, Math.PI / 8);
    this.geo.index = quad.index;
    this.geo.setAttribute('position', quad.getAttribute('position'));
    this.rows = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * STRIDE), STRIDE);
    this.rows.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((name, i) => this.geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.rows, 4, i * 4)));
    this.geo.instanceCount = 0;
    this.until = new Float32Array(cap);
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = order;
  }

  public put(until: number, ...row: number[]): void {
    const i = this.head;
    this.head = (i + 1) % this.cap;
    this.until[i] = until;
    (this.rows.array as Float32Array).set(row, i * STRIDE);
    // Only bits next to each other are sent in one go, and the ring fills in order
    this.rows.addUpdateRange(i * STRIDE, STRIDE);
    this.rows.needsUpdate = true;
    this.used = Math.max(this.used, i + 1);
    this.geo.instanceCount = this.used;
    this.mesh.visible = true;
  }

  /** Drops spent instances off the end; true while anything is left */
  public trim(now: number): boolean {
    while (this.used > 0 && this.until[this.used - 1] <= now) this.used--;
    if (this.used === 0) this.head = 0;
    this.geo.instanceCount = this.used;
    this.mesh.visible = this.used > 0;
    return this.used > 0;
  }

  public clear(): void {
    this.until.fill(0);
    this.trim(1);
  }
}

export class FireFx {
  public readonly group = new THREE.Group();
  private readonly uTime = { value: 0 };
  private readonly flames: FirePool;
  private readonly soot: FirePool;
  private readonly jets = new Map<number, Jet>();
  private readonly lights: THREE.PointLight[] = [];
  /** Draws a few empty frames after start-up, so the driver has the shader before the first fight */
  private warm = 4;
  /** How dense the jets are: where several fill the picture, one hides what the next one is made of */
  private thick = 1;
  private readonly from = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly round = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();
  private blocks: FireBlock[] = [];

  /** Create it before the light pool captures the scene: its lights have to be among them */
  constructor(private readonly host: FireHost) {
    this.group.name = 'Fire';
    const mat = fireMaterial(this.uTime, { value: bakeTurbulence() });
    // Smoke lies behind the fire it comes from
    this.soot = new FirePool(mat, 320, 16);
    this.flames = new FirePool(mat, 2600, 17);
    for (const p of [this.soot, this.flames]) {
      this.group.add(p.mesh);
      // One that is never on screen
      p.put(1e6, 0, -900, 0, -9, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0, 2, 0, 1, 0, OPEN, NO_DECK, 1, 0, 1);
    }
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xff7a26, 0, 17, 1.4);
      light.position.set(0, -100, 0);
      light.visible = false;
      this.group.add(light);
      this.lights.push(light);
    }
  }

  // ------------------------------------------------------------------- jets

  /** Opens a burner, or keeps it open */
  public spray(id: number, order: JetOrder): void {
    const open = this.jets.get(id);
    if (open && open.root === order.root) {
      Object.assign(open, order);
      return;
    }
    if (open?.light) open.light.visible = false;
    order.root.updateWorldMatrix(true, false);
    const out = new THREE.Vector3(0, 0, 1).transformDirection(order.root.matrixWorld);
    this.jets.set(id, {
      ...order,
      pressure: 0,
      aim: order.slope,
      age: 0,
      seed: rand(0, 100),
      owed: order.mouths.map(() => Math.random()),
      world: order.mouths.map((m) => order.root.localToWorld(m.clone())),
      out,
      side: new THREE.Vector3(-out.z, 0, out.x),
      light: null,
      long: order.range * 0.5,
    });
  }

  private runJet(jet: Jet, dt: number): void {
    jet.lasts -= dt;
    jet.age += dt;
    // A valve opens at once, and what is left in the pipe drains away
    const there = jet.root.parent !== null;
    const open = there && jet.lasts > 0;
    jet.pressure = open ? Math.min(1, jet.pressure + dt / 0.1) : Math.max(0, jet.pressure - dt / 0.28);
    jet.aim += (jet.slope - jet.aim) * Math.min(1, dt * 7);
    // Sold or rebuilt: nothing more comes out, and the light dies down with what still burns
    if (!there || jet.pressure <= 0) return;
    const now = this.uTime.value;
    const { tier, range, age, seed } = jet;
    const rate = RATE[tier] * this.thick * (0.5 + 0.5 * jet.pressure);
    const girth = GIRTH[tier] * Math.pow(range / 12.5, 0.5);
    const n = jet.world.length;
    for (let i = 0; i < n; i++) {
      jet.owed[i] += rate * dt;
      const due = Math.floor(jet.owed[i]);
      jet.owed[i] -= due;
      // The nozzles fan out over the hall, and the pressure makes each of them lash about
      const fan = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      for (let j = 0; j < due; j++) {
        const late = ((j + Math.random()) / due) * dt;
        const s = age - late;
        const lash = 0.055 * Math.sin(s * 5.3 + seed + i * 2.1) + 0.04 * Math.sin(s * 12.7 + seed * 3 + i * 4.7);
        const nod = 0.03 * Math.sin(s * 6.9 + seed * 2 + i * 3.3);
        const yaw = -fan * FAN[tier] + lash + near(0.07);
        const pitch = nod + near(0.055);
        this.dir.copy(jet.out).addScaledVector(jet.side, yaw);
        this.dir.y = jet.aim + pitch;
        this.dir.normalize();
        this.puff(jet, jet.world[i], now - late, range, girth);
      }
    }
  }

  /** The first block a flame runs into within `reach`. The puffs are wide, so it also counts when it only brushes the top */
  private part(from: THREE.Vector3, dir: THREE.Vector3, reach: number): Parting | null {
    let best: { b: FireBlock; t: number; face: number; lx: number; lz: number; y: number } | null = null;
    for (const b of this.blocks) {
      const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
      const [ox, oz] = [from.x - b.x, from.z - b.z];
      // Into the space of the block
      const p = [ox * c - oz * s, from.y - b.y, ox * s + oz * c];
      const d = [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c];
      const low = [-b.halfW, -0.2, -b.halfD];
      const high = [b.halfW, b.height + BRUSH, b.halfD];
      let near = 0;
      let far = best ? best.t : reach;
      let face = -1;
      for (let k = 0; k < 3 && near <= far; k++) {
        if (Math.abs(d[k]) < 1e-6) {
          if (p[k] < low[k] || p[k] > high[k]) near = Infinity;
          continue;
        }
        const t0 = (low[k] - p[k]) / d[k];
        const t1 = (high[k] - p[k]) / d[k];
        if (Math.min(t0, t1) > near) [near, face] = [Math.min(t0, t1), k];
        far = Math.min(far, Math.max(t0, t1));
      }
      // From above it only settles on the cap, which the deck of the puff sees to
      if (near > far || face < 0 || face === 1) continue;
      best = { b, t: near, face, lx: p[0] + d[0] * near, lz: p[2] + d[2] * near, y: from.y + dir.y * near };
    }
    if (!best) return null;
    const { b, t, face, lx, lz, y } = best;
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    const out = (x: number, z: number, v: THREE.Vector3) => v.set(x * c + z * s, 0, -x * s + z * c);
    const normal = out(face === 0 ? -Math.sign(dir.x * c - dir.z * s) : 0, face === 2 ? -Math.sign(dir.x * s + dir.z * c) : 0, new THREE.Vector3());
    // Along the face: over the top, or round whichever end is open. The nearer, the likelier
    const [at, half] = face === 0 ? [lz, b.halfD] : [lx, b.halfW];
    const ways: Array<{ gap: number; side: number }> = [{ gap: Math.max(0.1, b.y + b.height - y), side: 0 }];
    for (const side of [-1, 1]) {
      out(face === 0 ? lx : side * (half + 0.5), face === 0 ? side * (half + 0.5) : lz, this.spot);
      const [sx, sz] = [this.spot.x + b.x, this.spot.z + b.z];
      if (!this.blocks.some((o) => o !== b && this.covers(o, sx, sz, y))) ways.push({ gap: half - side * at, side });
    }
    let roll = Math.random() * ways.reduce((sum, w) => sum + 1 / (w.gap + 0.35), 0);
    const way = ways.find((w) => (roll -= 1 / (w.gap + 0.35)) <= 0) ?? ways[0];
    const edge = new THREE.Vector3();
    const away = new THREE.Vector3();
    if (way.side === 0) {
      out(lx, lz, edge).add(this.spot.set(b.x, b.y + b.height + 0.3, b.z));
      away.set(0, 1, 0);
    } else {
      const k = way.side * (half + 0.35);
      out(face === 0 ? lx : k, face === 0 ? k : lz, edge).add(this.spot.set(b.x, y, b.z));
      out(face === 0 ? 0 : way.side, face === 0 ? way.side : 0, away);
    }
    return { distance: t, normal, edge, away, top: way.side === 0 };
  }

  private covers(b: FireBlock, x: number, z: number, y: number): boolean {
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    const [ox, oz] = [x - b.x, z - b.z];
    return Math.abs(ox * c - oz * s) < b.halfW && Math.abs(ox * s + oz * c) < b.halfD && y > b.y - 0.5 && y < b.y + b.height;
  }

  /** What is left of the push after a flame met a block goes on past the edge of it */
  private goRound(at: Parting, girth: number, birth: number, speed: number, drag: number, life: number): void {
    const spent = 1 - (at.distance * drag) / speed;
    if (spent <= 0.08) return;
    const late = -Math.log(spent) / drag;
    // The way along the steel takes its time too
    const t = late + 0.05;
    const rest = life - t;
    if (rest < 0.12) return;
    const push = speed * spent * rand(0.72, 0.95);
    const way = this.round.copy(this.dir).addScaledVector(at.away, at.top ? rand(0.1, 0.34) : rand(0.2, 0.55));
    if (at.top) way.y = Math.max(way.y, rand(-0.02, 0.2));
    way.normalize();
    const hit = this.host.ray(at.edge, way, push / drag + 1);
    const next = this.part(at.edge, way, hit?.distance ?? push / drag + 1);
    const stop = next ?? hit;
    const reach = stop ? Math.max(0.05, stop.distance) : OPEN;
    const end = Math.min(reach, 2);
    const deck = this.host.deck(at.edge.x + way.x * end, at.edge.z + way.z * end) ?? NO_DECK;
    const size = girth * rand(0.8, 1.25);
    this.flames.put(
      birth + t + rest,
      at.edge.x, at.edge.y, at.edge.z, birth + t,
      way.x * push, way.y * push, way.z * push, rest,
      size * 0.5, size, Math.random(), Kind.Puff,
      stop?.normal.x ?? 0, stop?.normal.y ?? 1, stop?.normal.z ?? 0, reach,
      deck, drag, rand(2.4, 4.8), rand(0.86, 1.02)
    );
  }

  private puff(jet: Jet, from: THREE.Vector3, birth: number, range: number, girth: number): void {
    const { dir } = this;
    const drag = 1.75;
    let hit = this.host.ray(from, dir, range * 1.12);
    const block = this.blocks.length > 0 ? this.part(from, dir, hit?.distance ?? range * 1.12) : null;
    if (block) hit = block;
    const reach = hit ? Math.max(0.05, hit.distance) : OPEN;
    jet.long += ((hit ? hit.distance : range) - jet.long) * 0.05;
    const speed = range * 2.55 * (0.5 + 0.5 * jet.pressure) * rand(0.9, 1.1);
    let life = rand(0.56, 0.92);
    const seed = Math.random();
    if (block) {
      if (Math.random() < 0.8) this.goRound(block, girth, birth, speed, drag, life);
      // What is smeared along the steel goes out soon: most of the gas went past it
      const spent = Math.max(0.1, 1 - (block.distance * drag) / speed);
      life = Math.min(life, -Math.log(spent) / drag + rand(0.16, 0.34));
    }
    // Where it will be when it is large enough to touch the deck
    const way = Math.min(reach, range * 0.72);
    const deck = this.host.deck(from.x + dir.x * way, from.z + dir.z * way) ?? NO_DECK;
    const size = girth * rand(0.78, 1.3);
    const n = hit?.normal;
    this.flames.put(
      birth + life,
      from.x, from.y, from.z, birth,
      dir.x * speed, dir.y * speed, dir.z * speed, life,
      0.1, size, seed, Kind.Jet,
      n?.x ?? 0, n?.y ?? 1, n?.z ?? 0, reach,
      deck, drag, rand(2.2, 4.6), rand(0.92, 1.08)
    );
    const at = Math.min(reach, (speed * (1 - Math.exp(-drag * life * 0.8))) / drag);
    const ex = from.x + dir.x * at;
    const ey = from.y + dir.y * at;
    const ez = from.z + dir.z * at;
    if (Math.random() < 0.2) this.smoke(birth + life * 0.72, ex, ey + 0.5, ez, size * 0.7, deck, dir.x * 2.2, dir.z * 2.2);
    if (Math.random() < 0.3) this.spark(birth + life * rand(0.15, 0.7), from.x + dir.x * at * 0.6, from.y + dir.y * at * 0.6, from.z + dir.z * at * 0.6, dir.x * speed * 0.3, rand(0.5, 3.5), dir.z * speed * 0.3, deck, 2.2);
  }

  // ------------------------------------------------------------ what is left

  /** Fire that stays for a moment where a jet has hit the deck, a wall or a thing */
  public settle(x: number, y: number, z: number, nx: number, ny: number, nz: number, size = 1): void {
    const now = this.uTime.value;
    const floor = ny > 0.6;
    const n = Math.round(rand(5, 8) * size);
    for (let i = 0; i < n; i++) {
      const late = Math.pow(Math.random(), 1.4) * 1.7;
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * 0.75 * size * (1 - late * 0.3);
      // In the plane of whatever it is
      let px = x + Math.cos(a) * r;
      let py = y;
      let pz = z + Math.sin(a) * r;
      let deck = NO_DECK;
      if (floor) {
        const h = this.host.deck(px, pz);
        // Never in the air beside a step
        if (Math.abs(y - (h ?? y)) > 0.2) continue;
        deck = y;
      } else {
        px = x + nx * 0.12 - nz * Math.cos(a) * r;
        pz = z + nz * 0.12 + nx * Math.cos(a) * r;
        py = y + Math.sin(a) * r;
      }
      this.flame(now + late, px, py + 0.1, pz, rand(0.32, 0.6) * size * (1 - late * 0.28), rand(0.35, 0.65), 0, 0, deck);
    }
    for (let i = 0; i < 3; i++) this.spark(now + rand(0, 0.2), x + nx * 0.1, y + ny * 0.1, z + nz * 0.1, nx * 3 + near(3), ny * 3 + rand(1, 3.5), nz * 3 + near(3), floor ? y : NO_DECK, 3.5);
    if (Math.random() < 0.6) this.smoke(now + rand(0.3, 1.1), x + nx * 0.3, y + 0.6, z + nz * 0.3, 0.55 * size, floor ? y : NO_DECK, 0, 0);
  }

  /** One flame on a pool of something that burns by itself */
  public stand(x: number, y: number, z: number, size: number): void {
    const now = this.uTime.value;
    this.flame(now, x, y + 0.12, z, size * rand(0.75, 1.15), rand(0.45, 0.85), 0, 0, y, 0.75);
    if (Math.random() < 0.14) this.smoke(now + rand(0.2, 0.5), x, y + 0.9 * size, z, 0.6 * size, y, 0, 0);
    if (Math.random() < 0.16) this.spark(now, x, y + 0.2, z, near(1), rand(1.5, 3.5), near(1), y, 1);
  }

  /** One flame licking up from a burning body */
  public lick(x: number, y: number, z: number, size: number, vx = 0, vz = 0): void {
    const now = this.uTime.value;
    this.flame(now, x, y, z, size, rand(0.38, 0.72), vx, vz, NO_DECK);
    if (Math.random() < 0.12) this.spark(now, x, y + size * 0.5, z, vx * 0.5 + near(1.5), rand(1, 3), vz * 0.5 + near(1.5), NO_DECK, 1.5);
  }

  /** Fire breaking round a body that stands in the jet */
  public burst(x: number, y: number, z: number, dx: number, dy: number, dz: number): void {
    // The jet is a little slower than what does the burning
    const now = this.uTime.value + 0.12;
    for (let i = 0; i < 2; i++) {
      const life = rand(0.3, 0.5);
      this.flames.put(
        now + life,
        x + near(0.4), y + near(0.5), z + near(0.4), now,
        dx * 5 + near(5), dy * 3 + rand(0.5, 3), dz * 5 + near(5), life,
        0.3, rand(0.6, 0.95), Math.random(), Kind.Puff,
        0, 1, 0, OPEN,
        NO_DECK, 3, 4, 0.95
      );
    }
    for (let i = 0; i < 2; i++) this.spark(now, x, y, z, dx * 3 + near(5), rand(1, 4), dz * 3 + near(5), NO_DECK, 4);
  }

  /** A flame that climbs from where it is, or one that stays on the deck */
  private flame(birth: number, x: number, y: number, z: number, size: number, life: number, vx: number, vz: number, deck: number, climb = deck === NO_DECK ? 1 : 0.35): void {
    this.flames.put(
      birth + life,
      x, y, z, birth,
      vx + near(0.5) * climb, rand(0.9, 1.9) * climb, vz + near(0.5) * climb, life,
      size * 0.45, size, Math.random(), Kind.Puff,
      0, 1, 0, OPEN,
      deck, 1.2, rand(3, 5.5) * climb, rand(0.9, 1.05)
    );
  }

  private spark(birth: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, deck: number, fall: number): void {
    const life = rand(0.35, 1.05);
    this.flames.put(birth + life, x, y, z, birth, vx + near(1.6), vy, vz + near(1.6), life, rand(0.014, 0.03), 0.008, Math.random(), Kind.Spark, 0, 1, 0, OPEN, deck, 1.5, -fall, 1);
  }

  private smoke(birth: number, x: number, y: number, z: number, size: number, deck: number, vx: number, vz: number): void {
    const life = rand(1, 1.9);
    this.soot.put(birth + life, x, y, z, birth, vx + near(0.6), rand(0.8, 1.7), vz + near(0.6), life, size * 0.7, size * rand(1.7, 2.5), Math.random(), Kind.Soot, 0, 1, 0, OPEN, deck, 0.9, 0.5, rand(0.3, 0.5));
  }

  // ------------------------------------------------------------------- frame

  public update(dt: number): void {
    this.uTime.value += dt;
    if (this.warm > 0) {
      if (--this.warm === 0) this.clear();
      return;
    }
    this.thick += (this.density() - this.thick) * Math.min(1, dt * 3);
    if (this.jets.size > 0) this.blocks = this.host.blocks();
    for (const [id, jet] of this.jets) {
      this.runJet(jet, dt);
      if (jet.pressure <= 0 && (jet.lasts <= 0 || !jet.root.parent)) {
        if (jet.light) jet.light.visible = false;
        this.jets.delete(id);
      }
    }
    this.shine(dt);
    const now = this.uTime.value;
    const busy = [this.flames.trim(now), this.soot.trim(now)].some(Boolean);
    // Start the clock over whenever nothing burns, so it never loses precision
    if (!busy && this.jets.size === 0) this.uTime.value = 0;
  }

  /** One jet alone is never thinned out, three at once to a half, six to less than a third, and only as far as they are near enough to matter */
  private density(): number {
    let fill = 0;
    for (const { world, tier, pressure } of this.jets.values()) {
      const far = Math.max(4, this.host.eye().distanceTo(world[0]));
      fill += (pressure * world.length * RATE[tier] * GIRTH[tier] ** 2) / (far * far);
    }
    const least = 1 / (1 + 0.5 * Math.max(0, this.jets.size - 1));
    return fill > 0 ? THREE.MathUtils.clamp(1.6 / fill, least, 1) : 1;
  }

  /** The hall is lit by what burns in it: a lamp in the middle of each jet, as far as there are lamps */
  private shine(dt: number): void {
    const held = new Set<THREE.PointLight>();
    for (const jet of this.jets.values()) if (jet.light) held.add(jet.light);
    for (const jet of this.jets.values()) {
      if (!jet.light) {
        const free = this.lights.find((l) => !held.has(l));
        if (!free) continue;
        held.add(free);
        jet.light = free;
        free.intensity = 0;
      }
      const { light, world, out, seed, age } = jet;
      const at = Math.min(jet.long * 0.55, 6);
      const mid = this.from.copy(world[0]).add(world[world.length - 1]).multiplyScalar(0.5);
      light.position.set(mid.x + out.x * at, mid.y + jet.aim * at + 0.5, mid.z + out.z * at);
      const flicker = 0.84 + 0.1 * Math.sin(age * 21 + seed) + 0.08 * Math.sin(age * 37 + seed * 2) + near(0.06);
      const peak = (26 + 9 * jet.tier) * flicker * jet.pressure;
      light.intensity += (peak - light.intensity) * Math.min(1, dt * 18);
      light.visible = true;
    }
    for (const l of this.lights) if (!held.has(l)) l.visible = false;
  }

  public clear(): void {
    this.jets.clear();
    for (const p of [this.flames, this.soot]) p.clear();
    for (const l of this.lights) l.visible = false;
    this.uTime.value = 0;
  }
}
