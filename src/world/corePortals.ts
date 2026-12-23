import * as THREE from 'three';
import { disposeAlienRig, prepareAlienDraw, updateAlienRigAnimation, type AlienVisualRig } from '../entities/aliens';
import { createSoftLightPoolTexture } from '../graphics/softLight';

const MAX_PORTALS = 5;

/*
 * The order of events, in seconds since the portal began to open:
 * the tear opens and lightning finds it, cloud starts to leave it for the star and eats the
 * lightning on the way, and only then does the alien go. When the last of it is through,
 * the portal is pulled inside out along the same road.
 */
const OPEN_SECONDS = 0.6;
const FOG_FROM = 0.55;
/** From the portal to the star, for the cloud's leading edge */
const FOG_REACH_SECONDS = 0.75;
/** How long lightning takes to die away once the cloud has reached it */
const ARC_FADE_SECONDS = 0.85;
const PULL_FROM = 0.75;
/** One that joins an open portal still gets a moment to dig its claws in */
const PULL_NOTICE = 0.3;
const COLLAPSE_SECONDS = 0.62;
/** The middle begins to give way almost at once, slowly and then faster, and is this far to the star when the collapse takes over */
const SINK_FROM = 0.12;
const SINK_DEPTH = 0.55;
/** From the last of an alien at the portal to the star taking it */
const DELIVERY_SECONDS = 0.5;

const PUFFS = 240;
/** With more than two portals open, each makes do with this many */
const PUFFS_CROWDED = 110;

const ARCS = 9;
const FORKS = 7;
const ARC_STEPS = 30;

/** Where the core stands. `scale` is the size the machine was built at. */
export interface CoreSite {
  x: number;
  y: number;
  z: number;
  scale: number;
  color: number;
}

export interface SwallowOptions {
  rig: AlienVisualRig;
  height: number;
  /** Keeps a pack from flailing in step */
  phase: number;
}

interface Victim {
  rig: AlienVisualRig;
  from: THREE.Vector3;
  /** Where the opening portal shoves it back to */
  to: THREE.Vector3;
  /** Portal time at which it is first moved, and at which it starts to go */
  since: number;
  /** How far it reaches out in front of the portal */
  span: number;
  pullAt: number;
  seconds: number;
  phase: number;
  weight: number;
}

interface PortalUniforms {
  [name: string]: THREE.IUniform;
  /** Seconds since it began to open */
  uAge: { value: number };
  uRadius: { value: number };
  uCollapse: { value: number };
  /** How far the middle has been drawn towards the star */
  uSink: { value: number };
  /** How far lightning reaches from the star */
  uReach: { value: number };
  uFogFrom: { value: number };
  uFogTo: { value: number };
  /** 0 to 1 for a moment as an alien goes through */
  uSurge: { value: number };
  uAt: { value: THREE.Vector3 };
  uStar: { value: THREE.Vector3 };
  uStarRadius: { value: number };
  /** The portal faces along uOut, away from the star */
  uOut: { value: THREE.Vector3 };
  uSide: { value: THREE.Vector3 };
  uFloor: { value: number };
  uSeed: { value: number };
  uColor: { value: THREE.Color };
  uDeep: { value: THREE.Color };
  uNoise: { value: THREE.Data3DTexture };
}

interface Portal {
  meshes: THREE.Mesh[];
  fog: THREE.InstancedBufferGeometry;
  pool: THREE.Mesh;
  poolMat: THREE.MeshBasicMaterial;
  u: PortalUniforms;
  active: boolean;
  radius: number;
  targetRadius: number;
  /** Seconds into the collapse, or -1 */
  collapse: number;
  victims: Victim[];
  /** Aliens past the portal and not yet in the star */
  deliveries: Array<{ left: number; weight: number }>;
}

/** Everything here travels the same road, so cloud, lightning and the collapsing portal agree on it */
const COMMON = /* glsl */ `
  uniform float uAge, uRadius, uCollapse, uSink, uReach, uFogFrom, uFogTo, uSurge, uStarRadius, uFloor, uSeed;
  uniform vec3 uAt, uStar, uOut, uSide, uColor, uDeep;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  /** From the portal (s = 0) to the star (s = 1). rho is the distance from the portal's middle in portal radii. */
  vec3 road(float angle, float rho, float s) {
    vec3 bend = uAt - uOut * length(uStar - uAt) * 0.5;
    vec3 mid = mix(mix(uAt, bend, s), mix(bend, uStar, s), s);
    float a = angle + s * 1.25;
    float wide = mix(uRadius, uStarRadius * 0.6, smoothstep(0.0, 0.95, s)) + 0.12 * uRadius * sin(s * 3.14159);
    vec3 up = vec3(0.0, 1.0, 0.0);
    return mid + (uSide * cos(a) + up * sin(a)) * rho * wide;
  }`;

/** A disc whose middle sinks into a throat from early on. In the collapse the rest winds shut and goes after it. */
const DISC_EXTENT = 1.5;
const DISC_VERTEX = /* glsl */ `
  ${COMMON}
  varying vec2 vDisc; varying float vGone, vDeep; varying vec3 vAt;
  void main() {
    float r = length(position.xy);
    vDisc = position.xy * ${DISC_EXTENT.toFixed(2)};
    float t = clamp(uCollapse * 1.4 - 0.4 * r, 0.0, 1.0);
    vGone = t * t * (1.6 - 0.6 * t);
    float slope = clamp(1.0 - r * ${(DISC_EXTENT / 0.92).toFixed(3)}, 0.0, 1.0);
    vDeep = mix(uSink * pow(slope, 1.7), 1.0, vGone);
    float shrunk = 1.0 - smoothstep(0.0, 0.85, uCollapse);
    vec3 P = road(atan(position.y, position.x + 1e-5) + uCollapse * uCollapse * 3.0, r * ${DISC_EXTENT.toFixed(2)} * shrunk, vDeep);
    vAt = P;
    gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
  }`;

const DISC_FRAGMENT = /* glsl */ `
  uniform float uAge, uSurge, uSeed, uCollapse, uSink; uniform vec3 uColor, uDeep, uAt, uOut;
  uniform sampler3D uNoise;
  varying vec2 vDisc; varying float vGone, vDeep; varying vec3 vAt;
  void main() {
    float r = length(vDisc);
    vec2 dir = vDisc / max(r, 1e-4);
    // The tear never quite holds its shape
    float ragged = texture(uNoise, vec3(dir * 0.32 + uSeed, uAge * 0.5)).r - 0.5;
    float fine = texture(uNoise, vec3(dir * 1.1 - uSeed, uAge * 1.3)).r - 0.5;
    float wild = 1.0 + 1.6 * exp(-uAge * 4.0) + uSurge * 0.7;
    float edge = 0.93 + (ragged * 0.3 + fine * 0.12) * wild;
    float inside = edge - r;

    // Cloud winding down a throat: turns faster and closer the nearer the middle
    float wind = 2.6 * log(r + 0.12) + uAge * 2.4 + uSink * 5.0;
    vec2 spun = mat2(cos(wind), -sin(wind), sin(wind), cos(wind)) * dir;
    float depth = log(r + 0.12) * 0.55 + uAge * 0.42 + uSink * 1.6;
    float bank = texture(uNoise, vec3(spun * 0.24, depth * 0.6 + uSeed)).r;
    float puff = texture(uNoise, vec3(spun * 0.5, depth * 1.3 + uSeed)).g;
    float swirl = smoothstep(0.42, 0.95, bank * 0.6 + puff * 0.55);

    float hole = smoothstep(0.0, 0.16, inside);
    float shore = smoothstep(0.0, 1.0, r / max(edge, 0.01));
    vec3 col = uDeep * 0.025 + mix(uDeep, uColor, shore * 0.75) * swirl * (0.1 + shore * shore * 0.85);
    // The walls fall into shadow the further down they go
    col *= 1.0 - 0.6 * smoothstep(0.0, 0.35, vDeep);
    // The star at the far end of it
    col += mix(uColor, vec3(1.0), 0.35) * exp(-r * r * 26.0) * (0.35 + uSurge * 1.6);

    // The lit lip, thin inside and bleeding softly out into the air
    float lip = inside > 0.0 ? exp(-inside * inside * 210.0) : exp(-inside * inside * 34.0);
    float haze = exp(-max(0.0, -inside) * 7.0) * smoothstep(${DISC_EXTENT.toFixed(2)}, 1.05, r) * (1.0 - hole);
    float crackle = pow(1.0 - abs(texture(uNoise, vec3(dir * 0.9 + r * 0.5, uAge * 2.2 + uSeed)).r * 2.0 - 1.0), 7.0);
    vec3 hot = mix(uColor, vec3(1.0), 0.55);
    vec3 glow = uColor * (lip * (0.55 + uSurge * 0.6) + haze * 0.2) + hot * lip * crackle * 1.5;
    float ends = smoothstep(${DISC_EXTENT.toFixed(2)}, 1.25, r);
    // Pulled through, it thins out to light and is gone before it touches the star
    float left = (1.0 - smoothstep(0.25, 0.8, vGone + (bank - 0.5) * 0.5 * uCollapse)) * (1.0 - smoothstep(0.7, 0.95, vDeep));
    // Seen from beside or behind, the throat is no solid cone: its walls thin out at their edges and
    // with depth, into the cloud around them. Looking down it, they stay whole.
    vec3 toEye = normalize(cameraPosition - vAt);
    float square = abs(dot(normalize(cross(dFdx(vAt), dFdy(vAt))), toEye));
    float beside = 1.0 - smoothstep(0.1, 0.55, dot(normalize(cameraPosition - uAt), uOut));
    float sheer = pow(square, 1.4) * (1.0 - smoothstep(0.08, 0.36, vDeep + (puff - 0.5) * 0.16)) * 0.8;
    left *= mix(1.0, sheer, beside * smoothstep(0.0, 0.05, vDeep));
    gl_FragColor = vec4((col * hole + glow * ends) * left, hole * left * left);
  }`;

/** One puff of cloud after another leaves the portal for as long as it is open. All of it is a function of time. */
const FOG_VERTEX = /* glsl */ `
  ${COMMON}
  attribute vec4 aSeed;
  varying vec2 vUv; varying vec3 vCell; varying vec3 vWhere; varying float vAlpha, vAlong, vLonger;
  void main() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    const float CYCLE = 1.15;
    float turns = (uAge - uFogFrom) / CYCLE - aSeed.x;
    if (turns < 0.0) return;
    float n = floor(turns);
    if (uFogFrom + (n + aSeed.x) * CYCLE > uFogTo) return;
    float life = mix(0.72, 1.1, aSeed.y);
    float t = fract(turns) * CYCLE / life;
    if (t >= 1.0) return;
    // The portal's collapse sweeps up whatever is still on its way
    t = mix(t, 1.0, uCollapse * uCollapse);

    float h1 = hash(aSeed.z * 91.7 + n * 3.1 + uSeed);
    float h2 = hash(aSeed.w * 57.3 + n * 7.7 + uSeed);
    float h3 = hash(aSeed.z * 23.9 + n * 13.3 + uSeed);
    // Most of it gathers into ropes along the lightning's roads, the rest is loose
    float lane = floor(h1 * ${ARCS}.0);
    float angle = lane / ${ARCS}.0 * 6.2831853 + (h2 - 0.5) * (h3 < 0.55 ? 0.35 : 3.0);
    float rho = h3 < 0.55 ? 0.6 + 0.28 * h2 : 0.8 * sqrt(h2);
    // Hangs at the lip, then goes all at once
    float s = t * (0.18 + t * 0.82);
    vec3 P = road(angle, rho, s);
    vec3 ahead = road(angle, rho, min(1.0, s + 0.04));
    float rush = (0.18 + 1.64 * t) / life;

    float size = mix(uRadius * mix(0.36, 0.62, h1) * mix(0.6, 1.0, smoothstep(0.0, 0.3, t)), uStarRadius * mix(0.4, 0.7, h1), smoothstep(0.2, 1.0, s));
    vec4 mv = viewMatrix * vec4(P, 1.0);
    vec2 flow = (viewMatrix * vec4(ahead, 1.0)).xy - mv.xy;
    float pace = length(flow);
    // Drawn out along the way it is going, as far as that shows from here
    vec2 along = pace > 1e-4 ? flow / pace : vec2(1.0, 0.0);
    float seen = clamp(pace / max(length(ahead - P), 1e-4), 0.0, 1.0);
    float longer = 1.0 + rush * 0.6 * seen;
    vec2 corner = position.xy;
    mv.xy += (along * corner.x * longer + vec2(-along.y, along.x) * corner.y) * size;
    gl_Position = projectionMatrix * mv;

    vUv = corner * vec2(longer, 1.0);
    vCell = vec3(h1, h2, h3);
    // Every puff samples the same cloud, so where they overlap they are one body and not a heap of balls
    vec3 W = P + (transpose(mat3(viewMatrix)) * vec3((along * corner.x * longer + vec2(-along.y, along.x) * corner.y) * size, 0.0)) - uAt;
    vec3 inward = normalize(uStar - uAt);
    vec3 crossways = cross(inward, uSide);
    vWhere = vec3(dot(W, uSide), dot(W, crossways), dot(W, inward) * 0.5) / uRadius;
    vAlong = s;
    vLonger = longer;
    float rests = smoothstep(-0.1, 0.8, P.y - uFloor);
    vAlpha = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.94, 1.0, s)) * rests;
  }`;

const FOG_FRAGMENT = /* glsl */ `
  uniform float uAge, uSurge; uniform vec3 uColor, uDeep;
  uniform sampler3D uNoise;
  varying vec2 vUv; varying vec3 vCell; varying vec3 vWhere; varying float vAlpha, vAlong, vLonger;
  void main() {
    float round_ = 1.0 - smoothstep(0.0, 1.0, length(vUv / vec2(max(1.0, vLonger), 1.0)));
    if (round_ < 0.01) discard;
    // Streams past towards the star, folding as it goes
    vec3 at = vWhere * 0.34 + vCell * 0.06 - vec3(0.0, 0.0, uAge * 0.55);
    vec2 fold = texture(uNoise, at * 0.7 + 0.3).rg - 0.5;
    at += vec3(fold, 0.0) * 0.2;
    vec2 bank = texture(uNoise, at).rg;
    vec2 fluff = texture(uNoise, at * 2.4 + 0.4).rg;
    float body = round_ * 1.25 - 0.5 + (bank.r - 0.5) * 1.5 + (bank.g - 0.5) * 0.6 + (fluff.r - 0.5) * 0.6 + (fluff.g - 0.5) * 0.3;
    float alpha = smoothstep(0.0, 1.0, body) * smoothstep(0.0, 0.4, round_) * vAlpha * 0.42;
    if (alpha < 0.003) discard;
    // Brighter where it thins towards the star, dark in its own creases
    vec2 next = texture(uNoise, at + vec3(0.0, 0.0, 0.06)).rg;
    float lit = clamp(0.2 + (bank.g - next.g) * 1.6 + (bank.r - next.r) * 1.2 + (fluff.g - 0.5) * 0.8 + vAlong * 0.6, 0.0, 1.0);
    vec3 shade = mix(uDeep, uColor, 0.25);
    vec3 col = mix(shade * 0.1, shade * 0.6, smoothstep(0.0, 0.45, lit));
    col = mix(col, uColor * 0.95, smoothstep(0.3, 0.85, lit));
    col += mix(uColor, vec3(1.0), 0.6) * smoothstep(0.6, 1.0, lit) * (0.35 + uSurge * 0.7);
    // Lightning still alive inside it
    float flash = step(0.86, fract(sin(floor(uAge * 17.0) + floor(vCell.x * 21.0) * 12.9) * 43758.5));
    col += uColor * flash * 0.35 * (1.0 - vAlong);
    gl_FragColor = vec4(col * alpha, alpha * 0.9);
  }`;

/** Ribbons that always face the view. Each re-strikes in its own time, on a new crooked road. */
const ARC_VERTEX = /* glsl */ `
  ${COMMON}
  /** Distance along it, which edge, which arc, and where a fork leaves its arc (-1 for an arc) */
  attribute vec4 aArc;
  varying float vAcross, vPower;
  vec3 jag(float s, float strike) {
    vec3 sum = vec3(0.0);
    float size = 1.0, cells = 5.0;
    for (int i = 0; i < 3; i++) {
      float x = s * cells, c = floor(x), f = x - c, k = strike + float(i) * 17.0;
      vec3 a = vec3(hash(c + k), hash(c + k + 40.0), hash(c + k + 80.0));
      vec3 b = vec3(hash(c + 1.0 + k), hash(c + 1.0 + k + 40.0), hash(c + 1.0 + k + 80.0));
      sum += (mix(a, b, f) - 0.5) * size;
      size *= 0.5; cells *= 2.3;
    }
    return sum;
  }
  vec3 bolt(float s, float angle, float strike, float fork, float off) {
    float along = fork < 0.0 ? s : fork - s * 0.22;
    vec3 P = road(angle, 0.93, along);
    P += jag(along, strike) * uRadius * 0.34 * smoothstep(0.0, 0.12, along) * smoothstep(1.0, 0.85, along);
    if (fork >= 0.0) {
      vec3 stray = normalize(vec3(hash(off), hash(off + 5.0), hash(off + 9.0)) - 0.5);
      P += (stray * 0.55 + jag(s, off) * 0.35) * uRadius * s;
    }
    return P;
  }
  void main() {
    float s = aArc.x, id = aArc.z, fork = aArc.w;
    // A few strikes a second, never in step
    float beat = uAge * mix(7.0, 12.0, hash(id + 2.0)) + hash(id) * 10.0;
    float strike = floor(beat) * 3.7 + id * 31.0 + uSeed;
    float angle = id / ${ARCS}.0 * 6.2831853 + (hash(strike) - 0.5) * 0.5;
    vec3 P = bolt(s, angle, strike, fork, strike + 200.0 + fork * 50.0);
    vec3 Q = bolt(s + 0.02, angle, strike, fork, strike + 200.0 + fork * 50.0);
    vec4 mv = viewMatrix * vec4(P, 1.0);
    vec2 run = (viewMatrix * vec4(Q, 1.0)).xy - mv.xy;
    vec2 across = normalize(vec2(-run.y, run.x) + 1e-5);
    // Tiny, but never thinner than the screen can show
    float width = max(0.07, -mv.z * 0.0045) * (fork < 0.0 ? 1.0 : 0.7 * (1.0 - s * 0.7));
    mv.xy += across * aArc.y * width;
    gl_Position = projectionMatrix * mv;
    vAcross = aArc.y;
    float along = fork < 0.0 ? s : fork - s * 0.22;
    float reached = smoothstep(1.0 - uReach * 1.1, 1.06 - uReach * 1.1, along);
    // From the moment the cloud gets to it, each stretch dies away inside the cloud. Squared, because
    // light this bright still looks full at half its strength.
    float met = uFogFrom + ${FOG_REACH_SECONDS.toFixed(2)} * sqrt(along);
    float free = 1.0 - clamp((uAge - met) / ${ARC_FADE_SECONDS.toFixed(2)}, 0.0, 1.0);
    free *= free * (1.0 - uCollapse);
    float fades = 1.0 - fract(beat) * 0.75;
    vPower = reached * free * fades * step(hash(strike + 1.0), 0.72) * (fork < 0.0 ? 1.0 : (1.0 - s) * 0.8);
  }`;

const ARC_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAcross, vPower;
  void main() {
    float d = vAcross * vAcross;
    float soft = (exp(-d * 5.0) - 0.0067) * 0.5;
    float core = exp(-d * 90.0);
    vec3 col = uColor * soft + mix(uColor, vec3(1.0), 0.75) * core * 2.4;
    gl_FragColor = vec4(col * vPower, 0.0);
  }`;

/**
 * A block of cloud that repeats in every direction. Red is smooth haze (value noise); green is
 * round puffs packed together (how near the closest of a scatter of points is).
 */
function buildCloudNoise(): THREE.Data3DTexture {
  const N = 48;
  const haze = new Float32Array(N ** 3);
  const puffs = new Float32Array(N ** 3);
  const { lerp } = THREE.MathUtils;

  for (const [cells, weight] of [[4, 0.58], [8, 0.28], [16, 0.14]] as const) {
    const lattice = Float32Array.from({ length: cells ** 3 }, () => Math.random());
    const at = (x: number, y: number, z: number): number => lattice[(x % cells) + (y % cells) * cells + (z % cells) * cells * cells];
    const steps = Array.from({ length: N }, (_, i) => {
      const f = (i / N) * cells;
      const t = f - Math.floor(f);
      return [Math.floor(f), t * t * (3 - 2 * t)] as const;
    });
    let o = 0;
    for (const [z, tz] of steps)
      for (const [y, ty] of steps)
        for (const [x, tx] of steps) {
          const near = lerp(lerp(at(x, y, z), at(x + 1, y, z), tx), lerp(at(x, y + 1, z), at(x + 1, y + 1, z), tx), ty);
          const far = lerp(lerp(at(x, y, z + 1), at(x + 1, y, z + 1), tx), lerp(at(x, y + 1, z + 1), at(x + 1, y + 1, z + 1), tx), ty);
          haze[o++] += lerp(near, far, tz) * weight;
        }
  }

  for (const [cells, weight] of [[4, 0.7], [8, 0.3]] as const) {
    const points = Float32Array.from({ length: cells ** 3 * 3 }, () => Math.random());
    let o = 0;
    for (let k = 0; k < N; k++)
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const x = (i / N) * cells;
          const y = (j / N) * cells;
          const z = (k / N) * cells;
          let best = 9;
          for (let cz = Math.floor(z) - 1; cz <= z + 1; cz++)
            for (let cy = Math.floor(y) - 1; cy <= y + 1; cy++)
              for (let cx = Math.floor(x) - 1; cx <= x + 1; cx++) {
                const p = (((cx + cells) % cells) + ((cy + cells) % cells) * cells + ((cz + cells) % cells) * cells * cells) * 3;
                const dx = cx + points[p] - x;
                const dy = cy + points[p + 1] - y;
                const dz = cz + points[p + 2] - z;
                best = Math.min(best, dx * dx + dy * dy + dz * dz);
              }
          puffs[o++] -= Math.sqrt(best) * weight;
        }
  }

  const data = new Uint8Array(N ** 3 * 2);
  [haze, puffs].forEach((channel, c) => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of channel) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    channel.forEach((v, i) => (data[i * 2 + c] = ((v - lo) / (hi - lo)) * 255));
  });
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

/** Rings and spokes, so the disc can be drawn out into a throat */
function buildDisc(): THREE.BufferGeometry {
  return new THREE.RingGeometry(0.0001, 1, 64, 36);
}

function buildArcs(): THREE.BufferGeometry {
  const data: number[] = [];
  const index: number[] = [];
  const ribbon = (id: number, fork: number, steps: number): void => {
    const first = data.length / 4;
    for (let i = 0; i <= steps; i++) {
      data.push(i / steps, -1, id, fork, i / steps, 1, id, fork);
      if (i === steps) continue;
      const a = first + i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  for (let i = 0; i < ARCS; i++) ribbon(i, -1, ARC_STEPS);
  for (let i = 0; i < FORKS; i++) ribbon((i * 4) % ARCS, 0.35 + ((i * 0.618) % 1) * 0.5, 9);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('aArc', new THREE.Float32BufferAttribute(data, 4));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((data.length / 4) * 3), 3));
  geo.setIndex(index);
  return geo;
}

function buildFog(): THREE.InstancedBufferGeometry {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  // The first number is when in the cycle it leaves; stepping by the golden ratio spreads any count evenly
  const seeds = Float32Array.from({ length: PUFFS * 4 }, (_, i) => (i % 4 === 0 ? ((i / 4) * 0.618034) % 1 : Math.random()));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = PUFFS;
  return geo;
}

/**
 * What happens to an alien that reaches the core. A portal tears open between it and the captive
 * star and lightning jumps from the star to the tear. Cloud pours out of the back of it into the
 * star, taking the lightning's place, and as it goes the alien is drawn off its feet and wrung
 * through the hole. Then the portal follows its own cloud into the star.
 *
 * Everything moves towards the star, never out of it: anything that reaches from the core to
 * the alien reads as the core licking it. Aliens arriving side by side share a portal.
 *
 * The aliens in here are already out of the game: this owns their rigs and nothing else.
 */
export class CorePortals {
  private readonly portals: Portal[] = [];
  private site: CoreSite = { x: 0, y: 0, z: 0, scale: 1, color: 0x36c4ff };

  private readonly tmp = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly violet = new THREE.Color(0x5a14c8);

  /** `onSwallowed` runs as an alien reaches the star; weight is about 1 for a stalker */
  constructor(
    parent: THREE.Object3D,
    private readonly onSwallowed: (weight: number) => void,
    private readonly onGulp: (at: THREE.Vector3, weight: number) => void
  ) {
    const noise = buildCloudNoise();
    const disc = buildDisc();
    const arcs = buildArcs();
    const poolGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const poolTex = createSoftLightPoolTexture();
    // Built up front and kept hidden, so the first arrival does not stall on shader compilation
    for (let i = 0; i < MAX_PORTALS; i++) {
      const u: PortalUniforms = {
        uAge: { value: 0 },
        uRadius: { value: 1 },
        uCollapse: { value: 0 },
        uSink: { value: 0 },
        uReach: { value: 0 },
        uFogFrom: { value: FOG_FROM },
        uFogTo: { value: Infinity },
        uSurge: { value: 0 },
        uAt: { value: new THREE.Vector3() },
        uStar: { value: new THREE.Vector3() },
        uStarRadius: { value: 1 },
        uOut: { value: new THREE.Vector3(1, 0, 0) },
        uSide: { value: new THREE.Vector3(0, 0, 1) },
        uFloor: { value: 0 },
        uSeed: { value: 0 },
        uColor: { value: new THREE.Color() },
        uDeep: { value: new THREE.Color() },
        uNoise: { value: noise },
      };
      // Premultiplied: what is thick hides what is behind it, and can still glow
      const layer = (geo: THREE.BufferGeometry, vertexShader: string, fragmentShader: string): THREE.Mesh => {
        const mesh = new THREE.Mesh(
          geo,
          new THREE.ShaderMaterial({
            uniforms: u, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
          })
        );
        mesh.frustumCulled = false;
        return mesh;
      };
      const fog = buildFog();
      const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const pool = new THREE.Mesh(poolGeo, poolMat);
      const meshes = [layer(disc, DISC_VERTEX, DISC_FRAGMENT), layer(fog, FOG_VERTEX, FOG_FRAGMENT), layer(arcs, ARC_VERTEX, ARC_FRAGMENT), pool];
      for (const m of meshes) {
        m.visible = false;
        parent.add(m);
      }
      this.portals.push({ meshes, fog, pool, poolMat, u, active: false, radius: 1, targetRadius: 1, collapse: -1, victims: [], deliveries: [] });
    }
  }

  public setSite(site: CoreSite): void {
    this.site = site;
  }

  /** True while an alien is still on its way in */
  public get busy(): boolean {
    return this.portals.some((p) => p.victims.length > 0 || p.deliveries.length > 0);
  }

  /** Takes over the rig where it stands. Returns where the portal opens for it. */
  public swallow({ rig, height, phase }: SwallowOptions): THREE.Vector3 {
    const { root } = rig;
    const portal = this.portalFor(root.position, height);
    const { u } = portal;
    const out = u.uOut.value;
    prepareAlienDraw(rig);

    // How far it reaches towards and away from the portal, part by part: one box round the lot is far too loose
    root.updateMatrixWorld(true);
    let near = Infinity;
    let far = 0;
    root.traverse((o) => {
      const { geometry, matrixWorld } = o as THREE.Mesh;
      if (!geometry) return;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      for (let i = 0; i < 8; i++) {
        const corner = this.tmp.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
        const d = corner.applyMatrix4(matrixWorld).sub(u.uAt.value).dot(out);
        near = Math.min(near, d);
        far = Math.max(far, d);
      }
    });
    // The tear needs room: it shoves the alien back a step and gathers it in front
    const shove = THREE.MathUtils.clamp(0.15 - near, 0, 1.3);
    const from = root.position.clone();
    const aside = this.tmp.copy(from).sub(u.uAt.value).dot(u.uSide.value);
    const to = from.clone().addScaledVector(out, shove).addScaledVector(u.uSide.value, -aside * 0.5);

    const { draw } = rig;
    draw.uDrawAt.value.copy(u.uAt.value);
    draw.uDrawAxis.value.copy(out);
    draw.uDrawColor.value.setHex(this.site.color);

    const since = u.uAge.value;
    portal.victims.push({
      rig, from, to, since,
      span: Math.max(0.5, far + shove),
      pullAt: Math.max(PULL_FROM, since + PULL_NOTICE),
      seconds: 0.85 + height * 0.11,
      phase,
      weight: height / 2.5,
    });
    return u.uAt.value;
  }

  private portalFor(at: THREE.Vector3, height: number): Portal {
    const S = this.site.scale;
    const radius = 1.05 + height * 0.3;
    const out = this.tmp.set(at.x - this.site.x, 0, at.z - this.site.z);
    if (out.lengthSq() < 0.01) out.set(-1, 0, 0);
    out.normalize();
    // Clear of the arms that hold the crown
    const distance = 4.05 * S;

    let nearest: Portal | null = null;
    let nearestGap = Infinity;
    for (const p of this.portals) {
      if (!p.active || p.collapse >= 0) continue;
      const gap = p.u.uOut.value.distanceTo(out) * distance;
      if (gap < nearestGap) {
        nearestGap = gap;
        nearest = p;
      }
    }
    const free = this.portals.find((p) => !p.active);
    if (nearest && (!free || nearestGap < Math.max(nearest.targetRadius, radius))) {
      nearest.targetRadius = Math.max(nearest.targetRadius, radius);
      return nearest;
    }

    // With every last one of them collapsing, the one furthest gone makes way
    const portal = free ?? this.portals.reduce((a, b) => (b.collapse > a.collapse ? b : a));
    for (const d of portal.deliveries) this.onSwallowed(d.weight);
    portal.deliveries.length = 0;
    portal.active = true;
    portal.collapse = -1;
    portal.radius = portal.targetRadius = radius;
    const { u } = portal;
    u.uAge.value = u.uCollapse.value = u.uSink.value = u.uReach.value = u.uSurge.value = 0;
    u.uFogTo.value = 1e6;
    u.uSeed.value = Math.random() * 10;
    u.uFloor.value = this.site.y;
    u.uOut.value.copy(out);
    u.uSide.value.set(out.z, 0, -out.x);
    u.uAt.value.set(this.site.x + out.x * distance, this.site.y + 0.55 * S + radius * 0.92, this.site.z + out.z * distance);
    u.uStar.value.set(this.site.x, this.site.y + 3.75 * S, this.site.z);
    u.uStarRadius.value = 0.92 * S;
    u.uColor.value.setHex(this.site.color);
    // The deep of it falls away from the core's own colour into violet
    u.uDeep.value.copy(u.uColor.value).lerp(this.violet, 0.75);
    portal.poolMat.color.copy(u.uColor.value);
    portal.pool.position.set(u.uAt.value.x + out.x * 1.1, this.site.y + 0.06, u.uAt.value.z + out.z * 1.1);
    portal.pool.scale.setScalar(radius * 2.1);
    // The shaders ignore these; three sorts by them, so the portal hides cloud behind it and not cloud before it
    const [disc, fog, arcs] = portal.meshes;
    disc.position.copy(u.uAt.value);
    fog.position.lerpVectors(u.uAt.value, u.uStar.value, 0.4);
    arcs.position.copy(fog.position); // a tie goes to the later mesh, so lightning shows through the cloud
    for (const m of portal.meshes) m.visible = true;
    return portal;
  }

  public update(dt: number, elapsed: number): void {
    const puffs = this.portals.filter((p) => p.active).length > 2 ? PUFFS_CROWDED : PUFFS;
    for (const p of this.portals) {
      if (!p.active) continue;
      const { u } = p;
      const age = (u.uAge.value += dt);
      u.uSurge.value = Math.max(0, u.uSurge.value - dt * 3.2);

      if (p.victims.length > 0) {
        const through = Math.max(...p.victims.map((v) => v.pullAt + v.seconds));
        // The cloud stops leaving a little before the last alien does, so that both arrive together
        u.uFogTo.value = through - 0.1;
        // A late arrival puts the end off: the throat then waits, it never rises again
        const x = THREE.MathUtils.clamp((age - SINK_FROM) / (through - SINK_FROM), 0, 1);
        u.uSink.value = Math.max(u.uSink.value, SINK_DEPTH * (0.36 * x + 0.64 * x ** 2.6));
      }
      for (let i = p.victims.length - 1; i >= 0; i--) {
        if (this.updateVictim(p, p.victims[i], dt, elapsed)) p.victims.splice(i, 1);
      }
      for (let i = p.deliveries.length - 1; i >= 0; i--) {
        const d = p.deliveries[i];
        d.left -= dt;
        if (d.left > 0) continue;
        p.deliveries.splice(i, 1);
        this.onSwallowed(d.weight);
      }

      if (p.victims.length === 0 && p.collapse < 0 && age > PULL_FROM) {
        p.collapse = 0;
      }
      if (p.collapse >= 0) {
        p.collapse += dt / COLLAPSE_SECONDS;
        u.uSink.value = Math.min(1, u.uSink.value + (dt / COLLAPSE_SECONDS) * (1 - SINK_DEPTH));
      }
      if (p.collapse > 1 && p.deliveries.length === 0) {
        this.shut(p);
        continue;
      }

      // Springs open a little too wide and settles
      const o = Math.min(1, age / OPEN_SECONDS) - 1;
      const opened = 1 + 2.5 * o * o * o + 1.5 * o * o;
      p.radius = THREE.MathUtils.lerp(p.radius, p.targetRadius, Math.min(1, dt * 7));
      u.uRadius.value = p.radius * Math.max(0.02, opened) * (1 + u.uSurge.value * 0.07);
      u.uCollapse.value = THREE.MathUtils.clamp(p.collapse, 0, 1);
      u.uReach.value = Math.min(1, age / 0.22);
      const front = THREE.MathUtils.clamp((age - FOG_FROM) / FOG_REACH_SECONDS, 0, 1);
      p.fog.instanceCount = puffs;
      const flicker = 1 + 0.25 * (1 - front) * (Math.sin(age * 61) * Math.sin(age * 23) - 1);
      p.poolMat.opacity = (0.3 * opened * flicker + u.uSurge.value * 0.15) * (1 - u.uCollapse.value);
    }
  }

  /** The middle of the shaders' `road`, `s` of the way to the star */
  private roadMiddle(u: PortalUniforms, s: number, into: THREE.Vector3): void {
    const at = u.uAt.value;
    const bend = this.tmp.copy(at).addScaledVector(u.uOut.value, -0.5 * at.distanceTo(u.uStar.value));
    into.copy(at).multiplyScalar((1 - s) * (1 - s)).addScaledVector(bend, 2 * s * (1 - s)).addScaledVector(u.uStar.value, s * s);
  }

  /** True once it is through */
  private updateVictim(p: Portal, v: Victim, dt: number, elapsed: number): boolean {
    const age = p.u.uAge.value;
    const t = Math.max(0, (age - v.pullAt) / v.seconds);
    if (t >= 1) {
      v.rig.root.removeFromParent();
      disposeAlienRig(v.rig);
      p.u.uSurge.value = 1;
      p.deliveries.push({ left: DELIVERY_SECONDS, weight: v.weight });
      this.onGulp(p.u.uAt.value, v.weight);
      return true;
    }
    const fear = Math.min(1, (age - v.since) * 5);
    const shoved = THREE.MathUtils.smoothstep(age, v.since, v.pullAt);
    // Scrabbles where it stands as the pull takes hold
    const strain = shoved * (1 - t) * 0.05;
    v.rig.root.position
      .lerpVectors(v.from, v.to, shoved)
      .add(this.tmpB.set(Math.sin(elapsed * 47 + v.phase), 0, Math.cos(elapsed * 41 + v.phase)).multiplyScalar(strain));
    // It goes down the throat, not onto a flat pane
    const { draw } = v.rig;
    draw.uDrawT.value = t;
    this.roadMiddle(p.u, p.u.uSink.value * 0.85, draw.uDrawAt.value);
    const down = this.tmp.copy(p.u.uAt.value).sub(draw.uDrawAt.value).dot(p.u.uOut.value);
    draw.uDrawSpan.value = v.span + down;
    updateAlienRigAnimation(v.rig, elapsed * (1 + fear * 0.4) + v.phase, 'attack', 0, false, dt, {
      pitchOffset: -0.3 * fear,
      burnWrithe: 0,
      flareHex: this.site.color,
      flareIntensity: 0.35 * t * t,
    });
    return false;
  }

  private shut(p: Portal): void {
    p.active = false;
    for (const m of p.meshes) m.visible = false;
  }

  public clear(): void {
    for (const p of this.portals) {
      for (const v of p.victims) {
        v.rig.root.removeFromParent();
        disposeAlienRig(v.rig);
      }
      p.victims.length = p.deliveries.length = 0;
      this.shut(p);
    }
  }
}
