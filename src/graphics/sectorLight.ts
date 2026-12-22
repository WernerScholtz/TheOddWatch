import * as THREE from 'three';

/**
 * Baked sector lighting shared by every PBR material in the game.
 *
 * A sector holds a hundred or more lamps; real point lights would melt the GPU.
 * `world/sectorLamps.ts` bakes them into one irradiance map over the floor plan, with walls
 * casting soft shadows. Every `MeshStandardMaterial` samples it by world position and turns the
 * local gradient into a light direction, so aliens, PATCH and turrets are lit by, and gleam under,
 * the lamps around them at a constant cost.
 *
 * RGB = work lights, A = emergency beacons (only lit during an alert).
 *
 * Materials with their own `onBeforeCompile` must call `injectSectorLight(shader)` themselves.
 */
export const sectorLight = {
  uSlMap: { value: null as THREE.Texture | null },
  uSlSize: { value: new THREE.Vector2(1, 1) },
  /** Work light level: 1 = normal, lower while the ship runs on emergency power */
  uSlPower: { value: 1 },
  /** Emergency beacon colour, premultiplied by its current pulse */
  uSlAlarm: { value: new THREE.Color(0, 0, 0) },
};

type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

const FRAGMENT_PARS = `
varying vec3 vSlPos;
uniform sampler2D uSlMap;
uniform vec2 uSlSize;
uniform float uSlPower;
uniform vec3 uSlAlarm;
vec3 slSample( vec2 uv ) {
  vec4 s = texture2D( uSlMap, uv );
  return s.rgb * uSlPower + s.a * uSlAlarm;
}
`;

const FRAGMENT_LIGHT = `
#include <lights_fragment_begin>
vec3 slAmbient = vec3( 0.0 );
{
  vec3 slN = ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz;
  vec2 slUv = ( vSlPos.xz + slN.xz * 1.1 ) / uSlSize + 0.5;
  vec2 slE = vec2( 1.7 ) / uSlSize;
  vec3 slL = slSample( slUv );
  float slLum = dot( slL, vec3( 0.333 ) );
  float slX = dot( slSample( slUv + vec2( slE.x, 0.0 ) ), vec3( 0.333 ) ) - dot( slSample( slUv - vec2( slE.x, 0.0 ) ), vec3( 0.333 ) );
  float slZ = dot( slSample( slUv + vec2( 0.0, slE.y ) ), vec3( 0.333 ) ) - dot( slSample( slUv - vec2( 0.0, slE.y ) ), vec3( 0.333 ) );
  vec2 slG = vec2( slX, slZ ) / ( slLum + 0.04 ) * 1.5;
  slG /= max( 1.0, length( slG ) / 1.7 );
  // Lamps hang about 8 m up: surfaces far above them only catch spill
  float slHigh = smoothstep( 7.0, 20.0, vSlPos.y );
  vec3 slDir = normalize( vec3( slG.x, mix( 1.0, -0.4, slHigh ), slG.y ) );
  slL *= mix( 1.0, 0.16, slHigh );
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

let installed = false;

/** Call once, before any material is compiled */
export function installSectorLighting(): void {
  if (installed) return;
  installed = true;
  const dark = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  dark.needsUpdate = true;
  sectorLight.uSlMap.value = dark;

  THREE.Material.prototype.onBeforeCompile = function sectorLit(this: THREE.Material, shader) {
    if ((this as THREE.MeshStandardMaterial).isMeshStandardMaterial) injectSectorLight(shader);
  };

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
