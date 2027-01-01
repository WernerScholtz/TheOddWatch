import * as THREE from 'three';
import { LANTERNS, injectSectorLight } from '../../graphics/sectorLight';
import { DETAIL_KINDS, type DetailKind, detailTexture } from './detail';

/**
 * What a surface is made of. Everything on a stage shares four materials (solid, leaf, glass, decal), and what
 * makes steel steel and wool wool is written into the vertices, so a whole map of props costs a few draw calls.
 */
export interface Matter {
  kind: DetailKind;
  color: THREE.ColorRepresentation;
  rough: number;
  metal: number;
  /** 0 = factory new, 1 = two centuries of boots */
  wear: number;
  /** Light it gives off, about 0..4; 1 reads as a lit screen, 3 as a lamp */
  glow: number;
  glowMode: GlowMode;
  /** 1 = opaque. Anything less goes to the glass batch. */
  opacity: number;
}

export const GLOW_MODES = ['steady', 'faulty', 'blink', 'pulse', 'screen', 'alarm', 'flame', 'battery', 'chase', 'lullaby', 'lantern'] as const;
/**
 * steady: on the ship's mains, browns out with them. faulty: a dying tube. blink: on and off. pulse: breathes.
 * screen: scan lines and a slow roll. alarm: only during an alert. flame: candle or pilot light.
 * battery: never browns out. chase: a running row, in the order the parts were placed.
 * lullaby: rocks slowly in six-eight time, strong beat and weak beat, never quite dark (the hive's nests).
 * lantern: a candle behind paper, dark until somebody has lit the lanterns that far (`uSlFront`).
 */
export type GlowMode = (typeof GLOW_MODES)[number];

const mk =
  (kind: DetailKind, rough: number, metal: number, wear = 0.4) =>
  (color: THREE.ColorRepresentation, over: Partial<Matter> = {}): Matter => ({ kind, color, rough, metal, wear, glow: 0, glowMode: 'steady', opacity: 1, ...over });

/** The material shelf. Colours are albedo: keep them between about 0x141414 and 0xd8d8d8. */
export const M = {
  /** Painted steel; chips down to bare metal at its edges */
  paint: mk('paint', 0.52, 0.25, 0.5),
  /** Bare brushed metal */
  steel: mk('steel', 0.36, 0.92, 0.3),
  /** Rough cast or forged iron */
  cast: mk('cast', 0.62, 0.75, 0.5),
  plastic: mk('plastic', 0.46, 0, 0.3),
  /** Moulded plastic with a shine: mugs, toys, casings */
  gloss: mk('smooth', 0.2, 0, 0.2),
  rubber: mk('rubber', 0.86, 0, 0.4),
  cloth: mk('cloth', 0.94, 0, 0.3),
  wood: mk('wood', 0.6, 0, 0.4),
  leather: mk('leather', 0.55, 0, 0.5),
  paper: mk('paper', 0.92, 0, 0.3),
  ceramic: mk('smooth', 0.16, 0, 0.1),
  stone: mk('stone', 0.85, 0, 0.4),
  /** Hive matter: resin, chitin, sinew */
  flesh: mk('flesh', 0.34, 0.05, 0),
  leaf: mk('leaf', 0.6, 0, 0.1),
  soil: mk('soil', 0.98, 0, 0),
  /** Chrome, polished brass */
  polished: mk('smooth', 0.14, 1, 0.15),
  glass: (color: THREE.ColorRepresentation = 0xa8c4cc, opacity = 0.22, over: Partial<Matter> = {}): Matter => mk('smooth', 0.06, 0, 0.3)(color, { opacity, ...over }),
  /** Something that gives light. `power` about 1 for a screen, 3 for a lamp tube. */
  glow: (color: THREE.ColorRepresentation, power = 2, glowMode: GlowMode = 'steady'): Matter => mk('smooth', 0.5, 0, 0)(color, { glow: power, glowMode }),
};

/** Ship colours worth sharing, so that a thousand props look like one ship */
export const TINT = {
  hull: 0x6b757c,
  panel: 0x8d9594,
  cream: 0xc9c2ae,
  bone: 0xb8b2a0,
  charcoal: 0x23282d,
  iron: 0x33393f,
  amber: 0xc98a24,
  hazard: 0xd2a01e,
  rust: 0x7a4526,
  oxide: 0x8c3a28,
  navy: 0x27384e,
  teal: 0x2f6660,
  sage: 0x6f8268,
  olive: 0x55583a,
  brass: 0xb88a3e,
  copper: 0xa65f38,
} as const;

export const BATCHES = ['solid', 'leaf', 'glass', 'decal'] as const;
export type BatchName = (typeof BATCHES)[number];

/** Vertex slot 0..1 for a print, which reads its colour from the atlas */
export const PRINT_KIND = DETAIL_KINDS.length;
export const kindIndex = (k: DetailKind): number => DETAIL_KINDS.indexOf(k);

export interface StageMaterials {
  solid: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  /** Seconds, drives lamps, screens and anything that sways */
  time: { value: number };
}

const VERTEX_PARS = `
attribute vec4 aTint;
attribute vec4 aSurf;
attribute vec4 aFx;
uniform float uStageTime;
uniform float uSlPower;
uniform vec3 uSlAlarm;
${LANTERNS}
varying vec4 vTint;
varying vec3 vSurf;
varying vec3 vGlow;
varying vec2 vMetric;
varying float vLow;
varying float vRough;
varying float vScan;
varying vec3 vRawNormal;
float stageGlow( float mode, float ph, vec3 at ) {
  float t = uStageTime;
  if ( mode < 0.5 ) return uSlPower;
  if ( mode < 1.5 ) { float g = floor( t * 13.0 + ph * 91.0 ); float n = fract( sin( g * 12.9898 + ph * 78.2 ) * 43758.5 ); float s = sin( t * 0.7 + ph * 40.0 ); return uSlPower * ( s > 0.35 ? ( n > 0.45 ? 1.0 : 0.12 ) : ( n > 0.04 ? 0.92 : 0.3 ) ); }
  if ( mode < 2.5 ) return step( 0.5, fract( t * 0.8 + ph ) ) * 0.95 + 0.05;
  if ( mode < 3.5 ) return 0.55 + 0.45 * sin( t * 1.9 + ph * 6.28 );
  if ( mode < 4.5 ) return uSlPower * ( 0.94 + 0.06 * sin( t * 23.0 + ph * 50.0 ) );
  if ( mode < 5.5 ) return 0.03 + uSlAlarm.r * 1.6;
  if ( mode < 6.5 ) return 0.78 + 0.13 * sin( t * 9.0 + ph * 30.0 ) + 0.09 * sin( t * 23.7 + ph * 77.0 );
  if ( mode < 7.5 ) return 1.0;
  if ( mode < 8.5 ) return smoothstep( 0.72, 1.0, fract( ph - t * 0.45 ) ) * 0.95 + 0.05;
  if ( mode > 9.5 ) return ( 0.02 + 0.98 * slLit( at + vec3( 0.0, ph * 1.5 - 0.6, 0.0 ) ) ) * ( 0.84 + 0.1 * sin( t * 7.0 + ph * 60.0 ) + 0.06 * sin( t * 17.0 + ph * 141.0 ) );
  float bar = fract( t * 0.21 - ph * 0.22 ) * 2.0;
  float beat = fract( bar );
  return 0.16 + ( bar < 1.0 ? 0.84 : 0.5 ) * smoothstep( 0.0, 0.34, beat ) * ( 1.0 - smoothstep( 0.34, 1.0, beat ) );
}
`;

const VERTEX_MAIN = `
#include <begin_vertex>
{
  vTint = vec4( aTint.rgb * aTint.rgb, aTint.a );
  // Roughness and wear share a slot, 4 bits each
  float packed = floor( aSurf.y * 255.0 + 0.5 );
  vRough = floor( packed / 16.0 ) / 15.0;
  vSurf = vec3( aSurf.x * 255.0, mod( packed, 16.0 ) / 15.0, aSurf.z );
  vMetric = uv;
  vLow = aFx.w * 2.55;
  vRawNormal = objectNormal;
  float glow = aSurf.w * 8.0;
  float mode = floor( aFx.x * 255.0 + 0.5 );
  vScan = mode == 4.0 ? 1.0 : 0.0;
  vGlow = glow > 0.0 ? vTint.rgb * glow * stageGlow( mode, aFx.y, ( modelMatrix * vec4( position, 1.0 ) ).xyz ) : vec3( 0.0 );
  if ( aFx.z > 0.0 ) {
    float w = aFx.z * 0.5;
    vec3 wp = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
    float a = uStageTime * 1.15 + aFx.y * 6.28 + wp.x * 0.6;
    transformed.x += sin( a ) * w * 0.12;
    transformed.z += cos( a * 0.83 + wp.z * 0.7 ) * w * 0.12;
    transformed.y += sin( a * 1.7 ) * w * 0.02;
  }
}
`;

/**
 * When leaves are thinned out. `fine`: a leaf one metre long is left alone up to this distance, a smaller one
 * proportionally less, which is about three pixels. `least`: share that always stays. `fade`: a leaf shrinks away
 * while the share drops by this much. `lens`: the lens `fine` was measured with.
 */
export const LEAF = { fine: 230, least: 0.08, fade: 1.2, lens: 1.66 } as const;

const LEAF_PARS = `
attribute vec4 aLeaf;
`;

const LEAF_THINNING = `
if ( aLeaf.w > 255.5 ) {
  vec3 off = aLeaf.xyz * 0.001;
  float far = distance( ( modelMatrix * vec4( position - off, 1.0 ) ).xyz, cameraPosition ) * ${LEAF.lens.toFixed(3)} / projectionMatrix[ 1 ][ 1 ];
  float share = max( ${LEAF.least.toFixed(3)}, ${LEAF.fine.toFixed(1)} * 0.01 * floor( aLeaf.w / 256.0 ) / far );
  if ( share < 1.0 ) {
    float left = 1.0 - smoothstep( share, share * ${LEAF.fade.toFixed(3)}, mod( aLeaf.w, 256.0 ) / 255.0 );
    transformed += off * ( left / sqrt( min( 1.0, share * 1.075 ) ) - 1.0 );
  }
}
`;

const FRAGMENT_PARS = `
uniform sampler2DArray uDetail;
uniform sampler2D uNoise;
uniform sampler2D uPrints;
uniform float uStageTime;
uniform float uDust;
varying vec4 vTint;
varying vec3 vSurf;
varying vec3 vGlow;
varying vec2 vMetric;
varying float vLow;
varying float vRough;
varying float vScan;
varying vec3 vRawNormal;
//                               paint  steel  cast   plast  rubber cloth  wood   leath  paper  smooth stone  flesh  leaf   soil
const float ST_SCALE[14] = float[14]( 0.8,  0.9,   1.1,   1.6,   1.6,   1.4,   0.8,   4.5,   1.2,   0.7,   0.7,   0.7,   1.0,   1.1 );
const float ST_BUMP[14]  = float[14]( 0.7,  0.55,  1.0,   0.5,   0.7,   0.9,   0.7,   0.45,  0.4,   0.35,  0.9,   1.2,   0.7,   1.3 );
const float ST_TONE[14]  = float[14]( 0.18, 0.35,  0.5,   0.1,   0.25,  0.75,  0.95,  0.35,  0.2,   0.04,  0.55,  0.7,   0.5,   1.1 );
// Read these, not the varyings: at the rim of a far, thin triangle a varying runs past its corners, below black
vec4 stTint; float stMetal; vec3 stGlow;
vec4 stDetail; vec4 stBig; vec4 stMid; float stEdge; float stChip; float stDust; float stGrime; bool stPrint; vec4 stInk;
vec3 stBump( vec3 n, vec3 pos, vec2 st, vec2 d ) {
  vec3 q0 = dFdx( pos ), q1 = dFdy( pos );
  vec2 s0 = dFdx( st ), s1 = dFdy( st );
  vec3 q1p = cross( q1, n ), q0p = cross( n, q0 );
  vec3 T = q1p * s0.x + q0p * s1.x;
  vec3 B = q1p * s0.y + q0p * s1.y;
  float det = max( dot( T, T ), dot( B, B ) );
  float k = det == 0.0 ? 0.0 : inversesqrt( det );
  return normalize( T * ( d.x * k ) + B * ( d.y * k ) + n );
}
`;

const MAP_FRAGMENT = `
{
  stTint = clamp( vTint, 0.0, 1.0 );
  stMetal = clamp( vSurf.z, 0.0, 1.0 );
  stGlow = clamp( vGlow, 0.0, 8.0 );
  int kind = int( vSurf.x + 0.5 );
  stPrint = kind >= 14;
  vec3 wp = vSlPos;
  stBig = texture2D( uNoise, vec2( wp.x * 0.05 + wp.y * 0.031, wp.z * 0.05 + wp.y * 0.043 ) );
  stMid = texture2D( uNoise, vec2( wp.x * 0.31 + wp.y * 0.19, wp.z * 0.31 - wp.y * 0.23 ) );
  stEdge = smoothstep( 0.03, 0.22, 1.0 - length( vRawNormal ) );
  float wear = clamp( vSurf.y, 0.0, 1.0 );
  vec3 col = stTint.rgb;
  stChip = 0.0;
  if ( stPrint ) {
    stInk = texture2D( uPrints, vMetric );
    stInk.rgb = pow( stInk.rgb / max( stInk.a, 0.004 ), vec3( 2.2 ) );
    col *= stInk.rgb;
    diffuseColor.a = stInk.a * opacity;
    stDetail = vec4( 0.5 );
    wear = 0.4;
  } else {
    stInk = vec4( 1.0 );
    stDetail = texture( uDetail, vec3( vMetric * ST_SCALE[kind], float( kind ) ) );
    col *= 1.0 + ( stDetail.b - 0.5 ) * ST_TONE[kind] * 1.6;
    float bite = stDetail.a * 0.55 + stMid.r * 0.6;
    if ( kind == 0 ) {
      // Paint goes at the edges first, then in patches where hands and boots go
      stChip = smoothstep( 0.94 - wear * 0.5, 1.02 - wear * 0.5, bite + stEdge * 0.42 );
      col = mix( col, vec3( 0.32, 0.33, 0.34 ) * ( 0.7 + stDetail.b * 0.6 ), stChip );
    } else if ( kind == 1 || kind == 2 ) {
      col *= 1.0 + stEdge * 0.7 * wear;
      float rust = smoothstep( 0.62, 0.86, stBig.g * 0.5 + stMid.b * 0.45 + wear * 0.12 ) * ( kind == 2 ? 0.8 : 0.4 );
      col = mix( col, vec3( 0.2, 0.085, 0.035 ) * ( 0.7 + stDetail.b ), rust * wear );
    } else {
      col *= 1.0 + stEdge * ( kind == 11 ? 0.9 : 0.3 );
    }
  }
  // Dirt gathers low down and in corners, dust on whatever faces up
  stGrime = smoothstep( 0.42, 0.78, stBig.r * 0.55 + stMid.g * 0.4 + ( 1.0 - smoothstep( 0.0, 0.45, vLow ) ) * 0.22 ) * ( 0.25 + wear * 0.7 );
  if ( kind != 11 && kind != 12 ) col *= mix( vec3( 1.0 ), vec3( 0.5, 0.44, 0.38 ), stGrime );
  float up = normalize( ( vec4( normalize( vNormal ) * ( gl_FrontFacing ? 1.0 : -1.0 ), 0.0 ) * viewMatrix ).xyz ).y;
  stDust = smoothstep( 0.55, 0.98, up ) * uDust * smoothstep( 0.2, 0.62, stMid.g * 0.5 + stBig.b * 0.45 );
  if ( kind == 11 ) stDust = 0.0;
  col = mix( col, vec3( 0.24, 0.225, 0.2 ), stDust * 0.42 );
  float ao = stTint.a;
  diffuseColor.rgb = col * ao;
}
`;

/** Most of a print is the clear film round it: no need to light what nobody sees */
const CLEAR_FILM = 'if ( diffuseColor.a < 0.002 ) discard;\n';

const NORMAL_FRAGMENT = `
if ( !stPrint ) {
  int k = int( vSurf.x + 0.5 );
  vec2 d = ( stDetail.rg * 2.0 - 1.0 ) * ST_BUMP[k];
  normal = stBump( normal, - vViewPosition, vMetric, d * ( 1.0 - stDust * 0.6 ) );
}
`;

function dressShader(mat: THREE.MeshStandardMaterial, batch: BatchName, shared: Record<string, THREE.IUniform>): void {
  mat.customProgramCacheKey = () => `odd-stage-${batch}`;
  mat.onBeforeCompile = (shader) => {
    injectSectorLight(shader);
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERTEX_PARS + (batch === 'leaf' ? LEAF_PARS : ''))
      .replace('#include <begin_vertex>', VERTEX_MAIN + (batch === 'leaf' ? LEAF_THINNING : ''));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAGMENT_PARS)
      .replace('#include <map_fragment>', MAP_FRAGMENT + (batch === 'glass' ? 'diffuseColor.a = clamp( stMetal + stGrime * 0.35 + stDust * 0.3, 0.0, 0.95 );\n' : batch === 'decal' ? CLEAR_FILM : ''))
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = clamp( ( stPrint ? 0.62 : vRough ) + ( stDetail.b - 0.5 ) * 0.3 + stGrime * 0.22 + stDust * 0.4 - stChip * 0.12, 0.05, 1.0 );`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `float metalnessFactor = ${batch === 'glass' ? '0.0' : 'stPrint ? 0.0 : stMetal'};
        metalnessFactor = mix( metalnessFactor, 0.85, stChip ) * ( 1.0 - max( stDust * 0.7, stGrime * 0.5 ) );`
      )
      .replace('#include <normal_fragment_maps>', NORMAL_FRAGMENT)
      .replace(
        '#include <emissivemap_fragment>',
        `if ( stGlow.r + stGlow.g + stGlow.b > 0.0 ) {
          float roll = vScan > 0.5 ? 0.86 + 0.14 * sin( vSlPos.y * 260.0 ) - 0.1 * smoothstep( 0.92, 1.0, fract( vSlPos.y * 0.5 - uStageTime * 0.21 ) ) : 1.0;
          totalEmissiveRadiance += stGlow * ( stPrint ? stInk.rgb * stInk.a : vec3( 1.0 ) ) * roll;
        }`
      )
      // What stands in a corner gets less of the sky and the reflections too
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= stTint.a * stTint.a;\nreflectedLight.directSpecular *= 0.35 + 0.65 * stTint.a;');
  };
}

/** The four materials of one stage. `prints` is its own atlas of posters, labels and screens. */
export function createStageMaterials(noise: THREE.Texture, prints: THREE.Texture, dust: number): StageMaterials {
  const time = { value: 0 };
  const shared: Record<string, THREE.IUniform> = {
    uDetail: { value: detailTexture() },
    uNoise: { value: noise },
    uPrints: { value: prints },
    uStageTime: time,
    uDust: { value: dust },
  };
  // From both sides: a shell, a screen or a torn plate has a back, and somebody will walk round it. That costs 0.3 ms of a
  // picture of 2560 x 1440. Shadows are cast by the backs alone, as for anything that is drawn from one side
  const solid = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  const leaf = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide });
  const glass = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const decal = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  dressShader(solid, 'solid', shared);
  dressShader(leaf, 'leaf', shared);
  dressShader(glass, 'glass', shared);
  dressShader(decal, 'decal', shared);
  return { solid, leaf, glass, decal, time };
}
