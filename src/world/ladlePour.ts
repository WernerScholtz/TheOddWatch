import * as THREE from 'three';

/**
 * The metal of a ladle that tips by itself, pours into the lava, swings back and rests, over and over: the level surface in
 * the ladle, the stream that bends, grows thin and breaks into drops, the heave and the rings where it lands, and the
 * blobs and sparks it throws up. Yoke and ladle are actors that read `tilt` and `swing` from the place.
 *
 * In the frame of the ladle: +X is where it pours, y = 0 the trunnions. Measures of its inside are those of `ladle`
 * (`props/foundry.ts`). Four draw calls, nothing is made while it runs.
 */
export interface PourPlace {
  /** Middle of the trunnions (world), and how far its +X is turned (radians) */
  at: THREE.Vector3;
  yaw: number;
  /** Half the width of its mouth, see `ladle` */
  r: number;
  /** Metres from the trunnions up to what it hangs on */
  up: number;
  /** Height of the lava (world) */
  lava: number;
  /** Where it is heard: as loud as it pours */
  hum: { level: number };
  /** How far it is tipped and how far all of it swings (radians, negative towards the lip). Written here */
  tilt: number;
  swing: number;
}

/** Seconds from one pour to the next */
const CYCLE = 22;
const G = 9.81;
const DEG = Math.PI / 180;
/** So much of the length of the stream lies on the lip */
const LIP = 0.14;

const SHADER_NOISE = /* glsl */ `
  float lpHash(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
  }
  float lpNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(lpHash(i), lpHash(i + vec2(1.0, 0.0)), f.x),
      mix(lpHash(i + vec2(0.0, 1.0)), lpHash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float lpFbm(vec2 p) {
    return lpNoise(p) * 0.55 + lpNoise(p * 2.13 + 7.3) * 0.3 + lpNoise(p * 4.31 + 1.7) * 0.15;
  }
  /** Blackbody-inspired molten iron ramp: 0 dark slag crust -> 0.55 rich molten orange -> 1.0 white-hot core */
  vec3 lpMolten(float heat) {
    float h = clamp(heat, 0.0, 1.0);
    vec3 slag = vec3(0.08, 0.014, 0.006);
    vec3 darkRed = vec3(0.46, 0.038, 0.005);
    vec3 orange = vec3(1.42, 0.28, 0.016);
    vec3 gold = vec3(2.05, 0.96, 0.14);
    vec3 whiteHot = vec3(2.75, 2.08, 1.05);
    vec3 c = mix(slag, darkRed, smoothstep(0.02, 0.26, h));
    c = mix(c, orange, smoothstep(0.24, 0.55, h));
    c = mix(c, gold, smoothstep(0.55, 0.84, h));
    c = mix(c, whiteHot, smoothstep(0.84, 1.0, h));
    return c;
  }
`;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Evaluates tilt angle (rad, negative = tipped toward +X lip), flow (0..1), and hanger sway */
function evaluateCycle(t: number): { tilt: number; flow: number; sway: number } {
  // Start mid-pour at t = 0 so the first glimpse of the hall immediately shows the ladle alive and pouring
  const phase = ((t + CYCLE * 0.42) % CYCLE) / CYCLE;

  const restDeg = -5.5;
  const maxTiltDeg = -44.5;
  let tiltDeg = restDeg;

  if (phase < 0.14) {
    // Gathering weight at rest, slight slow drift before tipping
    const u = phase / 0.14;
    tiltDeg = restDeg - 2.5 * smoothstep(0, 1, u);
  } else if (phase < 0.34) {
    // Heavy tip forward into the pour
    const u = (phase - 0.14) / 0.2;
    const ease = u * u * (3 - 2 * u);
    tiltDeg = (restDeg - 2.5) + (maxTiltDeg - (restDeg - 2.5)) * ease;
  } else if (phase < 0.64) {
    // Sustained deep pour with slight heavy hydraulic settle deeper as volume empties
    const u = (phase - 0.34) / 0.3;
    tiltDeg = maxTiltDeg - 2.4 * smoothstep(0, 1, u) + Math.sin(u * Math.PI * 3) * 0.45;
  } else if (phase < 0.86) {
    // Slowly righting the 40-tonne ladle back upright
    const u = (phase - 0.64) / 0.22;
    const ease = u * u * (3 - 2 * u);
    tiltDeg = (maxTiltDeg - 2.4) + (restDeg - (maxTiltDeg - 2.4)) * ease;
  } else {
    // Heavy settle upright with slight damped overshoot
    const u = (phase - 0.86) / 0.14;
    tiltDeg = restDeg + Math.sin(u * Math.PI * 2.0) * 1.1 * (1 - u);
  }

  const tilt = tiltDeg * DEG;
  // Begins when the level reaches the notch, and is at its strongest at the deepest tilt
  const pourThreshold = -14 * DEG;
  const pourFull = -43 * DEG;
  const rawFlow = smoothstep(pourThreshold, pourFull, tilt);
  // Subtle unsteady glug/surge in the molten stream so it never looks mechanical
  const surge = 1 + 0.06 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 5.7 + 1.2);
  const flow = rawFlow > 0.002 ? Math.max(0, Math.min(1, rawFlow * surge)) : 0;

  // Slight crane-cable pendulum sway induced by tipping acceleration and pouring reaction
  const sway = (Math.sin(t * 0.58) * 0.008 + Math.sin(t * 1.17 + 0.8) * 0.004) * (0.45 + 0.55 * rawFlow) + (tilt - restDeg * DEG) * 0.032;

  return { tilt, flow, sway };
}

/** Builds the horizontal molten surface mesh inside the ladle cavity (clipped in fragment shader to the tilted firebrick wall) */
function buildMeltSurface(r: number): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  // Polar disc covering the widest horizontal slice of the tilted ladle + spout
  const geo = new THREE.CircleGeometry(r * 1.38, 48);
  geo.rotateX(-Math.PI / 2);

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uTilt: { value: -0.6 },
    uLevelY: { value: 0.5 },
    uFlow: { value: 0.5 },
    uRadius: { value: r },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uLevelY;
      uniform float uFlow;
      varying vec3 vLocal;
      void main() {
        vec3 p = position;
        // Subtle heavy slosh wave running toward the +X pouring spout
        float slosh = sin(p.x * 1.25 - uTime * 1.9) * cos(p.z * 0.95 + uTime * 1.1) * (0.045 + 0.055 * uFlow);
        p.y = uLevelY + slosh;
        vLocal = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTilt;
      uniform float uFlow;
      uniform float uRadius;
      varying vec3 vLocal;
      ${SHADER_NOISE}
      void main() {
        // Transform horizontal melt point into the tilted ladle's local cavity coordinates (rotate by -uTilt around Z)
        float c = cos(-uTilt);
        float s = sin(-uTilt);
        float cx = vLocal.x * c - vLocal.y * s;
        float cy = vLocal.x * s + vLocal.y * c;
        float cz = vLocal.z;

        float top = uRadius * 0.62;
        float notch = top - 0.3;
        float yBot = top - uRadius * 1.38;
        float yTop = top + 0.25;
        if (cy < yBot || cy > yTop) discard;

        // The lining of the ladle, and the notch in its rim: no further, from there on the stream takes over
        float rCav = cy < notch ? mix(uRadius * 0.72, uRadius * 0.8, (cy - yBot) / (notch - yBot)) : mix(uRadius * 0.8, uRadius * 0.86, (cy - notch) / (yTop - notch));
        float dist = length(vec2(cx, cz));
        float inSpout = cx > 0.0 && cy > notch - 0.02 && abs(cz) < uRadius * 0.27 && cx < uRadius * 0.86 ? 1.0 : 0.0;
        if (dist > rCav && inSpout < 0.5) discard;

        // Swirling molten surface drifting toward the +X lip as it pours, with dark slag islands and bright veins
        float drift = uTime * (0.24 + uFlow * 0.82);
        vec2 uv = vec2(vLocal.x * 0.52 - drift, vLocal.z * 0.52);
        vec2 warp = vec2(lpFbm(uv + vec2(0.0, uTime * 0.25)), lpFbm(uv + vec2(4.7, -uTime * 0.22)));
        float n = lpFbm(uv * 1.65 + warp * 1.65);
        float seam = pow(1.0 - abs(n * 2.0 - 1.0), 5.5);

        // Cooler slag crust around the firebrick rim, tearing open to bright orange/white-hot melt at the spout
        float edgeCool = smoothstep(rCav, rCav * 0.52, dist);
        float toNotch = smoothstep(uRadius * 0.3, uRadius * 0.74, cx) * (1.0 - smoothstep(uRadius * 0.16, uRadius * 0.52, abs(cz)));
        float spoutHeat = smoothstep(uRadius * 0.25, uRadius * 1.05, cx) * (0.25 + 0.75 * uFlow);
        float heat = clamp(0.16 + n * 0.36 + seam * 0.44 + spoutHeat * 0.42 - (1.0 - edgeCool) * 0.26 * (1.0 - toNotch), 0.04, 0.98);

        vec3 col = lpMolten(heat);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Builds the curved falling molten stream tube (1 draw call, GPU projectile trajectory + continuity narrowing + breakup) */
function buildStreamMesh(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const radialSegs = 16;
  const lengthSegs = 64;
  const vertCount = (lengthSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let iy = 0; iy <= lengthSegs; iy++) {
    const v = iy / lengthSegs; // 0 at lip, 1 at pool surface
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const idx = iy * (radialSegs + 1) + ix;
      positions[idx * 3] = Math.cos(u * Math.PI * 2);
      positions[idx * 3 + 1] = v;
      positions[idx * 3 + 2] = Math.sin(u * Math.PI * 2);
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }
  for (let iy = 0; iy < lengthSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + 1;
      const c = a + (radialSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uLipPos: { value: new THREE.Vector3(4.5, 0, 0) },
    /** Where it leaves the level in the ladle, and how much metal stands over the notch there */
    uSill: { value: new THREE.Vector3(3, 1, 0.3) },
    uExitVel: { value: new THREE.Vector2(1.4, -0.9) },
    uFallTime: { value: 1.35 },
    uFlow: { value: 0.6 },
    uHeadS: { value: 1.0 },
    uTailS: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #define LIP ${LIP.toFixed(3)}
      uniform float uTime;
      uniform vec3 uLipPos;
      uniform vec3 uSill;
      uniform vec2 uExitVel;
      uniform float uFallTime;
      uniform float uFlow;
      uniform float uHeadS;
      uniform float uTailS;

      varying vec2 vUv;
      varying float vTau;
      varying float vS;
      varying float vBreakup;
      varying float vLip;
      varying vec3 vNormalW;
      varying vec3 vViewW;

      void main() {
        float ang = uv.x * 6.2831853;
        float s = uv.y;
        vUv = uv;
        vS = s;

        // Clamp segment smoothly between falling trailing tail and leading head
        float span = max(0.0001, uHeadS - uTailS);
        float sClamped = mix(uTailS, uHeadS, s);
        // The first part of it lies on the tongue, the rest falls
        float onLip = clamp(sClamped / LIP, 0.0, 1.0);
        vLip = onLip;
        float fall = max(0.0, sClamped - LIP) / (1.0 - LIP);
        float tau = fall * uFallTime;
        float speedAtLip = max(0.55, length(uExitVel));
        vTau = tau - (1.0 - onLip) * distance(uSill.xy, uLipPos.xy) / speedAtLip;

        // Real projectile physics: x(tau) = x0 + vx*tau, y(tau) = y0 + vy*tau - 0.5*g*tau^2
        vec3 center = vec3(
          uLipPos.x + uExitVel.x * tau,
          uLipPos.y + uExitVel.y * tau - 0.5 * ${G.toFixed(2)} * tau * tau,
          uLipPos.z
        );
        center.xy += (uSill.xy - uLipPos.xy) * (1.0 - onLip);

        // Local velocity & speed along fall
        vec2 vel2 = vec2(uExitVel.x, uExitVel.y - ${G.toFixed(2)} * tau);
        float speed0 = max(0.55, length(uExitVel));
        float speed = max(0.55, length(vel2));

        // Exact tangent and in-plane normal in XY; binormal is +Z
        vec3 tangent = normalize(vec3(vel2.x, vel2.y, 0.0));
        vec3 normXY = vec3(-tangent.y, tangent.x, 0.0);
        vec3 binorm = vec3(0.0, 0.0, 1.0);

        // Continuity equation narrowing: A * v = const => r(tau) = r0 * sqrt(v0 / v)
        float r0 = mix(0.065, 0.38, pow(clamp(uFlow, 0.0, 1.0), 0.62));
        float rad = r0 * sqrt(speed0 / speed);

        // Slight flare right at the lip so it merges seamlessly with the ladle spout, plus tapered free tips
        float lipSpread = exp(-fall * 8.0);
        float headTaper = smoothstep(0.0, 0.09, (uHeadS - sClamped) / max(0.09, span));
        float tailTaper = smoothstep(0.0, 0.14, (sClamped - uTailS) / max(0.14, span));
        float tipMask = uHeadS < 0.995 ? headTaper : 1.0;
        float tailMask = uTailS > 0.005 ? tailTaper : 1.0;
        rad *= mix(0.22, 1.0, min(tipMask, tailMask));
        rad = mix(max(rad, uSill.z), rad, smoothstep(0.0, 1.0, onLip));

        // Advected Plateau-Rayleigh wobble and necking waves moving DOWN at real fall speed
        float adv = vTau - uTime;
        float grow = smoothstep(0.04, 0.95, fall);
        float thinFactor = clamp(1.0 - uFlow * 1.45, 0.0, 1.0);
        float neckWave = sin(adv * 15.5) * 0.5 + sin(adv * 24.0 + 1.3) * 0.3 + sin(adv * 9.2 - 0.7) * 0.2;
        float neckAmp = grow * (0.16 + 0.46 * thinFactor + (uTailS > 0.01 ? 0.38 : 0.0));
        float pinch = max(0.07, 1.0 + neckWave * neckAmp);
        rad *= pinch;
        vBreakup = clamp((0.46 - pinch) * 2.2 + thinFactor * grow * 0.54 + (uTailS > 0.01 ? grow * 0.42 : 0.0), 0.0, 1.0);

        // Organic helical sway of the stream centerline (stronger further down the fall)
        float swayAmp = grow * (0.075 + 0.07 * thinFactor);
        center.x += sin(adv * 7.8 + 0.4) * swayAmp;
        center.z += cos(adv * 6.4 - 0.9) * swayAmp * 1.2;

        // Cross-section starts ribbon-wide at the ladle spout and rounds out under surface tension
        float scaleN = mix(1.0, 0.62, lipSpread);
        float scaleB = mix(1.0, 1.55, lipSpread) * mix(1.5, 1.0, onLip);
        // Surface ripples moving down the molten column
        float rib = 1.0 + 0.09 * sin(ang * 3.0 + adv * 11.0) * grow + 0.06 * sin(ang * 5.0 - adv * 17.0);
        float rn = rad * scaleN * rib;
        float rb = rad * scaleB * rib;

        vec3 offset = normXY * (cos(ang) * rn) + binorm * (sin(ang) * rb);
        vec3 pos = center + offset;
        vec3 nLocal = normalize(normXY * (cos(ang) / max(0.01, scaleN)) + binorm * (sin(ang) / max(0.01, scaleB)));

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * nLocal);
        vViewW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlow;
      uniform float uHeadS;
      uniform float uTailS;

      varying vec2 vUv;
      varying float vTau;
      varying float vS;
      varying float vBreakup;
      varying float vLip;
      varying vec3 vNormalW;
      varying vec3 vViewW;

      ${SHADER_NOISE}

      void main() {
        if (uHeadS - uTailS < 0.015) discard;

        // Advected flow coordinate moving DOWN at real fall time tau
        float flowT = vTau - uTime;
        vec2 p = vec2(vUv.x * 3.5, flowT * 2.6);
        vec2 warp = vec2(lpFbm(p + vec2(0.0, 1.7)), lpFbm(p * 1.4 + vec2(5.1, -2.3)));
        float streak = lpFbm(vec2(vUv.x * 5.6 + warp.x * 0.85, flowT * 4.4 + warp.y * 1.25));
        float fine = lpNoise(vec2(vUv.x * 10.0, flowT * 9.0 + streak * 2.2));

        // It rises out of the melt in the notch without an edge
        if (vLip < 0.02 + 0.14 * lpNoise(vec2(vUv.x * 14.0, flowT * 3.0))) discard;

        // Break thin or tailing streams into falling molten globs/drops near the bottom
        if (vBreakup > 0.16) {
          float bead = sin(flowT * 18.0 + streak * 2.2) * 0.5 + 0.5;
          if (bead < (vBreakup - 0.16) * 1.18) discard;
        }

        // Strong white-hot core -> molten orange body -> darker cooling slag skin on grazing rim and vertical streaks
        float ndotv = abs(dot(normalize(vNormalW), normalize(vViewW)));
        float core = pow(ndotv, 1.45);
        float rimDark = pow(1.0 - ndotv, 1.5);

        float thickBonus = mix(0.0, 0.18, clamp(uFlow, 0.0, 1.0));
        float fallCool = vS * mix(0.28, 0.11, clamp(uFlow, 0.0, 1.0));
        // Darker flowing slag veins drawn vertically down the outside of the stream
        float slagSkin = smoothstep(0.42, 0.82, streak) * (0.28 + 0.52 * rimDark);

        float heat = clamp(0.32 + core * 0.62 + thickBonus + (fine - 0.48) * 0.16 - fallCool - slagSkin, 0.06, 1.0);
        // As hot as the melt where it leaves it
        heat = mix(0.4 + streak * 0.5 + uFlow * 0.14, heat, smoothstep(0.1, 1.0, vLip));
        vec3 col = lpMolten(heat);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Builds the pool impact bulge and expanding bright molten rings (1 draw call, soft feathered edges into the pool) */
function buildImpactMesh(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const geo = new THREE.PlaneGeometry(11.6, 11.6, 44, 44);
  geo.rotateX(-Math.PI / 2);

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uPower: { value: 0.7 },
    uCenter: { value: new THREE.Vector3(5.8, -10.6, 0) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      uniform vec3 uCenter;

      varying vec2 vRel;
      varying float vDist;
      varying float vLift;

      void main() {
        vec2 rel = position.xz;
        float dist = length(rel);
        float ang = atan(rel.y, rel.x);
        vRel = rel;
        vDist = dist;

        // Viscous molten bulge right under the plunging stream + bold concentric swells running outward
        float coreBulge = exp(-dist * dist * 0.58) * 0.54 * uPower;
        float collar = exp(-pow(dist - 0.98, 2.0) * 1.9) * (0.24 + 0.09 * sin(ang * 5.0 + uTime * 4.2)) * uPower;
        float wave = sin(dist * 2.85 - uTime * 4.5 + sin(ang * 3.0) * 0.35) * exp(-dist * 0.34) * smoothstep(0.2, 0.85, dist) * 0.2 * uPower;
        float lift = max(0.0, coreBulge + collar + wave);
        vLift = lift;

        vec3 p = vec3(uCenter.x + rel.x, uCenter.y + 0.04 + lift, uCenter.z + rel.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;

      varying vec2 vRel;
      varying float vDist;
      varying float vLift;

      ${SHADER_NOISE}

      void main() {
        if (uPower < 0.005 || vDist > 5.7) discard;

        float ang = atan(vRel.y, vRel.x);
        // Organic warped radius so rings ripple naturally instead of plain geometric circles
        float warp = lpFbm(vRel * 0.52 - vec2(cos(ang), sin(ang)) * uTime * 0.65);
        float rWarped = vDist + (warp - 0.5) * 0.55;

        // Expanding rings: bright white-gold crests separated by darker cooling molten-red troughs
        float ringWave = sin(rWarped * 2.75 - uTime * 4.4);
        float ringCrest = pow(max(0.0, ringWave * 0.5 + 0.5), 2.4) * exp(-vDist * 0.28) * smoothstep(0.25, 0.9, vDist);
        float ringTrough = pow(max(0.0, -ringWave * 0.5 + 0.5), 1.8) * exp(-vDist * 0.34) * smoothstep(0.4, 1.1, vDist);
        float ring2 = pow(max(0.0, sin(rWarped * 4.6 - uTime * 6.2 + 1.1) * 0.5 + 0.5), 3.2) * exp(-vDist * 0.44) * 0.45;

        // Churning molten bulge and splash collar right where the stream punches in
        float coreHot = exp(-vDist * vDist * 0.78);
        float splashCollar = exp(-pow(vDist - 0.96, 2.0) * 1.9) * (0.52 + 0.48 * lpFbm(vec2(ang * 3.0, vDist * 2.2 - uTime * 2.4)));

        float edgeFade = 1.0 - smoothstep(2.9, 5.65, vDist);
        float mask = (coreHot * 1.1 + splashCollar * 0.85 + ringCrest * 0.92 + ringTrough * 0.55 + ring2 * 0.5) * uPower;
        float alpha = clamp(mask * edgeFade * 1.35, 0.0, 1.0);
        if (alpha < 0.01) discard;

        // High contrast between white-hot plunge core, bright golden-orange ring crests, and darker crimson wave troughs
        float heat = clamp(0.30 + coreHot * 0.72 + splashCollar * 0.34 + ringCrest * 0.56 + ring2 * 0.28 - ringTrough * 0.24 + vLift * 0.28, 0.08, 1.0);
        // What is left when the pour is over cools into the lava round it
        vec3 col = mix(vec3(1.0, 0.36, 0.02), lpMolten(heat), smoothstep(0.25, 0.75, uPower));
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return { mesh, uniforms };
}

/** Builds 112 instanced molten blobs and incandescent sparks thrown up from impact on real ballistic arcs (1 draw call) */
function buildSplashParticles(): { mesh: THREE.InstancedMesh; uniforms: Record<string, THREE.IUniform> } {
  const COUNT = 112;
  const BLOBS = 44;
  const baseGeo = new THREE.IcosahedronGeometry(1, 1);

  // Per-instance deterministic attributes baked once at build time:
  // aSpec = (angle, horizSpeed, upSpeed, phaseOffset)
  // aKind = (radius, lifeSec, isSpark, seed)
  const specData = new Float32Array(COUNT * 4);
  const kindData = new Float32Array(COUNT * 4);
  let seed = 1337;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < COUNT; i++) {
    const isSpark = i >= BLOBS ? 1 : 0;
    const angle = rnd() * Math.PI * 2;
    const hSpeed = isSpark ? 1.8 + rnd() * 5.0 : 1.1 + rnd() * 2.9;
    const vSpeed = isSpark ? 5.2 + rnd() * 7.2 : 3.0 + rnd() * 4.4;
    const phase = rnd();
    const radius = isSpark ? 0.028 + rnd() * 0.036 : 0.075 + rnd() * 0.115;
    // Exact flight time back down to pool surface (with slight margin)
    const life = (2 * vSpeed) / G + 0.08;

    specData[i * 4] = angle;
    specData[i * 4 + 1] = hSpeed;
    specData[i * 4 + 2] = vSpeed;
    specData[i * 4 + 3] = phase;

    kindData[i * 4] = radius;
    kindData[i * 4 + 1] = life;
    kindData[i * 4 + 2] = isSpark;
    kindData[i * 4 + 3] = rnd() * 100;
  }

  baseGeo.setAttribute('aSpec', new THREE.InstancedBufferAttribute(specData, 4));
  baseGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kindData, 4));

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uPower: { value: 0.7 },
    uCenter: { value: new THREE.Vector3(5.8, -10.6, 0) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      uniform vec3 uCenter;

      attribute vec4 aSpec;
      attribute vec4 aKind;

      varying float vHeat;
      varying float vSpark;
      varying float vSeed;

      void main() {
        float ang = aSpec.x;
        float hSpd = aSpec.y * (0.65 + 0.45 * uPower);
        float vSpd = aSpec.z * (0.65 + 0.45 * uPower);
        float phase = aSpec.w;
        float rad = aKind.x;
        float life = aKind.y;
        float isSpark = aKind.z;
        vSpark = isSpark;
        vSeed = aKind.w;

        // Every time it is thrown up it goes another way: no two splashes are alike
        float cycle = life * 1.15;
        float turn = floor(uTime / cycle + phase);
        float t = (uTime / cycle + phase - turn) * cycle;
        float luck = fract(sin(mod(turn, 997.0) * 12.9898 + aKind.w) * 43758.5453);
        ang += turn * 2.39996 + luck;
        vSpd *= 0.72 + 0.28 * luck;
        float age = t / life;

        // Hide during brief rest window or when impact power is low
        float alive = step(t, life) * smoothstep(0.04, 0.25, uPower);
        float activeScale = alive * rad * mix(1.0, 0.45, age * age);
        // Scale down particles that were born past threshold smoothly
        if (activeScale < 0.002) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vHeat = 0.0;
          return;
        }

        // Launch slightly outward from the plunging column rim
        float r0 = mix(0.35, 0.85, fract(aKind.w * 0.37));
        vec3 origin = uCenter + vec3(cos(ang) * r0, 0.14, sin(ang) * r0);
        vec3 vel0 = vec3(cos(ang) * hSpd, vSpd, sin(ang) * hSpd);
        vec3 pos = origin + vel0 * t + vec3(0.0, -0.5 * ${G.toFixed(2)} * t * t, 0.0);

        // Instantaneous velocity for stretching blobs and sparks along their flight path
        vec3 vel = vel0 + vec3(0.0, -${G.toFixed(2)} * t, 0.0);
        float spd = length(vel);
        vec3 dir = spd > 0.01 ? vel / spd : vec3(0.0, 1.0, 0.0);
        vec3 refUp = abs(dir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 side1 = normalize(cross(dir, refUp));
        vec3 side2 = cross(dir, side1);

        // Organic blob deformation + velocity elongation (sparks stretch into glowing streaks)
        float stretch = isSpark > 0.5 ? (1.6 + spd * 0.28) : (1.15 + spd * 0.09);
        float wobble = isSpark > 0.5 ? 1.0 : (1.0 + 0.18 * sin(position.x * 4.0 + aKind.w + t * 9.0));
        vec3 localP =
          dir * (position.y * activeScale * stretch) +
          side1 * (position.x * activeScale * wobble) +
          side2 * (position.z * activeScale * wobble);

        // Blobs glow rich molten orange cooling toward darker crimson crust on flight; sparks blaze white-hot streaks
        vHeat = isSpark > 0.5 ? clamp(1.0 - age * 0.48, 0.42, 1.0) : clamp(0.74 - age * 0.46 + sin(position.y * 5.0 + aKind.w) * 0.1, 0.18, 0.88);

        vec4 worldPos = modelMatrix * vec4(pos + localP, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vHeat;
      varying float vSpark;
      varying float vSeed;
      ${SHADER_NOISE}
      void main() {
        vec3 col = lpMolten(vHeat);
        if (vSpark > 0.5) col *= 1.4;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(baseGeo, mat, COUNT);
  mesh.frustumCulled = false;
  // Identity instance matrices (positions are driven completely in the vertex shader!)
  const id = new THREE.Matrix4();
  for (let i = 0; i < COUNT; i++) mesh.setMatrixAt(i, id);
  mesh.instanceMatrix.needsUpdate = true;
  return { mesh, uniforms };
}

export class LadlePour {
  readonly group = new THREE.Group();
  private readonly meltMesh: THREE.Mesh;

  private readonly meltUniforms: Record<string, THREE.IUniform>;
  private readonly streamUniforms: Record<string, THREE.IUniform>;
  private readonly impactUniforms: Record<string, THREE.IUniform>;
  private readonly splashUniforms: Record<string, THREE.IUniform>;
  private readonly poolY: number;

  private headS = 1.0;
  private tailS = 0.0;
  private impactPower = 0.7;
  private wasPouring = true;

  constructor(
    private readonly place: PourPlace,
    track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }
  ) {
    this.group.position.copy(place.at);
    this.group.rotation.y = place.yaw;
    this.poolY = place.lava - place.at.y;

    const melt = buildMeltSurface(place.r);
    this.meltMesh = melt.mesh;
    this.meltUniforms = melt.uniforms;
    track.geo(melt.mesh.geometry);
    track.mat(melt.mesh.material as THREE.Material);
    this.group.add(melt.mesh);

    const stream = buildStreamMesh();
    this.streamUniforms = stream.uniforms;
    track.geo(stream.mesh.geometry);
    track.mat(stream.mesh.material as THREE.Material);
    this.group.add(stream.mesh);

    const impact = buildImpactMesh();
    this.impactUniforms = impact.uniforms;
    track.geo(impact.mesh.geometry);
    track.mat(impact.mesh.material as THREE.Material);
    this.group.add(impact.mesh);

    const splash = buildSplashParticles();
    this.splashUniforms = splash.uniforms;
    track.geo(splash.mesh.geometry);
    track.mat(splash.mesh.material as THREE.Material);
    this.group.add(splash.mesh);

    // Initialize to t = 0 so the first rendered frame is already populated and prewarmed
    this.update(0, 0.016);
  }

  update(t: number, dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const { tilt, flow, sway } = evaluateCycle(t);
    const { r, up } = this.place;
    this.place.tilt = tilt;
    this.place.swing = sway;

    // Lip in this frame, with how far the trunnions have swung
    const trunnionShiftX = Math.sin(sway) * up;
    const trunnionShiftY = (1 - Math.cos(sway)) * up;
    this.meltMesh.position.set(trunnionShiftX, trunnionShiftY, 0);
    const totalTilt = tilt + sway;
    const cosT = Math.cos(totalTilt);
    const sinT = Math.sin(totalTilt);

    // Tip of the tongue, and the notch it starts from, see `ladle`
    const sillX = r * 0.8;
    const floor = r * 0.62 - 0.27;
    const lipLocalX = r * 1.25;
    const lipLocalY = floor + 0.1;
    const lipX = trunnionShiftX + lipLocalX * cosT - lipLocalY * sinT;
    const lipY = trunnionShiftY + lipLocalX * sinT + lipLocalY * cosT;

    // Full, it stands a hand below the notch; tipped, as far above it as what runs out needs
    const head = 0.42 * Math.pow(flow, 2 / 3);
    const meltLevelY = Math.min(r * 0.34, sillX * sinT + floor * cosT + head);

    this.meltUniforms.uTime.value = t;
    this.meltUniforms.uTilt.value = totalTilt;
    this.meltUniforms.uLevelY.value = meltLevelY;
    this.meltUniforms.uFlow.value = flow;

    // Projectile exit velocity at the lip and analytic fall time to the lava pool surface
    const speed = 0.97 + flow * 1.5;
    const vx = speed * cosT;
    const vy = speed * sinT;
    const drop = Math.max(0.5, lipY - this.poolY);
    // Solve 0.5 * G * tf^2 - vy * tf - drop = 0 (note vy < 0, so -vy > 0)
    const fallTime = (vy + Math.sqrt(vy * vy + 2 * G * drop)) / G;

    // Advance leading head and trailing tail fronts under real gravity travel time
    const pouring = flow > 0.015;
    if (pouring && !this.wasPouring) {
      // Fresh pour starting: thread begins falling from the lip
      this.headS = 0;
      this.tailS = 0;
    }
    this.wasPouring = pouring;

    const frontRate = 1 / Math.max(0.35, fallTime);
    if (pouring) {
      this.headS = Math.min(1, this.headS + safeDt * frontRate * 1.05);
      this.tailS = 0;
    } else if (this.headS > this.tailS) {
      // Pour cut off: trailing tail falls down to the pool and detaches cleanly
      this.headS = Math.min(1, this.headS + safeDt * frontRate);
      this.tailS = Math.min(this.headS, this.tailS + safeDt * frontRate * 1.15);
    } else {
      this.headS = 0;
      this.tailS = 0;
    }

    // Impact point on the pool surface (shifts dynamically as lip and exit speed change!)
    const impactX = lipX + vx * fallTime;
    const { poolY } = this;

    // Pool splash power ramps rapidly when the falling stream strikes the surface, decays viscously after pour ends
    const hittingPool = this.headS >= 0.96 && this.tailS < 0.96;
    const targetPower = hittingPool ? Math.max(0.18, flow) : 0;
    const rate = targetPower > this.impactPower ? 4.2 : 1.3;
    this.impactPower += (targetPower - this.impactPower) * Math.min(1, safeDt * rate);

    this.place.hum.level = 0.06 + 0.94 * this.impactPower;

    const streamLip = this.streamUniforms.uLipPos.value as THREE.Vector3;
    streamLip.set(lipX, lipY, 0);
    (this.streamUniforms.uSill.value as THREE.Vector3).set(trunnionShiftX + (sillX - 0.35) * cosT - floor * sinT, trunnionShiftY + meltLevelY - head * 0.5, head * 0.62);
    const exitVel = this.streamUniforms.uExitVel.value as THREE.Vector2;
    exitVel.set(vx, vy);
    this.streamUniforms.uTime.value = t;
    this.streamUniforms.uFallTime.value = fallTime;
    this.streamUniforms.uFlow.value = flow;
    this.streamUniforms.uHeadS.value = this.headS;
    this.streamUniforms.uTailS.value = this.tailS;

    const impCenter = this.impactUniforms.uCenter.value as THREE.Vector3;
    impCenter.set(impactX, poolY, 0);
    this.impactUniforms.uTime.value = t;
    this.impactUniforms.uPower.value = this.impactPower;

    const splCenter = this.splashUniforms.uCenter.value as THREE.Vector3;
    splCenter.set(impactX, poolY, 0);
    this.splashUniforms.uTime.value = t;
    this.splashUniforms.uPower.value = this.impactPower;
  }
}
