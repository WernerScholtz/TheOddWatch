import * as THREE from 'three';
import { LANTERNS, sectorLight } from '../graphics/sectorLight';

/** What a lake at night looks like */
export interface LakeLook {
  /** Colour far down, and where light falls on it */
  deep: number;
  shallow: number;
  /** Colour of the great windows it lies under, near their feet and high up */
  dusk: number;
  night: number;
  /** Height of the windows, and how far they are from the middle of the lake (world metres, east and south) */
  windows: { from: number; to: number; far: [number, number] };
}

/** Rings that run over the lake at the same time */
const RINGS = 6;

export interface Lake {
  mesh: THREE.Mesh;
  /** Height of the water */
  level: number;
  /** 0 calm, 1 something is moving in there */
  unrest: number;
  /** Something came out of it, or fell in. Metres of height near the middle. */
  ring(x: number, z: number, height: number): void;
  update(t: number, dt: number): void;
}

/**
 * One sheet of dark water under the whole map. It rises by moving up: whatever is higher stands in it. It mirrors what
 * the light grid knows, by walking through it along the reflected ray, so every lantern on the shore draws its long
 * trembling streak on the water without anything being drawn twice.
 */
export function createLake(halfW: number, halfD: number, level: number, look: LakeLook, track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }): Lake {
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 0, 0));
  const uniforms = {
    uSlMap: sectorLight.uSlMap,
    uSlSize: sectorLight.uSlSize,
    uSlRange: sectorLight.uSlRange,
    uSlPower: sectorLight.uSlPower,
    uSlAlarm: sectorLight.uSlAlarm,
    uSlFront: sectorLight.uSlFront,
    uSlKept: sectorLight.uSlKept,
    uTime: { value: 0 },
    uUnrest: { value: 0 },
    uDeep: { value: new THREE.Color(look.deep) },
    uShallow: { value: new THREE.Color(look.shallow) },
    uDusk: { value: new THREE.Color(look.dusk) },
    uNight: { value: new THREE.Color(look.night) },
    uWindow: { value: new THREE.Vector4(look.windows.from, look.windows.to, look.windows.far[0], look.windows.far[1]) },
    uRings: { value: rings },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      varying vec3 vW;
      uniform highp sampler3D uSlMap;
      uniform vec2 uSlSize, uSlRange;
      uniform float uSlPower, uTime, uUnrest;
      uniform vec3 uSlAlarm, uDeep, uShallow, uDusk, uNight;
      uniform vec4 uWindow;
      uniform vec4 uRings[${RINGS}];
      ${LANTERNS}
      float hh(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      vec3 light(vec3 p){
        vec4 s = texture(uSlMap, vec3(p.x / uSlSize.x + .5, p.z / uSlSize.y + .5, (p.y - uSlRange.x) * uSlRange.y));
        return s.rgb * uSlPower + s.a * uSlAlarm * slLit(p);
      }
      float swell(vec2 p){
        float big = 1. + uUnrest * 2.4;
        float h = (sin(dot(p, vec2(.23,.17)) + uTime * .7) * .1 + sin(dot(p, vec2(-.15,.29)) + uTime * .55) * .08) * big;
        h += vn(p * .55 + vec2(uTime * .22, uTime * .13)) * .3 * big + vn(p * 1.7 - vec2(uTime * .4, -uTime * .27)) * .12 + vn(p * 4.7 + vec2(-uTime * .6, uTime * .5)) * .04;
        for (int i = 0; i < ${RINGS}; i++) {
          vec4 r = uRings[i];
          if (r.w <= 0.) continue;
          float d = distance(p, r.xy), at = r.z * 9.;
          float amp = r.w * exp(-r.z * .55) * smoothstep(at + 3., at - 1., d) * smoothstep(at - 26., at - 4., d);
          h += sin((d - at) * 1.15) * amp;
        }
        return h;
      }
      void main(){
        vec2 p = vW.xz;
        vec3 v = cameraPosition - vW;
        float far = length(v);
        v /= far;
        float e = .1 + far * .008;
        float h = swell(p);
        float calm = 1. / (1. + far * .02);
        vec2 g = vec2(swell(p + vec2(e,0.)) - h, swell(p + vec2(0.,e)) - h) / e;
        vec3 n = normalize(vec3(-g.x * .5 * calm, 1., -g.y * .5 * calm));
        vec3 r = reflect(-v, n);
        r.y = abs(r.y) + .004;
        float fres = .03 + .97 * pow(1. - max(0., dot(n, v)), 5.);

        // Lamps along the way of the mirrored ray. Close to one the grid is bright, so it draws a streak
        vec3 lamps = vec3(0.);
        float t = .7;
        float top = uSlRange.x + 1. / uSlRange.y;
        for (int i = 0; i < 9; i++) {
          vec3 q = vW + r * t;
          if (q.y > top) break;
          vec3 c = light(q);
          float lum = dot(c, vec3(.333));
          lamps += c * smoothstep(.1, 1.6, lum) * (1. - exp(-t * .3)) * .34 / (1. + lum * .1);
          t *= 1.62;
        }
        // However many lamps there are: water never shines like snow
        lamps /= 1. + dot(lamps, vec3(.333)) * 1.1;
        // Behind the town the great windows, and the dark vault over them
        vec2 a = uWindow.zw;
        float A = dot(r.xz / a, r.xz / a), B = dot(p / a, r.xz / a), C = dot(p / a, p / a) - 1.;
        float hit = A > 1e-6 ? (-B + sqrt(max(0., B * B - A * C))) / A : 1e4;
        float up = vW.y + r.y * hit;
        float pane = smoothstep(uWindow.x - 2., uWindow.x + 5., up) * smoothstep(uWindow.y + 6., uWindow.y - 6., up);
        vec3 sky = mix(uNight * .35, mix(uDusk, uNight, smoothstep(uWindow.x, uWindow.y, up)), pane);

        vec3 here = light(vW + vec3(0., .6, 0.));
        vec3 body = uDeep * (.35 + here * .5) + uShallow * here * .1 * (.5 + h);
        // Broken water where it is restless
        float foam = smoothstep(.62, .95, vn(p * 1.3 + uTime * .3) * .5 + h * .8) * uUnrest;
        body += uShallow * foam * (.1 + here * .6);
        vec3 c = mix(body, sky, clamp(fres, 0., .92)) + lamps * (.25 + fres * 1.6);
        gl_FragColor = vec4(c, clamp(.8 + fres * .3 + foam * .2, 0., .985));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // See `OutOfSight`: what lies under it can be seen, although it is in the depth of the picture
  mat.userData.clearSheet = true;
  track.mat(mat);
  const geo = new THREE.PlaneGeometry(halfW * 2 - 6, halfD * 2 - 6).rotateX(-Math.PI / 2);
  track.geo(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = level;
  mesh.renderOrder = 1;
  let next = 0;
  return {
    mesh,
    level,
    unrest: 0,
    ring(x, z, height) {
      rings[next++ % RINGS].set(x, z, 0.001, height);
    },
    update(t, dt) {
      uniforms.uTime.value = t;
      uniforms.uUnrest.value += (this.unrest - uniforms.uUnrest.value) * Math.min(1, dt * 0.8);
      mesh.position.y = this.level;
      for (const r of rings) {
        if (r.w <= 0) continue;
        r.z += dt;
        if (r.z > 9) r.w = 0;
      }
    },
  };
}
