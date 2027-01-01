import * as THREE from 'three';
import { injectSectorLight } from '../../graphics/sectorLight';
import { createDrawUniforms, injectDraw, markBound, type DrawUniforms } from '../alienDraw';
import { clamp01, makeRng, mix, smoothstep } from './noise';
import { SKIN } from './pelt';

/**
 * The one skin all beasts wear. Ten textures of ten sorts of skin lie in a stack; every part of a body says which of them
 * it takes (`Pelt.lay`) and how it is coloured, how wet it is, how it glows and how much light comes through. So a whole
 * body is one draw call, whatever it is made of, and hair is a second.
 */

const S = 256;

/** A square of heights that repeats without a seam */
class Tile {
  readonly h = new Float32Array(S * S);
  readonly m = new Float32Array(S * S).fill(0.5);

  each(f: (u: number, v: number, at: number) => void): this {
    for (let y = 0, at = 0; y < S; y++) for (let x = 0; x < S; x++, at++) f(x / S, y / S, at);
    return this;
  }
}

/** Smooth noise that repeats after `px` by `py` steps */
function grain(px: number, py: number, seed: number): (u: number, v: number) => number {
  const rng = makeRng(seed * 7919 + px * 31 + py);
  const g = new Float32Array(px * py);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * px;
    const y = (((v % 1) + 1) % 1) * py;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let fx = x - ix;
    let fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const x0 = ix % px;
    const x1 = (ix + 1) % px;
    const y0 = (iy % py) * px;
    const y1 = ((iy + 1) % py) * px;
    return mix(mix(g[y0 + x0], g[y0 + x1], fx), mix(g[y1 + x0], g[y1 + x1], fx), fy);
  };
}

function cloud(px: number, py: number, seed: number, octaves = 4): (u: number, v: number) => number {
  const layers = Array.from({ length: octaves }, (_, i) => grain(px << i, py << i, seed + i));
  const total = 2 - Math.pow(0.5, octaves - 1);
  return (u, v) => {
    let sum = 0;
    let amp = 1;
    for (const l of layers) {
      sum += l(u, v) * amp;
      amp *= 0.5;
    }
    return sum / total;
  };
}

/** Cells: how near the middle of one is, how near its border, and a number of its own */
function cells(n: number, seed: number, jitter = 0.85): (u: number, v: number) => [number, number, number] {
  const rng = makeRng(seed);
  const pts = new Float32Array(n * n * 3);
  for (let i = 0; i < n * n; i++) {
    pts[i * 3] = 0.5 + (rng() - 0.5) * jitter;
    pts[i * 3 + 1] = 0.5 + (rng() - 0.5) * jitter;
    pts[i * 3 + 2] = rng();
  }
  const out: [number, number, number] = [0, 0, 0];
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * n;
    const y = (((v % 1) + 1) % 1) * n;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let a = 9;
    let b = 9;
    let id = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const k = (((iy + j + n) % n) * n + ((ix + i + n) % n)) * 3;
        const d = Math.hypot(ix + i + pts[k] - x, iy + j + pts[k + 1] - y);
        if (d < a) {
          b = a;
          a = d;
          id = pts[k + 2];
        } else if (d < b) b = d;
      }
    }
    out[0] = a;
    out[1] = b - a;
    out[2] = id;
    return out;
  };
}

/** Each one: heights from 0 to 1 and how deep that is in tiles, and a mask whose meaning is the painter's */
const LAYERS: Record<keyof typeof SKIN, { deep: number; make: (t: Tile) => void }> = {
  smooth: {
    deep: 0.012,
    make: (t) => {
      const big = cloud(8, 8, 11, 4);
      const pore = cells(34, 12);
      t.each((u, v, at) => {
        const [d, , id] = pore(u, v);
        t.h[at] = 0.55 + (big(u, v) - 0.5) * 0.9 - (id < 0.45 ? Math.exp(-d * d * 26) * 0.45 : 0);
        t.m[at] = big(v, u);
      });
    },
  },
  shell: {
    deep: 0.02,
    make: (t) => {
      const warp = cloud(4, 4, 21, 3);
      const pit = cells(19, 22);
      const fine = cloud(10, 46, 23, 3);
      const smear = cloud(5, 5, 24, 4);
      t.each((u, v, at) => {
        const w = warp(u, v) * 0.06;
        const [d, e, id] = pit(u + w, v - w);
        const dimple = Math.exp(-d * d * 15) * (0.35 + 0.65 * id);
        t.h[at] = 0.8 - dimple * 0.7 + (fine(u, v) - 0.5) * 0.34 + smoothstep(0, 0.14, e) * 0.06;
        t.m[at] = clamp01(smear(u, v) * 0.9 + dimple * 0.5 - 0.1);
      });
    },
  },
  hide: {
    deep: 0.034,
    make: (t) => {
      const warp = cloud(4, 4, 31, 3);
      const big = cells(9, 32);
      const small = cells(26, 33);
      const fold = cloud(3, 5, 34, 4);
      t.each((u, v, at) => {
        const w = (warp(u, v) - 0.5) * 0.14;
        const w2 = (warp(v, u) - 0.5) * 0.14;
        const edge = smoothstep(0.0, 0.3, big(u + w, v + w2)[1]);
        const [d, e] = small(u + w, v + w2);
        const pebble = smoothstep(0, 0.32, e) * (1 - d * 0.5);
        const crease = 1 - Math.pow(1 - Math.abs(fold(u + w, v) * 2 - 1), 9);
        t.h[at] = edge * 0.34 + pebble * 0.3 + crease * 0.36;
        t.m[at] = edge * 0.5 + pebble * 0.5;
      });
    },
  },
  fibre: {
    deep: 0.02,
    make: (t) => {
      const warp = cloud(4, 4, 41, 2);
      const a = cloud(3, 34, 42, 3);
      const b = cloud(5, 88, 43, 2);
      t.each((u, v, at) => {
        const w = (warp(u, v) - 0.5) * 0.09;
        const strand = 1 - Math.abs(a(u, v + w) * 2 - 1);
        const hair = b(u + w, v + w);
        t.h[at] = strand * 0.62 + hair * 0.38;
        t.m[at] = clamp01(strand * 0.7 + hair * 0.5 - 0.1);
      });
    },
  },
  horn: {
    deep: 0.02,
    make: (t) => {
      const warp = cloud(3, 5, 51, 3);
      const ring = cloud(20, 3, 52, 3);
      const line = cloud(3, 50, 53, 3);
      const chip = cells(11, 54);
      t.each((u, v, at) => {
        const w = (warp(u, v) - 0.5) * 0.08;
        const r = ring(u + w, v);
        const [d, e, id] = chip(u + w, v + w);
        const flake = id > 0.8 ? smoothstep(0.02, 0.2, e) * (1 - d) * 0.3 : 0;
        t.h[at] = 0.25 + r * 0.45 + line(u, v) * 0.32 - flake;
        t.m[at] = clamp01(r * 0.6 + line(u, v) * 0.5 + flake);
      });
    },
  },
  veins: {
    deep: 0.022,
    make: (t) => {
      const warp = cloud(4, 4, 61, 4);
      const big = cells(4, 62);
      const mid = cells(9, 63);
      const small = cells(21, 64);
      const soft = cloud(6, 6, 65, 3);
      t.each((u, v, at) => {
        const w = (warp(u, v) - 0.5) * 0.3;
        const w2 = (warp(v + 0.37, u) - 0.5) * 0.3;
        const a = 1 - smoothstep(0.03, 0.15, big(u + w, v + w2)[1]);
        const b = 1 - smoothstep(0.02, 0.13, mid(u + w, v + w2)[1]);
        const c = 1 - smoothstep(0.02, 0.16, small(u + w * 0.6, v + w2 * 0.6)[1]);
        const vein = Math.max(a, b * 0.62 * smoothstep(0.3, 0.6, soft(u, v)), c * 0.3);
        t.h[at] = vein * 0.75 + soft(v, u) * 0.25;
        t.m[at] = vein;
      });
    },
  },
  scales: {
    deep: 0.03,
    make: (t) => {
      const rough = cloud(12, 30, 71, 3);
      const rows = 14;
      const across = 10;
      const rng = makeRng(72);
      const own = Float32Array.from({ length: rows * across * 2 }, () => rng());
      t.each((u, v, at) => {
        let best = 0;
        let tone = 0;
        // The row before lies on top of this one
        for (let back = 1; back >= 0; back--) {
          const r = Math.floor(u * rows) - back;
          const row = ((r % rows) + rows) % rows;
          const x = v * across + (row % 2) * 0.5;
          const k = Math.floor(x);
          const id = own[row * across + (((k % across) + across) % across)];
          const along = (u * rows - r) / 1.75;
          const side = (x - k - 0.5) * 2;
          const reach = Math.sqrt(Math.max(0, 1 - side * side * 0.96)) * (0.86 + id * 0.14);
          if (along > reach) continue;
          const h = 0.35 + 0.65 * (along / 1) - side * side * 0.1 + (back ? 0.1 : 0);
          if (h > best || back === 1) {
            best = Math.max(best, h);
            tone = id;
          }
        }
        t.h[at] = best * 0.85 + rough(u, v) * 0.15;
        t.m[at] = tone;
      });
    },
  },
  crust: {
    deep: 0.045,
    make: (t) => {
      const warp = cloud(4, 4, 81, 4);
      const plate = cells(5, 82);
      const small = cells(13, 83);
      const rough = cloud(12, 12, 84, 4);
      t.each((u, v, at) => {
        const w = (warp(u, v) - 0.5) * 0.24;
        const w2 = (warp(v + 0.2, u) - 0.5) * 0.24;
        const [, e, id] = plate(u + w, v + w2);
        const crack = 1 - smoothstep(0.02, 0.16, e);
        const fine = 1 - smoothstep(0.02, 0.14, small(u + w, v + w2)[1]);
        t.h[at] = clamp01(0.55 + id * 0.15 + (rough(u, v) - 0.5) * 0.45 - crack * 0.55 - fine * 0.16);
        t.m[at] = clamp01(crack + fine * 0.22);
      });
    },
  },
  spawn: {
    deep: 0.05,
    make: (t) => {
      const egg = cells(6, 91, 0.7);
      const wisp = cloud(8, 8, 92, 3);
      t.each((u, v, at) => {
        const [d, e, id] = egg(u, v);
        const dome = Math.sqrt(Math.max(0, 1 - (d / 0.62) ** 2));
        t.h[at] = dome * 0.9 + wisp(u, v) * 0.1;
        // A bright rim round something dark that is curled up in it
        const core = 1 - smoothstep(0.1, 0.26, d + (wisp(u * 2, v * 2) - 0.5) * 0.22);
        t.m[at] = clamp01(smoothstep(0.0, 0.2, e) * (0.45 + 0.55 * id) * (1 - core * 0.85));
      });
    },
  },
  film: {
    deep: 0.024,
    make: (t) => {
      const warp = cloud(3, 4, 101, 3);
      const pleat = cloud(2, 22, 102, 3);
      const web = cells(7, 103);
      t.each((u, v, at) => {
        const w = (warp(u, v) - 0.5) * 0.12;
        const p = 1 - Math.abs(pleat(u, v + w) * 2 - 1);
        const vein = 1 - smoothstep(0.02, 0.12, web(u + w, v * 2 + w)[1]);
        t.h[at] = p * 0.75 + vein * 0.25;
        t.m[at] = vein;
      });
    },
  },
};

/** The steepest slope the textures can hold */
const STEEP = 2;
let stack: THREE.DataArrayTexture | null = null;

/** Two channels of slope, one of height, one of mask */
export function hideTextures(): THREE.DataArrayTexture {
  if (stack) return stack;
  const names = Object.keys(SKIN) as Array<keyof typeof SKIN>;
  const data = new Uint8Array(S * S * 4 * names.length);
  for (const name of names) {
    const t = new Tile();
    const { deep, make } = LAYERS[name];
    make(t);
    const from = SKIN[name] * S * S * 4;
    const k = (deep * S) / 2 / STEEP;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const at = y * S + x;
        const dx = t.h[y * S + ((x + 1) % S)] - t.h[y * S + ((x + S - 1) % S)];
        const dy = t.h[((y + 1) % S) * S + x] - t.h[((y + S - 1) % S) * S + x];
        const o = from + at * 4;
        data[o] = Math.round(clamp01(0.5 + dx * k * 0.5) * 255);
        data[o + 1] = Math.round(clamp01(0.5 + dy * k * 0.5) * 255);
        data[o + 2] = Math.round(clamp01(t.h[at]) * 255);
        data[o + 3] = Math.round(clamp01(t.m[at]) * 255);
      }
    }
  }
  stack = new THREE.DataArrayTexture(data, S, S, names.length);
  stack.wrapS = stack.wrapT = THREE.RepeatWrapping;
  stack.magFilter = THREE.LinearFilter;
  stack.minFilter = THREE.LinearMipmapLinearFilter;
  stack.generateMipmaps = true;
  stack.anisotropy = 8;
  stack.needsUpdate = true;
  return stack;
}

/** What is different for every body, and what its species has in common */
export interface FleshUniforms {
  uHide: { value: THREE.Texture };
  /** Phase of the breath, its depth, phase of what waves, its depth */
  uLive: { value: THREE.Vector4 };
  /** Which way hair and loose skin trail, in metres for each metre of hair */
  uDrag: { value: THREE.Vector3 };
  uGlow: { value: THREE.Color };
  /** The soft light along the outline of anything with down on it */
  uFuzz: { value: THREE.Color };
  /** The colour of light that came through the skin */
  uThin: { value: THREE.Color };
  /** Texture of what is inside a sac, tiles of it against those on the outside, and how deep it lies in metres */
  uInside: { value: THREE.Vector3 };
  /** What its colours are multiplied with: warm lamps turn pale skin to ham, so most are kept deep and cool */
  uDeep: { value: THREE.Color };
  /** A light that runs through what glows: where it is, in the phase of `Look.phase`, how long it is, and how bright */
  uRun: { value: THREE.Vector3 };
  /** What is in the sacs: which way is up for it, and how full they are (1 is to the top, -2 is no sac at all) */
  uLevel: { value: THREE.Vector4 };
  /** How much of the glow comes through the brew, and how much through the skin over it */
  uBrew: { value: THREE.Vector2 };
  [name: string]: THREE.IUniform;
}

export interface Complexion {
  fuzz: number;
  fuzziness?: number;
  thin: number;
  inside?: [number, number, number];
  deep?: [number, number, number];
  brew?: [number, number];
}

export function fleshUniforms(c: Complexion): FleshUniforms {
  return {
    uHide: { value: hideTextures() },
    uLive: { value: new THREE.Vector4(0, 1, 0, 1) },
    uDrag: { value: new THREE.Vector3() },
    uGlow: { value: new THREE.Color(0) },
    uFuzz: { value: new THREE.Color(c.fuzz).multiplyScalar(c.fuzziness ?? 1) },
    uThin: { value: new THREE.Color(c.thin) },
    uInside: { value: new THREE.Vector3(...(c.inside ?? [SKIN.spawn, 1, 0.05])) },
    uDeep: { value: new THREE.Color(...(c.deep ?? [1, 1, 1])) },
    uRun: { value: new THREE.Vector3(0, 1, 0) },
    uLevel: { value: new THREE.Vector4(0, 1, 0, -2) },
    uBrew: { value: new THREE.Vector2(...(c.brew ?? [1, 1])) },
  };
}

const LIVE = `
attribute vec4 aLive;
uniform vec4 uLive;
uniform vec3 uDrag;
`;
/** Chest, sacs and fins move before the bones do */
const LIVE_SKIN = `
  float heave = 0.5 + 0.5 * sin( uLive.x - aLive.y );
  transformed += normal * ( aLive.x * uLive.y * heave * heave * ( 3.0 - 2.0 * heave ) + aLive.z * uLive.w * sin( uLive.z - aLive.y ) );
`;
const LIVE_HAIR = `
  float idle = uLive.z * 0.35 + aLive.y;
  transformed += aLive.x * ( uDrag + vec3( sin( idle ), cos( idle * 0.83 ), sin( idle * 1.21 + 1.0 ) ) * 0.07 );
`;

type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

const swap = (src: string, from: string, to: string): string => {
  if (!src.includes(from)) console.error(`Hide: the library no longer has "${from}"`);
  return src.replace(from, to);
};

const SKIN_FRAGMENT = `
uniform highp sampler2DArray uHide;
uniform vec3 uGlow, uFuzz, uThin, uInside, uDeep, uRun;
uniform vec4 uLive, uLevel;
uniform vec2 uBrew;
varying vec4 vTint;
varying vec4 vTex;
varying vec4 vRest;
varying vec4 vLook;
varying vec2 vMix;
flat varying vec2 vLay;
vec4 hideAt( vec2 uv, vec2 ux, vec2 uy ) {
  vec4 s = textureGrad( uHide, vec3( uv, vLay.x ), ux, uy );
  if ( vMix.x > 0.01 ) s = mix( s, textureGrad( uHide, vec3( uv, vLay.y ), ux, uy ), vMix.x );
  return s;
}
`;

/** Looks up the skin from the two sides it faces most, and keeps the slope as it runs over the screen */
const SKIN_SAMPLE = `
vec3 hdx = dFdx( vTex.xyz ), hdy = dFdy( vTex.xyz );
vec2 hideSlope, mainUv, mainX, mainY;
vec4 hideS;
if ( vTex.w > 0.5 ) {
  mainUv = vTex.xy; mainX = hdx.xy; mainY = hdy.xy;
  hideS = hideAt( mainUv, mainX, mainY );
  vec2 g = ( hideS.xy * 2.0 - 1.0 ) * ${STEEP.toFixed(1)};
  hideSlope = vec2( dot( g, mainX ), dot( g, mainY ) );
} else {
  vec3 w = abs( normalize( vRest.xyz ) );
  // The least of the three is left out
  vec2 uvA, xA, yA, uvB, xB, yB;
  float a, b;
  if ( w.x <= w.y && w.x <= w.z ) {
    uvA = vTex.zx; xA = hdx.zx; yA = hdy.zx; a = w.y;
    uvB = vTex.xy; xB = hdx.xy; yB = hdy.xy; b = w.z;
  } else if ( w.y <= w.z ) {
    uvA = vTex.zy; xA = hdx.zy; yA = hdy.zy; a = w.x;
    uvB = vTex.xy; xB = hdx.xy; yB = hdy.xy; b = w.z;
  } else {
    uvA = vTex.zy; xA = hdx.zy; yA = hdy.zy; a = w.x;
    uvB = vTex.zx; xB = hdx.zx; yB = hdy.zx; b = w.y;
  }
  a = pow( max( a - 0.45, 0.0 ), 2.0 ) + 1e-4; b = pow( max( b - 0.45, 0.0 ), 2.0 ) + 1e-4;
  float k = a / ( a + b );
  hideS = vec4( 0.0 );
  hideSlope = vec2( 0.0 );
  if ( k > 0.03 ) {
    vec4 s = hideAt( uvA, xA, yA );
    vec2 g = ( s.xy * 2.0 - 1.0 ) * ${STEEP.toFixed(1)};
    hideSlope += k * vec2( dot( g, xA ), dot( g, yA ) );
    hideS += k * s;
  } else k = 0.0;
  if ( k < 0.97 ) {
    vec4 s = hideAt( uvB, xB, yB );
    vec2 g = ( s.xy * 2.0 - 1.0 ) * ${STEEP.toFixed(1)};
    hideSlope += ( 1.0 - k ) * vec2( dot( g, xB ), dot( g, yB ) );
    hideS += ( 1.0 - k ) * s;
  }
  mainUv = k > 0.5 ? uvA : uvB; mainX = k > 0.5 ? xA : xB; mainY = k > 0.5 ? yA : yB;
}
float hideH = hideS.z;
float hideM = hideS.w;
float openness = vTint.a;
diffuseColor.rgb *= uDeep * vTint.rgb * mix( 1.0, 0.52 + 0.8 * hideH, min( 1.0, vMix.y * 1.2 ) );
`;

const SKIN_NORMAL = `
vec3 smoothN = normal;
vec3 sigX = dFdx( - vViewPosition ), sigY = dFdy( - vViewPosition );
vec3 grX = cross( sigY, smoothN ), grY = cross( smoothN, sigX );
float grDet = dot( sigX, grX );
float tiles = sqrt( ( dot( hdx, hdx ) + dot( hdy, hdy ) ) / max( dot( sigX, sigX ) + dot( sigY, sigY ), 1e-14 ) );
normal = normalize( abs( grDet ) * smoothN - sign( grDet ) * ( hideSlope.x * grX + hideSlope.y * grY ) * ( vMix.y * 2.0 / max( tiles, 1e-4 ) ) );
vec3 eyeward = normalize( vViewPosition );
float facing = clamp( dot( smoothN, eyeward ), 0.0, 1.0 );
float within = 0.5;
float brew = 1.0;
if ( vLook.w > 0.02 ) {
  // What is inside lies behind the surface, so it shifts against it as one walks past
  vec3 slant = ( smoothN * facing - eyeward ) * ( uInside.z / max( facing, 0.3 ) );
  vec2 go = vec2( dot( slant, grX ), dot( slant, grY ) ) / ( abs( grDet ) < 1e-14 ? 1e-14 : grDet );
  vec2 shift = go.x * mainX + go.y * mainY;
  vec2 stir = vec2( sin( uLive.x * 0.31 ), cos( uLive.x * 0.27 ) ) * 0.02;
  // A sac is round, so its normal says how high on it this is: the brew in it stays level, whichever way the body tips
  float depth = uLevel.w - dot( normalize( vRest.xyz ), uLevel.xyz ) + ( hideS.z - 0.5 ) * 0.1;
  float under = smoothstep( -0.07, 0.07, depth ) * smoothstep( -1.5, -1.1, uLevel.w );
  // Bubbles climb in it
  stir.y -= under * fract( uLive.x * 0.02 );
  vec4 deep = textureGrad( uHide, vec3( ( mainUv + shift ) * uInside.y + stir, uInside.x ), mainX * uInside.y, mainY * uInside.y );
  vec4 deeper = textureGrad( uHide, vec3( ( mainUv + shift * 2.3 ) * uInside.y * 0.7 + 0.37 - stir, uInside.x ), mainX * uInside.y, mainY * uInside.y );
  within = deep.a * 0.62 + deeper.a * 0.38;
  if ( uLevel.w > -1.5 ) {
    float line = exp( - depth * depth * 260.0 );
    brew = mix( uBrew.y, uBrew.x * ( 1.0 + 0.35 * max( 0.0, 1.0 - depth ) ), under ) + line * 0.6 * uBrew.x;
    diffuseColor.rgb *= mix( 1.0, mix( 1.25, 0.72, under ) + line * 0.5, smoothstep( 0.25, 0.6, vLook.w ) );
  }
  // Vessels are dark against the light behind them
  diffuseColor.rgb *= mix( 1.0, ( 0.5 + 0.8 * within ) * ( 1.0 - 0.72 * hideM ), vLook.w );
}
`;

const SKIN_GLOW = `
{
  // Heat, cold, shock and rage sit in the folds and along the outline, so the body keeps its shape under them
  float rimlight = 1.0 - facing;
  // A blue light on a brown hide would only make it white: the hide gets darker by as much
  diffuseColor.rgb *= 1.0 - 0.5 * min( 1.0, 2.0 * max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) ) );
  totalEmissiveRadiance *= 0.03 + 1.2 * rimlight * rimlight * rimlight + 0.4 * ( 1.0 - openness ) * ( 1.0 - openness ) + 0.1 * hideM * min( 1.0, vMix.y * 1.5 );
  float beat = 0.78 + 0.22 * sin( uLive.x * 2.0 - vRest.w * 2.0 );
  float past = ( vRest.w - uRun.x ) / uRun.y;
  float lit = vLook.y * ( beat + uRun.z * exp( - past * past ) );
  vec3 heat = vec3( 1.0 );
  // Broken crust glows in its cracks and nowhere else: nearly white where they are deepest, dark red along their edges
  if ( vLay.x == ${SKIN.crust.toFixed(1)} ) {
    float deep = smoothstep( 0.3, 1.0, hideM );
    lit *= 1.9 * deep * deep;
    heat = mix( vec3( 0.55, 0.4, 0.4 ), vec3( 1.25, 3.6, 5.0 ), smoothstep( 0.45, 1.25, lit ) );
  } else if ( vLay.x == ${SKIN.hide.toFixed(1)} ) {
    // and live skin in its creases
    lit *= 0.22 + 1.7 * hideM * hideM;
  }
  float through = ( 0.12 + 2.6 * within * within ) * ( 0.15 + 1.1 * facing * facing ) * ( 1.0 - 0.85 * hideM );
  totalEmissiveRadiance += uGlow * heat * lit * brew * mix( 1.0, through, smoothstep( 0.02, 0.3, vLook.w ) );
}
`;

const SKIN_LIGHT = `
{
  vec3 around = ( irradiance + iblIrradiance ) * RECIPROCAL_PI;
  float shut = openness * openness;
  reflectedLight.indirectDiffuse *= openness;
  reflectedLight.directDiffuse *= mix( 0.55, 1.0, openness );
  reflectedLight.directSpecular *= mix( 0.3, 1.0, openness );
  reflectedLight.indirectSpecular *= shut;
  clearcoatSpecularIndirect *= shut;
  clearcoatSpecularDirect *= mix( 0.25, 1.0, openness );
  // Light that went in and came out again somewhere else
  vec3 soaked = uThin * vLook.w;
  reflectedLight.indirectDiffuse += around * soaked * ( 0.1 + 0.5 * ( 1.0 - facing ) ) * ( 1.0 - 0.6 * hideM ) * openness;
  #if NUM_DIR_LIGHTS > 0
    float behind = max( 0.0, 0.45 - dot( smoothN, directionalLights[ 0 ].direction ) ) * ( 0.25 + within ) * ( 1.0 - 0.8 * hideM );
    reflectedLight.directDiffuse += directionalLights[ 0 ].color * soaked * behind * openness * openness * 0.06;
  #endif
  float outline = 1.0 - facing;
  reflectedLight.indirectDiffuse += around * uFuzz * outline * outline * outline * ( 1.0 - vLook.z ) * openness;
}
`;

function dressSkin(shader: Shader, u: FleshUniforms, draw: DrawUniforms, veil: boolean): void {
  injectSectorLight(shader);
  injectDraw(shader, draw);
  Object.assign(shader.uniforms, u);
  let v = shader.vertexShader;
  v = swap(v, '#include <common>', `#include <common>
    ${LIVE}
    attribute vec4 aTint, aTex, aLay, aLook;
    varying vec4 vTint, vTex, vRest, vLook;
    varying vec2 vMix;
    flat varying vec2 vLay;`);
  v = swap(v, '#include <begin_vertex>', `#include <begin_vertex>
    vTint = aTint; vTex = aTex; vLook = aLook;
    vRest = vec4( normal, aLive.y );
    vLay = aLay.xy; vMix = aLay.zw / 255.0;
    ${LIVE_SKIN}`);
  shader.vertexShader = v;
  let f = shader.fragmentShader;
  f = swap(f, '#include <common>', `#include <common>${SKIN_FRAGMENT}`);
  f = swap(f, '#include <color_fragment>', SKIN_SAMPLE);
  f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vLook.x + ( hideM - 0.5 ) * 0.3 * vMix.y * ( 1.0 - vLook.w ), 0.05, 1.0 );');
  f = swap(f, '#include <normal_fragment_maps>', SKIN_NORMAL);
  f = swap(f, '#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normalize( mix( smoothN, normal, 0.4 ) );');
  f = swap(f, '#include <emissivemap_fragment>', SKIN_GLOW);
  f = swap(f, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat = saturate( material.clearcoat * vLook.z );');
  f = swap(f, '#include <aomap_fragment>', veil ? SKIN_LIGHT + VEIL : SKIN_LIGHT);
  shader.fragmentShader = f;
}

/** One lock is a few strands of different lengths side by side. Too far away to tell them apart, it is one point. */
const HAIR_STRANDS = `
float openness = vTint.a;
{
  float x = ( vLock.x * 0.5 + 0.5 ) * 4.0;
  float wide = fwidth( x );
  float id = floor( x );
  float chance = fract( sin( id * 17.13 + vLock.z * 91.7 ) * 4375.5 );
  float thick = 0.56 * pow( max( 0.0, 1.0 - vLock.y / ( 0.66 + 0.34 * chance ) ), 0.55 );
  float apart = smoothstep( 1.1, 0.5, wide );
  // They do not all begin in one line
  thick *= smoothstep( chance * 0.3 - 0.08, chance * 0.3 + 0.06, vLock.y + 0.05 );
  float whole = 1.02 - vLock.y - abs( vLock.x ) * 0.9;
  float strand = thick - abs( fract( x ) - 0.5 );
  if ( mix( whole, strand, apart ) < 0.0 ) discard;
  diffuseColor.rgb *= uDeep * vTint.rgb * mix( 1.0, 0.68 + 0.64 * chance, apart );
  // Status colours run to the tips
  diffuseColor.rgb *= 1.0 - 0.5 * min( 1.0, 2.0 * max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) ) );
  totalEmissiveRadiance *= 0.04 + 0.5 * vLock.y * vLock.y;
}
`;

const HAIR_LIGHT = `
{
  reflectedLight.indirectDiffuse *= openness;
  reflectedLight.directDiffuse *= mix( 0.5, 1.0, openness );
  reflectedLight.directSpecular *= openness;
  reflectedLight.indirectSpecular *= openness * openness;
  float outline = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
  reflectedLight.indirectDiffuse += ( irradiance + iblIrradiance ) * RECIPROCAL_PI * uFuzz * diffuseColor.rgb * outline * outline * 2.0 * openness;
}
`;

function dressHair(shader: Shader, u: FleshUniforms, draw: DrawUniforms): void {
  injectSectorLight(shader);
  injectDraw(shader, draw);
  Object.assign(shader.uniforms, u);
  shader.vertexShader = swap(shader.vertexShader, '#include <common>', `#include <common>\n${LIVE}\nattribute vec4 aTint;\nvarying vec4 vTint;\nvarying vec3 vLock;`);
  shader.vertexShader = swap(shader.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>\nvTint = aTint; vLock = aLive.zwy;${LIVE_HAIR}`);
  let f = shader.fragmentShader;
  f = swap(f, '#include <common>', '#include <common>\nvarying vec4 vTint;\nvarying vec3 vLock;\nuniform vec3 uFuzz, uDeep;');
  f = swap(f, '#include <color_fragment>', HAIR_STRANDS);
  // Both sides of a hair are lit like the skin it stands on
  f = swap(f, '#include <normal_fragment_maps>', 'normal = normalize( vNormal );');
  f = swap(f, '#include <aomap_fragment>', HAIR_LIGHT);
  shader.fragmentShader = f;
}

/** Skin one can look through: nearly clear where it is seen straight on, and the gloss on it stays what it is. It clouds over when it dies. */
const VEIL = `
{
  float veil = clamp( mix( 0.045 + 0.34 * clamp( 1.0 - uLive.y, 0.0, 1.0 ), 0.85, pow( 1.0 - facing, 2.6 ) ) + 0.3 * hideM * vMix.x * ( 1.0 - 0.6 * facing ) + ( 1.0 - vLook.w ) * 0.95, 0.0, 1.0 );
  reflectedLight.directDiffuse *= veil;
  reflectedLight.indirectDiffuse *= veil;
  totalEmissiveRadiance *= veil;
  diffuseColor.a = veil;
}
`;

/** A copy of either keeps its looks, also one that is made to fade */
export class SkinMaterial extends THREE.MeshPhysicalMaterial {
  flesh!: FleshUniforms;
  veil = false;
  dress(flesh: FleshUniforms, draw: DrawUniforms): this {
    this.flesh = flesh;
    this.customProgramCacheKey = () => (this.veil ? 'oddwatch-beast-veil' : 'oddwatch-beast-skin');
    this.onBeforeCompile = (shader) => dressSkin(shader, flesh, draw, this.veil);
    markBound(this, draw);
    return this;
  }
  /** Lets one look through. Call it before `dress`. */
  clear(): this {
    this.veil = true;
    this.transparent = true;
    this.depthWrite = false;
    this.blending = THREE.CustomBlending;
    this.blendSrc = THREE.OneFactor;
    this.blendDst = THREE.OneMinusSrcAlphaFactor;
    return this;
  }
  override copy(source: THREE.MeshPhysicalMaterial): this {
    super.copy(source);
    const { flesh, veil } = source as SkinMaterial;
    this.veil = Boolean(veil);
    return flesh ? this.dress(flesh, createDrawUniforms()) : this;
  }
}

export class HairMaterial extends THREE.MeshStandardMaterial {
  flesh!: FleshUniforms;
  dress(flesh: FleshUniforms, draw: DrawUniforms): this {
    this.flesh = flesh;
    this.customProgramCacheKey = () => 'oddwatch-beast-hair';
    this.onBeforeCompile = (shader) => dressHair(shader, flesh, draw);
    markBound(this, draw);
    return this;
  }
  override copy(source: THREE.MeshStandardMaterial): this {
    super.copy(source);
    const flesh = (source as HairMaterial).flesh;
    return flesh ? this.dress(flesh, createDrawUniforms()) : this;
  }
}

export function skinShadow(flesh: FleshUniforms, draw: DrawUniforms): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.customProgramCacheKey = () => 'oddwatch-beast-shadow';
  mat.onBeforeCompile = (shader) => {
    injectDraw(shader, draw);
    Object.assign(shader.uniforms, flesh);
    shader.vertexShader = swap(shader.vertexShader, '#include <common>', `#include <common>\n${LIVE}`);
    shader.vertexShader = swap(shader.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>${LIVE_SKIN}`);
  };
  markBound(mat, draw);
  return mat;
}

/** Keeps heat, cold and shock to the outline of a plain material, as on everything else here */
export function rimStatus(mat: THREE.Material): void {
  const before = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${key()}|oddwatch-rim`;
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(mat, shader, renderer);
    shader.fragmentShader = swap(shader.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimStatus = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
      diffuseColor.rgb *= 1.0 - 0.5 * min( 1.0, 2.0 * max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) ) );
      totalEmissiveRadiance *= 0.03 + 0.8 * rimStatus * rimStatus * rimStatus;`);
  };
}

/** Lets hair of a plain material trail like the rest: `sway` is how far each corner of it can go, in metres */
export function swayFur(mat: THREE.Material, flesh: FleshUniforms): void {
  const before = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'oddwatch-beast-fur';
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(mat, shader, renderer);
    shader.uniforms.uDrag = flesh.uDrag;
    shader.uniforms.uLive = flesh.uLive;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sway;\nuniform vec3 uDrag;\nuniform vec4 uLive;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float fIdle = uLive.x * 0.9 + dot( position, vec3( 7.0, 5.0, 9.0 ) );
        transformed += sway * ( uDrag * 1.6 + vec3( sin( fIdle ), cos( fIdle * 0.83 ), sin( fIdle * 1.21 + 1.0 ) ) * 0.12 );`
      );
  };
}
