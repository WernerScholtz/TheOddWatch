import * as THREE from 'three';

/** As many lamps as may burn in one picture, see `DynamicPointLightPool` */
export const LAMPS = 9;

/**
 * Baked sector lighting shared by every PBR material in the game.
 *
 * A sector holds hundreds of lamps, screens and signs; real point lights would melt the GPU.
 * `world/lightBake.ts` adds them up into a coarse 3D grid of light in the air, with walls and tall
 * props casting soft shadows. Every `MeshStandardMaterial` samples it by world position and turns the
 * local gradient into a light direction, so aliens, PATCH and turrets are lit by, and gleam under,
 * the lamps around them at a constant cost.
 *
 * RGB = work lights, A = emergency beacons (only lit during an alert), or on a map of lanterns the light of those, as
 * far as `uSlFront` says they burn.
 *
 * Materials with their own `onBeforeCompile` must call `injectSectorLight(shader)` themselves.
 */
export const sectorLight = {
  uSlMap: { value: null as THREE.Texture | null },
  /** Where that light comes from: lamps in the lower half of the layers, beacons or lanterns in the upper */
  uSlWay: { value: null as THREE.Texture | null },
  /** Lamps that burn: how many, where from the camera and how far they reach (w), colour and how fast they fade (w) */
  uSlLamps: { value: 0 },
  uSlLampAt: { value: new Float32Array(LAMPS * 4) },
  uSlLampColor: { value: new Float32Array(LAMPS * 4) },
  /** Depth seen from the one light that throws shadows, see `giveShadowMap` */
  uSlShadow: { value: null as THREE.Texture | null },
  uSlSize: { value: new THREE.Vector2(1, 1) },
  /** Bottom of the grid, and one over its height */
  uSlRange: { value: new THREE.Vector2(0, 1) },
  /** Work light level: 1 = normal, lower while the ship runs on emergency power */
  uSlPower: { value: 1 },
  /** Emergency beacon colour, premultiplied by its current pulse */
  uSlAlarm: { value: new THREE.Color(0, 0, 0) },
  /** Lanterns burn up to this distance (z) from a point (x, y are world x, z), and up to this height (w) */
  uSlFront: { value: new THREE.Vector4(0, 0, 1e5, 1e5) },
  /** The same for those that were lit before */
  uSlKept: { value: new THREE.Vector4(0, 0, 0, -1e5) },
  /** How bright those that burn are: 1 as usual. Read by whoever sets `uSlAlarm`. */
  uSlFeast: { value: 1 },
};

type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

/** 0 to 1: whether the lanterns of a place burn yet */
export const LANTERNS = `
uniform vec4 uSlFront, uSlKept;
float slReach( vec4 f, vec3 p ) {
  return ( 1.0 - smoothstep( f.w - 0.7, f.w + 0.7, p.y ) ) * ( 1.0 - smoothstep( f.z - 5.0, f.z + 5.0, distance( p.xz, f.xy ) ) );
}
float slLit( vec3 p ) {
  return max( slReach( uSlFront, p ), slReach( uSlKept, p ) );
}
`;

const FRAGMENT_PARS = `
#define SL_LIT
varying vec3 vSlPos;
uniform highp sampler3D uSlMap;
uniform highp sampler3D uSlWay;
uniform highp sampler2DShadow uSlShadow;
uniform int uSlLamps;
uniform vec4 uSlLampAt[ ${LAMPS} ];
uniform vec4 uSlLampColor[ ${LAMPS} ];
uniform vec2 uSlSize;
uniform vec2 uSlRange;
uniform float uSlPower;
uniform vec3 uSlAlarm;
${LANTERNS}
/**
 * Three by three soft shadow steps, each blended with its neighbours: four looks with the filter of the graphics card
 * give exactly what sixteen without it do
 */
float slShadow( float bias, float strength, vec4 at ) {
  vec3 p = at.xyz / at.w;
  p.z += bias;
  if ( any( lessThan( p.xy, vec2( 0.0 ) ) ) || any( greaterThan( p, vec3( 1.0 ) ) ) ) return 1.0;
  vec2 size = vec2( textureSize( uSlShadow, 0 ) );
  vec2 q = p.xy * size + 0.5;
  vec2 f = fract( q );
  vec2 base = floor( q ) - 0.5;
  vec4 near = vec4( 2.0 - f, 1.0 + f );
  vec4 from = vec4( base - 1.0 + 1.0 / near.xy, base + 1.0 + f / near.zw ) / size.xyxy;
  float lit = near.x * near.y * texture( uSlShadow, vec3( from.xy, p.z ) )
    + near.z * near.y * texture( uSlShadow, vec3( from.zy, p.z ) )
    + near.x * near.w * texture( uSlShadow, vec3( from.xw, p.z ) )
    + near.z * near.w * texture( uSlShadow, vec3( from.zw, p.z ) );
  return mix( 1.0, lit / 9.0, strength );
}
vec3 slCell( vec3 p ) { return vec3( p.x / uSlSize.x + 0.5, p.z / uSlSize.y + 0.5, ( p.y - uSlRange.x ) * uSlRange.y ); }
/** Light at a point in the air */
vec3 slSample( vec3 p ) {
  vec4 s = texture( uSlMap, slCell( p ) );
  return s.rgb * uSlPower + s.a * uSlAlarm * slLit( p );
}
/** A direction out of the grid, up to 1.8 long. part: 0 for the lamps, 0.5 for beacons and lanterns */
vec3 slWay( vec3 cell, float part ) {
  float rim = 1.0 / float( textureSize( uSlWay, 0 ).z );
  return ( texture( uSlWay, vec3( cell.xy, clamp( cell.z * 0.5, rim * 0.5, 0.5 - rim * 0.5 ) + part ) ).xyz * 2.0 - 1.0 ) * 1.8;
}
`;

/**
 * Lamps are kept from the library, which writes the whole reflection out once for every one of them. That much code
 * slows down every pixel, also where no lamp burns. This way there is one of it, and dark lamps are not even asked.
 */
const FRAGMENT_LIGHT = `
#include <lights_fragment_begin>
for ( int i = 0; i < uSlLamps; i ++ ) {
  vec4 lampAt = uSlLampAt[ i ];
  vec3 way = lampAt.xyz - geometryPosition;
  if ( dot( way, way ) < lampAt.w * lampAt.w && lampFaces( way, geometryNormal, geometryClearcoatNormal ) ) {
    vec4 lampColor = uSlLampColor[ i ];
    float far = length( way );
    IncidentLight lamp;
    lamp.direction = way / far;
    lamp.color = lampColor.rgb * getDistanceAttenuation( far, lampAt.w, lampColor.w );
    lamp.visible = true;
    RE_Direct( lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
}
vec3 slAmbient = vec3( 0.0 );
{
  vec3 slN = ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz;
  vec3 slP = vSlPos + vec3( slN.x * 0.75, slN.y * 0.5, slN.z * 0.75 );
  vec3 slAt = slCell( slP );
  vec4 slRaw = texture( uSlMap, slAt );
  vec3 slL = slRaw.rgb * uSlPower;
  vec3 slG = slWay( slAt, 0.0 );
  if ( slRaw.a > 0.0 && uSlAlarm.r + uSlAlarm.g + uSlAlarm.b > 0.0 ) {
    vec3 more = slRaw.a * uSlAlarm * slLit( slP );
    float a = dot( slL, vec3( 0.333 ) ) + 0.03;
    float b = dot( more, vec3( 0.333 ) );
    slG = ( slG * a + slWay( slAt, 0.5 ) * b ) / ( a + b );
    slL += more;
  }
  // Above the grid only spill arrives
  float slHigh = smoothstep( 0.0, 9.0, vSlPos.y - uSlRange.x - 1.0 / uSlRange.y );
  vec3 slDir = normalize( vec3( slG.x, 0.5 + slG.y, slG.z ) );
  slL *= mix( 1.0, 0.25, slHigh );
  IncidentLight slLight;
  slLight.color = slL * 2.1;
  slLight.direction = normalize( ( viewMatrix * vec4( slDir, 0.0 ) ).xyz );
  slLight.visible = true;
  RE_Direct( slLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  slAmbient = slL * ( 1.05 + 0.1 * slN.y + 0.75 * ( 1.0 - abs( slN.y ) ) );
}
irradiance += slAmbient;
`;

export function injectSectorLight(shader: Shader): void {
  if (shader.fragmentShader.includes('vSlPos')) return;
  Object.assign(shader.uniforms, sectorLight);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSlPos;')
    .replace('#include <fog_vertex>', '#include <fog_vertex>\nvSlPos = cameraPosition + ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + FRAGMENT_PARS)
    .replace('#include <lights_fragment_begin>', FRAGMENT_LIGHT);
}

/**
 * A light that does not reach a pixel, is off or stands behind the surface adds nothing, but the library works out its
 * whole reflection all the same. Asking first gives the same picture for a third less.
 */
function leanLights(): void {
  const must = (from: string, to: string): void => {
    const before = THREE.ShaderChunk.lights_fragment_begin;
    THREE.ShaderChunk.lights_fragment_begin = before.replaceAll(from, to);
    if (before === THREE.ShaderChunk.lights_fragment_begin) console.error(`Lighting: the library no longer has "${from}"`);
  };
  const add = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const faces = 'lampFaces( directLight.direction, geometryNormal, geometryClearcoatNormal )';
  must(add, `if ( directLight.visible && ${faces} ) { ${add} }`);
  must('( directLight.visible && receiveShadow )', `( directLight.visible && receiveShadow && ${faces} )`);
  const sun =
    'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
  must(sun, `
#ifdef SL_LIT
slShadow( directionalLightShadow.shadowBias, directionalLightShadow.shadowIntensity, vDirectionalShadowCoord[ i ] )
#else
${sun}
#endif
`);
  THREE.ShaderChunk.lights_pars_begin += `
bool lampFaces( const in vec3 l, const in vec3 n, const in vec3 coat ) {
  #ifdef USE_CLEARCOAT
    return dot( n, l ) > 0.0 || dot( coat, l ) > 0.0;
  #else
    return dot( n, l ) > 0.0;
  #endif
}
`;
}

/**
 * Shadows of a directional light as a depth texture the graphics card compares and blends by itself. Every light that
 * throws shadows on lit materials needs one: hand its `depthTexture` to `sectorLight.uSlShadow` before drawing. Set the
 * camera of the shadow first, it is only read here.
 */
export function giveShadowMap(light: THREE.DirectionalLight, size: number): void {
  const { shadow } = light;
  shadow.map?.dispose();
  shadow.mapSize.set(size, size);
  const depth = new THREE.DepthTexture(size, size);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  shadow.map = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth });
  // The library does this when it makes the map itself
  shadow.camera.updateProjectionMatrix();
}

let installed = false;

/** Call once, before any material is compiled */
export function installSectorLighting(): void {
  if (installed) return;
  installed = true;
  const dark = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
  dark.needsUpdate = true;
  sectorLight.uSlMap.value = dark;
  const nowhere = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 255, 128, 128, 128, 255]), 1, 1, 2);
  nowhere.needsUpdate = true;
  sectorLight.uSlWay.value = nowhere;

  THREE.Material.prototype.onBeforeCompile = function sectorLit(this: THREE.Material, shader) {
    if ((this as THREE.MeshStandardMaterial).isMeshStandardMaterial) injectSectorLight(shader);
  };

  leanLights();

  // Ground haze: fog that pools near the deck and thins out towards the ceiling
  THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying float vFogY;
#endif`;
  THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogY = cameraPosition.y + dot( mvPosition.xyz, viewMatrix[ 1 ].xyz );
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying float vFogY;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogDist = fogDensity * vFogDepth;
    float fogTop = max( cameraPosition.y, 0.0 ) * 0.16;
    float fogEnd = max( vFogY, -3.0 ) * 0.16;
    float fogSpan = fogTop - fogEnd;
    float fogLow = abs( fogSpan ) < 0.01 ? exp( - fogTop ) : ( exp( - fogEnd ) - exp( - fogTop ) ) / fogSpan;
    float fogFactor = 1.0 - exp( - fogDist * fogDist - fogDist * fogLow * 0.85 );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;
}
