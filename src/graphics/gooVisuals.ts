import * as THREE from 'three';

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

const GOO_VERT = /* glsl */ `
  attribute float aEdge;
  uniform float uTime;
  uniform float uSeed;
  uniform float uGrow;
  varying vec2 vUv;
  varying float vEdge;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  void main() {
    vUv = uv;
    vEdge = aEdge;

    // Fast one-shot splash settle, stays completely grounded once landed (no pulsing portal rim!)
    float settle = max(0.0, 1.0 - uTime * 1.4);
    float impactJiggle =
      settle * (
        sin(position.x * 3.4 + uTime * 14.0 + uSeed) * 0.012 +
        cos(position.z * 3.2 - uTime * 12.0 + uSeed) * 0.012
      );

    vec3 p = position;
    p.x *= uGrow;
    p.z *= uGrow;
    p.y += impactJiggle * (1.0 - aEdge * 0.8);

    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GOO_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform vec3 uBodyColor;
  uniform vec3 uBrightColor;
  uniform vec3 uDarkColor;
  varying vec2 vUv;
  varying float vEdge;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  float gooHeight(vec2 uv, float t) {
    // Gentle non-radial liquid marbling: looks like a settled spilled puddle, not a portal!
    vec2 p = uv * 4.4 + vec2(uSeed * 0.37, uSeed * 0.19);
    vec2 drift = vec2(sin(t * 0.25 + uSeed) * 0.06, cos(t * 0.2 + uSeed * 1.3) * 0.05);
    float warp = fbm(p + drift);
    float marbling = fbm(p * 1.35 + vec2(warp * 1.1, -warp * 0.9) - drift * 0.7);
    // Occasional tiny quiet blister bubble on the surface
    vec2 bubUv = uv * 10.5 + vec2(uSeed * 0.7, uSeed * 0.2);
    vec2 cell = floor(bubUv);
    vec2 local = fract(bubUv) - 0.5;
    float bh = hash(cell + uSeed);
    float pop = smoothstep(0.76, 0.98, sin(t * 1.9 + bh * 31.4));
    float bub = (1.0 - smoothstep(0.05, 0.19 + 0.07 * pop, length(local))) * pop * step(0.68, bh);
    return marbling * 0.72 + warp * 0.28 + bub * 0.4;
  }

  void main() {
    float t = uTime;
    float h = gooHeight(vUv, t);
    float hx = gooHeight(vUv + vec2(0.012, 0.0), t);
    float hz = gooHeight(vUv + vec2(0.0, 0.012), t);

    // Perturbed wet normal for liquid specular sheen
    vec3 rippleN = normalize(vec3((h - hx) * 4.8, 1.0, (h - hz) * 4.8));
    vec3 N = normalize(mix(vNormalW, rippleN, 0.75));
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L1 = normalize(vec3(-0.45, 0.85, 0.35));
    vec3 L2 = normalize(vec3(0.55, 0.72, -0.45));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);

    float spec1 = pow(max(dot(N, H1), 0.0), 46.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 28.0);
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);

    // Thick translucent color layers: dark wet rim -> rich body -> bright caustic streaks
    float veins = smoothstep(0.46, 0.82, h);
    vec3 col = mix(uDarkColor, uBodyColor, smoothstep(0.2, 0.62, h));
    col = mix(col, uBrightColor, veins * 0.58);

    // Dark glossy meniscus edge where goo meets metal floor
    float rimShade = smoothstep(0.68, 0.96, vEdge);
    col = mix(col, uDarkColor * 0.85, rimShade * 0.68);

    // Wet clearcoat specular glint (kept well under bloom blowout!)
    col += uBrightColor * spec1 * 0.48 + vec3(0.95, 1.0, 0.98) * spec2 * 0.24;
    col += mix(uBodyColor, uBrightColor, 0.5) * fresnel * 0.2;

    // Slight organic edge erosion so edges feel fluid and sticky
    float edgeNoise = noise(vUv * 12.0 + uSeed) * 0.14;
    float alpha = (1.0 - smoothstep(0.84, 1.02, vEdge + edgeNoise * 0.45)) * uOpacity;
    // Slight thicker opacity in center, glossy translucency near rim
    alpha *= mix(0.92, 0.72, rimShade);

    // Softly cap max radiance so HDR bloom stays crisp and gooey (never a flat white circle)
    col = min(col, vec3(0.92));

    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createGooFlowMaterial(kind: GooEffectKind, seed: number): THREE.ShaderMaterial {
  const pal = getGooPalette(kind);
  return new THREE.ShaderMaterial({
    vertexShader: GOO_VERT,
    fragmentShader: GOO_FRAG,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uGrow: { value: 0.35 },
      uOpacity: { value: 1.0 },
      uBodyColor: { value: new THREE.Color(pal.body) },
      uBrightColor: { value: new THREE.Color(pal.bright) },
      uDarkColor: { value: new THREE.Color(pal.dark) },
    },
  });
}
