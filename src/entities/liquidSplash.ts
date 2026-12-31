import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SoundEngine } from '../audio/sound';
import type { AlienEntity } from '../game/combatTypes';
import { ALIEN_SPECIES } from '../game/data';
import { injectSectorLight, LANTERNS, sectorLight } from '../graphics/sectorLight';
import type { Lake } from '../world/lake';
import type { SectorTerrain } from '../world/terrain';
import { PIT_LOOK, type PitFill } from '../world/terrainShapes';
import type { AlienSpeciesId } from '../types';
import { updateAlienRigAnimation } from './aliens';

/**
 * What happens when a body falls into a pit of liquid.
 *
 * A splash is a crown (a sheet of liquid thrown up in a ring, whose rim beads into drops), a jet that
 * shoots up from the middle once the hole closes, drops on ballistic arcs, spray, and waves and foam
 * on the surface. Lava does the same, thicker and lower, and burns.
 *
 * Everything lives in a few instanced pools that are filled once per splash; the shaders move it from
 * there, so a splash costs one small upload and no work per frame. An instance may be given a birth in
 * the future: that is how a drop makes its own ripple where and when it lands.
 *
 * On a lake the waves are real ones (`Lake.stir`), and nothing glows: there the lamps light what flies about.
 * Everywhere else the pools shine by themselves, and the waves are drawn on them.
 */

export type LiquidFill = Exclude<PitFill, 'abyss'>;

export interface LiquidSplashHost {
  terrain(): SectorTerrain;
  /** The lake of this map, if it has one */
  lake(): Lake | null;
  sound: SoundEngine;
}

/** A body on its way down through a liquid */
export interface SinkingBody {
  fill: LiquidFill;
  t: number;
  surfaceY: number;
  /** Height of the body's underside over the surface, and its speed */
  y: number;
  vy: number;
  /** How thick the body lies, and how far its middle has strayed from its root */
  depth: number;
  shiftX: number;
  shiftZ: number;
  size: number;
  /** Where the tumbling model was at the moment of impact, blended away */
  from: THREE.Vector3;
  emit: number;
  bubble: number;
}

const G = 13;
const TAU = Math.PI * 2;

/** Splash size of each species */
const BULK: Record<AlienSpeciesId, number> = { drone: 0.88, stalker: 1.18, squid: 1.24, spitter: 1.38, juggernaut: 1.85, matriarch: 2.4, brood: 2, stalk: 1, lash: 1, auntie: 1.4, mother: 4, heron: 4 };

interface LiquidLook {
  /** 0 clear liquid, 1 molten rock */
  heat: number;
  /** 0 runs like water, 1 like treacle */
  thick: number;
  tint: THREE.Color;
  foam: THREE.Color;
}

/** How far foam goes from the colour of the pool to white */
const FOAM_WHITE = 0.46;

/** Pale enough to read as liquid with air in it, in the hue of the pool it came from */
function clearLook(fill: PitFill, thick: number): LiquidLook {
  const bright = new THREE.Color(PIT_LOOK[fill].bright);
  return { heat: 0, thick, tint: bright.clone().lerp(new THREE.Color(1, 1, 1), 0.06), foam: bright.clone().lerp(new THREE.Color(1, 1, 1), FOAM_WHITE) };
}

const LOOK: Record<LiquidFill, LiquidLook> = {
  lava: { heat: 1, thick: 1, tint: new THREE.Color(PIT_LOOK.lava.bright), foam: new THREE.Color(PIT_LOOK.lava.bright) },
  water: clearLook('water', 0),
  goo: clearLook('goo', 0.55),
};
/** Water that has no light of its own */
const LAKE_LOOK: LiquidLook = { heat: 0, thick: 0, tint: new THREE.Color(0.66, 0.78, 0.84), foam: new THREE.Color(0.86, 0.92, 0.95) };
const LAKE_DEEP = new THREE.Color(0x04121c);

const rand = (a: number, b: number): number => a + Math.random() * (b - a);

// ------------------------------------------------------------------- shaders

const NOISE = /* glsl */ `
  float lqHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float lqNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(lqHash(i), lqHash(i + vec2(1.0, 0.0)), f.x), mix(lqHash(i + vec2(0.0, 1.0)), lqHash(i + vec2(1.0)), f.x), f.y);
  }
  float lqFbm(vec2 p) { return lqNoise(p) * 0.55 + lqNoise(p * 2.1 + 7.3) * 0.3 + lqNoise(p * 4.3 + 1.7) * 0.15; }
`;

/** What the lamps make of a thing at `p`. A pool that shines by itself lights whatever comes out of it. */
const LAMPLIGHT = /* glsl */ `
  uniform highp sampler3D uSlMap;
  uniform vec2 uSlSize, uSlRange;
  uniform float uSlPower, uLit;
  uniform vec3 uSlAlarm;
  ${LANTERNS}
  vec3 lqLamps(vec3 p) {
    if (uLit < 0.5) return vec3(1.0);
    vec4 s = textureLod(uSlMap, vec3(p.x / uSlSize.x + 0.5, p.z / uSlSize.y + 0.5, (p.y - uSlRange.x) * uSlRange.y), 0.0);
    vec3 c = s.rgb * uSlPower + s.a * uSlAlarm * slLit(p);
    // White water takes little of the colour of a lamp
    c = mix(vec3(dot(c, vec3(0.333))), c, 0.5);
    // However close the lamp: never as bright as the lamp
    return c * 0.62 / (1.0 + dot(c, vec3(0.333)) * 0.55) + vec3(0.045, 0.055, 0.075);
  }
`;
const LAMPS = { uSlMap: sectorLight.uSlMap, uSlSize: sectorLight.uSlSize, uSlRange: sectorLight.uSlRange, uSlPower: sectorLight.uSlPower, uSlAlarm: sectorLight.uSlAlarm, uSlFront: sectorLight.uSlFront, uSlKept: sectorLight.uSlKept };

/** Glow of molten rock by temperature: 1 fresh from the pool, 0 black crust */
const MOLTEN = /* glsl */ `
  vec3 lqMolten(float k) {
    k = clamp(k, 0.0, 1.0);
    vec3 c = mix(vec3(0.0), vec3(0.3, 0.012, 0.0), smoothstep(0.05, 0.32, k));
    c = mix(c, vec3(1.15, 0.13, 0.006), smoothstep(0.3, 0.62, k));
    return mix(c, vec3(2.2, 0.78, 0.09), smoothstep(0.64, 1.0, k));
  }
`;

const LIQUID_VERTEX_PARS = /* glsl */ `
  uniform float uTime;
  attribute vec4 iA;
  attribute vec4 iB;
  attribute vec4 iC;
  attribute vec4 iD;
  attribute vec4 iE;
  varying vec3 vLqTint;
  varying vec4 vLqA;  // temperature or air, noise seed, how torn the sheet is, height over the surface
  varying vec3 vLqP;  // where on the body of liquid
`;

/**
 * Drops: iA origin and birth, iB velocity and life, iC radius, seed, heat, thickness, iD tint.
 * They wobble as they leave the rim, stretch along their path, and trail a tail when thick.
 */
const DROP_NORMAL = /* glsl */ `
  float lqT = uTime - iA.w;
  bool lqLive = lqT >= 0.0 && lqT < iB.w;
  vec3 lqV = iB.xyz - vec3(0.0, ${G.toFixed(1)} * lqT, 0.0);
  float lqSpeed = length(lqV);
  vec3 lqF = lqSpeed > 0.01 ? lqV / lqSpeed : vec3(0.0, 1.0, 0.0);
  vec3 lqS = normalize(abs(lqF.y) > 0.95 ? cross(lqF, vec3(1.0, 0.0, 0.0)) : cross(lqF, vec3(0.0, 1.0, 0.0)));
  vec3 lqU = cross(lqS, lqF);
  float lqWob = sin(lqT * (15.0 - 6.0 * iC.w) + iC.y * 40.0) * 0.3 * exp(-lqT * 2.6);
  float lqLong = (1.0 + min(lqSpeed * 0.05, 0.85)) * (1.0 + lqWob);
  float lqWide = 1.0 / sqrt(lqLong);
  vec3 lqDir = position;
  vec3 lqLump = vec3(sin(lqDir.y * 3.1 + iC.y * 50.0 + lqT * 3.0), sin(lqDir.z * 2.7 + iC.y * 31.0 - lqT * 2.0), sin(lqDir.x * 3.3 + iC.y * 77.0));
  float lqAmp = 0.1 + 0.16 * iC.w;
  float lqR = 1.0 + dot(lqLump, lqDir) * lqAmp;
  float lqTail = smoothstep(0.25, -1.0, lqDir.x);
  lqWide *= 1.0 - lqTail * (0.35 + 0.02 * iC.w);
  lqLong *= 1.0 + lqTail * (0.3 + 0.35 * iC.w);
  vec3 lqLocal = vec3(lqDir.x * lqLong, lqDir.yz * lqWide) * lqR;
  vec3 lqN = normalize(vec3(lqDir.x / lqLong, lqDir.yz / lqWide) - lqLump * lqAmp * 0.8);
  float lqGrow = smoothstep(0.0, 0.07, lqT) * (1.0 - smoothstep(iB.w - 0.05, iB.w, lqT) * 0.6);
  vec3 objectNormal = lqF * lqN.x + lqS * lqN.y + lqU * lqN.z;
  vec3 lqPos = iA.xyz + iB.xyz * lqT - vec3(0.0, ${(G / 2).toFixed(1)} * lqT * lqT, 0.0);
  lqPos += (lqF * lqLocal.x + lqS * lqLocal.y + lqU * lqLocal.z) * iC.x * lqGrow;
  if (!lqLive) lqPos = vec3(0.0, -900.0, 0.0);
  vLqTint = iD.rgb;
  vLqA = vec4(iC.z > 0.5 ? iC.z * exp(-lqT * (0.42 + 0.05 / iC.x)) : 0.42, iC.y * 60.0, 0.0, 1.0);
  vLqP = lqDir * (1.4 + iC.x * 5.0);
`;

/**
 * Crowns and jets. Each point of the sheet is a bit of liquid that left the surface at its own moment
 * and has been flying since, so the crown rises, leans out, tears and falls back by itself.
 * iA centre and birth, iB first radius, outward speed, upward speed, seconds of pouring,
 * iC seed, lobes, thickness, heat, iD tint and life, iE lean x and z, kind (1 = jet), thickness of the liquid.
 * A jet has other uses for three of them: iB.y how fast it whips about, iC.y knots along it, iC.z how ragged it is.
 */
const SHEET_PARS = /* glsl */ `
  float lqLobe(float a) {
    float big = 0.62 + 0.38 * sin(a * 2.0 + iC.x * 17.0) * sin(a * 3.0 - iC.x * 29.0);
    return pow(0.5 + 0.5 * cos(a * iC.y + iC.x * ${TAU.toFixed(5)}), mix(1.25, 0.8, iE.w)) * big;
  }
  // Where a jet bunches up and where it thins: it goes with the liquid, so knots rise and drift apart
  float lqKnots(float k) {
    float p = iC.x * 57.0;
    return sin(k * iC.y * ${TAU.toFixed(5)} + p) * 0.6 + sin(k * iC.y * 17.0 + p * 2.3) * 0.4;
  }
  vec3 lqSheet(float a, float s, float t) {
    vec2 out2 = vec2(cos(a), sin(a));
    if (iE.z > 0.5) {
      // Taper, tip, foot and twist of this one
      vec3 luck = fract(iC.x * vec3(7.31, 31.7, 113.9));
      float p = iC.x * 57.0;
      float left = (1.0 - s) * min(t, iB.w);
      float k = left / iB.w;
      float age = t - left;
      float up = iB.z * (1.0 - 0.8 * pow(k, mix(0.75, 1.6, luck.x)));
      float y = up * age - ${(G / 2).toFixed(1)} * age * age;
      float neck = mix(1.0, mix(mix(0.2, 0.66, luck.y), 0.6, iE.w), smoothstep(0.0, 0.4 + 0.55 * luck.z, s));
      float bulb = mix(0.75 * luck.z * luck.z, 0.4, iE.w) * exp(-pow((s - 0.9) / 0.085, 2.0));
      float close = sqrt(clamp((1.0 - s) / mix(0.07, 0.3, luck.x), 0.0, 1.0));
      float r = iB.x * (neck + bulb) * close * mix(1.0, 0.72, smoothstep(0.0, iD.w, t));
      // The knots draw the liquid to themselves until nothing is left between them: a string of lumps and drops
      r *= mix(1.0, 1.25 * sqrt(max(0.5 + lqKnots(k), 0.0)), iC.z * smoothstep(0.02, 0.24, age));
      r += iB.x * mix(0.6 + 1.8 * luck.y, 0.9, iE.w) * exp(-max(y, 0.0) / (iB.x * 1.1)) * (1.0 - s);
      // Seldom round: more of a ribbon that turns on its way up
      r *= 1.0 + 0.5 * iC.z * cos(a * 2.0 + s * (luck.x - 0.5) * 9.0 + p) + 0.05 * sin(a * 3.0 - s * 9.0);
      // Every bit of it left in a slightly different direction, which bends it more the longer it flies
      vec2 whip = vec2(sin(k * (1.5 + 3.5 * luck.y) + p), cos(k * (1.5 + 3.5 * luck.z) + p * 1.7)) * iB.y;
      whip += vec2(sin(k * 13.0 + p * 3.0), sin(k * 11.0 - p * 2.0)) * iB.y * 0.4 * k;
      vec2 aside = (iE.xy * 0.5 + whip) * age;
      return vec3(out2.x * r + aside.x, y, out2.y * r + aside.y);
    }
    // Up the outside, over the rim and down the inside
    float v = 1.0 - (2.0 * s - 1.0) * (2.0 * s - 1.0);
    float side = cos(s * 3.14159265);
    float te = min(t, iB.w);
    float left = (1.0 - v) * te;
    float k = left / iB.w;
    float age = t - left;
    float rim = smoothstep(0.45, 1.0, v);
    float lobe = lqLobe(a);
    float lean = 1.0 + dot(out2, iE.xy) * 0.085;
    float ragged = 0.84 + 0.16 * sin(a * 3.0 + iC.x * 40.0) + 0.09 * sin(a * 7.0 - iC.x * 23.0);
    float up = iB.z * pow(1.0 - k, 0.75) * ragged * lean * mix(1.0, mix(0.84, 0.94, iE.w) + mix(0.36, 0.22, iE.w) * lobe, rim);
    float outV = iB.y * (1.0 - 0.3 * k) * mix(1.0, 0.88 + 0.42 * lobe, rim) * lean;
    float r = iB.x * (0.62 + 0.38 * sqrt(k)) + outV * age + 0.35 * iB.y * age * age * rim;
    float y = up * age - ${(G / 2).toFixed(1)} * age * age;
    float th = iC.z * (0.32 + 0.95 * rim * (0.35 + 0.65 * lobe)) * smoothstep(0.0, 0.08, t) * (1.0 - 0.45 * smoothstep(0.2, 1.0, t / iD.w));
    r += side * th;
    y += (1.0 - abs(side)) * th * 0.7 * rim;
    return vec3(out2.x * r + iE.x * age * 0.35, y, out2.y * r + iE.y * age * 0.35);
  }
`;

const SHEET_NORMAL = /* glsl */ `
  float lqT = uTime - iA.w;
  bool lqLive = lqT >= 0.0 && lqT < iD.w;
  lqT = max(lqT, 0.004);
  float lqAng = position.x * ${TAU.toFixed(5)};
  float lqS0 = min(position.y, iE.z > 0.5 ? 0.997 : 1.0);
  vec3 lqP0 = lqSheet(lqAng, lqS0, lqT);
  vec3 lqDa = lqSheet(lqAng + 0.03, lqS0, lqT) - lqP0;
  float lqE = lqS0 > 0.5 ? -0.02 : 0.02;
  vec3 lqDs = (lqSheet(lqAng, lqS0 + lqE, lqT) - lqP0) * sign(lqE);
  vec3 objectNormal = cross(lqDs, lqDa);
  float lqNl = length(objectNormal);
  objectNormal = lqNl > 1e-9 ? objectNormal / lqNl : vec3(0.0, 1.0, 0.0);
  vec3 lqPos = iA.xyz + lqP0;
  if (!lqLive) lqPos = vec3(0.0, -900.0, 0.0);
  float lqV01 = iE.z > 0.5 ? position.y : 1.0 - (2.0 * position.y - 1.0) * (2.0 * position.y - 1.0);
  float lqDone = lqT / iD.w;
  vLqTint = iD.rgb;
  float lqWarm = iC.w * (1.0 - 0.34 * smoothstep(0.1, 1.0, lqDone)) * (1.0 - 0.24 * lqV01 * smoothstep(0.0, 0.4, lqDone));
  // The rim is a rope of clear liquid, the wall under it is thin and full of air
  float lqAir = iE.z > 0.5 ? 0.2 + 0.4 * fract(iC.x * 19.3) : mix(0.78, 0.46, smoothstep(0.7, 1.0, lqV01));
  vLqA = vec4(iC.w > 0.5 ? lqWarm : lqAir, iC.x * 60.0, 0.0, lqP0.y);
  if (iE.z < 0.5) vLqA.z = smoothstep(0.08 + 0.06 * iE.w, 0.8, lqDone) * (1.0 + 0.12 * smoothstep(0.75, 1.0, lqV01)) + 0.001;
  else {
    // It comes apart where it is thinnest, and what is left falls as separate lumps
    float lqThin = -lqKnots((1.0 - lqS0) * min(lqT, iB.w) / iB.w);
    vLqA.z = max(smoothstep(0.72, 1.0, lqDone), (0.35 + 0.65 * smoothstep(-0.2, 0.5, lqThin)) * smoothstep(0.1, 0.5, lqDone) * iC.z);
  }
  float lqReach = iB.x + iB.y * 0.6;
  vLqP = vec3(cos(lqAng) * (1.0 + lqReach * 1.7), lqV01 * iB.z * 0.42, sin(lqAng) * (1.0 + lqReach * 1.7));
  if (iE.z > 0.5) vLqP = vec3(cos(lqAng) * 0.7, (1.0 - lqS0) * min(lqT, iB.w) / iB.w * (2.0 + iB.z * 0.8), sin(lqAng) * 0.7);
`;

/** One PBR material body for clear and molten liquid */
function liquidMaterial(uTime: { value: number }, uLit: { value: number }, kind: 'drop' | 'sheet'): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.07,
    metalness: 0,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: true,
    side: kind === 'sheet' ? THREE.DoubleSide : THREE.FrontSide,
    envMapIntensity: 1.7,
  });
  m.customProgramCacheKey = () => `odd-watch-liquid-${kind}`;
  m.onBeforeCompile = (shader) => {
    injectSectorLight(shader);
    shader.uniforms.uTime = uTime;
    shader.uniforms.uLit = uLit;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${LIQUID_VERTEX_PARS}\n${kind === 'sheet' ? SHEET_PARS : ''}`)
      .replace('#include <beginnormal_vertex>', kind === 'sheet' ? SHEET_NORMAL : DROP_NORMAL)
      .replace('#include <begin_vertex>', 'vec3 transformed = lqPos;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uLit;
        varying vec3 vLqTint;
        varying vec4 vLqA;
        varying vec3 vLqP;
        ${NOISE}
        ${MOLTEN}
        float lqField(vec3 p, float seed) {
          return lqFbm(p.xy * 1.3 + p.z * 0.9 + seed) * 0.5 + lqFbm(p.zy * 1.3 - p.x * 0.7 + seed * 1.7) * 0.5;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `bool lqHot = vLqTint.r > 0.9 && vLqTint.b < 0.2;
        float lqN = lqField(vLqP * vec3(1.0, 0.75, 1.0), vLqA.y);
        float lqTear = vLqA.z > 0.0 ? smoothstep(vLqA.z * 0.98 - 0.13, vLqA.z * 0.98 + 0.03, lqN + 0.12) : 1.0;
        if (lqTear < 0.02) discard;
        float lqAir = vLqA.x * (0.55 + 0.9 * lqN);
        diffuseColor.rgb = lqHot ? vec3(0.035, 0.026, 0.024) : mix(vLqTint * 0.3, mix(vLqTint, vec3(1.0), 0.42), lqAir) * mix(1.0, 0.42, uLit);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = lqHot ? mix(0.75, 0.32, vLqA.x) : roughness + lqAir * 0.16;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec3 lqQ = vLqP * 2.6;
          float lqE = 0.12;
          float lqH = lqField(lqQ, vLqA.y);
          vec3 lqG = vec3(lqField(lqQ + vec3(lqE, 0.0, 0.0), vLqA.y), lqField(lqQ + vec3(0.0, lqE, 0.0), vLqA.y), lqField(lqQ + vec3(0.0, 0.0, lqE), vLqA.y)) - lqH;
          normal = normalize(normal - (viewMatrix * vec4(lqG, 0.0)).xyz * (lqHot ? 3.0 : 1.7));
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `float lqFace = abs(dot(normalize(normal), normalize(vViewPosition)));
        if (lqHot) {
          // Skin cools first in patches and along the outline; the melt shows through between
          float lqT2 = vLqA.x * (1.0 - 1.05 * smoothstep(0.42, 0.66, lqN) * (1.15 - vLqA.x) - 0.3 * smoothstep(0.3, 0.6, lqN)) - 0.2 * pow(1.0 - lqFace, 2.0) - 0.08 * vLqA.z;
          totalEmissiveRadiance = lqMolten(lqT2);
        }`
      )
      .replace(
        '#include <opaque_fragment>',
        `if (lqHot) {
          outgoingLight = totalDiffuse + totalSpecular * 0.3 + totalEmissiveRadiance;
          diffuseColor.a = lqTear;
        } else {
          // Coloured lamps must not dye it: it keeps the hue of the pool, which glows by itself
          vec3 lqBody = diffuseColor.rgb * dot(totalDiffuse, vec3(0.333)) / max(dot(diffuseColor.rgb, vec3(0.333)), 0.01);
          outgoingLight = mix(totalDiffuse, lqBody, 0.85) + mix(totalSpecular, vec3(dot(totalSpecular, vec3(0.333))), 0.6);
          float lqRim = pow(1.0 - lqFace, 2.4);
          vec3 lqShine = totalSpecular;
          float lqLum = dot(lqShine, vec3(0.3, 0.6, 0.1));
          diffuseColor.a = clamp(0.18 + lqRim * 0.5 + lqAir * mix(0.7, 0.5, uLit) + lqLum * 1.2, 0.0, 0.97) * lqTear;
          // Light caught inside: brightest where the liquid is seen edge on
          outgoingLight += mix(vLqTint, vec3(1.0), 0.22) * (0.08 + 0.18 * lqRim + 0.4 * lqAir * lqAir) * mix(vec3(1.0), slAmbient * 0.8 + 0.05, uLit);
          diffuseColor.a *= smoothstep(-0.02, 0.16, vLqA.w);
        }
        // Nobody wants a drop as large as a football on the lens
        float lqNear = smoothstep(0.9, 3.4, length(vViewPosition));
        if (lqNear < 0.02) discard;
        diffuseColor.a *= lqNear;
        #include <opaque_fragment>`
      );
  };
  return m;
}

/** Fog for premultiplied colour: haze only covers as much as the thing itself does */
const premultipliedFog = (): string => THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', 'fogColor * gl_FragColor.a, fogFactor');

/**
 * Waves, foam and glow on the liquid itself, and drops that dried on the deck.
 * iA centre and birth, iB half size, wave speed, life, kind (0 clear, 1 molten, 2 splat on the deck),
 * iC seed, strength, wave length, heat, iD foam or tint, iE deep colour and crown radius
 */
function surfaceMaterial(uTime: { value: number }, uLit: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...LAMPS, uTime, uLit },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 iA, iB, iC, iD, iE;
      varying vec2 vQ;
      varying vec3 vW;
      flat varying vec4 vB, vC, vD, vE;
      varying float vT;
      varying vec3 vLamp;
      ${LAMPLIGHT}
      #include <fog_pars_vertex>
      void main() {
        float t = uTime - iA.w;
        vT = t;
        vB = iB; vC = iC; vD = iD; vE = iE;
        vec3 p = iA.xyz + vec3(position.x, 0.0, -position.y) * 2.0 * iB.x;
        vQ = vec2(position.x, -position.y) * 2.0 * iB.x;
        if (t < 0.0 || t > iB.z) p = vec3(0.0, -900.0, 0.0);
        vW = p;
        vLamp = lqLamps(p + vec3(0.0, 0.6, 0.0));
        vec4 mvPosition = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      varying vec3 vW;
      flat varying vec4 vB, vC, vD, vE;
      varying float vT;
      varying vec3 vLamp;
      ${NOISE}
      ${MOLTEN}
      #include <fog_pars_fragment>
      // Rings running out from the middle: short ones ahead, the swell behind
      float wave(vec2 q) {
        float r = length(q);
        float bend = (lqNoise(q * 0.8 + vC.x * 30.0) - 0.5) * 1.1 * vC.z;
        float front = vB.y * vT;
        float d = r + bend - front;
        float w = vC.z * (1.3 + vT * 1.1);
        float env = exp(-d * d / (w * w)) + 0.35 * exp(-pow((d + w * 1.7) / (w * 1.15), 2.0));
        env *= 0.55 + 0.9 * lqNoise(q * 0.7 - vC.x * 12.0);
        float age = 1.0 - smoothstep(0.1, 0.9, vT / vB.z);
        age *= age;
        return sin(d * 6.2832 / (vC.z * (1.0 + vT * 0.35))) * env * age / sqrt(1.0 + r * 1.6);
      }
      void main() {
        float r = length(vQ);
        float done = vT / vB.z;
        float inside = 1.0 - smoothstep(vB.x * 0.78, vB.x, r);
        vec3 V = normalize(cameraPosition - vW);
        vec3 col = vec3(0.0);
        float a = 0.0;
        if (vB.w > 1.5) {
          // Dried or cooling on the deck
          float ang = atan(vQ.y, vQ.x);
          float edge = 0.8 + 0.1 * sin(ang * 2.0 + vC.x * 50.0) + 0.07 * sin(ang * 5.0 - vC.x * 80.0);
          float k = r / vB.x / edge;
          float cover = 1.0 - smoothstep(0.6, 1.0, k);
          float fade = 1.0 - smoothstep(0.6, 1.0, done);
          if (vC.w > 0.5) {
            float n = lqFbm(vQ * 9.0 + vC.x * 40.0);
            vec3 glow = lqMolten((1.0 - k * 0.5) * (0.6 + 0.6 * n) * exp(-vT * 0.8) * 1.1);
            a = cover * fade * 0.92;
            col = (vec3(0.012) + glow) * a;
            col += vec3(0.7, 0.1, 0.01) * exp(-k * k * 2.2) * exp(-vT * 1.4) * 0.35 * inside;
          } else {
            vec3 N = normalize(vec3(vQ.x, vB.x * (1.6 - k), vQ.y));
            float s = pow(max(dot(N, normalize(V + vec3(0.3, 0.9, 0.2))), 0.0), 60.0);
            a = cover * fade * 0.42;
            col = vD.rgb * 0.05 * a + vec3(0.32) * s * cover * fade;
            a = clamp(a + s * cover * fade * 0.25, 0.0, 1.0);
          }
        } else {
          float e = 0.05 * vC.z + 0.01;
          float h = wave(vQ);
          vec2 g = vec2(wave(vQ + vec2(e, 0.0)) - h, wave(vQ + vec2(0.0, e)) - h) / e;
          vec3 N = normalize(vec3(-g.x * 0.2 * vC.y, 1.0, -g.y * 0.2 * vC.y));
          float lift = h * vC.y;
          float crown = vE.w;
          if (vB.w < 0.5) {
            // Each wave has a lit side and a shaded side; the steepest bits glint
            vec3 hue = max((vD.rgb - ${FOAM_WHITE}) / ${(1 - FOAM_WHITE).toFixed(2)}, 0.0);
            float lit = (g.x * 0.34 + g.y * 0.24) * vC.z * vC.y * 0.3 + lift * 0.3;
            float up = smoothstep(0.0, 0.75, lit) * inside;
            float down = smoothstep(0.0, 0.75, -lit) * inside;
            vec3 R = reflect(-V, N);
            float spec = pow(max(dot(R, normalize(vec3(0.35, 0.8, 0.3))), 0.0), 90.0) + 0.7 * pow(max(dot(R, normalize(vec3(-0.6, 0.55, -0.4))), 0.0), 60.0);
            spec *= smoothstep(0.02, 0.25, abs(lift)) * inside;
            a = up * 0.38 + down * 0.5;
            col = (hue * 0.75 + 0.35) * up * 0.38 + vE.rgb * 0.8 * down * 0.5 + (hue * 0.4 + 0.6) * spec * 0.6;
            // Hollow where the body went in
            float hole = exp(-r * r / (crown * crown * 0.4)) * smoothstep(0.0, 0.08, vT) * (1.0 - smoothstep(0.25, 0.6, vT)) * step(0.4, crown);
            col = mix(col, vE.rgb * 0.35 * hole, hole * 0.8);
            a = max(a, hole * 0.85);
            // Foam: a churned patch and a ring that rides out behind the crown, both breaking into cells
            float ringR = crown * (0.42 + 1.08 * (1.0 - exp(-vT * 2.9)));
            float bandW = crown * (0.17 + 0.16 * min(vT, 1.5));
            float warp = (lqFbm(vQ * 1.5 + vC.x * 60.0) - 0.5) * crown * 0.7;
            float dr = (r + warp - ringR) / bandW;
            float ring = exp(-dr * dr);
            float patch_ = (1.0 - smoothstep(crown * 0.35, crown * 0.95, r + warp)) * smoothstep(0.18, 0.5, vT) * 0.85;
            float amount = max(ring, patch_) * smoothstep(0.02, 0.16, vT) * (1.0 - smoothstep(0.14, 0.95, done));
            vec2 fp = vQ * 3.1 + vC.x * 90.0 + vec2(lqNoise(vQ * 1.3 + vT * 0.25), lqNoise(vQ * 1.3 - vT * 0.22 + 9.0)) * 1.5;
            float cells = 1.0 - abs(2.0 * lqNoise(fp) - 1.0);
            cells = max(cells * 0.92, (1.0 - abs(2.0 * lqNoise(fp * 2.3 + 4.0) - 1.0)) * 0.86);
            float foam = smoothstep(1.0 - amount * 0.78, 1.3 - amount * 0.55, cells + 0.12 * amount) * step(0.25, crown);
            foam *= smoothstep(0.0, 0.15, amount);
            vec3 foamCol = vD.rgb * (0.52 + 0.66 * cells + 0.2 * N.x);
            foam *= 0.55 + 0.45 * smoothstep(0.3, 0.9, cells);
            col = col * (1.0 - foam * 0.74) + foamCol * foam * 0.74;
            a = max(a, 0.0) * (1.0 - foam * 0.74) + foam * 0.74;
          } else {
            // Molten: the crust breaks, fresh melt wells up, thick waves roll off, then it skins over again
            float n = lqFbm(vQ * 1.5 + vC.x * 50.0 + vec2(0.0, vT * 0.12));
            float n2 = lqFbm(vQ * 3.4 - vC.x * 20.0 - vec2(vT * 0.1, 0.0));
            float d = r / (crown * (1.05 + 0.5 * (1.0 - exp(-vT * 1.6)))) + (n - 0.5) * 0.85;
            float open = 1.0 - smoothstep(0.55, 1.05, d);
            float heat = exp(-vT * 0.62);
            float crust = smoothstep(0.42, 0.62, n2 + 0.42 * smoothstep(0.1, 0.75, done) - 0.24 * heat);
            float temp = mix(1.05, 0.3, crust) * (0.55 + 0.45 * heat);
            vec3 melt = lqMolten(temp);
            float fade = 1.0 - smoothstep(0.55, 1.0, done);
            a = open * fade * smoothstep(0.0, 0.1, vT) * 0.95;
            col = melt * a;
            float lit = 0.5 + 0.5 * clamp(lift * 1.6 + g.x * 0.12, -1.0, 1.0);
            vec3 swell = lqMolten(0.36 + 0.5 * lit + 0.2 * (n2 - 0.5));
            float ra = smoothstep(0.02, 0.4, abs(lift)) * inside * 0.62 * (1.0 - a * 0.5);
            col = col * (1.0 - ra) + swell * ra;
            a = a * (1.0 - ra) + ra;
            col += vec3(1.0, 0.24, 0.03) * exp(-r * r / (crown * crown * 1.8)) * heat * 0.3 * inside;
          }
        }
        if (vC.w < 0.5) col *= vLamp;
        if (a < 0.003 && dot(col, vec3(1.0)) < 0.003) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        ${premultipliedFog()}
      }
    `,
  });
}

/**
 * Soft billboards. iA origin and birth, iB velocity and life, iC first and last size, seed,
 * kind (0 mist or smoke, 1 fine spray or spark, 2 tongue of flame),
 * iD colour and opacity, iE surface height, drag, fall (negative rises), heat
 */
function airMaterial(uTime: { value: number }, uLit: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...LAMPS, uTime, uLit },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 iA, iB, iC, iD, iE;
      varying vec2 vQ;
      flat varying vec4 vC, vD;
      varying vec4 vS; // progress, height over the surface, age, heat
      varying float vNear;
      varying vec3 vLamp;
      ${LAMPLIGHT}
      #include <fog_pars_vertex>
      void main() {
        float t = uTime - iA.w;
        float k = clamp(t / iB.w, 0.0, 1.0);
        vC = iC; vD = iD;
        vQ = position.xy * 2.0;
        float drag = max(iE.y, 0.001);
        float ease = (1.0 - exp(-drag * t)) / drag;
        vec3 c = iA.xyz + iB.xyz * ease;
        c.y -= 0.5 * iE.z * t * t;
        vec3 vel = iB.xyz * exp(-drag * t) - vec3(0.0, iE.z * t, 0.0);
        float size = mix(iC.x, iC.y, iC.w > 0.5 && iC.w < 1.5 ? k : 1.0 - pow(1.0 - k, 2.2));
        vec3 toCam = normalize(cameraPosition - c);
        vec3 right, up;
        if (iC.w < 0.5) {
          vec3 r0 = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
          vec3 u0 = cross(toCam, r0);
          float spin = iC.z * 20.0 + t * (fract(iC.z * 7.0) - 0.5) * 1.1;
          right = (r0 * cos(spin) + u0 * sin(spin)) * size;
          up = (u0 * cos(spin) - r0 * sin(spin)) * size;
        } else if (iC.w < 1.5) {
          float sp = length(vel);
          vec3 f = sp > 0.01 ? vel / sp : vec3(0.0, 1.0, 0.0);
          vec3 s = cross(f, toCam);
          float sl = length(s);
          s = sl > 0.05 ? s / sl : normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
          float len = size * (1.0 + sp * 0.32 * smoothstep(0.02, 0.3, sl));
          right = s * size;
          up = f * len;
        } else {
          // Stands upright and turns to the camera; the quad reaches well past the flame itself
          right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam)) * size * (fract(iC.z * 13.0) > 0.5 ? 0.86 : -0.86);
          up = normalize(vec3(vel.x * 0.12, 1.0, vel.z * 0.12)) * size;
          c += up * 0.52;
        }
        vec3 p = c + right * vQ.x + up * vQ.y;
        vS = vec4(k, p.y - iE.x, t, iE.w);
        if (t < 0.0 || t > iB.w) p = vec3(0.0, -900.0, 0.0);
        vLamp = iE.w > 0.0 ? vec3(1.0) : lqLamps(c);
        vNear = smoothstep(0.5, 2.2, distance(cameraPosition, c) - size * 0.4);
        vec4 mvPosition = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      flat varying vec4 vC, vD;
      varying vec4 vS;
      varying float vNear;
      varying vec3 vLamp;
      ${NOISE}
      ${MOLTEN}
      #include <fog_pars_fragment>
      void main() {
        vec3 col;
        float a;
        float k = vS.x;
        if (vC.w < 0.5) {
          float r = length(vQ);
          float n = lqFbm(vQ * 1.7 + vC.z * 70.0 + vec2(0.0, vS.z * 0.22));
          float body = (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.18 + 0.5 * k, 0.95, n + 0.75 * (1.0 - r));
          a = body * vD.a * smoothstep(0.0, 0.08, k) * pow(1.0 - k, 1.4) * smoothstep(0.0, 0.7, vS.y);
          float shade = 0.72 + 0.5 * n;
          col = vD.rgb * shade;
          // Lit from below by the melt
          col += vec3(1.3, 0.3, 0.04) * vS.w * exp(-vS.y * 0.85) * (0.35 + 0.65 * n) * (1.0 - k);
          col *= a;
        } else if (vC.w < 1.5) {
          float d = exp(-vQ.x * vQ.x * 5.0) * pow(max(1.0 - vQ.y * vQ.y, 0.0), 1.5);
          d *= 1.0 - smoothstep(0.8, 1.0, abs(vQ.x));
          float fade = 1.0 - smoothstep(0.55, 1.0, k);
          if (vS.w > 0.5) {
            col = lqMolten(1.1 - 0.75 * k) * 1.9 * d * fade * vD.a;
            a = 0.25 * d * fade;
          } else {
            a = d * fade * vD.a;
            col = vD.rgb * a;
          }
        } else {
          float y = vQ.y * 0.5 + 0.5;
          float t = vS.z;
          float seed = vC.z * 90.0;
          // Rolling noise eats into a pear shape, more the higher it gets, so tongues tear off the top
          vec2 q = vec2(vQ.x * 0.62, y - 0.24);
          q.x += (lqNoise(vec2(seed, y * 1.7 - t * 2.1)) - 0.5) * 0.42 * y;
          float n = lqFbm(vec2(q.x * 2.5 + seed, q.y * 2.0 - t * 2.7)) * 0.95 + (lqNoise(vec2(q.x * 9.0 - seed, q.y * 6.0 - t * 5.5)) - 0.5) * 0.26;
          float shape = length(q * vec2(1.6 + max(q.y, 0.0) * 1.7, 0.78)) - n * max(0.0, q.y + 0.24) * 0.85;
          float c = 1.0 - 13.0 * pow(max(shape, 0.0), 1.25);
          c -= smoothstep(0.35, 1.0, k) * (0.55 + 1.3 * n) + (1.0 - smoothstep(0.0, 0.16, k)) * 1.2;
          float hem = (1.0 - smoothstep(0.7, 1.0, abs(vQ.x))) * smoothstep(0.0, 0.07, y) * (1.0 - smoothstep(0.78, 1.0, y));
          float body = smoothstep(0.0, 0.42, c) * hem;
          float heat = clamp(c * (0.35 + 1.15 * n) * (1.35 - y), 0.0, 1.0);
          col = vec3(0.35 + 2.0 * heat, 0.012 + 1.25 * heat * heat * heat, 0.3 * pow(heat, 6.0));
          float o = vD.a * smoothstep(-0.02, 0.22, vS.y);
          a = body * (0.55 + 0.35 * heat) * o;
          col *= body * o;
        }
        a *= vNear;
        col *= vNear * vLamp;
        if (a < 0.003 && dot(col, vec3(1.0)) < 0.004) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        ${premultipliedFog()}
      }
    `,
  });
}

// --------------------------------------------------------------------- pools

type V4 = readonly [number, number, number, number];

/** A ring of instances that the shader runs on its own once they are written */
class SplashPool {
  public readonly mesh: THREE.Mesh;
  private readonly attrs: THREE.InstancedBufferAttribute[] = [];
  private readonly until: Float32Array;
  private readonly geo: THREE.InstancedBufferGeometry;
  private head = 0;
  private used = 0;

  constructor(shape: THREE.BufferGeometry, mat: THREE.Material, private readonly cap: number, order: number) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = shape.index;
    geo.setAttribute('position', shape.getAttribute('position'));
    for (const name of ['iA', 'iB', 'iC', 'iD', 'iE']) {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      at.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, at);
      this.attrs.push(at);
    }
    geo.instanceCount = 0;
    this.geo = geo;
    this.until = new Float32Array(cap);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = order;
  }

  public put(until: number, ...rows: [V4, V4, V4, V4, V4]): void {
    const i = this.head;
    this.head = (i + 1) % this.cap;
    this.until[i] = until;
    for (let k = 0; k < 5; k++) {
      this.attrs[k].set(rows[k], i * 4);
      this.attrs[k].addUpdateRange(i * 4, 4);
      this.attrs[k].needsUpdate = true;
    }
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

interface FireLight {
  light: THREE.PointLight;
  age: number;
  life: number;
  peak: number;
  seed: number;
}

interface Landing {
  x: number;
  z: number;
  y: number;
  /** Seconds after it left */
  t: number;
  on: 'liquid' | 'deck' | 'wall';
  radius: number;
}

export class LiquidSplash {
  public readonly group = new THREE.Group();
  private readonly uTime = { value: 0 };
  /** 1 on a lake, which the lamps have to light */
  private readonly uLit = { value: 0 };
  private readonly drops: SplashPool;
  private readonly sheets: SplashPool;
  /** The same for small ones, with far fewer corners */
  private readonly spouts: SplashPool;
  /** Thin jets: few corners round, many along */
  private readonly strands: SplashPool;
  private readonly surface: SplashPool;
  private readonly haze: SplashPool;
  private readonly fire: SplashPool;
  private readonly lights: FireLight[] = [];
  /** Draws a few empty frames after start-up, so the driver has every pipeline before the first splash */
  private warm = 4;
  private readonly v = new THREE.Vector3();
  private readonly box = new THREE.Box3();
  private readonly glow = new THREE.Color(0xff6a1c);

  /** Create it before the light pool captures the scene: its lights have to be among them */
  constructor(private readonly host: LiquidSplashHost) {
    this.group.name = 'LiquidSplashes';
    const quad = new THREE.PlaneGeometry(1, 1);
    const ball = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('uv').deleteAttribute('normal'));
    // Angle runs along x, up the sheet along y
    const sheet = new THREE.PlaneGeometry(1, 1, 112, 26).translate(0.5, 0.5, 0);
    const air = airMaterial(this.uTime, this.uLit);
    this.surface = new SplashPool(quad, surfaceMaterial(this.uTime, this.uLit), 192, 11);
    const body = liquidMaterial(this.uTime, this.uLit, 'sheet');
    this.sheets = new SplashPool(sheet, body, 48, 12);
    this.spouts = new SplashPool(new THREE.PlaneGeometry(1, 1, 30, 12).translate(0.5, 0.5, 0), body, 96, 12);
    this.strands = new SplashPool(new THREE.PlaneGeometry(1, 1, 10, 48).translate(0.5, 0.5, 0), body, 160, 12);
    this.drops = new SplashPool(ball, liquidMaterial(this.uTime, this.uLit, 'drop'), 640, 13);
    this.haze = new SplashPool(quad, air, 224, 14);
    this.fire = new SplashPool(quad, air, 1100, 15);
    for (const p of this.pools) this.group.add(p.mesh);
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xff6a1c, 0, 15, 1.5);
      light.position.set(0, -100, 0);
      light.visible = false;
      this.group.add(light);
      this.lights.push({ light, age: 1, life: 0, peak: 0, seed: i * 7.3 });
    }
    this.primePipelines();
  }

  private get pools(): SplashPool[] {
    return [this.surface, this.sheets, this.spouts, this.strands, this.drops, this.haze, this.fire];
  }

  /** The lake, if that is what `fill` is here */
  private lakeOf(fill: LiquidFill): Lake | null {
    return fill === 'water' ? this.host.lake() : null;
  }

  private lookOf(fill: LiquidFill): LiquidLook {
    return this.lakeOf(fill) ? LAKE_LOOK : LOOK[fill];
  }

  /** One instance that is never on screen, in every pool */
  private primePipelines(): void {
    const off: V4 = [0, -900, 0, -9];
    const none: V4 = [0.1, 0.1, 0.1, 0.1];
    for (const p of this.pools) p.put(1e6, off, none, none, none, none);
  }

  // ------------------------------------------------------------------ bodies

  /** The liquid under a point, if it is a pit of liquid */
  public fillAt(x: number, z: number): LiquidFill | null {
    const t = this.host.terrain();
    const i = t.layerIndexAt(x, z);
    const layer = i < 0 ? null : t.layers[i];
    if (!layer || layer.kind !== 'pit') return null;
    const fill = layer.fill ?? 'abyss';
    return fill === 'abyss' ? null : fill;
  }

  /** A dead alien meets the surface at `speed`: from here on it belongs to the liquid */
  public swallow(a: AlienEntity, fill: LiquidFill, speed: number): void {
    const surfaceY = this.host.terrain().heightAt(a.pos.x, a.pos.z);
    const size = BULK[a.species] * (a.radius / ALIEN_SPECIES[a.species].radius) * (0.62 + 0.4 * THREE.MathUtils.clamp(speed / 14, 0.25, 1.35));
    a.sinking = {
      fill,
      t: 0,
      surfaceY,
      y: 0,
      vy: -THREE.MathUtils.clamp(speed * 0.55, 2.5, 9),
      depth: a.corpseHeight * 1.45,
      shiftX: 0,
      shiftZ: 0,
      size,
      from: a.rig.root.position.clone().sub(this.v.set(a.pos.x, surfaceY, a.pos.z)),
      emit: 0,
      bubble: 0.5,
    };
    a.launch = null;
    // Out of the salvage drones' reach, off every pile and no longer in anybody's way
    a.corpseDeposited = true;
    a.corpseY = surfaceY;
    a.corpseRestY = surfaceY;
    this.splash(fill, a.pos.x, surfaceY, a.pos.z, size, a.vel.x, a.vel.z);
  }

  /** Carries a swallowed body down; true once it is out of sight for good */
  public sink(a: AlienEntity, dt: number, elapsed: number): boolean {
    const s = a.sinking;
    if (!s) return true;
    s.t += dt;
    const hot = s.fill === 'lava';
    const root = a.rig.root;

    a.vel.multiplyScalar(Math.exp(-dt * (hot ? 9 : 4.5)));
    const nx = a.pos.x + a.vel.x * dt;
    const nz = a.pos.z + a.vel.z * dt;
    if (this.fillAt(nx, nz) === s.fill) {
      a.pos.x = nx;
      a.pos.z = nz;
    } else a.vel.set(0, 0, 0);

    // Rock is heavier than flesh: the body lies on the melt and is eaten from below. Water lets it plunge,
    // come up once and go down.
    const hold = hot ? 1.1 : 0.75;
    const down = hot ? 1.9 : 1.3;
    const lie = -s.depth * (hot ? 0.36 : 0.6);
    const gone = THREE.MathUtils.smoothstep(s.t, hold, hold + down);
    const rest = THREE.MathUtils.lerp(lie, -s.depth * 1.25 - 0.35, gone * gone * 0.55 + gone * 0.45);
    const k = hot ? 60 : 34;
    s.vy += ((rest - s.y) * k - s.vy * (hot ? 13 : 7)) * dt;
    s.y += s.vy * dt;

    updateAlienRigAnimation(a.rig, elapsed, 'die', 0, false, dt);
    const settle = Math.exp(-s.t * 9);
    const roll = hot ? 0.05 : 0.14;
    root.position.set(a.pos.x + s.from.x * settle, s.surfaceY + s.y + s.from.y * settle, a.pos.z + s.from.z * settle);
    root.rotation.x += (Math.sin(s.t * 2.1 + a.id) * roll - root.rotation.x) * Math.min(1, dt * 8);
    root.rotation.z += (Math.cos(s.t * 1.7 + a.id) * roll - root.rotation.z) * Math.min(1, dt * 8);

    // The limp body rolls away from its own root; the liquid keeps it where it went in
    root.updateWorldMatrix(true, false);
    this.box.setFromObject(root);
    this.box.getCenter(this.v);
    const pull = Math.min(1, dt * 7);
    s.shiftX += (this.v.x - root.position.x - s.shiftX) * pull;
    s.shiftZ += (this.v.z - root.position.z - s.shiftZ) * pull;
    s.depth += (Math.max(0.5, this.box.max.y - root.position.y) - s.depth) * pull;
    const bx = a.pos.x;
    const bz = a.pos.z;
    root.position.x -= s.shiftX;
    root.position.z -= s.shiftZ;

    const under = -s.y / s.depth;
    if (hot) {
      this.char(a, s.t);
      s.emit -= dt;
      while (s.emit <= 0) {
        s.emit += 0.085 / Math.max(0.6, s.size);
        if (s.t > hold + down * 0.8) continue;
        const ang = rand(0, TAU);
        const r = Math.sqrt(Math.random()) * s.size * 0.8;
        const big = rand(0.8, 1.45) * s.size * (1 - 0.45 * gone);
        this.flame(0, bx + Math.cos(ang) * r, s.surfaceY + rand(-0.05, 0.3) * s.size * (1 - under), bz + Math.sin(ang) * r, s.surfaceY, big, rand(0.4, 0.75), 0.85);
        if (Math.random() < 0.16) this.smoke(0, bx + Math.cos(ang) * r, s.surfaceY + 0.8 * s.size, bz + Math.sin(ang) * r, s.surfaceY, s.size, 0.3);
        if (Math.random() < 0.3) this.ember(0, bx, s.surfaceY + 0.3, bz, s.surfaceY, rand(1.2, 3.6), s.size);
      }
    } else if (s.t > s.bubble && s.t < hold + down) {
      // Air leaving the body
      s.bubble = s.t + rand(0.12, 0.26);
      const ang = rand(0, TAU);
      const r = rand(0.1, 0.7) * s.size;
      this.ripple(0, bx + Math.cos(ang) * r, s.surfaceY, bz + Math.sin(ang) * r, s.fill, rand(0.35, 0.6), 0.5);
    }
    return s.t > hold + down + 0.1;
  }

  /** Skin blackens and splits, with the heat showing through the splits first */
  private char(a: AlienEntity, t: number): void {
    const burnt = THREE.MathUtils.smoothstep(t, 0.05, 1.3);
    const ember = Math.min(1, t * 5) * (1 - 0.92 * burnt) * (0.85 + 0.15 * Math.sin(t * 23 + a.id));
    for (const m of a.rig.statusMats) {
      m.mat.color.lerp(CHAR, Math.min(1, burnt * 0.2));
      m.mat.emissive.copy(this.glow);
      m.mat.emissiveIntensity = ember * 0.42;
    }
    for (const m of a.rig.emissiveMats) m.mat.emissiveIntensity = m.baseIntensity * (1 - burnt) * 0.3;
  }

  // ------------------------------------------------------------------ splash

  /** The whole event for something of `size` (1 is a stalker) that went in at x, z drifting by vx, vz */
  public splash(fill: LiquidFill, x: number, y: number, z: number, size: number, vx = 0, vz = 0): void {
    const look = this.lookOf(fill);
    const lake = this.lakeOf(fill);
    const now = this.uTime.value;
    const hot = look.heat > 0.5;
    const th = look.thick;
    const S = hot ? size * 1.18 : size;
    const root = Math.sqrt(S);
    const seed = Math.random();
    const drift = Math.min(1, 3 / Math.max(3, Math.hypot(vx, vz)));
    // Nothing goes in perfectly level: every crown stands higher on one side
    const lx = vx * drift * 0.5 + rand(-0.8, 0.8) * root;
    const lz = vz * drift * 0.5 + rand(-0.8, 0.8) * root;

    // --- crown
    const r0 = 0.42 * S + 0.12;
    // A bank close by leaves the crown no room to lean out
    const room = THREE.MathUtils.clamp((0.5 - this.host.terrain().edgeDistance(x, z)) / (r0 + 0.9 * root), 0.35, 1);
    const vr = (2.0 - 0.75 * th) * root * room;
    const vy = Math.sqrt(2 * G * (1.75 - 0.5 * th) * S * rand(0.8, 1.2));
    const pour = (0.2 + 0.07 * th) * root;
    const lobes = Math.round((15 - 5 * th) * (0.85 + 0.2 * S) * rand(0.75, 1.2));
    const life = (2.05 * vy) / G + pour * 0.5;
    const sheet = (0.055 + 0.085 * th) * root;
    this.sheets.put(now + life, [x, y, z, now], [r0, vr, vy, pour], [seed, lobes, sheet, look.heat], [look.tint.r, look.tint.g, look.tint.b, life], [lx, lz, 0, th]);
    if (hot) {
      // A second, lower wall inside the first: lava comes up in slabs
      this.sheets.put(
        now + 0.08 + life * 0.8,
        [x, y, z, now + 0.07],
        [r0 * 0.6, vr * 0.62, vy * 0.76, pour],
        [Math.random(), Math.max(5, lobes - 4), sheet * 1.25, 1],
        [look.tint.r, look.tint.g, look.tint.b, life * 0.8],
        [lx, lz, 0, th]
      );
    }

    // --- drops off the rim
    const lobeAt = (a: number): number => {
      const big = 0.62 + 0.38 * Math.sin(a * 2 + seed * 17) * Math.sin(a * 3 - seed * 29);
      return Math.pow(0.5 + 0.5 * Math.cos(a * lobes + seed * TAU), 1.25 - 0.45 * th) * big;
    };
    const beads = Math.round((hot ? 34 : 78) * (0.55 + 0.45 * S));
    const landings: Landing[] = [];
    for (let i = 0; i < beads; i++) {
      const a = (TAU * (i % lobes) - seed * TAU) / lobes + rand(-0.09, 0.09);
      const lobe = lobeAt(a);
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const off = rand(0.04, 0.34) * root;
      const lean = 1 + (cx * lx + cz * lz) * 0.085;
      const ragged = 0.84 + 0.16 * Math.sin(a * 3 + seed * 40) + 0.09 * Math.sin(a * 7 - seed * 23);
      const up = vy * ragged * lean * (0.84 + 0.1 * th + (0.36 - 0.14 * th) * lobe);
      const out = vr * (0.88 + 0.42 * lobe) * lean;
      const r = r0 * 0.62 + out * off + 0.35 * vr * off * off;
      const fling = rand(0.98, 1.2);
      const small = Math.random();
      const rad = (hot ? 0.055 + 0.13 * small * small : 0.028 + 0.07 * small * small) * (0.55 + 0.45 * S);
      this.drop(
        off,
        x + cx * r + lx * off * 0.35,
        y + up * off - (G / 2) * off * off,
        z + cz * r + lz * off * 0.35,
        cx * (out + 0.7 * vr * off) * fling + lx * 0.35 + rand(-0.35, 0.35),
        (up - G * off) * rand(0.98, 1.14),
        cz * (out + 0.7 * vr * off) * fling + lz * 0.35 + rand(-0.35, 0.35),
        rad,
        look,
        y,
        landings
      );
    }
    // --- the first slap: fast and flat, before the crown stands
    const slap = Math.round((hot ? 12 : 22) * (0.6 + 0.4 * S));
    for (let i = 0; i < slap; i++) {
      const a = rand(0, TAU);
      const sp = rand(2.6, 5.2) * root * (1 - 0.3 * th);
      const rad = rand(0.02, hot ? 0.075 : 0.045) * (0.6 + 0.4 * S);
      this.drop(rand(0, 0.05), x + Math.cos(a) * r0 * 0.8, y + 0.06, z + Math.sin(a) * r0 * 0.8, Math.cos(a) * sp + lx, rand(2.4, 6.4) * root, Math.sin(a) * sp + lz, rad, look, y, landings);
    }

    // --- the jet, once the hole has closed
    const wait = (0.36 + 0.1 * th) * root * rand(0.85, 1.25);
    const jetUp = Math.sqrt(2 * G * (2.15 - 1.0 * th) * S * rand(0.6, 1.25));
    const jetR = ((0.125 + 0.1 * th) * S + 0.02) * rand(0.85, 1.2);
    const jx = x + lx * 0.12;
    const jz = z + lz * 0.12;
    const tilt = rand(0, 0.13) * jetUp;
    const way = rand(0, TAU);
    this.jet(this.sheets, wait, jx, y, jz, jetR, jetUp, 0.3 * root, lx * 0.15 + Math.cos(way) * tilt, lz * 0.15 + Math.sin(way) * tilt, hot ? 0.3 : rand(0.3, 0.75), hot ? 3 : 5, look, y, landings);
    // Thinner ones beside it, some before it and some after
    const aside = hot ? 1 : Math.floor(rand(0, 4));
    for (let i = 0; i < aside; i++) {
      const a = way + Math.PI + rand(-1.9, 1.9);
      const up = jetUp * rand(0.4, 0.85);
      const out = up * rand(0.12, 0.45);
      const off = jetR * rand(0.8, 2.2);
      this.jet(this.strands, Math.max(0, wait + rand(-0.14, 0.16) * root), jx + Math.cos(a) * off, y, jz + Math.sin(a) * off, jetR * rand(0.3, 0.62), up, 0.2 * root, Math.cos(a) * out, Math.sin(a) * out, hot ? 0.3 : rand(0.45, 1), hot ? 1 : 2, look, y, landings);
    }

    // --- the surface
    const crownR = r0 + vr * 0.42;
    const reach = crownR * (hot ? 2.7 : 3.9);
    const lasts = hot ? 5.2 : 4.4;
    if (lake?.stir(x, z, r0 * 1.3, 0.36 * root, 0.9)) {
      // The hole closes, runs together in the middle and stands up, and at last the jet comes down on it
      lake.stir(x, z, r0 * 0.9, -0.34 * root, 0.4, wait * 0.8);
      lake.stir(x, z, r0 * 0.9, 0.2 * root, 0.4, wait + (jetUp * 1.8) / G);
      const lumps = Math.round(9 + 4 * S);
      for (let i = 0; i < lumps; i++) {
        const a = rand(0, TAU);
        const r = crownR * rand(0.35, 1.3);
        lake.stir(x + Math.cos(a) * r + lx * 0.2, z + Math.sin(a) * r + lz * 0.2, rand(0.22, 0.5) * root, 0.03, rand(0.3, 0.7), rand(0.05, 0.6));
      }
    } else {
      this.put(this.surface, lasts, [x, y + 0.035, z, now], [reach, hot ? 0.95 : 2.15, lasts, hot ? 1 : 0], [seed, hot ? 1.15 : 1.25, (hot ? 1.9 : 0.85) * root, look.heat], fill, crownR);
    }

    // --- where the drops come down
    landings.sort((p, q) => q.radius - p.radius);
    let minis = hot ? 5 : 7;
    let rings = hot ? 9 : 16;
    for (const l of landings) {
      if (l.on === 'liquid') {
        const big = l.radius;
        if (rings-- > 0) this.ripple(l.t, l.x, y, l.z, fill, 0.3 + big * 5, hot ? 0.45 : 0.8);
        if (minis-- > 0 && big > 0.035) {
          const up = Math.sqrt(2 * G * (hot ? 0.06 + big * 1.5 : 0.12 + big * 2.6));
          const lf = (1.95 * up) / G + 0.05;
          this.spouts.put(
            now + l.t + lf,
            [l.x, y, l.z, now + l.t],
            // Treacle answers with a round blob, water with a little crown
            [big * (hot ? 0.95 : 1.1), hot ? 0 : 0.75, up, hot ? 0.16 : 0.06],
            [Math.random(), hot ? 1 : 4 + Math.floor(rand(0, 5)), hot ? 0.15 : 0.018 + 0.025 * th, look.heat],
            [look.tint.r, look.tint.g, look.tint.b, lf],
            [0, 0, hot ? 1 : 0, th]
          );
          if (hot) this.flame(l.t, l.x, y - 0.05, l.z, y, 0.32 + big * 3, rand(0.35, 0.6), 0.8);
        }
      }
    }

    if (hot) this.burn(x, y, z, S, root, r0, lx, lz);
    else this.spray(x, y, z, S, root, r0, look, lx, lz);
    if (hot) this.host.sound.playLavaPlunge({ x, z }, S);
    else this.host.sound.playWaterSplash({ x, z }, S);
  }

  /**
   * A shot goes in. `force` 1 is a pistol bullet, `dir` is the way it flew: a flat one throws the water ahead of it.
   * `hot` boils what it touches. `detail` 0 to 1 leaves out what nobody can see from far away.
   *
   * No two may look alike: one tall strand or a ragged fan of thin ones, at once or a moment later when the hole
   * closes, each with a lean, a bend and knots of its own, over a crown that is flat, high or all on one side.
   */
  public shot(fill: LiquidFill, x: number, y: number, z: number, force: number, dir: THREE.Vector3 | null, hot = false, detail = 1): void {
    const look = this.lookOf(fill);
    const lava = look.heat > 0.5;
    const th = look.thick;
    const now = this.uTime.value;
    const s = Math.sqrt(force);
    const flat = dir ? 1.7 * (1 - Math.abs(dir.y) * 0.7) : 0;
    const lx = (dir?.x ?? 0) * flat;
    const lz = (dir?.z ?? 0) * flat;
    const up = Math.sqrt(2 * G * (0.4 + 0.95 * force) * (1 - 0.6 * th));
    const { r, g, b } = look.tint;
    const landings: Landing[] = [];

    // --- the strands
    const wide = (0.022 + 0.026 * s) * (1 + th);
    const pour = 0.07 + 0.03 * s;
    const wild = lava ? 0.3 : 1;
    // A beam that keeps going in makes a new one all the time, so each has to be simple
    const most = lava || force < 0.5 ? 2 : 1 + 4.4 * detail;
    const strands = Math.max(1, Math.min(5, Math.ceil(Math.pow(Math.random(), 1.4) * most)));
    const fan = strands > 2 && Math.random() < 0.3;
    const late = !fan && Math.random() < 0.4 ? rand(0.06, 0.17) * s : 0;
    const tall = rand(0.62, 1.25);
    const way = rand(0, TAU);
    let highest = 0;
    for (let i = 0; i < strands; i++) {
      const main = i === 0 && !fan;
      const a = way + (i / strands) * TAU + (main ? 0 : rand(-0.8, 0.8));
      const v = up * tall * (main ? 1 : rand(0.35, fan ? 1 : 0.85));
      const out = v * (main ? rand(0.02, 0.28) : rand(0.15, 0.7));
      const off = main ? 0 : rand(0.02, 0.09) * s;
      // The same water makes a tall thin one or a short thick one
      const thick = wide * (main ? rand(0.8, 1.35) / tall : rand(0.4, 0.95));
      const drift = rand(0.25, 0.75);
      this.jet(this.strands, main ? late : rand(0, 0.07), x + Math.cos(a) * off, y, z + Math.sin(a) * off, thick, v, pour * rand(0.7, 1.5), Math.cos(a) * out + lx * drift, Math.sin(a) * out + lz * drift, wild * rand(0.5, 1), Math.round(rand(0, main ? 3.4 : 1.8) * detail), look, y, landings);
      highest = Math.max(highest, v);
    }
    const life = late + (1.85 * highest) / G + 0.05;

    // --- a small crown round their foot
    const crown = Math.sqrt(2 * G * (0.08 + 0.2 * force) * rand(0.3, 1.7));
    const stands = (2.05 * crown) / G + 0.03;
    const slant = rand(0, 2.6);
    this.spouts.put(
      now + stands,
      [x, y, z, now],
      [(0.06 + 0.07 * s) * rand(0.75, 1.3), (0.75 + 0.5 * s) * rand(0.6, 1.4), crown, rand(0.04, 0.085)],
      [Math.random(), Math.floor(rand(4, 10)), (0.016 + 0.014 * s + 0.02 * th) * rand(0.75, 1.3), look.heat],
      [r, g, b, stands],
      [lx - Math.cos(way) * slant, lz - Math.sin(way) * slant, 0, th]
    );

    // --- loose drops, most of them to one side
    const beads = Math.round((lava ? 5 : 6 + 5 * force) * (0.35 + 0.65 * detail) * rand(0.5, 1.5));
    const lop = rand(0, 1.1) * s;
    const bx = Math.cos(way + 2.4) * lop + lx * 0.8;
    const bz = Math.sin(way + 2.4) * lop + lz * 0.8;
    for (let i = 0; i < beads; i++) {
      const a = rand(0, TAU);
      const out = rand(0.2, 1.7) * s;
      this.drop(rand(0, 0.07) + (Math.random() < 0.4 ? late : 0), x, y + 0.04, z, Math.cos(a) * out + bx, up * rand(0.4, 1.12), Math.sin(a) * out + bz, rand(0.009, 0.03) * s * (lava ? 1.8 : 1), look, y, landings);
    }
    if (lava) {
      for (let i = 0; i < 5; i++) this.ember(0, x, y + 0.05, z, y, rand(1.5, 4.5) * s, 0.2);
      this.flame(0, x, y - 0.05, z, y, 0.5 + 0.35 * s, rand(0.35, 0.6), 0.85);
    } else {
      const f = look.foam;
      const n = Math.round((8 + 12 * force) * (0.3 + 0.7 * detail) * rand(0.5, 1.5));
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU);
        const out = rand(0.3, 2.3) * s;
        const v = up * rand(0.35, 1.15);
        const lf = Math.min(1, (v / G) * rand(1.4, 2));
        this.fire.put(now + lf, [x, y + 0.05, z, now], [Math.cos(a) * out + bx, v, Math.sin(a) * out + bz, lf], [rand(0.012, 0.026) * (0.6 + 0.4 * s), 0.012, Math.random(), 1], [f.r * 0.9, f.g * 0.9, f.b * 0.9, rand(0.4, 0.8)], [y, 0.8, G * 0.86, 0]);
      }
      const puffs = hot ? 3 : 1;
      for (let i = 0; i < puffs; i++) {
        const lf = hot ? rand(0.8, 1.5) : rand(0.4, 0.7);
        const late = i * 0.07;
        this.haze.put(
          now + late + lf,
          [x + rand(-0.08, 0.08), y + 0.18, z + rand(-0.08, 0.08), now + late],
          [lx * 0.4 + rand(-0.2, 0.2), hot ? rand(0.7, 1.4) : up * 0.3, lz * 0.4 + rand(-0.2, 0.2), lf],
          [0.14 * s, (hot ? rand(0.7, 1.15) : rand(0.45, 0.65)) * s, Math.random(), 0],
          [f.r * 0.85, f.g * 0.85, f.b * 0.85, hot ? 0.34 : 0.22],
          [y, 1.6, hot ? -0.5 : 1.5, 0]
        );
      }
    }

    const lake = this.lakeOf(fill);
    if (lake?.stir(x, z, (0.24 + 0.12 * s) * rand(0.85, 1.2), (0.17 + 0.11 * s) * rand(0.75, 1.2), 0.24 + 0.24 * s)) {
      lake.stir(x + lx * 0.05, z + lz * 0.05, 0.2 + 0.08 * s, -0.15 * s, 0.1, 0.12);
      lake.stir(x + lx * 0.2, z + lz * 0.2, 0.18 + 0.07 * s, 0.11 * s, 0.25, life * 0.9);
    } else this.ripple(0, x, y, z, fill, 0.5 + 0.35 * s, 0.9);
    landings.sort((p, q) => q.radius - p.radius);
    for (const l of landings.slice(0, 4)) if (l.on === 'liquid') this.ripple(l.t, l.x, y, l.z, fill, 0.22 + l.radius * 4, 0.55);

    this.host.sound.playLiquidHit(lava ? 'lava' : hot ? 'steam' : 'water', { x, y, z }, force);
  }

  /** Air that comes up from somebody who went under */
  public bubble(fill: LiquidFill, x: number, y: number, z: number, size: number): void {
    this.ripple(0, x, y, z, fill, size, 0.5);
  }

  /** Something goes off in or over it, `above` metres up: `radius` is how far it reaches */
  public blast(fill: LiquidFill, x: number, y: number, z: number, radius: number, above: number): void {
    const near = 1 - above / (radius * 0.7);
    if (near <= 0) return;
    this.splash(fill, x, y, z, radius * 0.4 * (0.35 + 0.65 * near));
    const lake = this.lakeOf(fill);
    lake?.stir(x, z, radius * 0.55, 0.45 * near, 0.5);
    // The pressure alone whips it up far around
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU);
      const r = radius * Math.sqrt(rand(0.1, 0.8));
      this.ripple(r * 0.05, x + Math.cos(a) * r, y, z + Math.sin(a) * r, fill, rand(0.3, 0.8), 0.7);
    }
  }

  /** Fine spray and hanging mist */
  private spray(x: number, y: number, z: number, S: number, root: number, r0: number, look: LiquidLook, lx: number, lz: number): void {
    const f = look.foam;
    const n = Math.round(120 * (0.5 + 0.5 * S));
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const out = rand(0.8, 3.6) * root;
      const up = rand(2.2, 8.2) * root * (1 - look.thick * 0.35);
      const late = Math.random() < 0.3 ? rand(0.3, 0.5) * root : rand(0, 0.12);
      const lf = Math.min(1.25, (up / G) * rand(1.5, 2.1));
      this.fire.put(
        this.uTime.value + late + lf,
        [x + Math.cos(a) * r0 * 0.9, y + 0.08, z + Math.sin(a) * r0 * 0.9, this.uTime.value + late],
        [Math.cos(a) * out + lx * 0.5, up, Math.sin(a) * out + lz * 0.5, lf],
        [rand(0.014, 0.036) * (0.7 + 0.3 * S), 0.014, Math.random(), 1],
        [f.r * 0.9, f.g * 0.9, f.b * 0.9, rand(0.45, 0.85)],
        [y, 0.7, G * 0.86, 0]
      );
    }
    const m = Math.round(14 * (0.6 + 0.4 * S));
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + rand(-0.3, 0.3);
      const late = rand(0.02, 0.4) * root;
      const lf = rand(0.75, 1.5);
      const out = rand(0.5, 1.7) * root;
      this.haze.put(
        this.uTime.value + late + lf,
        [x + Math.cos(a) * r0, y + rand(0.15, 0.6) * S, z + Math.sin(a) * r0, this.uTime.value + late],
        [Math.cos(a) * out + lx * 0.4, rand(0.9, 2.7) * root, Math.sin(a) * out + lz * 0.4, lf],
        [0.32 * S, rand(0.8, 1.35) * S, Math.random(), 0],
        [f.r * 0.8, f.g * 0.8, f.b * 0.8, rand(0.16, 0.3)],
        [y, 1.9, 0.9, 0]
      );
    }
  }

  /** Fire, sparks, smoke, the lingering burn and the light of it all */
  private burn(x: number, y: number, z: number, S: number, root: number, r0: number, lx: number, lz: number): void {
    // The burst: tongues that shoot up around the body, tallest in the middle
    const n = Math.round(17 * (0.6 + 0.4 * S));
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * (r0 + 0.5 * S);
      const tall = (1.85 - 0.75 * (r / (r0 + 0.5 * S))) * S * rand(0.85, 1.35);
      this.flame(0.14 + 0.75 * Math.pow(Math.random(), 1.5), x + Math.cos(a) * r + lx * 0.1, y - 0.08, z + Math.sin(a) * r + lz * 0.1, y, tall, rand(0.6, 1.05), 1);
    }
    // What is left burning on the surface
    const tail = Math.round(22 * (0.6 + 0.4 * S));
    for (let i = 0; i < tail; i++) {
      const u = i / tail;
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * (r0 + 0.8 * S);
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      this.flame(0.7 + u * 3.6 + rand(0, 0.3), px, y - 0.06, pz, y, S * rand(0.85, 1.55) * (1.1 - 0.45 * u), rand(0.5, 0.9), 0.85 - 0.3 * u);
    }
    const sparks = Math.round(70 * (0.5 + 0.5 * S));
    for (let i = 0; i < sparks; i++) this.ember(Math.random() < 0.65 ? rand(0, 0.12) : rand(0.3, 0.7), x, y + 0.1, z, y, rand(3, 9.5) * root, r0 * 1.6);
    const puffs = Math.round(16 * (0.6 + 0.4 * S));
    for (let i = 0; i < puffs; i++) {
      const a = rand(0, TAU);
      this.smoke(rand(0.2, 2.4), x + Math.cos(a) * r0 * 1.3, y + rand(0.9, 1.9) * S, z + Math.sin(a) * r0 * 1.3, y, S * 1.15, 0.62);
    }
    // Reuse the light that has the least left to give
    const l = this.lights.reduce((p, q) => (q.life - q.age < p.life - p.age ? q : p));
    l.light.position.set(x, y + 1.3 * S, z);
    l.light.distance = 11 + 5 * S;
    l.age = 0;
    l.life = 4.6;
    l.peak = 34 * S;
  }

  // -------------------------------------------------------------- ingredients

  private put(pool: SplashPool, life: number, a: V4, b: V4, c: V4, fill: LiquidFill, crown: number): void {
    const f = this.lookOf(fill).foam;
    const deep = this.lakeOf(fill) ? LAKE_DEEP : DEEP[fill];
    pool.put(a[3] + life, a, b, c, [f.r, f.g, f.b, 1], [deep.r, deep.g, deep.b, crown]);
  }

  /**
   * One strand of liquid that shoots up at `up` and drifts by vx, vz, and `tips` drops that tear off its end.
   * `wild` 0 is a smooth round jet, 1 one that whips about, bunches up and comes apart.
   */
  private jet(pool: SplashPool, delay: number, x: number, y: number, z: number, radius: number, up: number, pour: number, vx: number, vz: number, wild: number, tips: number, look: LiquidLook, surfaceY: number, landings: Landing[]): void {
    const seed = Math.random();
    const whip = rand(0.04, 0.2) * wild * up;
    const life = (1.85 * up) / G + 0.45 * pour + 0.015;
    const birth = this.uTime.value + delay;
    const { r, g, b } = look.tint;
    pool.put(birth + life, [x, y, z, birth], [radius, whip, up, pour], [seed, pool === this.strands ? rand(1.2, 3.6) : rand(0.6, 1.5), 0.12 + 0.83 * wild, look.heat], [r, g, b, life], [vx * 2, vz * 2, 1, look.thick]);
    // The way its tip goes, as in the shader
    const tx = vx + Math.sin(seed * 57) * whip;
    const tz = vz + Math.cos(seed * 57 * 1.7) * whip;
    const stray = 0.07 * up;
    for (let i = 0; i < tips; i++) {
      const t = (rand(0.15, 0.6) * up) / G;
      const v = up * rand(0.98, 1.13);
      this.drop(delay + t, x + tx * t, y + v * t - (G / 2) * t * t, z + tz * t, tx + rand(-stray, stray), v - G * t, tz + rand(-stray, stray), radius * rand(0.28, 0.72), look, surfaceY, landings);
    }
    if (look.heat > 0.5) return;
    // Fine spray all along it
    const f = look.foam;
    const fine = Math.round(tips * 5 + 2);
    for (let i = 0; i < fine; i++) {
      const v = up * rand(0.3, 1.1);
      const late = delay + rand(0, 0.8) * pour;
      const lf = Math.min(1.1, (v / G) * rand(1.4, 1.95));
      const k = v / up;
      this.fire.put(this.uTime.value + late + lf, [x, y + 0.04, z, this.uTime.value + late], [tx * k + rand(-stray, stray) * 1.6, v, tz * k + rand(-stray, stray) * 1.6, lf], [rand(0.008, 0.024), 0.008, Math.random(), 1], [f.r * 0.9, f.g * 0.9, f.b * 0.9, rand(0.35, 0.8)], [surfaceY, 0.5, G * 0.92, 0]);
    }
  }

  /** A drop that knows where it will come down. `landings` collects the touchdowns. */
  private drop(delay: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, radius: number, look: LiquidLook, surfaceY: number, landings: Landing[]): void {
    const hit = this.trace(x, y, z, vx, vy, vz, surfaceY, radius);
    const birth = this.uTime.value + delay;
    this.drops.put(
      birth + hit.t,
      [x, y, z, birth],
      [vx, vy, vz, hit.t],
      [radius, Math.random(), look.heat, look.thick],
      [look.tint.r, look.tint.g, look.tint.b, 1],
      [0, 0, 0, 0]
    );
    if (hit.on === 'deck' && radius > 0.03) {
      const lasts = look.heat > 0.5 ? rand(3.5, 5.5) : rand(2.5, 4);
      const f = look.tint;
      const birth2 = birth + hit.t;
      this.surface.put(birth2 + lasts, [hit.x, hit.y + 0.025, hit.z, birth2], [radius * rand(2.6, 3.8), 0, lasts, 2], [Math.random(), 1, 1, look.heat], [f.r, f.g, f.b, 1], [0, 0, 0, 0]);
    }
    if (radius > 0.028) landings.push({ ...hit, t: delay + hit.t });
  }

  private trace(x: number, y: number, z: number, vx: number, vy: number, vz: number, surfaceY: number, radius: number): Landing {
    const terrain = this.host.terrain();
    const step = 0.04;
    let last = y;
    for (let t = step; t < 2.4; t += step) {
      const px = x + vx * t;
      const pz = z + vz * t;
      const py = y + vy * t - (G / 2) * t * t;
      const h = terrain.heightAt(px, pz);
      if (py > h) {
        last = py;
        continue;
      }
      const kind = terrain.kindAt(px, pz);
      const fell = last - py;
      // It came from above the edge if one step of falling explains it; otherwise it hit the side
      const side = kind === 'solid' || h - py > fell + 0.05;
      if (side) return { x: px, z: pz, y: py, t, on: 'wall', radius };
      const back = fell > 1e-4 ? ((h - py) / fell) * step : 0;
      const tt = t - back;
      return { x: x + vx * tt, z: z + vz * tt, y: h, t: tt, on: kind === 'floor' ? 'deck' : kind === 'pit' && Math.abs(h - surfaceY) < 0.05 ? 'liquid' : 'wall', radius };
    }
    return { x, z, y: surfaceY, t: 2.4, on: 'wall', radius };
  }

  private ripple(delay: number, x: number, y: number, z: number, fill: LiquidFill, size: number, strength: number): void {
    if (this.lakeOf(fill)?.stir(x, z, size * 0.34, 0.012 + size * 0.075 * strength, size * 0.22, delay)) return;
    const hot = fill === 'lava';
    const lasts = hot ? 0.9 + size * 0.5 : 0.8 + size * 0.7;
    this.put(this.surface, lasts, [x, y + 0.045, z, this.uTime.value + delay], [size * 1.5, hot ? 0.6 : 0.95, lasts, hot ? 1 : 0], [Math.random(), strength, hot ? size * 1.1 : 0.2 + size * 0.24, hot ? 1 : 0], fill, hot ? size * 0.32 : 0.1);
  }

  private flame(delay: number, x: number, y: number, z: number, surfaceY: number, size: number, life: number, opacity: number): void {
    // Too close to the bank the deck would cut the flame off
    const w = size * 0.3;
    if (!this.fillAt(x + w, z) || !this.fillAt(x - w, z) || !this.fillAt(x, z + w) || !this.fillAt(x, z - w)) return;
    const birth = this.uTime.value + delay;
    this.fire.put(
      birth + life,
      [x, y, z, birth],
      [rand(-0.35, 0.35), rand(0.25, 0.8) * size, rand(-0.35, 0.35), life],
      [size * 0.55, size, Math.random(), 2],
      [1, 1, 1, opacity],
      [surfaceY, 0.6, 0, 1]
    );
  }

  private ember(delay: number, x: number, y: number, z: number, surfaceY: number, up: number, spread: number): void {
    const birth = this.uTime.value + delay;
    const a = rand(0, TAU);
    const r = Math.sqrt(Math.random()) * spread * 0.8;
    const out = rand(0.3, 1) * up * 0.45;
    const life = rand(0.55, 1.5);
    this.fire.put(
      birth + life,
      [x + Math.cos(a) * r, y, z + Math.sin(a) * r, birth],
      [Math.cos(a) * out, up, Math.sin(a) * out, life],
      [rand(0.014, 0.034), 0.01, Math.random(), 1],
      [1, 1, 1, 1],
      [surfaceY, 1.5, rand(1.5, 8), 1]
    );
  }

  private smoke(delay: number, x: number, y: number, z: number, surfaceY: number, S: number, opacity: number): void {
    const birth = this.uTime.value + delay;
    const life = rand(1.5, 2.8);
    this.haze.put(
      birth + life,
      [x, y, z, birth],
      [rand(-0.5, 0.5), rand(1.2, 2.4), rand(-0.5, 0.5), life],
      [0.4 * S, rand(1.1, 1.8) * S, Math.random(), 0],
      [0.028, 0.024, 0.024, opacity * rand(0.7, 1)],
      [surfaceY, 0.7, -0.25, 0.55]
    );
  }

  // ------------------------------------------------------------------- frame

  public update(dt: number): void {
    this.uTime.value += dt;
    this.uLit.value = this.host.lake() ? 1 : 0;
    const now = this.uTime.value;
    if (this.warm > 0) {
      if (--this.warm === 0) this.clear();
      return;
    }
    let busy = false;
    for (const p of this.pools) if (p.trim(now)) busy = true;
    for (const l of this.lights) {
      if (l.age >= l.life) {
        l.light.visible = false;
        continue;
      }
      busy = true;
      l.age += dt;
      const k = Math.min(1, l.age / l.life);
      const flicker = 0.82 + 0.12 * Math.sin(now * 17 + l.seed) + 0.1 * Math.sin(now * 29 + l.seed * 2);
      l.light.intensity = l.peak * Math.min(1, l.age * 14) * (0.36 * (1 - k) + 0.64 * Math.exp(-l.age * 2.3)) * flicker;
      l.light.visible = true;
    }
    // Start the clock over whenever nothing is in the air, so it never loses precision
    if (!busy) this.uTime.value = 0;
  }

  public clear(): void {
    for (const p of this.pools) p.clear();
    for (const l of this.lights) {
      l.age = l.life;
      l.light.visible = false;
    }
    this.uTime.value = 0;
  }
}

const CHAR = new THREE.Color(0x0b0807);
const DEEP: Record<LiquidFill, THREE.Color> = {
  lava: new THREE.Color(PIT_LOOK.lava.deep),
  water: new THREE.Color(PIT_LOOK.water.deep),
  goo: new THREE.Color(PIT_LOOK.goo.deep),
};
