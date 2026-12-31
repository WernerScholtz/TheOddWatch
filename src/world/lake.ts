import * as THREE from 'three';
import { LANTERNS, sectorLight } from '../graphics/sectorLight';
import { foamSheet } from '../graphics/water/foam';
import { Mirror, MIRROR_GLSL } from '../graphics/water/mirror';
import { type Island, Panorama, PANORAMA_GLSL } from '../graphics/water/panorama';
import { RippleField } from '../graphics/water/ripples';
import { SWELL_GLSL, swellAt, WaveSheet } from '../graphics/water/waves';
import type { WaterQuality } from '../game/settings';
import type { SectorTerrain } from './terrain';

/** What a lake at night looks like */
export interface LakeLook {
  /** Colour far down, and where light falls on it */
  deep: number;
  shallow: number;
  /** How far the walls of the hall are from the middle of the map (metres, east and south): an oval */
  walls: [number, number];
  /** The hill that stands in it */
  island: Island;
  /** A deck on arches that it runs under: from here to there in tiles, and how wide in metres */
  arches?: { from: [number, number]; to: [number, number]; width: number };
}

/** Rings of something huge that run over the lake at the same time. What is smaller goes into the `RippleField`. */
const RINGS = 6;
/** Metres between two corners of the sheet */
const MESH = 4;
/** Metres until the long and the short waves repeat */
const WIDE = 43;
const FINE = 7.1;
/** Texels of the ripples and metres they cover, for each quality that has them */
const FIELD: Record<Exclude<WaterQuality, 'simple'>, [number, number]> = { standard: [384, 42], high: [512, 51.2] };
/** Milliseconds a frame for finding out where the banks are */
const SURVEY = 2;

export interface Lake {
  mesh: THREE.Mesh;
  /** Height of the water */
  level: number;
  /** 0 calm, 1 something is moving in there */
  unrest: number;
  /** Something huge came out of it, or fell in. Metres of height near the middle. */
  ring(x: number, z: number, height: number): void;
  /** Something disturbs it, see `RippleField.drop`. False if nobody is near enough to see such small waves. */
  stir(x: number, z: number, r: number, deep: number, foam: number, wait?: number): boolean;
  /** Where the surface is now, waves and all; `slope` is how it leans to the east and to the south */
  heightAt(x: number, z: number, slope?: THREE.Vector2): number;
  /** The ground has changed, and with it the banks */
  survey(terrain: SectorTerrain): void;
  setQuality(quality: WaterQuality): void;
  update(t: number, dt: number): void;
  /** Before a picture is drawn: moves the water. `scene` is what it may mirror. */
  prepare(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void;
  /** After it: keeps it as a mirror for the next one */
  remember(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, picture: THREE.WebGLRenderTarget): void;
  /** Takes the next picture of the shore if there is one to be taken. `clear` hides what is not part of the place and returns how to put it back. */
  photograph(renderer: THREE.WebGLRenderer, scene: THREE.Scene, clear: () => () => void): void;
  dispose(): void;
}

/**
 * The dark water under the whole map. It rises by moving up: whatever is higher stands in it.
 *
 * - Its waves are real ones (`graphics/water/waves.ts`), long ones that lift it and short ones that only bend the light.
 * - Whatever falls in makes ripples that run, meet and come back from the walls (`graphics/water/ripples.ts`).
 * - It mirrors the last picture (`mirror.ts`), and what is not in that picture from a few taken beforehand (`panorama.ts`).
 */
export function createLake(
  halfW: number,
  halfD: number,
  level: number,
  look: LakeLook,
  /** Where a tile is, in metres */
  at: (tile: [number, number]) => [number, number],
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }
): Lake {
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 0, 0));
  const bank = { map: { value: null as THREE.Texture | null }, size: { value: new THREE.Vector2(0, 0) } };
  const open = new THREE.DataTexture(new Uint16Array([THREE.DataUtils.toHalfFloat(20)]), 1, 1, THREE.RedFormat, THREE.HalfFloatType);
  open.needsUpdate = true;
  bank.map.value = open;
  const waves = [new WaveSheet(WIDE, 17, 1.5, 0.052, 0.5, 11), new WaveSheet(FINE, 2.1, 0.17, 0.062, 0.8, 23)];
  const mirror = new Mirror();
  const panorama = new Panorama(look.island, level);
  let ripples: RippleField | null = null;
  let foam: THREE.WebGLRenderTarget | null = null;
  let quality: WaterQuality = 'high';
  const uniforms = {
    uSlMap: sectorLight.uSlMap,
    uSlWay: sectorLight.uSlWay,
    uSlSize: sectorLight.uSlSize,
    uSlRange: sectorLight.uSlRange,
    uSlPower: sectorLight.uSlPower,
    uSlAlarm: sectorLight.uSlAlarm,
    uSlFront: sectorLight.uSlFront,
    uSlKept: sectorLight.uSlKept,
    ...mirror.uniforms,
    ...panorama.uniforms,
    tWide: { value: waves[0].target.texture },
    tFine: { value: waves[1].target.texture },
    tFoam: { value: null as THREE.Texture | null },
    tRipples: { value: null as THREE.Texture | null },
    uRipples: { value: new THREE.Vector4(0, 0, 1, 0) },
    uBank: bank.map,
    uBankSize: bank.size,
    uTime: { value: 0 },
    uUnrest: { value: 0 },
    uDeep: { value: new THREE.Color(look.deep) },
    uShallow: { value: new THREE.Color(look.shallow) },
    uWindow: { value: new THREE.Vector4(0, 0, look.walls[0], look.walls[1]) },
    uRings: { value: rings },
  };
  const RISE = /* glsl */ `
    uniform float uTime, uUnrest;
    uniform vec4 uRings[${RINGS}];
    ${SWELL_GLSL}
    /** Slope east and south, and height of everything that lifts the sheet */
    vec3 rise(vec2 p) {
      vec3 s = swell(p, uTime) * (1. + uUnrest * 2.6);
      for (int i = 0; i < ${RINGS}; i++) {
        vec4 r = uRings[i];
        if (r.w <= 0.) continue;
        vec2 to = p - r.xy;
        float d = max(.5, length(to)), at = r.z * 7.5;
        float amp = r.w * .42 * exp(-r.z * .5) * smoothstep(at + 3., at - 1., d) * smoothstep(at - 24., at - 4., d);
        float a = (d - at) * 1.05;
        s += vec3(to / d * cos(a) * 1.05, sin(a)) * amp;
      }
      return s;
    }`;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      ${RISE}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        w.y += rise(w.xz).z;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW;
      uniform highp sampler3D uSlMap, uSlWay;
      uniform sampler2D tWide, tFine, tFoam, tRipples, uBank;
      uniform vec2 uSlSize, uSlRange, uBankSize;
      uniform float uSlPower;
      uniform vec3 uSlAlarm, uDeep, uShallow;
      uniform vec4 uWindow, uRipples;
      ${LANTERNS}
      ${RISE}
      ${PANORAMA_GLSL}
      #ifdef MIRROR
      ${MIRROR_GLSL}
      #endif
      vec3 cell(vec3 p) { return vec3(p.x / uSlSize.x + .5, p.z / uSlSize.y + .5, (p.y - uSlRange.x) * uSlRange.y); }
      vec3 light(vec3 p) {
        vec4 s = texture(uSlMap, cell(p));
        return s.rgb * uSlPower + s.a * uSlAlarm * slLit(p);
      }
      const mat2 TURN = mat2(.8, .6, -.6, .8);
      void main() {
        vec2 p = vW.xz;
        vec3 v = cameraPosition - vW;
        float far = length(v);
        v /= far;
        float bank = texture(uBank, p * uBankSize + .5).r;

        // Gusts run over it, and close to a wall it is out of the wind
        vec3 drift = texture(tFoam, p / 150. + vec2(.0041, .0026) * uTime).rgb;
        float wind = (.35 + 1.05 * drift.b) * mix(.55, 1., smoothstep(0., 5., abs(bank))) * (1. + uUnrest * 1.1);
        vec3 up = rise(p);
        vec4 a = texture(tWide, p / ${WIDE.toFixed(1)});
        vec4 b = texture(tFine, p / ${FINE.toFixed(1)});
        vec2 q = TURN * p;
        #ifdef PLAIN
        vec4 c = vec4(0.);
        #else
        vec4 c = texture(tFine, q / ${(FINE * 0.37).toFixed(3)} + uTime * vec2(.013, .008));
        #endif
        vec2 lean = a.rg + b.rg + (c.rg * TURN) * .55;
        float spread = max(0., a.a - dot(a.rg, a.rg)) + max(0., b.a - dot(b.rg, b.rg)) + .3 * max(0., c.a - dot(c.rg, c.rg));
        vec2 slope = up.xy + lean * wind;
        float rough = spread * wind * wind + .00005;
        float froth = 0., crest = 0.;
        #ifdef RIPPLES
        vec2 at = (p - uRipples.xy) * uRipples.z + .5;
        if (uRipples.w > 0. && max(abs(at.x - .5), abs(at.y - .5)) < .5) {
          vec4 s = texture(tRipples, at);
          slope += clamp(s.rg, -1.1, 1.1);
          froth = s.b;
          up.z += s.a;
          crest = clamp(-dot(s.rg, v.xz) * 1.5 + s.a * 3., -.45, 1.);
        }
        #endif
        rough = sqrt(rough);
        vec3 n = normalize(vec3(-slope.x, 1., -slope.y));

        // Foam: where it was thrown up, along the banks, and wherever the lake is restless
        float edge = bank - .16 - up.z * 1.2 - (drift.b - .5) * .25;
        froth += ((1. - smoothstep(-.1, .3, edge)) * .3 + (1. - smoothstep(.1, 1.2, edge)) * .1 * drift.b * (1. + uUnrest * 1.5)) * smoothstep(-.8, -.25, bank); // (not behind the bank: there it is only seen under a bridge)
        froth += uUnrest * smoothstep(.62, .95, drift.b + up.z * .6) * .6;
        float net = 0.;
        if (froth > .02) {
          vec3 lace = texture(tFoam, p / 2.3 + slope * .04).rgb;
          vec3 more = texture(tFoam, q / 6.3 - uTime * .004).rgb;
          float fine = texture(tFoam, q / 1.1).g;
          float thick = lace.r * .42 + more.r * .24 + fine * .34;
          net = smoothstep(.98 - froth * .9, 1.5 - froth * .85, thick + .3) * (.5 + .5 * lace.g) * smoothstep(.02, .35, froth);
        }

        float face = clamp(dot(n, v), .015, 1.);
        // A rough sheet shows less of its glancing side than a smooth one
        // (and all of it a little more than in nature, for the sake of the sky)
        float fres = .05 + .95 * pow(1. - face, 4.2) / (1. + 7. * rough);
        vec3 r = reflect(-v, n);
        r.y = abs(r.y) + .006;
        r = normalize(r);
        vec4 m = vec4(0.);
        #ifdef MIRROR
        if (uWasSize.w > 0.) {
          float dice = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
          m = mirrored(vW + vec3(0., .02, 0.), r, rough, dice);
        }
        #endif
        vec3 seen = m.rgb;
        if (m.a < .99) seen = mix(around(vW, r, rough * 2.), m.rgb, m.a);

        // The water itself: dark, with what light falls into it
        vec3 here = light(vW + vec3(0., .7, 0.));
        // It keeps its own colour, whatever the colour of the lamp
        vec3 fill = mix(vec3(dot(here, vec3(.333))), here, .3);
        float thin = clamp(.5 + up.z * 2.2, 0., 1.4);
        vec3 body = uDeep * (.32 + fill * .5) + uShallow * fill * (.045 + .06 * thin);
        body *= mix(.5, 1., smoothstep(-.1, 1.1, abs(bank)));
        // Light goes through the back of a ripple
        body += (uShallow * (.1 + fill * .22) + .006) * crest;
        // Air under the surface where something went in
        body += uShallow * (fill / (1. + fill * .6) + .05) * min(froth, 1.) * .5;

        vec3 glint = vec3(0.);
        #ifndef PLAIN
        // Small waves catch the lamps near by, wherever those are
        float rim = 1. / float(textureSize(uSlWay, 0).z);
        vec3 k = cell(vW + vec3(0., 1.2, 0.));
        float layer = clamp(k.z * .5, rim * .5, .5 - rim * .5);
        vec3 way = texture(uSlWay, vec3(k.xy, layer)).xyz + texture(uSlWay, vec3(k.xy, layer + .5)).xyz - 1.;
        vec3 l = normalize(vec3(way.x * 1.8, .32 + max(0., way.y), way.z * 1.8));
        float m2 = max(rough * rough * 2., .0009) + .004;
        float cs = max(1e-3, dot(n, normalize(l + v)));
        float t2 = (1. / (cs * cs) - 1.) / m2;
        glint = here * min(6., exp(-t2) / (m2 * 12.6)) * .02 * (1. + 6. * fres);
        #endif

        vec3 col = mix(body, seen, clamp(fres, 0., .97)) + glint;
        vec3 white = (here + fill) * .2 / (1. + fill * .7) + uShallow * .16;
        col = mix(col, white * (.7 + .3 * n.y), clamp(net, 0., .92));
        gl_FragColor = vec4(col, clamp(.84 + fres * .3 + net * .2 + min(froth, 1.) * .1, 0., .995));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  track.mat(mat);
  const geo = new THREE.PlaneGeometry(halfW * 2 - 6, halfD * 2 - 6, Math.ceil((halfW * 2) / MESH), Math.ceil((halfD * 2) / MESH)).rotateX(-Math.PI / 2);
  // It stands higher than it was built when something huge comes up
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-halfW, -2, -halfD), new THREE.Vector3(halfW, 2, halfD));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(halfW, halfD) + 2);
  track.geo(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = level;
  mesh.renderOrder = 1;

  let next = 0;
  let time = 0;
  let owed = 0;
  let work: Generator<void> | null = null;
  const tmp = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const frustum = new THREE.Frustum();
  const see = new THREE.Matrix4();
  const inView = (camera: THREE.Camera): boolean => {
    camera.updateMatrixWorld();
    mesh.updateMatrixWorld();
    return mesh.visible && frustum.setFromProjectionMatrix(see.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsObject(mesh);
  };

  const span = look.arches && { from: at(look.arches.from), to: at(look.arches.to), half: look.arches.width / 2 };
  /** What the side of a deck on arches is no bank for: metres from `x, z` to where solid ground begins */
  const underArches = (x: number, z: number, edge: number): number | null => {
    if (!span) return null;
    const [dx, dz] = [span.to[0] - span.from[0], span.to[1] - span.from[1]];
    const long = Math.hypot(dx, dz);
    const along = ((x - span.from[0]) * dx + (z - span.from[1]) * dz) / long;
    const out = Math.abs((x - span.from[0]) * dz - (z - span.from[1]) * dx) / long - span.half;
    const end = Math.min(along, long - along);
    // Its own side has to be the nearest edge, or something else is there too
    if (end < 0 || out > edge + 1.6) return null;
    return Math.hypot(Math.max(0, out), end);
  };

  /** Metres to the nearest bank, at the corners of the cells the ground is made of */
  function* findBanks(terrain: SectorTerrain): Generator<void> {
    const step = 0.8;
    const cols = Math.round((halfW * 2) / step) + 1;
    const rows = Math.round((halfD * 2) / step) + 1;
    const data = new Uint16Array(cols * rows);
    // It may have fallen in by now
    const stands = span && terrain.kindAt((span.from[0] + span.to[0]) / 2, (span.from[1] + span.to[1]) / 2) !== 'pit';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c / (cols - 1) - 0.5) * halfW * 2;
        const z = (r / (rows - 1) - 0.5) * halfD * 2;
        const d = Math.min(60, Math.abs(terrain.edgeDistance(x, z)));
        const wet = terrain.kindAt(x, z) === 'pit';
        data[r * cols + c] = THREE.DataUtils.toHalfFloat((stands ? underArches(x, z, d) : null) ?? (wet ? d : -d));
      }
      yield;
    }
    const map = new THREE.DataTexture(data, cols, rows, THREE.RedFormat, THREE.HalfFloatType);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    bank.map.value?.dispose();
    bank.map.value = map;
    bank.size.value.set((cols - 1) / cols / (halfW * 2), (rows - 1) / rows / (halfD * 2));
  }

  /** What it mirrors is taken anew once the lanterns and the lake itself have come to rest somewhere else */
  let shown = '';
  let sight = '';
  let rest = 0;
  const settle = (dt: number, height: number): void => {
    const { uSlFront: f, uSlKept: k } = sectorLight;
    const now = [f.value.z, f.value.w, k.value.z, k.value.w, height].map((n) => Math.round(n * 4)).join();
    if (now !== sight) {
      sight = now;
      rest = 0;
    } else if (sight !== shown && (rest += dt) > 0.6) {
      shown = sight;
      panorama.renew(height);
    }
  };

  const lake: Lake = {
    mesh,
    level,
    unrest: 0,
    ring(x, z, height) {
      rings[next++ % RINGS].set(x, z, 0.001, height);
    },
    stir(x, z, r, deep, froth, wait = 0) {
      if (!ripples?.holds(x, z)) return false;
      ripples.drop(x, z, r, deep, froth, wait);
      return true;
    },
    heightAt(x, z, slope) {
      const k = 1 + uniforms.uUnrest.value * 2.6;
      swellAt(x, z, time, tmp).multiplyScalar(k);
      for (const r of rings) {
        if (r.w <= 0) continue;
        const d = Math.max(0.5, Math.hypot(x - r.x, z - r.y));
        const at = r.z * 7.5;
        const { smoothstep } = THREE.MathUtils;
        const amp = r.w * 0.42 * Math.exp(-r.z * 0.5) * (1 - smoothstep(d, at - 1, at + 3)) * smoothstep(d, at - 24, at - 4);
        const a = (d - at) * 1.05;
        tmp.x += ((x - r.x) / d) * Math.cos(a) * 1.05 * amp;
        tmp.y += ((z - r.y) / d) * Math.cos(a) * 1.05 * amp;
        tmp.z += Math.sin(a) * amp;
      }
      slope?.set(tmp.x, tmp.y);
      return this.level + tmp.z;
    },
    survey(terrain) {
      work = findBanks(terrain);
    },
    setQuality(wish) {
      if (wish === quality && mat.defines.QUALITY) return;
      quality = wish;
      ripples?.dispose();
      ripples = wish === 'simple' ? null : new RippleField(...FIELD[wish], bank);
      uniforms.uRipples.value = ripples?.place.value ?? new THREE.Vector4(0, 0, 1, 0);
      mirror.forget();
      mat.defines = { QUALITY: 1, ...(ripples ? { RIPPLES: 1 } : { PLAIN: 1 }), ...(wish === 'high' && { MIRROR: 1 }) };
      mat.needsUpdate = true;
    },
    update(t, dt) {
      time = t;
      owed = Math.min(0.1, owed + dt);
      uniforms.uTime.value = t;
      uniforms.uUnrest.value += (this.unrest - uniforms.uUnrest.value) * Math.min(1, dt * 0.8);
      mesh.position.y = this.level;
      // See `OutOfSight`: what lies under it can be seen, although it is in the depth of the picture. So many metres it goes up and down
      mat.userData.clearSheet = 0.1 * (1 + uniforms.uUnrest.value * 2.6);
      settle(dt, this.level);
      for (const r of rings) {
        if (r.w <= 0) continue;
        r.z += dt;
        if (r.z > 9) r.w = 0;
      }
    },
    prepare(renderer, camera) {
      if (work) {
        const until = performance.now() + SURVEY;
        while (work && performance.now() < until) if (work.next().done) work = null;
      }
      const dt = owed;
      owed = 0;
      if (!inView(camera)) return;
      const before = renderer.getRenderTarget();
      if (!foam) {
        foam = foamSheet(renderer);
        uniforms.tFoam.value = foam.texture;
      }
      for (const w of waves) w.update(renderer, time);
      if (ripples) {
        camera.getWorldDirection(ahead).setY(0).normalize();
        ripples.update(renderer, dt, camera.position.x + ahead.x * 15, camera.position.z + ahead.z * 15);
        uniforms.tRipples.value = ripples.look.value;
      }
      renderer.setRenderTarget(before);
    },
    remember(renderer, camera, picture) {
      if (quality !== 'high') return;
      if (inView(camera)) mirror.remember(renderer, camera, picture);
      else mirror.forget();
    },
    photograph(renderer, scene, clear) {
      if (!panorama.busy) return;
      const back = clear();
      const seen = mesh.visible;
      mesh.visible = false;
      panorama.take(renderer, scene);
      mesh.visible = seen;
      back();
    },
    dispose() {
      ripples?.dispose();
      mirror.dispose();
      panorama.dispose();
      foam?.dispose();
      for (const w of waves) w.dispose();
      bank.map.value?.dispose();
    },
  };
  mat.userData.clearSheet = 0.1;
  lake.setQuality('high');
  return lake;
}
