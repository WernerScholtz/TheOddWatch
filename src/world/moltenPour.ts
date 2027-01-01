import * as THREE from 'three';
import { LIQUID_GLSL, PIT_LOOK } from './terrainShapes';

/**
 * A ladle that pours into the lava for good. Nothing of it is played back: the brake of the crane slips now and then, the
 * ladle tips and swings on its trunnions, and what runs out follows from that. The metal stands in it up to a level, runs
 * over the lip as over a weir (the flow goes with the head to the power of one and a half), and falls. Every slice of the
 * stream is thrown with the speed it left the lip with, grows as thin as the same flow at a higher speed has to be, and
 * swings between flat and round, as a stream from a wide lip does: so a surge runs down it, and the stream bends after the
 * ladle. Where it lands the lava heaves, rings run out and its crust is pushed away.
 *
 * Everything is in the frame of the ladle: +X is where it pours, y = 0 the trunnions.
 */

export interface PourPlace {
  /** Middle of the trunnions (world), and where it pours: how far its +X is turned (radians) */
  at: THREE.Vector3;
  yaw: number;
  /** Half the width of its mouth, see `ladle` */
  r: number;
  /** Height of the lava (world) */
  lava: number;
  /** Mouth of the runner that keeps it full, and how fast the metal leaves it */
  feed: [number, number];
  /** How far it is tipped (radians). Written here, read by whatever turns the ladle */
  tilt: number;
}

const G = 9.8;
const RAD = Math.PI / 180;
/** Slices on the way over the lip, and in the air */
const LIP = 14;
const AIR = 72;
const ROWS = LIP + AIR;
/** Seconds between two slices in the air, and seconds the way over the lip counts for */
const SLICE = 1 / 48;
const OVER = 0.55;
/** What is remembered of the lip: so many steps of so many seconds */
const PAST = 128;
const STEP = 1 / 60;
const ROUND = 36;
/** What runs in from the furnace (cubic metres a second), and how much metal stands under one metre of level */
const FEED = 2;
const SURFACE = 11;
const RIM = 48;
/** How far the lava heaves round the stream (metres) */
const HEAVE = 5.4;
const DROPS = 320;

interface Lip {
  flow: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Logarithm of how much wider than round it is */
  flat: number;
}

const HEAT_GLSL = `
  float hash1(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash1(i), hash1(i + vec3(1,0,0)), f.x), mix(hash1(i + vec3(0,1,0)), hash1(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash1(i + vec3(0,0,1)), hash1(i + vec3(1,0,1)), f.x), mix(hash1(i + vec3(0,1,1)), hash1(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // What metal looks like at a heat of 0 (a crust) to 1 (straight from the furnace)
  vec3 molten(float h) {
    vec3 c = mix(vec3(0.09, 0.014, 0.006), vec3(0.72, 0.085, 0.012), smoothstep(0.0, 0.3, h));
    c = mix(c, vec3(1.1, 0.3, 0.035), smoothstep(0.25, 0.55, h));
    c = mix(c, vec3(1.35, 0.68, 0.14), smoothstep(0.5, 0.78, h));
    return mix(c, vec3(1.75, 1.25, 0.48), smoothstep(0.78, 1.0, h));
  }
`;

/** Slices of the two streams: middle (x, y), half the width, half the thickness */
const rows = (): THREE.Vector4[] => Array.from({ length: ROWS }, () => new THREE.Vector4());

export class MoltenPour {
  readonly group = new THREE.Group();
  private readonly past: Lip[] = [];
  private due = 0;
  private time = 0;
  private level: number;
  private swing = 0;
  private want = 36 * RAD;
  private slipIn = 6;
  private slipped = false;
  private readonly time_ = { value: 0 };
  private readonly out = { value: rows() };
  private readonly fed = { value: rows() };
  /** Where the stream meets the lava (x), the lava (y), how much lands there, and the seconds since it all began */
  private readonly fallen = rows();
  private readonly lands = { value: new THREE.Vector4() };
  private readonly rim = { value: new Float32Array(RIM) };
  /** Surface of the metal in the ladle: its middle, its height, where it runs off */
  private readonly pool = { value: new THREE.Vector4() };
  private readonly fedAt = { value: new THREE.Vector2() };
  private readonly lava: Record<string, THREE.IUniform>;

  constructor(
    private readonly place: PourPlace,
    track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }
  ) {
    const look = PIT_LOOK.lava;
    this.lava = {
      uTime: { value: 0 },
      uFlow: { value: look.flow },
      uCrust: { value: 1 },
      uDeep: { value: new THREE.Color(look.deep) },
      uBright: { value: new THREE.Color(look.bright) },
    };
    place.tilt = this.want;
    this.level = this.crest()[1] + 0.42;
    for (let i = 0; i < PAST; i++) this.past.push(this.overLip());
    this.feedRows();

    this.group.position.copy(place.at);
    this.group.rotation.y = place.yaw;
    const add = (geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial): void => {
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(3, -3, 0), 14);
      track.geo(geo);
      track.mat(mat);
      this.group.add(new THREE.Mesh(geo, mat));
    };
    const stream = this.streamGeometry();
    add(stream, this.streamMaterial(this.out, 1));
    add(stream, this.streamMaterial(this.fed, 0));
    add(this.disc(RIM, 16), this.poolMaterial());
    add(this.disc(64, 34), this.heaveMaterial());
    add(this.dropGeometry(), this.dropMaterial());
    this.show();
  }

  /** A spot on the ladle as it hangs now */
  private tipped(x: number, y: number): [number, number] {
    const c = Math.cos(this.place.tilt);
    const s = Math.sin(this.place.tilt);
    return [x * c + y * s, y * c - x * s];
  }

  /** Floor of the notch in the rim (see `ladle`) */
  private notch(): number {
    return this.place.r * 0.62 - 0.3;
  }

  private crest(): [number, number] {
    return this.tipped(this.place.r * 0.95, this.notch());
  }

  private overLip(): Lip {
    const { r } = this.place;
    const [, cy] = this.crest();
    const head = Math.max(0.03, this.level - cy);
    const flow = 7.2 * Math.pow(head, 1.5);
    const [x, y] = this.tipped(r * 1.27, this.notch() - 0.02);
    const from = Math.sqrt(G * head * 0.66);
    const v = Math.sqrt(from * from + 2 * G * Math.max(0, cy - y) * 0.45);
    const t = this.place.tilt;
    // Half the lip is wet when it only trickles
    const half = r * 0.19 * Math.min(1, 0.35 + flow * 0.75);
    return { flow, x, y, vx: v * Math.cos(t), vy: -v * Math.sin(t), flat: Math.log(half / Math.sqrt(flow / v / Math.PI)) };
  }

  /** What the lip was like `ago` seconds ago */
  private then(ago: number, of: Lip): Lip {
    const at = Math.min(PAST - 2, ago / STEP);
    const i = Math.floor(at);
    const k = at - i;
    const a = this.past[i];
    const b = this.past[i + 1];
    for (const key of ['flow', 'x', 'y', 'vx', 'vy', 'flat'] as const) of[key] = a[key] + (b[key] - a[key]) * k;
    return of;
  }

  private step(): void {
    const { place } = this;
    this.slipIn -= STEP;
    if (this.slipIn < 0) {
      this.slipped = !this.slipped;
      this.want = (this.slipped ? 39.4 + Math.random() * 1.2 : 35.4 + Math.random() * 1.2) * RAD;
      this.slipIn = this.slipped ? 5 + Math.random() * 3 : 8 + Math.random() * 7;
    }
    this.swing += ((this.want - place.tilt) * 5.5 - this.swing * 1.3) * STEP;
    place.tilt += this.swing * STEP;
    const now = this.overLip();
    this.level += ((FEED - now.flow) / SURFACE) * STEP;
    this.past.pop();
    this.past.unshift(now);
  }

  /** `t`: the clock the lava goes by */
  update(t: number, dt: number): void {
    this.lava.uTime.value = t;
    this.time += dt;
    this.due = Math.min(this.due + dt, 0.1);
    while (this.due >= STEP) {
      this.due -= STEP;
      this.step();
    }
    this.show();
  }

  private readonly slice: Lip = { flow: 0, x: 0, y: 0, vx: 0, vy: 0, flat: 0 };

  /** In the air: where a slice is that left the lip `age` seconds ago, and what has become of its shape */
  private fall(row: THREE.Vector4, age: number): void {
    const s = this.slice;
    const vy = s.vy - G * age;
    const round = Math.sqrt(s.flow / Math.hypot(s.vx, vy) / Math.PI);
    const flat = Math.exp(s.flat * Math.exp(-0.75 * age) * Math.cos(2.5 * age));
    row.set(s.x + s.vx * age, s.y + s.vy * age - 0.5 * G * age * age, round * flat, round / flat);
  }

  private show(): void {
    const { r } = this.place;
    const lava = this.place.lava - this.place.at.y;
    const rows = this.out.value;
    const now = this.past[0];
    const [, cy] = this.crest();
    const head = Math.max(0.03, this.level - cy);
    const t = this.place.tilt;
    // Out of the pool, over the crest and down the lip
    for (let i = 0; i < LIP; i++) {
      const s = i / (LIP - 1);
      const along = r * (0.66 + 0.61 * s);
      const sunk = Math.max(0, 1 - s / 0.45);
      const [x, bed] = this.tipped(along, this.notch() - 0.3 * sunk * sunk - 0.02 * s);
      const tip = Math.hypot(now.vx, now.vy);
      const v = tip * (0.45 + 0.55 * s * s);
      const wide = r * (0.3 - 0.11 * s) * Math.min(1, 0.35 + now.flow * 0.75);
      const thick = Math.min(now.flow / v / (Math.PI * wide), head);
      rows[i].set(x + Math.sin(t) * thick * 0.7, bed + Math.cos(t) * thick * 0.7, wide, thick);
    }
    const [jx, jy] = [rows[LIP - 1].x - now.x, rows[LIP - 1].y - now.y];
    let landed = false;
    const at = this.lands.value;
    for (let i = 0; i < AIR; i++) {
      const row = rows[LIP + i];
      if (landed) {
        row.copy(rows[LIP + i - 1]);
        continue;
      }
      const age = (i + 1) * SLICE;
      this.then(age, this.slice);
      this.fall(row, age);
      row.x += jx;
      row.y += jy;
      if (row.y < lava - 0.8) {
        landed = true;
        const over = rows[LIP + i - 1];
        const k = Math.min(1, Math.max(0, (over.y - lava) / (over.y - row.y)));
        const x = over.x + (row.x - over.x) * k;
        const ease = this.time === 0 ? 1 : 0.2;
        at.set(at.x + (x - at.x) * ease, lava, at.z + (this.slice.flow - at.z) * ease, 0);
      }
    }
    // The metal in the ladle: level, whatever the ladle does, and as wide as its lining is at that height
    const { tilt } = this.place;
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    const y = this.level - 0.06;
    const mx = y * Math.tan(tilt);
    const top = r * 0.62;
    const wall = (ly: number): number => (ly > top - 0.3 ? 0.8 * r + ((ly - top + 0.3) / 0.45) * 0.06 * r : 0.72 * r + Math.max(0, (ly - top + r * 1.3) / (r * 1.3 - 0.3)) * 0.08 * r);
    for (let i = 0; i < RIM; i++) {
      const a = (i / RIM) * Math.PI * 2;
      let lo = 0;
      let hi = r * 1.6;
      for (let k = 0; k < 12; k++) {
        const mid = (lo + hi) / 2;
        const x = mx + mid * Math.cos(a);
        if (Math.hypot(x * c - y * s, mid * Math.sin(a)) < wall(x * s + y * c) + 0.04) lo = mid;
        else hi = mid;
      }
      this.rim.value[i] = lo;
    }
    const [crestX] = this.crest();
    this.pool.value.set(mx, y, crestX, head);
    // What falls into it ends at its surface
    const feed = this.fed.value;
    let ends = LIP;
    while (ends < ROWS - 1 && this.fallen[ends].y > y - 0.25) ends++;
    for (let i = LIP; i < ROWS; i++) feed[i].copy(this.fallen[Math.min(i, ends)]);
    this.fedAt.value.set(feed[ends].x, y);
    this.time_.value = this.time;
    this.lands.value.w = this.time;
  }

  /** The runner never changes: this is worked out once, and cut off where the ladle is full */
  private feedRows(): void {
    const [x, y] = this.place.feed;
    const rows = this.fallen;
    Object.assign(this.slice, { flow: 0.95, x, y, vx: 1.25, vy: -0.25, flat: 0.4 });
    for (let i = 0; i < ROWS; i++) {
      if (i < LIP) {
        this.fall(rows[i], 0);
        rows[i].x -= (1 - i / (LIP - 1)) * 1.1;
        rows[i].y += (1 - i / (LIP - 1)) * 0.06;
      } else this.fall(rows[i], (i - LIP + 1) * SLICE);
      this.fed.value[i].copy(rows[i]);
    }
  }

  /** One thick stream and four thin ones beside it. `position` is slice, angle, which of them */
  private streamGeometry(): THREE.BufferGeometry {
    const at: number[] = [];
    const index: number[] = [];
    for (let k = 0; k < 5; k++) {
      const round = k === 0 ? ROUND : 7;
      const first = k === 0 ? 0 : LIP - 2;
      const base = at.length / 3;
      for (let i = first; i < ROWS; i++) for (let j = 0; j <= round; j++) at.push(i, j / round, k);
      for (let i = 0; i < ROWS - first - 1; i++) {
        for (let j = 0; j < round; j++) {
          const a = base + i * (round + 1) + j;
          index.push(a, a + 1, a + round + 1, a + 1, a + round + 2, a + round + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
    geo.setIndex(index);
    return geo;
  }

  /** Flat disc: `position` is angle, 0 to 1 from the middle, 0 */
  private disc(round: number, out: number): THREE.BufferGeometry {
    const at: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= out; i++) for (let j = 0; j <= round; j++) at.push(j, i / out, 0);
    for (let i = 0; i < out; i++) {
      for (let j = 0; j < round; j++) {
        const a = i * (round + 1) + j;
        index.push(a, a + 1, a + round + 1, a + 1, a + round + 2, a + round + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
    geo.setIndex(index);
    return geo;
  }

  private dropGeometry(): THREE.BufferGeometry {
    const ball = new THREE.IcosahedronGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', ball.getAttribute('position'));
    const seeds = new Float32Array(DROPS * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    // Two in five are sparks
    for (let i = 0; i < DROPS; i++) if (i % 5 < 2) seeds[i * 4 + 3] += 1;
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    geo.instanceCount = DROPS;
    return geo;
  }

  private streamMaterial(from: { value: THREE.Vector4[] }, strands: 0 | 1): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uRow: from, uT: this.time_ },
      side: THREE.DoubleSide,
      vertexShader: `
        uniform vec4 uRow[${ROWS}];
        uniform float uT;
        varying vec3 vN, vV, vRound;
        varying float vBorn, vAge;
        ${HEAT_GLSL}
        void main() {
          int i = int(position.x + 0.5);
          vec4 row = uRow[i], up = uRow[max(i - 1, 0)], down = uRow[min(i + 1, ${ROWS - 1})];
          vec2 way = down.xy - up.xy;
          way /= max(length(way), 1e-4);
          vec2 top = vec2(-way.y, way.x);
          float a = position.y * 6.2831853;
          vec2 o = vec2(cos(a), sin(a));
          float over = float(${LIP - 1});
          float age = max(0.0, position.x - over) * ${SLICE.toFixed(6)};
          // What belongs to a slice goes down with it
          float born = uT - age - min(position.x / over, 1.0) * ${OVER};
          vAge = age; vBorn = born;
          float wild = smoothstep(0.0, 0.85, age);
          vec3 at, n;
          if (position.z < 0.5) {
            vRound = vec3(o, 0.0);
            float ridge = noise3(vec3(o * 1.5 + 3.0, born * 2.1)) - 0.5;
            float fine = noise3(vec3(o * 3.1 + 9.0, born * 8.0)) - 0.5;
            float k = 1.0 + ridge * (0.2 + 0.5 * wild) + fine * (0.05 + 0.42 * wild);
            at = vec3(row.xy + top * o.y * row.w * k, o.x * row.z * k);
            at.z += (noise3(vec3(1.7, 5.1, born * 1.6)) - 0.5) * 0.7 * age * age;
            n = vec3(top * o.y / max(row.w, 0.01), o.x / max(row.z, 0.01));
          } else {
            // Thin ones from the corners of the lip. They bead, and the beads let go of each other
            float id = position.z;
            vRound = vec3(o, id);
            float side = mod(id, 2.0) < 0.5 ? -1.0 : 1.0;
            vec4 lip = uRow[${LIP - 1}];
            float bead = noise3(vec3(id * 7.3, 2.0, born * (4.2 + id)));
            float much = ${strands ? 'smoothstep(0.38, 0.6, noise3(vec3(id * 3.1, 8.0, born * 0.9)))' : '0.0'};
            float apart = smoothstep(0.1, 0.65, age);
            float thick = (0.035 + 0.022 * mod(id * 1.7, 2.0)) * much * mix(1.0, smoothstep(0.4, 0.62, bead) * 1.9, apart);
            at = vec3(row.xy, side * lip.z * (0.62 + 0.14 * id));
            at.x += age * (id < 2.5 ? 0.34 : -0.5) * (0.6 + bead * 0.3);
            at.z += side * age * (0.1 + 0.13 * id);
            at += vec3(top * o.y, o.x) * thick;
            n = vec3(top * o.y, o.x);
          }
          vec4 v = modelViewMatrix * vec4(at, 1.0);
          vN = normalMatrix * n;
          vV = -v.xyz;
          gl_Position = projectionMatrix * v;
        }
      `,
      fragmentShader: `
        varying vec3 vN, vV, vRound;
        varying float vBorn, vAge;
        ${HEAT_GLSL}
        void main() {
          // Skin that cools on the way down, drawn out into threads by the fall
          float thread = noise3(vec3(vRound.xy * 2.6, vBorn * 2.0 + vRound.z * 9.0)) * 0.6
                       + noise3(vec3(vRound.xy * 6.5 + 4.0, vBorn * 4.0)) * 0.3
                       + noise3(vec3(vRound.xy * 13.0, vBorn * 9.0)) * 0.1;
          float facing = abs(dot(normalize(vN), normalize(vV)));
          // Torn by its own speed further down
          thread += (noise3(vec3(vRound.xy * 3.4 + 7.0, vBorn * 17.0)) - 0.45) * 0.42 * smoothstep(0.35, 1.1, vAge);
          float skin = smoothstep(0.42, 0.72, thread) * mix(0.3, 0.72, smoothstep(0.0, 0.9, vAge));
          float heat = 1.0 - skin - pow(1.0 - facing, 2.0) * 0.42 - vAge * 0.06 - (vRound.z > 0.5 ? 0.12 : 0.0);
          gl_FragColor = vec4(molten(heat), 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
  }

  /** The metal in the ladle: slag drifts to the lip, tears open there, and melts where more runs in */
  private poolMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uRim: this.rim, uPool: this.pool, uFed: this.fedAt, uT: this.time_ },
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uRim[${RIM}];
        uniform vec4 uPool;
        uniform vec2 uFed;
        uniform float uT;
        varying vec2 vAt;
        varying float vWave;
        void main() {
          int i = int(mod(position.x + 0.5, ${RIM}.0));
          float a = position.x / ${RIM}.0 * 6.2831853;
          vAt = vec2(uPool.x, 0.0) + vec2(cos(a), sin(a)) * uRim[i] * position.y;
          float d = length(vAt - vec2(uFed.x, 0.0));
          float wave = sin(d * 7.0 - uT * 9.0) * exp(-d * 1.1);
          vWave = wave;
          // Lower where it draws off
          float off = exp(-dot(vAt - vec2(uPool.z, 0.0), vAt - vec2(uPool.z, 0.0)) * 0.6);
          float y = uPool.y + (wave * 0.05 + 0.1 * exp(-d * d * 5.0)) * (1.0 - position.y) - off * uPool.w * 0.3;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt.x, y, vAt.y, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec4 uPool;
        uniform vec2 uFed;
        uniform float uT;
        varying vec2 vAt;
        varying float vWave;
        ${HEAT_GLSL}
        float slag(vec2 p) {
          float n = noise3(vec3(p * 1.5, uT * 0.05)) * 0.55 + noise3(vec3(p * 3.4, uT * 0.09)) * 0.3 + noise3(vec3(p * 8.0, 1.0)) * 0.15;
          return smoothstep(0.44, 0.56, n);
        }
        void main() {
          vec2 to = vec2(uPool.z, 0.0) - vAt;
          float far = length(to);
          vec2 run = to / max(far, 0.2) * (0.35 + 1.5 / (0.6 + far));
          float a = fract(uT * 0.4), b = fract(uT * 0.4 + 0.5);
          float crust = mix(slag(vAt - run * a * 2.5), slag(vAt - run * b * 2.5 + 7.0), abs(1.0 - 2.0 * a));
          float fed = length(vAt - vec2(uFed.x, 0.0));
          crust *= smoothstep(0.5, 2.6, far) * smoothstep(0.35, 1.5, fed);
          float heat = 0.9 - crust * 0.66 + vWave * 0.12 + 0.1 * exp(-fed * 2.0);
          gl_FragColor = vec4(molten(heat), 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
  }

  /** The lava round the spot where it lands. At its edge it is the lava beside it, dot for dot */
  private heaveMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { ...this.lava, uLands: this.lands },
      vertexShader: `
        uniform vec4 uLands;
        varying vec2 vP, vOut;
        varying float vHigh;
        varying vec3 vN, vV;
        ${HEAT_GLSL}
        const float R = ${HEAVE.toFixed(2)};
        float high(vec2 o) {
          float d = length(o), t = uLands.w, much = sqrt(uLands.z);
          vec2 dir = o / max(d, 0.05);
          float edge = 1.0 - smoothstep(R * 0.55, R, d);
          // Rings, never round and never alike
          float bent = d + (noise3(vec3(dir * 1.3, t * 0.7)) - 0.5) * 0.9;
          float ring = sin(bent * 4.6 - t * 7.5) * exp(-d * 0.55) * 0.13 + sin(bent * 2.3 - t * 5.0 + 1.0) * exp(-d * 0.4) * 0.1;
          // What stands up round the stream, and the hollow it beats into it
          float boil = noise3(vec3(dir * 2.4, d * 1.8 - t * 2.9)) * 0.7 + noise3(vec3(o * 2.2, t * 2.1)) * 0.3;
          float collar = exp(-pow((d - 0.85) / 0.42, 2.0)) * (0.12 + 0.85 * boil * boil);
          float hollow = exp(-d * d * 5.0) * 0.4;
          return ((ring + 0.2 * exp(-d * 0.4)) + collar - hollow) * edge * much * 0.9 + 0.015 * edge;
        }
        void main() {
          float a = position.x / 64.0 * 6.2831853;
          vec2 o = vec2(cos(a), sin(a)) * position.y * position.y * R;
          float y = high(o);
          float e = 0.06;
          vec3 n = vec3((high(o - vec2(e, 0.0)) - high(o + vec2(e, 0.0))) / (2.0 * e), 1.0, (high(o - vec2(0.0, e)) - high(o + vec2(0.0, e))) / (2.0 * e));
          vec3 at = vec3(uLands.x + o.x, uLands.y + y, o.y);
          vHigh = y;
          vOut = o;
          vec4 w = modelMatrix * vec4(at, 1.0);
          vP = w.xz;
          vec4 v = viewMatrix * w;
          vN = normalMatrix * normalize(n);
          vV = -v.xyz;
          gl_Position = projectionMatrix * v;
        }
      `,
      fragmentShader: `
        ${LIQUID_GLSL}
        ${HEAT_GLSL}
        uniform vec4 uLands;
        uniform mat4 modelMatrix;
        varying vec2 vP, vOut;
        varying float vHigh;
        varying vec3 vN, vV;
        void main() {
          float d = length(vOut);
          float much = clamp(uLands.z, 0.3, 2.2);
          vec2 dir = (modelMatrix * vec4(vOut.x, 0.0, vOut.y, 0.0)).xz / max(d, 0.05);
          // The crust is carried outwards: two goes of it, each faded out before it starts again
          float edge = 1.0 - smoothstep(${(HEAVE * 0.45).toFixed(2)}, ${(HEAVE * 0.97).toFixed(2)}, d);
          float t = uLands.w * 0.5;
          float a = fract(t), b = fract(t + 0.5);
          vec2 run = dir * 2.6 * edge;
          vec3 col = mix(liquid(vP - run * a), liquid(vP - run * b), abs(1.0 - 2.0 * a));
          vec2 way = vOut / max(d, 0.05);
          float n = noise3(vec3(way * 2.7, d * 1.5 - uLands.w * 2.2)) * 0.65 + noise3(vec3(way * 6.0 + 5.0, d * 3.0 - uLands.w * 3.4)) * 0.35;
          float fresh = smoothstep(2.7, 0.3, d + (n - 0.5) * 2.2) * min(1.0, 0.5 + much * 0.35);
          float facing = abs(dot(normalize(vN), normalize(vV)));
          float heat = 0.9 - max(0.0, n - 0.3) * 1.1 * smoothstep(0.3, 1.2, d) - pow(1.0 - facing, 3.0) * 0.35;
          col = mix(col, molten(heat), fresh);
          // Slopes that look away are darker: without that a heap of light has no shape
          col *= mix(1.0, 0.42 + 0.58 * smoothstep(0.1, 0.75, facing), edge) * (1.0 + clamp(vHigh, -0.3, 0.5) * 0.7 * edge);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
  }

  /** What is thrown up. Nobody keeps count of them: where each one is follows from the clock */
  private dropMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uLands: this.lands },
      vertexShader: `
        uniform vec4 uLands;
        attribute vec4 aSeed;
        varying float vHeat;
        varying vec3 vN;
        ${HEAT_GLSL}
        void main() {
          bool spark = aSeed.w >= 1.0;
          float span = spark ? 0.95 : 1.35;
          float clock = uLands.w / span + aSeed.x;
          float turn = floor(clock), age = fract(clock) * span;
          vec3 s = vec3(hash1(vec3(aSeed.yz * 91.0, turn)), hash1(vec3(aSeed.zx * 53.0, turn + 7.0)), hash1(vec3(aSeed.xy * 77.0, turn + 3.0)));
          // They come in gusts
          float gust = noise3(vec3(aSeed.x * 0.2, 4.0, (uLands.w - age) * 2.3));
          float much = uLands.z * (0.45 + gust);
          float a = s.x * 6.2831853;
          vec2 dir = vec2(cos(a), sin(a));
          float fast = (spark ? 4.0 + 7.5 * s.y * s.y : 1.9 + 4.6 * s.y * s.y) * (0.74 + 0.24 * sqrt(much));
          float steep = mix(0.85, 1.42, sqrt(s.z));
          vec3 v = vec3(dir * cos(steep), 0.0).xzy * fast + vec3(0.0, sin(steep) * fast, 0.0);
          float drag = spark ? 1.5 : 0.12;
          float k = (1.0 - exp(-drag * age)) / drag;
          float g = spark ? 5.5 : ${G.toFixed(1)};
          vec3 at = vec3(uLands.x + dir.x * 0.55, uLands.y + 0.25, dir.y * 0.55) + v * k - vec3(0.0, 0.5 * g * age * age, 0.0);
          vec3 go = v * exp(-drag * age) - vec3(0.0, g * age, 0.0);
          float l = max(length(go), 0.01);
          go /= l;
          float size = spark ? 0.016 + 0.014 * s.z : 0.03 + 0.12 * pow(s.z, 3.5);
          // So many of them as the stream is strong; they come out of the lava and go back into it
          size *= step(fract(aSeed.w), much * 0.6) * smoothstep(0.0, 0.05, age) * smoothstep(uLands.y - 0.1, uLands.y + 0.12, at.y);
          if (spark) size *= 1.0 - smoothstep(0.5, 1.0, age / span);
          float draw = spark ? 1.0 + l * 0.9 : 1.0 + l * 0.11;
          vec3 side = normalize(cross(go, vec3(0.31, 0.2, 0.93)));
          vec3 third = cross(go, side);
          // No two are alike, and none is a ball
          float lump = spark ? 1.0 : 0.72 + 0.56 * noise3(position * 1.6 + vec3(aSeed.x * 40.0, turn, age * 5.0));
          at += (go * position.y * draw + side * position.x + third * position.z) * size * lump;
          vN = normalMatrix * (go * position.y / draw + side * position.x + third * position.z);
          vHeat = spark ? 1.0 - 0.35 * age / span : 0.96 - 0.42 * age - 0.1 * s.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
        }
      `,
      fragmentShader: `
        varying float vHeat;
        varying vec3 vN;
        ${HEAT_GLSL}
        void main() {
          gl_FragColor = vec4(molten(vHeat - 0.4 * pow(1.0 - abs(normalize(vN).z), 1.5)), 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
  }
}
