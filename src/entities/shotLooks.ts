import * as THREE from 'three';
import type { WeaponId } from '../types';

/**
 * What flies out of a gun: a small dark thing with a dim trail that melts into the air behind it. Nothing here is
 * bright enough to bloom, the flash at the muzzle and the hit do that. Every shape is turned round z and flies nose
 * first along +z, with its nose just ahead of the origin. All of them share one material.
 */
export type ShotKind = 'slug' | 'flechette' | 'plasma' | 'cryo' | 'singularity' | 'rivet' | 'thorn' | 'sentry1' | 'sentry2' | 'sentry3';

/** Colours are given as they look on the screen; `heat` is added on top of the light that falls on the body */
interface Skin {
  body: string;
  heat?: string;
  /** Heat only along the outline, which makes a dark ball with a glowing skin */
  rim?: boolean;
}

/** Points of an outline from nose to tail: metres along z, radius */
type Outline = [z: number, r: number][];

interface ShotLook {
  /** Pieces from front to back, each with a skin of its own */
  pieces: { outline: Outline; skin: Skin }[];
  trail: { from: number; length: number; radius: number; color: string; opacity: number };
}

const ball = (r: number, stretch = 1): Outline => {
  const n = 14;
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI;
    return [Math.cos(a) * r * stretch, Math.sin(a) * r];
  });
};

/** A bullet: rounded nose, straight body, and a base that still burns */
const round = (r: number, length: number, body: string, ember: string, trail: number, opacity: number): ShotLook => ({
  pieces: [
    { outline: [[0, 0], [-r * 0.5, r * 0.5], [-r * 1.5, r * 0.85], [-r * 3, r], [-length, r]], skin: { body } },
    { outline: [[-length, r], [-length - r * 0.6, r * 0.8], [-length - r, 0]], skin: { body, heat: ember } },
  ],
  trail: { from: -length, length: trail, radius: r * 0.95, color: ember, opacity },
});

const LOOKS: Record<ShotKind, ShotLook> = {
  slug: round(0.026, 0.17, '#39434b', '#20506f', 1.7, 0.95),
  flechette: round(0.017, 0.15, '#3b3632', '#9a5426', 1.0, 0.8),
  plasma: {
    pieces: [{ outline: ball(0.062, 2.3), skin: { body: '#0c3a30', heat: '#2b9477', rim: true } }],
    trail: { from: 0, length: 1.2, radius: 0.052, color: '#1c6e58', opacity: 0.6 },
  },
  cryo: {
    pieces: [{ outline: ball(0.135, 1.15), skin: { body: '#173642', heat: '#4a8aa0', rim: true } }],
    trail: { from: 0, length: 0.9, radius: 0.12, color: '#4c7f90', opacity: 0.36 },
  },
  singularity: {
    pieces: [{ outline: ball(0.23), skin: { body: '#07040c', heat: '#7a45ad', rim: true } }],
    trail: { from: 0, length: 0.85, radius: 0.2, color: '#2c1645', opacity: 0.55 },
  },
  rivet: {
    pieces: [
      { outline: [[0, 0], [-0.006, 0.03], [-0.17, 0.032]], skin: { body: '#40302a', heat: '#5c2412' } },
      { outline: [[-0.17, 0.032], [-0.172, 0.052], [-0.195, 0.048], [-0.215, 0.028], [-0.222, 0]], skin: { body: '#40302a', heat: '#a8421a' } },
    ],
    trail: { from: -0.2, length: 0.9, radius: 0.034, color: '#8a3a18', opacity: 0.7 },
  },
  thorn: {
    pieces: [{ outline: [[0, 0], [-0.12, 0.012], [-0.5, 0.024], [-0.85, 0.027], [-0.93, 0.016], [-0.95, 0]], skin: { body: '#33263f', heat: '#23123a' } }],
    trail: { from: -0.8, length: 0.8, radius: 0.022, color: '#5b3a86', opacity: 0.7 },
  },
  sentry1: round(0.021, 0.15, '#40392f', '#a8632a', 1.7, 0.8),
  sentry2: round(0.021, 0.15, '#40392f', '#a87f35', 1.7, 0.8),
  sentry3: round(0.021, 0.15, '#2c3f39', '#2b9477', 1.7, 0.8),
};

const OF_WEAPON: Partial<Record<WeaponId, ShotKind>> = {
  shotgun: 'flechette',
  plasma: 'plasma',
  cryo: 'cryo',
  singularity: 'singularity',
  rivet: 'rivet',
  thornbow: 'thorn',
};

export const shotOf = (weapon: WeaponId): ShotKind => OF_WEAPON[weapon] ?? 'slug';
export const shotOfSentry = (tier: number): ShotKind => (tier >= 3 ? 'sentry3' : tier === 2 ? 'sentry2' : 'sentry1');

const SIDES = 10;
const SHOT_ORDER = 5;

function buildShot(look: ShotLook): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const body: number[] = [];
  const heat: number[] = [];
  /** Opacity, how far the outline melts away, how far the heat keeps to the outline, radius of the whole shot */
  const air: number[] = [];
  const index: number[] = [];
  const girth = Math.max(...look.pieces.flatMap((p) => p.outline.map(([, r]) => r)));

  const turn = (outline: Outline, skin: Skin, opacity: (i: number) => number, soft: number): void => {
    const first = pos.length / 3;
    const b = new THREE.Color(skin.body);
    const h = new THREE.Color(skin.heat ?? '#000000');
    outline.forEach(([z, r], i) => {
      const [z0, r0] = outline[Math.max(0, i - 1)];
      const [z1, r1] = outline[Math.min(outline.length - 1, i + 1)];
      const len = Math.hypot(z1 - z0, r1 - r0) || 1;
      const out = (z0 - z1) / len;
      const ahead = (r1 - r0) / len;
      for (let s = 0; s <= SIDES; s++) {
        const a = (s / SIDES) * Math.PI * 2;
        pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
        nor.push(Math.cos(a) * out, Math.sin(a) * out, ahead);
        body.push(b.r, b.g, b.b);
        heat.push(h.r, h.g, h.b);
        air.push(opacity(i), soft, skin.rim ? 1 : 0, girth);
      }
      if (i === 0) return;
      for (let s = 0; s < SIDES; s++) {
        const q = first + i * (SIDES + 1) + s;
        const p = q - SIDES - 1;
        index.push(p, q, p + 1, p + 1, q, q + 1);
      }
    });
  };

  // The trail first, so that the body is drawn over it
  const { from, length, radius, color, opacity } = look.trail;
  const steps = 6;
  turn(
    Array.from({ length: steps + 1 }, (_, i) => [from - (i / steps) * length, radius * (1 - 0.7 * (i / steps))]),
    { body: '#000000', heat: color },
    (i) => opacity * (1 - i / steps) ** 1.6,
    1
  );
  for (const { outline, skin } of look.pieces) turn(outline, skin, () => 1, 0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aBody', new THREE.Float32BufferAttribute(body, 3));
  geo.setAttribute('aHeat', new THREE.Float32BufferAttribute(heat, 3));
  geo.setAttribute('aAir', new THREE.Float32BufferAttribute(air, 4));
  geo.setIndex(index);
  return geo;
}

const shapes = new Map<ShotKind, THREE.BufferGeometry>();
let skinOfAll: THREE.ShaderMaterial | null = null;

function shotMaterial(): THREE.ShaderMaterial {
  skinOfAll ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aBody;
      attribute vec3 aHeat;
      attribute vec4 aAir;
      varying vec3 vBody;
      varying vec3 vHeat;
      varying vec3 vAir;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vUp;
      varying vec2 vRound;
      varying vec2 vEyeRound;
      void main() {
        vBody = aBody;
        vHeat = aHeat;
        vAir = aAir.xyz;
        vNormalView = normalMatrix * normal;
        vUp = normalize(mat3(modelMatrix) * normal).y;
        // A thin shot shrinks on its way like everything else, only half as eagerly, so that one can follow it, and
        // never to less than a pixel or two, or it would flicker
        float away = -(modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z;
        vec3 p = position;
        p.xy *= max(max(1.0, sqrt(max(0.0, away) * 0.0032 / aAir.w)), away * 0.0009 / aAir.w);
        // Seen along the axis, for the trail: the player looks at it nearly from behind, and there it must not vanish
        vRound = normal.xy;
        vEyeRound = (transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz)).xy - p.xy;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vBody;
      varying vec3 vHeat;
      varying vec3 vAir;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vUp;
      varying vec2 vRound;
      varying vec2 vEyeRound;
      void main() {
        float edge = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float across = abs(dot(vRound, vEyeRound)) / max(length(vRound) * length(vEyeRound), 0.0001);
        float alpha = vAir.x * mix(1.0, across, vAir.y);
        if (alpha < 0.002) discard;
        float skin = 1.0 - edge;
        vec3 lit = vBody * (0.75 + 0.6 * vUp);
        gl_FragColor = vec4(lit + vHeat * mix(1.0, skin * skin, vAir.z), alpha);
      }
    `,
  });
  return skinOfAll;
}

/** One shot, to be turned so that +z points where it flies. Shape and material are shared: do not dispose of them. */
export function createShot(kind: ShotKind): THREE.Mesh {
  let geo = shapes.get(kind);
  if (!geo) {
    geo = buildShot(LOOKS[kind]);
    shapes.set(kind, geo);
  }
  const shot = new THREE.Mesh(geo, shotMaterial());
  // After the stains and puddles on the deck, which would otherwise be drawn over it
  shot.renderOrder = SHOT_ORDER;
  return shot;
}
