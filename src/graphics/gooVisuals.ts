import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { injectSectorLight } from './sectorLight';

export type GooEffectKind = 'damage' | 'slow' | 'both';

export interface GooPalette {
  body: string;
  bright: string;
  dark: string;
  emissive: number;
}

export function getGooPalette(kind: GooEffectKind): GooPalette {
  if (kind === 'slow') {
    return {
      body: '#16c9d9',
      bright: '#6ef7ff',
      dark: '#074857',
      emissive: 0x0a6c7a,
    };
  }
  if (kind === 'both') {
    return {
      body: '#9b35d6',
      bright: '#dc7cff',
      dark: '#330c4e',
      emissive: 0x52157a,
    };
  }
  // Corrosive lime acid
  return {
    body: '#6ed119',
    bright: '#c5ff3c',
    dark: '#234a06',
    emissive: 0x3b7a08,
  };
}

function seededRand(seed: number): () => number {
  let s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return () => {
    s = Math.sin(s * 93.9898 + 47.123) * 43758.5453;
    return s - Math.floor(s);
  };
}

/**
 * Generates an organic, slightly domed 3D liquid splatter geometry (zero perfect circles!)
 * with flowing radial lobes, stretched tendrils, and scattered satellite droplets.
 */
export function createGooSplatterGeometry(seed: number, radius: number): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const segs = 56;
  const rings = 5;

  // Multi-harmonic organic lobe profile + discrete tendril spikes
  const f1 = 2 + Math.floor(rand() * 2);
  const f2 = 4 + Math.floor(rand() * 3);
  const f3 = 7 + Math.floor(rand() * 4);
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const p3 = rand() * Math.PI * 2;

  const tendrilCount = 6 + Math.floor(rand() * 5);
  const tendrils: Array<{ ang: number; width: number; amp: number }> = [];
  for (let i = 0; i < tendrilCount; i++) {
    tendrils.push({
      ang: (i / tendrilCount) * Math.PI * 2 + (rand() - 0.5) * 0.55,
      width: 0.14 + rand() * 0.18,
      amp: 0.16 + rand() * 0.34,
    });
  }

  const evalEdgeRadius = (ang: number): number => {
    let r =
      0.74 +
      0.14 * Math.sin(ang * f1 + p1) +
      0.09 * Math.sin(ang * f2 + p2) +
      0.055 * Math.cos(ang * f3 + p3);
    for (let i = 0; i < tendrils.length; i++) {
      const td = tendrils[i];
      let d = ang - td.ang;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const g = Math.exp(-(d * d) / (2 * td.width * td.width));
      r += td.amp * g;
    }
    return radius * Math.max(0.46, Math.min(1.22, r));
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const edgeAttrs: number[] = [];
  const indices: number[] = [];

  const maxSpan = radius * 1.32;

  const addBlob = (
    cx: number,
    cz: number,
    getR: (ang: number) => number,
    blobSegs: number,
    blobRings: number,
    domeH: number
  ) => {
    const baseVertex = positions.length / 3;
    // Center vertex
    positions.push(cx, domeH, cz);
    uvs.push(0.5 + cx / (maxSpan * 2), 0.5 + cz / (maxSpan * 2));
    edgeAttrs.push(0);

    for (let ri = 1; ri <= blobRings; ri++) {
      const t = ri / blobRings;
      // Smooth liquid meniscus profile: plump thick interior, rounded slope down at rim
      const y = domeH * Math.pow(Math.max(0, 1 - t * t), 0.65) + (ri === blobRings ? 0.002 : 0.008);
      for (let si = 0; si < blobSegs; si++) {
        const ang = (si / blobSegs) * Math.PI * 2;
        const edgeR = getR(ang);
        const px = cx + Math.cos(ang) * edgeR * t;
        const pz = cz + Math.sin(ang) * edgeR * t;
        positions.push(px, y, pz);
        uvs.push(0.5 + px / (maxSpan * 2), 0.5 + pz / (maxSpan * 2));
        edgeAttrs.push(t);
      }
    }

    // Center fan
    for (let si = 0; si < blobSegs; si++) {
      const next = (si + 1) % blobSegs;
      indices.push(baseVertex, baseVertex + 1 + next, baseVertex + 1 + si);
    }

    // Outer rings
    for (let ri = 1; ri < blobRings; ri++) {
      const r0 = baseVertex + 1 + (ri - 1) * blobSegs;
      const r1 = baseVertex + 1 + ri * blobSegs;
      for (let si = 0; si < blobSegs; si++) {
        const next = (si + 1) % blobSegs;
        indices.push(r0 + si, r0 + next, r1 + si);
        indices.push(r0 + next, r1 + next, r1 + si);
      }
    }
  };

  // Main organic flowing puddle
  addBlob(0, 0, evalEdgeRadius, segs, rings, 0.055);

  // Satellite splash droplets & trailing goo flecks around the splatter perimeter
  const dropCount = 7 + Math.floor(rand() * 5);
  for (let i = 0; i < dropCount; i++) {
    const ang = rand() * Math.PI * 2;
    const baseEdge = evalEdgeRadius(ang);
    const dist = baseEdge + radius * (0.08 + rand() * 0.24);
    const dropR = radius * (0.065 + rand() * 0.11);
    const dx = Math.cos(ang) * dist;
    const dz = Math.sin(ang) * dist;
    const squash = 1.15 + rand() * 0.45;
    const dropAngle = ang;
    addBlob(
      dx,
      dz,
      (a) => {
        const ca = Math.cos(a - dropAngle);
        const sa = Math.sin(a - dropAngle);
        return dropR * (0.85 + 0.14 * Math.sin(a * 3 + i)) * (0.72 + 0.45 * Math.hypot(ca * squash, sa * 0.72));
      },
      14,
      2,
      0.036
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edgeAttrs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** A gob of it in the air, flying towards +z: a lump that has not made up its mind, a tail and what falls off it */
export function createGobGeometry(radius: number): THREE.BufferGeometry {
  const drop = (r: number, z: number, x: number, y: number, long: number, lump: number): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(r, 18, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i).divideScalar(r);
      const wave = 1 + lump * (Math.sin(v.x * 4.1 + v.y * 2.3 + 1) * Math.cos(v.z * 3.7 - v.y * 2.1) + 0.5 * Math.sin(v.y * 7 + v.z * 5));
      // Drawn out behind, blunt in front
      const tail = v.z < 0 ? 1 - 0.55 * v.z * v.z : 1;
      p.setXYZ(i, x + v.x * wave * tail * r, y + v.y * wave * tail * r, z + v.z * wave * r * (v.z < 0 ? long : 0.95));
    }
    g.computeVertexNormals();
    return g;
  };
  const parts = [drop(radius, 0, 0, 0, 1.9, 0.13), drop(radius * 0.34, -radius * 2.7, radius * 0.3, -radius * 0.2, 1.6, 0.08), drop(radius * 0.22, -radius * 2.1, -radius * 0.55, radius * 0.35, 1.4, 0.05), drop(radius * 0.16, -radius * 3.6, -radius * 0.1, radius * 0.1, 1.5, 0)];
  return mergeGeometries(parts);
}

/** What changes on a puddle while it lies there */
interface GooFlow {
  uTime: { value: number };
  uGrow: { value: number };
  uOpacity: { value: number };
}

/** Lit like everything else round it, so a puddle belongs to the floor it lies on; `flow` is set every frame */
export type GooMaterial = THREE.MeshStandardMaterial & { flow: GooFlow };

const GOO_VERT_PARS = /* glsl */ `
  attribute float aEdge;
  uniform float uTime;
  uniform float uSeed;
  uniform float uGrow;
  varying vec2 vGooUv;
  varying float vEdge;
`;

const GOO_VERT = /* glsl */ `
  #include <begin_vertex>
  vGooUv = uv;
  vEdge = aEdge;
  // One splash that settles, and stays on the ground after that
  float settle = max( 0.0, 1.0 - uTime * 1.4 );
  transformed.xz *= uGrow;
  transformed.y += settle * ( sin( position.x * 3.4 + uTime * 14.0 + uSeed ) + cos( position.z * 3.2 - uTime * 12.0 + uSeed ) ) * 0.012 * ( 1.0 - aEdge * 0.8 );
`;

const GOO_FRAG_PARS = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform vec3 uBodyColor;
  uniform vec3 uBrightColor;
  uniform vec3 uDarkColor;
  varying vec2 vGooUv;
  varying float vEdge;

  float gooHash( vec2 p ) {
    return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453123 );
  }

  float gooNoise( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix(
      mix( gooHash( i ), gooHash( i + vec2( 1.0, 0.0 ) ), f.x ),
      mix( gooHash( i + vec2( 0.0, 1.0 ) ), gooHash( i + vec2( 1.0, 1.0 ) ), f.x ),
      f.y
    );
  }

  float gooFbm( vec2 p ) {
    float v = 0.0;
    float a = 0.5;
    for ( int i = 0; i < 4; i++ ) {
      v += a * gooNoise( p );
      p = p * 2.03 + vec2( 13.1, 7.7 );
      a *= 0.5;
    }
    return v;
  }

  /** x: marbling, 0 to 1. y: how far a blister has risen */
  vec2 gooFlow( vec2 uv ) {
    vec2 p = uv * 7.5 + vec2( uSeed * 0.37, uSeed * 0.19 );
    vec2 drift = vec2( sin( uTime * 0.25 + uSeed ) * 0.06, cos( uTime * 0.2 + uSeed * 1.3 ) * 0.05 );
    float warp = gooFbm( p + drift );
    float marble = gooFbm( p * 1.35 + vec2( warp * 1.1, -warp * 0.9 ) - drift * 0.7 );
    // Now and then a blister swells up, and is gone
    vec2 at = uv * 9.0 + vec2( uSeed * 0.7, uSeed * 0.2 );
    float who = gooHash( floor( at ) + floor( uSeed ) );
    float life = fract( uTime * 0.42 + who * 7.0 );
    float r = ( 0.1 + 0.2 * fract( who * 13.0 ) ) * smoothstep( 0.0, 0.75, life );
    float d = length( fract( at ) - 0.5 ) / max( r, 0.001 );
    float blister = step( 0.62, who ) * step( life, 0.93 ) * sqrt( max( 0.0, 1.0 - d * d ) ) * r;
    return vec2( marble * 0.72 + warp * 0.28, blister );
  }
`;

/** Colour and thickness: what is thick is deep and murky, what is thin lets the floor through */
const GOO_COLOR = /* glsl */ `
  #include <color_fragment>
  vec2 goo = gooFlow( vGooUv );
  float ragged = vEdge + ( gooNoise( vGooUv * 12.0 + uSeed ) - 0.5 ) * 0.1;
  float gooThick = sqrt( clamp( 1.0 - pow( clamp( ragged, 0.0, 1.0 ), 5.0 ), 0.0, 1.0 ) );
  // Threads of froth on something dark
  float froth = pow( 1.0 - abs( goo.x * 2.0 - 1.0 ), 7.0 );
  vec3 gooColor = mix( uDarkColor, uBodyColor, smoothstep( 0.34, 0.68, goo.x ) * 0.62 + 0.12 );
  gooColor = mix( gooColor, uBrightColor, froth * 0.42 );
  gooColor = mix( gooColor, uBodyColor, smoothstep( 0.0, 0.1, goo.y ) * 0.6 );
  gooColor = mix( gooColor, uDarkColor, smoothstep( 0.7, 0.95, vEdge ) * 0.6 );
  diffuseColor.rgb = gooColor * 0.5;
  diffuseColor.a = ( 1.0 - smoothstep( 0.93, 1.0, ragged ) ) * mix( 0.5, 0.86 + 0.1 * froth, gooThick ) * uOpacity;
  if ( diffuseColor.a < 0.02 ) discard;
`;

/** It is thick enough to stand up at its rim, and that is where the light catches */
const GOO_NORMAL = /* glsl */ `
  #include <normal_fragment_maps>
  {
    float gooHigh = gooThick * 0.1 + goo.x * 0.09 + froth * 0.012 + goo.y * 0.42;
    vec3 gooX = dFdx( vViewPosition );
    vec3 gooY = dFdy( vViewPosition );
    vec3 r1 = cross( gooY, normal );
    vec3 r2 = cross( normal, gooX );
    float det = dot( gooX, r1 );
    vec3 tilt = sign( det ) * ( dFdx( gooHigh ) * r1 + dFdy( gooHigh ) * r2 );
    normal = normalize( abs( det ) * normal + tilt );
  }
`;

/** Acid shines a little by itself: one must see it in the dark before one stands in it */
const GOO_GLOW = /* glsl */ `
  #include <emissivemap_fragment>
  totalEmissiveRadiance += gooColor * ( 0.1 + 0.3 * froth + 0.55 * smoothstep( 0.04, 0.2, goo.y ) );
`;

export function createGooFlowMaterial(kind: GooEffectKind, seed: number): GooMaterial {
  const pal = getGooPalette(kind);
  const flow: GooFlow = { uTime: { value: 0 }, uGrow: { value: 0.35 }, uOpacity: { value: 1 } };
  const look = {
    uSeed: { value: seed % 97 },
    uBodyColor: { value: new THREE.Color(pal.body) },
    uBrightColor: { value: new THREE.Color(pal.bright) },
    uDarkColor: { value: new THREE.Color(pal.dark) },
  };
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.09,
    metalness: 0,
    envMapIntensity: 1.3,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, flow, look);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + GOO_VERT_PARS).replace('#include <begin_vertex>', GOO_VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GOO_FRAG_PARS)
      .replace('#include <color_fragment>', GOO_COLOR)
      .replace('#include <normal_fragment_maps>', GOO_NORMAL)
      .replace('#include <emissivemap_fragment>', GOO_GLOW);
    injectSectorLight(shader);
  };
  mat.customProgramCacheKey = () => 'goo';
  return Object.assign(mat, { flow });
}
