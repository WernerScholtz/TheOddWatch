import * as THREE from 'three';
import type { Shuffle } from './coverings/kit';
import { deckGrime } from './deckGrime';
import { injectSectorLight } from './sectorLight';
import type { DeckCovering } from './surfaces';

/**
 * World-space wear: what two hundred years did to a deck, looked up by position on the ship instead of by UV, so
 * that it never repeats and always has a reason. Boots wear the routes, dirt gathers along the walls and in the
 * joints, dust lies where nobody walks, water stands in the low places and resin creeps out of the breaches.
 *
 * It also lays the covering itself: `Shuffle` cuts it along its own joints and fills every tile, board or sheet with
 * another part of the texture.
 */
export interface DeckWear {
  /** Over the whole floor plan. Red contact shadow, green resin, blue boots, alpha metres to the nearest wall over 3.2 */
  ao: THREE.Texture;
  size: THREE.Vector2;
  noise: THREE.Texture;
  /** 0..1: how much of the deck is wet, unless its covering says otherwise */
  wetness: number;
  /** 0..1: how dirty the deck is */
  grime: number;
  /** 0..1: how long nobody has swept */
  dust: number;
}

const bright = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
bright.needsUpdate = true;
const deckShades = new WeakMap<THREE.Material, { value: THREE.Texture }>();

/** Contact shadows of the props, mapped over the whole floor plan; known only once a map is furnished */
export function setDeckShade(mats: THREE.Material[], shade: THREE.Texture | null): void {
  for (const m of mats) {
    const u = deckShades.get(m);
    if (u) u.value = shade ?? bright;
  }
}

const deckTime = { value: 0 };

/** Seconds; moves the rings that drips make in puddles */
export function setDeckTime(t: number): void {
  deckTime.value = t;
}

const CUTS: Record<Shuffle['kind'], number> = { grid: 1, strip: 2, herring: 3, hex: 4, ragged: 5 };

const DECK_PARS = `
varying vec2 vDeckXZ;
uniform sampler2D uDeckAo;
uniform sampler2D uDeckShade;
uniform sampler2D uNoise;
uniform sampler2D uMarks;
uniform sampler2D uGrain;
uniform vec2 uDeckSize;
uniform vec3 uWear;   // wetness, grime, dust
uniform float uDeckTime;
uniform vec4 uCut;    // kind, width, height, shift
uniform vec4 uCutBy;  // metres per repeat, steps along x and y, turn
uniform vec4 uWorn;   // colour, how far it goes there
uniform vec4 uSkin;   // roughness once worn, grain, depth under the holes, 1 with a covering
float dwShade;
mat2 dwSpin = mat2( 1.0 );

vec4 dwHash( vec2 p ) {
  vec4 q = fract( vec4( p.xyxy ) * vec4( 0.1031, 0.1030, 0.0973, 0.1099 ) );
  q += dot( q, q.wzxy + 33.33 );
  return fract( ( q.xxyz + q.yzzw ) * q.zywx );
}

/** Moves every tile, board or sheet to another part of the texture. m: metres; returns metres */
vec2 dwCut( vec2 m, float blot ) {
  float size = uCutBy.x;
  vec2 wh = uCut.yz;
  int kind = int( uCut.x + 0.5 );
  if ( kind == 1 ) {
    float row = floor( m.y / wh.y );
    float slide = mod( row, 2.0 ) * uCut.w;
    vec2 cell = vec2( floor( m.x / wh.x + slide ), row );
    vec4 r = dwHash( cell );
    if ( uCutBy.w > 0.5 ) {
      vec2 mid = ( cell + vec2( 0.5 - slide, 0.5 ) ) * wh;
      float k = floor( r.z * 4.0 );
      vec2 cs = k < 1.0 ? vec2( 1.0, 0.0 ) : k < 2.0 ? vec2( 0.0, 1.0 ) : k < 3.0 ? vec2( -1.0, 0.0 ) : vec2( 0.0, -1.0 );
      float flip = r.w < 0.5 ? -1.0 : 1.0;
      dwSpin = mat2( cs.x * flip, cs.y * flip, -cs.y, cs.x );
      m = mid + dwSpin * ( m - mid );
    }
    vec2 by = uCutBy.yz * wh;
    return m + floor( r.xy * floor( size / by + 0.5 ) ) * by;
  }
  if ( kind == 2 ) {
    vec4 r = dwHash( vec2( floor( m.x / wh.x ), 7.0 ) );
    return m + floor( r.xy * floor( size / wh + 0.5 ) ) * wh;
  }
  if ( kind == 3 ) {
    vec2 i = floor( m / wh.x );
    float k = mod( i.x - i.y, 10.0 );
    vec4 r = dwHash( k < 5.0 ? vec2( i.x - k, i.y ) : vec2( i.x, i.y - 9.0 + k + 0.5 ) );
    float p = floor( r.x * 40.0 );
    return m + vec2( p + 10.0 * floor( r.y * 4.0 ), p ) * wh.x;
  }
  if ( kind == 4 ) {
    float row = floor( m.y / wh.y );
    vec2 a = vec2( floor( m.x / wh.x - mod( row, 2.0 ) * 0.5 + 0.5 ), row );
    vec2 b = vec2( floor( m.x / wh.x - mod( row + 1.0, 2.0 ) * 0.5 + 0.5 ), row + 1.0 );
    vec2 da = m - vec2( a.x + mod( a.y, 2.0 ) * 0.5, a.y ) * wh;
    vec2 db = m - vec2( b.x + mod( b.y, 2.0 ) * 0.5, b.y ) * wh;
    vec4 r = dwHash( dot( da, da ) < dot( db, db ) ? a : b );
    vec2 by = uCutBy.yz * wh;
    return m + floor( r.xy * floor( size / by + 0.5 ) ) * by;
  }
  vec4 r = dwHash( vec2( floor( blot * 13.0 ), 3.0 ) );
  return m + floor( r.xy * floor( size / wh + 0.5 ) ) * wh;
}

/** Tilts a normal by the slope of a height in metres */
vec3 dwBump( vec3 pos, vec3 n, float h ) {
  vec3 px = dFdx( pos );
  vec3 py = dFdy( pos );
  vec3 r1 = cross( py, n );
  vec3 r2 = cross( n, px );
  float det = dot( px, r1 );
  vec3 g = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
  return normalize( abs( det ) * n - g );
}
vec3 dwToWorld( vec3 v ) { return ( vec4( v, 0.0 ) * viewMatrix ).xyz; }
vec3 dwToView( vec3 v ) { return ( viewMatrix * vec4( v, 0.0 ) ).xyz; }
`;

const DECK_COLOR = `
vec2 dwAt = vDeckXZ;
vec4 dwDeck = texture2D( uDeckAo, dwAt / uDeckSize + 0.5 );
vec4 dwBig = texture2D( uNoise, dwAt * 0.0137 );
vec4 dwMarks = texture2D( uMarks, mat2( 0.819, 0.574, -0.574, 0.819 ) * dwAt / 7.3 );
vec4 dwGrain = texture2D( uGrain, dwAt / 0.93 );
dwShade = texture2D( uDeckShade, dwAt / uDeckSize + 0.5 ).r;

vec2 dwUv = vMapUv;
vec2 dwDx = dFdx( vMapUv );
vec2 dwDy = dFdy( vMapUv );
if ( uCut.x > 0.5 ) {
  dwUv = dwCut( vMapUv * uCutBy.x, dwBig.g * 0.94 + dwMarks.r * 0.06 ) / uCutBy.x;
  dwDx = dwSpin * dwDx;
  dwDy = dwSpin * dwDy;
}
vec4 dwTexel = textureGrad( map, dwUv, dwDx, dwDy );
vec3 dwSkin = dwTexel.rgb;
float dwH = mix( 0.6, dwTexel.a, uSkin.w );

// Boots: the routes shine or go bald, first where the surface is highest
float dwTread = smoothstep( 0.2, 0.78, dwDeck.b + ( dwMarks.r - 0.5 ) * 0.4 + ( dwBig.b - 0.5 ) * 0.5 );
float dwIdle = 1.0 - smoothstep( 0.04, 0.42, dwDeck.b + ( dwMarks.a - 0.5 ) * 0.22 );
float dwWorn = dwTread * smoothstep( 0.22, 0.6, dwH ) * ( 0.72 + 0.5 * dwMarks.r );
dwSkin = mix( dwSkin, uWorn.rgb * ( 0.8 + 0.4 * dwGrain.b ), dwWorn * uWorn.a );

// Dirt: a mop never reaches the wall or the joints
float dwWall = dwDeck.a * 3.2;
float dwCorner = 1.0 - smoothstep( 0.0, 0.3 + dwMarks.r * 1.25, dwWall - 0.06 );
float dwJoint = ( 1.0 - smoothstep( 0.12, 0.52, dwH ) ) * uSkin.w;
float dwDirt = uWear.y * ( dwCorner * 0.8 + 0.3 * smoothstep( 0.5, 0.9, dwBig.r * 0.5 + dwMarks.r * 0.42 ) * ( 1.0 - dwTread ) );
dwDirt = clamp( dwDirt + dwJoint * ( dwDirt + 0.3 * uWear.y ) + dwGrain.a * dwIdle * uWear.y * 0.35, 0.0, 1.0 );
dwSkin = mix( dwSkin, dwSkin * vec3( 0.36, 0.31, 0.26 ) + vec3( 0.006, 0.005, 0.004 ), dwDirt * 0.86 );

// Heels and crates, only where there were any
float dwScuff = dwMarks.g * smoothstep( 0.12, 0.5, dwDeck.b ) * uWear.y;
dwSkin *= 1.0 - dwScuff * 0.42;

// No large floor has one colour, and none is quite flat
dwSkin *= ( 0.86 + 0.28 * dwBig.g ) * ( 1.0 + ( dwGrain.b - 0.5 ) * 0.22 * uSkin.y );

// Dust: wherever nobody walks, thin over what stands high
float dwDust = uWear.z * dwIdle * ( 0.35 + 0.65 * smoothstep( 0.2, 0.85, dwMarks.a * 0.7 + dwBig.a * 0.3 ) ) * ( 1.0 - dwCorner * 0.35 );
dwSkin = mix( dwSkin, vec3( 0.235, 0.212, 0.182 ) * ( 0.8 + 0.4 * dwMarks.a ), dwDust * 0.5 );

// Water stands in the low places; the deck round it is damp
float dwWater = 0.0;
float dwDamp = 0.0;
if ( uWear.x > 0.01 ) {
  float pool = dwBig.g * 0.62 + dwBig.a * 0.16 + dwMarks.r * 0.22 - ( dwH - 0.5 ) * 0.07 * uSkin.w;
  float rim = 0.77 - uWear.x * 0.2;
  dwWater = smoothstep( rim, rim + 0.014, pool );
  dwDamp = smoothstep( rim - 0.065, rim + 0.006, pool );
  dwSkin *= mix( vec3( 1.0 ), vec3( 0.5, 0.52, 0.54 ), dwDamp );
  dwSkin = mix( dwSkin, dwSkin * vec3( 0.56, 0.61, 0.66 ), dwWater );
  dwDust *= 1.0 - dwDamp;
}

// Resin: ropes reach out from the breach, a stain runs ahead of them, a crust fills in behind
float dwResin = 0.0;
float dwCrust = 0.0;
float dwThick = 0.0;
if ( dwDeck.g > 0.02 ) {
  dwCrust = texture2D( uMarks, dwAt / 3.1 ).b;
  float reach = dwDeck.g * 1.48 - 0.44 - dwBig.b * 0.5 - dwMarks.r * 0.3 + ( dwCrust - 0.4 ) * 0.52;
  dwResin = smoothstep( 0.0, 0.055, reach + ( 0.5 - dwH ) * 0.12 );
  dwThick = smoothstep( 0.0, 0.42, reach );
  float stain = smoothstep( -0.26, 0.02, reach );
  dwSkin = mix( dwSkin, dwSkin * vec3( 0.44, 0.31, 0.23 ), stain * 0.82 );
  vec3 amber = vec3( 0.09, 0.036, 0.013 );
  vec3 deep = mix( vec3( 0.008, 0.006, 0.008 ), vec3( 0.036, 0.021, 0.016 ), dwCrust * dwCrust );
  dwSkin = mix( dwSkin, mix( amber * ( 0.45 + 0.8 * dwCrust ), deep, smoothstep( 0.0, 0.28, dwThick ) ), dwResin * ( 0.82 + 0.18 * dwThick ) );
  dwWater *= 1.0 - dwResin;
}

// Look down through a grating: pipes on a dark floor, lit through the holes
float dwHole = 0.0;
if ( uSkin.z > 0.0 ) {
  dwHole = ( 1.0 - smoothstep( 0.06, 0.2, dwTexel.a ) ) * ( 1.0 - dwResin );
  if ( dwHole > 0.01 ) {
    vec3 look = vSlPos - cameraPosition;
    vec2 below = dwAt + look.xz * ( uSkin.z / max( 0.12, -look.y ) );
    vec2 shift = ( below - dwAt ) * uCutBy.x;
    float light = textureGrad( map, dwUv + dwSpin * ( below - dwAt ) / uCutBy.x, dwDx * 2.5, dwDy * 2.5 ).a;
    float pipe = abs( fract( below.x / 0.9 ) - 0.32 ) * 5.0;
    float thin = abs( fract( below.x / 0.9 + 0.32 ) - 0.02 ) * 12.0;
    vec3 under = vec3( 0.022, 0.021, 0.02 );
    under = mix( under, vec3( 0.115, 0.05, 0.026 ) * sqrt( max( 0.0, 1.0 - thin * thin ) ), step( thin, 1.0 ) );
    under = mix( under, vec3( 0.075, 0.08, 0.08 ) * sqrt( max( 0.0, 1.0 - pipe * pipe ) ), step( pipe, 1.0 ) );
    dwSkin = mix( dwSkin, under * ( 1.0 - 0.8 * smoothstep( 0.1, 0.3, light ) ), dwHole );
  }
}
diffuseColor.rgb *= dwSkin * dwDeck.r * dwShade;
`;

const DECK_ROUGH = `
float roughnessFactor = roughness;
vec4 texelRoughness = textureGrad( roughnessMap, dwUv, dwDx, dwDy );
roughnessFactor *= texelRoughness.g;
roughnessFactor = mix( roughnessFactor, uSkin.x, dwWorn * min( 1.0, uWorn.a * 1.5 ) );
roughnessFactor += ( dwGrain.b - 0.5 ) * 0.16 * uSkin.y + dwScuff * 0.2;
roughnessFactor = mix( roughnessFactor, 0.92, max( dwDirt * 0.75, dwDust * 0.8 ) );
roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.55, dwDamp );
roughnessFactor = mix( roughnessFactor, 0.025, dwWater );
roughnessFactor = mix( roughnessFactor, 0.26 + 0.28 * dwCrust + 0.16 * dwGrain.b, dwResin );
roughnessFactor = clamp( mix( roughnessFactor, 0.85, dwHole ), 0.025, 1.0 );
`;

const DECK_METAL = `
float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
  metalnessFactor *= texelRoughness.b;
#endif
metalnessFactor *= 1.0 - max( max( dwResin, max( dwHole, dwWater ) ), max( dwDirt * 0.8, dwDust * 0.7 ) );
`;

const DECK_NORMAL = `
vec3 mapN = textureGrad( normalMap, dwUv, dwDx, dwDy ).xyz * 2.0 - 1.0;
mapN.xy = ( mapN.xy * dwSpin ) * normalScale * ( 1.0 - 0.45 * dwDust ) * ( 1.0 - 0.8 * dwThick );
normal = normalize( tbn * mapN );
{
  vec3 up = dwToWorld( normal );
  vec2 grit = ( dwGrain.rg - 0.502 ) * uSkin.y * ( 0.34 + 0.2 * dwDirt );
  if ( dwResin > 0.01 ) {
    // Which way the ropes slope
    float e = 0.02;
    float hx = texture2D( uMarks, ( dwAt + vec2( e, 0.0 ) ) / 3.1 ).b;
    float hz = texture2D( uMarks, ( dwAt + vec2( 0.0, e ) ) / 3.1 ).b;
    up.xz += clamp( vec2( dwCrust - hx, dwCrust - hz ) * ( 0.75 + 1.35 * dwThick ), vec2( -0.62 ), vec2( 0.62 ) ) * dwResin;
    grit *= 0.45;
  }
  up.xz += grit;
  if ( dwWater > 0.01 ) {
    vec2 still = vec2( 0.0 );
    vec2 cell = floor( dwAt / 3.4 );
    vec4 r = dwHash( cell + 40.0 );
    if ( r.z > 0.45 ) {
      vec2 away = dwAt - ( cell + 0.3 + 0.4 * r.xy ) * 3.4;
      float d = length( away );
      float age = fract( uDeckTime * ( 0.22 + 0.2 * r.w ) + r.x );
      float front = d - age * 1.05;
      still = away / max( d, 0.01 ) * sin( front * 62.0 ) * exp( -front * front * 90.0 ) * ( 1.0 - age ) * ( 1.0 - age ) * 0.16;
    }
    up = mix( up, vec3( still.x, 1.0, still.y ), dwWater );
  }
  normal = normalize( dwToView( mix( up, vec3( 0.0, 1.0, 0.0 ), dwHole ) ) );
  // Water climbs a little at its rim, resin a lot
  float swell = dwWater * 0.003 + dwResin * 0.008 * ( 1.0 - dwThick );
  if ( dwWater * ( 1.0 - dwWater ) + dwResin * ( 1.0 - dwResin ) > 0.02 ) normal = dwBump( - vViewPosition, normal, swell );
}
`;

/** Polished floors and puddles show the lamps across the room, as far as the baked light knows about them */
const DECK_GLOW = `
{
  float gloss = 1.0 - material.roughness;
  gloss = gloss * gloss * ( 1.0 - dwHole ) * ( 1.0 - dwResin * 0.75 );
  if ( gloss > 0.16 ) {
    vec3 bounce = dwToWorld( reflect( - geometryViewDir, normal ) );
    vec3 glow = slSample( vSlPos + bounce * vec3( 7.0, 5.2, 7.0 ) );
    // Keep only genuine bright lamp pools in the reflection, so puddles stay dark away from lamps
    float lum = dot( glow, vec3( 0.333 ) );
    vec3 hi = glow * smoothstep( 0.18, 0.95, lum ) * mix( 0.42, 0.58, dwWater );
    vec3 brdf = EnvironmentBRDF( normal, geometryViewDir, material.specularColor, material.specularF90, material.roughness );
    reflectedLight.indirectSpecular += hi * gloss * brdf;
  }
}
reflectedLight.indirectSpecular *= dwShade * dwShade * dwDeck.r * mix( 1.0, 0.55, dwResin );
reflectedLight.directSpecular *= ( 0.3 + 0.7 * dwShade ) * mix( 1.0, 0.75, dwResin );
`;

/** Lays a deck: the covering of the material, cut so that it never repeats, and everything that happened to it */
export function applyDeckWear(mat: THREE.MeshStandardMaterial, wear: DeckWear): void {
  const shade: { value: THREE.Texture } = { value: bright };
  deckShades.set(mat, shade);
  const covering = mat.userData.covering as DeckCovering | undefined;
  const recipe = covering?.recipe;
  const look = covering?.look;
  const cut = recipe?.shuffle;
  const worn = recipe?.worn ?? { color: 0x8a8a88, amount: covering ? 0 : 0.3, rough: covering ? 0.5 : 0.42 };
  const wet = look?.wet ?? (!recipe || recipe.wet ? wear.wetness : 0);
  const tint = new THREE.Color(worn.color);
  const grime = deckGrime();
  const uniforms = {
    uDeckAo: { value: wear.ao },
    uDeckSize: { value: wear.size },
    uDeckShade: shade,
    uDeckTime: deckTime,
    uNoise: { value: wear.noise },
    uMarks: { value: grime.marks },
    uGrain: { value: grime.grain },
    uWear: { value: new THREE.Vector3(wet, look?.grime ?? wear.grime, wear.dust) },
    uCut: { value: new THREE.Vector4(cut ? CUTS[cut.kind] : 0, cut?.w ?? 1, cut?.h ?? 1, cut?.shift ?? 0) },
    uCutBy: { value: new THREE.Vector4(recipe?.size ?? 1, cut?.step?.[0] ?? 1, cut?.step?.[1] ?? 1, cut?.turn ? 1 : 0) },
    uWorn: { value: new THREE.Vector4(tint.r, tint.g, tint.b, worn.amount) },
    uSkin: { value: new THREE.Vector4(worn.rough, recipe?.grain ?? 0.8, recipe?.deep ?? 0, covering ? 1 : 0) },
  };
  mat.customProgramCacheKey = () => 'xenocrypt-deck-wear';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDeckXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeckXZ = (modelMatrix * vec4(position, 1.0)).xz;');
    injectSectorLight(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + DECK_PARS)
      .replace('#include <map_fragment>', DECK_COLOR)
      .replace('#include <roughnessmap_fragment>', DECK_ROUGH)
      .replace('#include <metalnessmap_fragment>', DECK_METAL)
      .replace('#include <normal_fragment_maps>', DECK_NORMAL)
      .replace('#include <aomap_fragment>', DECK_GLOW);
  };
}

/** Streaks and grime for walls, pipes and set pieces */
export function applyWallWear(mat: THREE.MeshStandardMaterial, noise: THREE.Texture, grime: number): void {
  mat.customProgramCacheKey = () => 'xenocrypt-wall-wear';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noise };
    shader.uniforms.uGrime = { value: grime };
    injectSectorLight(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;\nuniform float uGrime;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float wwAlong = vSlPos.x * 0.72 + vSlPos.z * 0.69;
        float wwCross = vSlPos.x * 0.69 - vSlPos.z * 0.72;
        vec4 wwBig = texture2D(uNoise, vec2(wwAlong * 0.021, vSlPos.y * 0.03 + wwCross * 0.013));
        vec4 wwRun = texture2D(uNoise, vec2(wwAlong * 0.17 + wwCross * 0.05, vSlPos.y * 0.017));
        float wwDirt = smoothstep(0.44, 0.74, wwBig.r * 0.55 + wwRun.g * 0.5) * uGrime;
        diffuseColor.rgb *= mix(1.08, 0.36, wwDirt);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 0.82, 0.58), wwDirt * smoothstep(0.5, 0.7, wwRun.b));`
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + wwDirt * 0.25, 0.05, 1.0);');
  };
}
