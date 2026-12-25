import * as THREE from 'three';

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
varying vec3 vSlPos;
uniform highp sampler3D uSlMap;
uniform vec2 uSlSize;
uniform vec2 uSlRange;
uniform float uSlPower;
uniform vec3 uSlAlarm;
${LANTERNS}
vec3 slSample( vec3 p ) {
  vec4 s = texture( uSlMap, vec3( p.x / uSlSize.x + 0.5, p.z / uSlSize.y + 0.5, ( p.y - uSlRange.x ) * uSlRange.y ) );
  return s.rgb * uSlPower + s.a * uSlAlarm * slLit( p );
}
float slLevel( vec3 p ) { return dot( slSample( p ), vec3( 0.333 ) ); }
`;

const FRAGMENT_LIGHT = `
#include <lights_fragment_begin>
vec3 slAmbient = vec3( 0.0 );
{
  vec3 slN = ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz;
  vec3 slP = vSlPos + vec3( slN.x * 0.75, slN.y * 0.5, slN.z * 0.75 );
  vec3 slL = slSample( slP );
  float slLum = dot( slL, vec3( 0.333 ) );
  vec3 slG = vec3(
    slLevel( slP + vec3( 1.1, 0.0, 0.0 ) ) - slLevel( slP - vec3( 1.1, 0.0, 0.0 ) ),
    slLevel( slP + vec3( 0.0, 1.5, 0.0 ) ) - slLevel( slP - vec3( 0.0, 1.5, 0.0 ) ),
    slLevel( slP + vec3( 0.0, 0.0, 1.1 ) ) - slLevel( slP - vec3( 0.0, 0.0, 1.1 ) )
  ) / ( slLum + 0.03 ) * 1.6;
  slG /= max( 1.0, length( slG ) / 1.8 );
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
 * whole reflection all the same, for nine lamps in every pixel. Asking first gives the same picture for a third less.
 */
function leanLights(): void {
  const add = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const faces = 'lampFaces( directLight.direction, geometryNormal, geometryClearcoatNormal )';
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  THREE.ShaderChunk.lights_fragment_begin = chunk
    .replaceAll(add, `if ( directLight.visible && ${faces} ) { ${add} }`)
    .replaceAll('( directLight.visible && receiveShadow )', `( directLight.visible && receiveShadow && ${faces} )`);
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

let installed = false;

/** Call once, before any material is compiled */
export function installSectorLighting(): void {
  if (installed) return;
  installed = true;
  const dark = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
  dark.needsUpdate = true;
  sectorLight.uSlMap.value = dark;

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
