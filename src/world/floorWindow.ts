import * as THREE from 'three';
import { uDot, uSky } from './nightSky';

/** Something that hangs in space under the window: a ball with bands, lit from one side, perhaps with a ring */
export interface FloorWindowBody {
  /** World metres; y well below the pit */
  at: [number, number, number];
  radius: number;
  day: number;
  night: number;
  /** Colour of its ring; none without */
  ring?: number;
}

/**
 * A window in the floor of a deep pit, looking out at space: ribs and glass a little below the bottom of the pit, and
 * under them real directions, so the stars stand still at infinity and the planets are round from everywhere.
 * One shader, no lights, no textures.
 */
export interface FloorWindowLook {
  /** Middle of the window in world metres, and its radius: the ribs run out from here */
  center: [number, number];
  radius: number;
  bodies?: FloorWindowBody[];
  /** Colours of the dust between the stars */
  dust?: [number, number];
  /** Frame of the window */
  rib?: number;
  /** What the light from below leaves on the foot of the pit's walls */
  glow?: number;
}

const BODIES = 2;

export function floorWindowMaterial(look: FloorWindowLook): THREE.ShaderMaterial {
  const dust = look.dust ?? [0x16324c, 0x3c2450];
  const list = Array.from({ length: BODIES }, (_, i) => look.bodies?.[i]);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSky,
      uDot,
      uCenter: { value: new THREE.Vector2(...look.center) },
      uRadius: { value: look.radius },
      uBody: { value: list.map((b) => new THREE.Vector4(...(b?.at ?? [0, 0, 0]), b?.radius ?? 0)) },
      uDay: { value: list.map((b) => new THREE.Color(b?.day ?? 0)) },
      uNight: { value: list.map((b) => new THREE.Color(b?.night ?? 0)) },
      uRing: { value: list.map((b) => new THREE.Color(b?.ring ?? 0)) },
      uDustA: { value: new THREE.Color(dust[0]) },
      uDustB: { value: new THREE.Color(dust[1]) },
      uRib: { value: new THREE.Color(look.rib ?? 0x5a4626) },
    },
    vertexShader: `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float uTime, uRadius, uDot;
      uniform samplerCube uSky;
      uniform vec2 uCenter;
      uniform vec4 uBody[${BODIES}];
      uniform vec3 uDay[${BODIES}], uNight[${BODIES}], uRing[${BODIES}];
      uniform vec3 uDustA, uDustB, uRib;
      varying vec3 vW;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.2; }
      // One layer of stars, a round one in some of the squares of a net. Few are bright, most are faint
      vec3 stars(vec2 q, float cell, float share, float power) {
        vec2 g = q / cell;
        vec2 id = floor(g);
        float h = hash(id);
        if (h > share) return vec3(0.0);
        vec2 at = vec2(hash(id + 3.7), hash(id + 9.1)) * 0.6 + 0.2;
        float px = (length(dFdx(g)) + length(dFdy(g))) * 0.5;
        float p = power * (0.3 + 0.7 * pow(hash(id + 1.3), 3.0));
        float d = length(fract(g) - at) / px;
        float wide = (0.9 + 0.3 * log2(1.0 + p)) * uDot;
        // Squares smaller than a star would cut it: there it fades away
        float room = 1.0 - smoothstep(0.05, 0.1, px * uDot);
        float glow = exp(-d * d / (wide * wide)) + 0.07 * smoothstep(1.0, 3.0, p) * exp(-d / (wide * 1.3)) * smoothstep(0.2, 0.1, length(fract(g) - at));
        float twinkle = 0.85 + 0.15 * sin(uTime * (0.6 + h * 9.0) + h * 80.0);
        float heat = hash(id + 5.9);
        vec3 hue = heat < 0.4 ? mix(vec3(1.0, 0.66, 0.4), vec3(1.0, 0.92, 0.82), heat * 2.5) : mix(vec3(0.94, 0.96, 1.0), vec3(0.58, 0.74, 1.0), (heat - 0.4) / 0.6);
        return hue * min(p, 0.95) * glow * room * twinkle;
      }
      float bar(float d, float w) { float a = fwidth(d); return 1.0 - smoothstep(w, w + a * 1.5, abs(d)); }
      const vec3 SUN = vec3(-0.58, 0.52, -0.62);
      vec3 body(vec3 col, vec3 o, vec3 dir, vec4 b, vec3 day, vec3 night, vec3 ringColor) {
        vec3 oc = o - b.xyz;
        float k = dot(oc, dir);
        float h = k * k - dot(oc, oc) + b.w * b.w;
        float miss = sqrt(max(0.0, dot(oc, oc) - k * k)) / b.w;
        float edge = fwidth(miss);
        // Ring: a tilted plane through the middle
        vec3 axis = normalize(vec3(0.42, 0.86, -0.3));
        float t = -dot(oc, axis) / dot(dir, axis);
        float rr = length(oc + dir * t) / b.w;
        float band = smoothstep(1.4, 1.46, rr) * (1.0 - smoothstep(2.2, 2.32, rr)) * (0.25 + 0.75 * noise(vec2(rr * 24.0, 2.0)));
        vec3 rp = (oc + dir * t) / b.w;
        float dark = step(dot(rp, SUN), 0.0) * step(length(rp - SUN * dot(rp, SUN)), 1.0);
        vec3 ring = ringColor * (1.0 - 0.85 * dark);
        float hasRing = step(0.001, ringColor.r) * step(0.0, t);
        float near = -k - sqrt(max(0.0, h));
        if (t > near) col = mix(col, ring, band * hasRing * 0.75);
        if (k < 0.0) {
          col += day * exp(-max(0.0, miss - 1.0) * 10.0) * 0.12;
          if (h > 0.0) {
            vec3 n = (oc + dir * near) / b.w;
            float lit = smoothstep(-0.1, 0.6, dot(n, SUN));
            float lat = dot(n, axis);
            float turn = atan(dot(n, normalize(cross(axis, vec3(0.0, 0.0, 1.0)))), dot(n, normalize(cross(axis, vec3(1.0, 0.0, 0.0)))));
            float w = fbm(vec2(lat * 4.0, turn * 1.5 + uTime * 0.004));
            float bands = fbm(vec2(lat * 9.0 + w * 1.4, turn * 0.7 + uTime * 0.003));
            vec3 skin = mix(day * 0.34, day * 1.2, smoothstep(0.25, 0.72, bands));
            float rim = pow(1.0 - max(0.0, -dot(n, dir)), 3.0);
            vec3 globe = mix(night * 0.1, skin, lit) + day * rim * (0.1 + lit * 0.7);
            col = mix(col, globe, 1.0 - smoothstep(1.0 - edge * 1.5, 1.0, miss));
          }
        }
        if (t <= near) col = mix(col, ring, band * hasRing * 0.75);
        return col;
      }
      void main() {
        vec3 dir = normalize(vW - cameraPosition);
        // Straight down is the middle; shapes keep their form everywhere
        vec2 q = dir.xz / (1.0 - dir.y);
        // The Milky Way, tipped so that its bright middle passes under the ship
        vec3 up = vec3(dir.x * 0.8 + dir.z * 0.6, -dir.z * 0.8 + dir.x * 0.6, dir.y);
        vec4 sky = textureCube(uSky, up);
        vec3 col = sky.rgb * sky.rgb;
        float light = dot(col, vec3(0.3, 0.5, 0.2));
        vec3 lean = mix(uDustA, uDustB, smoothstep(0.35, 0.65, fbm(q * 2.1 + 3.0)));
        col = mix(col, lean / max(0.02, dot(lean, vec3(0.3, 0.5, 0.2))) * light, 0.35 * (1.0 - smoothstep(0.1, 0.6, light)));
        vec3 dots = stars(q, 0.012, 0.35, 0.3) + stars(q + 4.0, 0.027, 0.4, 0.9) + stars(q - 7.1, 0.09, 0.35, 3.5);
        col += dots * mix(0.3, 1.0, sky.a);
        for (int i = 0; i < ${BODIES}; i++) if (uBody[i].w > 0.0) col = body(col, cameraPosition, dir, uBody[i], uDay[i], uNight[i], uRing[i]);
        // Ribs of the frame, a few metres under the edge, and what the lamps upstairs leave on the glass
        vec2 g = vW.xz + dir.xz * (4.0 / max(0.12, -dir.y)) - uCenter;
        float d = length(g);
        float ang = atan(g.y, g.x);
        float n = d > uRadius * 0.52 ? 24.0 : 12.0;
        float spoke = abs(fract(ang / 6.2831853 * n + 0.5) - 0.5) * 6.2831853 / n * d;
        float rib = d > uRadius * 0.17 ? bar(spoke, 0.2) : 0.0;
        for (int i = 1; i <= 5; i++) rib = max(rib, bar(d - uRadius * (float(i) * 0.175 - 0.005), i == 1 || i == 3 ? 0.36 : 0.2));
        float shine = 0.35 + 0.65 * noise(g * 0.35);
        col = mix(col, uRib * (0.2 + 0.4 * shine), rib);
        float gleam = smoothstep(0.62, 0.9, fbm(g * 0.045 + 2.0)) * 0.04;
        col += vec3(0.5, 0.66, 0.8) * gleam * (1.0 - rib);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
