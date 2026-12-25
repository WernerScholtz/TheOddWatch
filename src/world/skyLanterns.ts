import * as THREE from 'three';
import type { SectorTerrain } from './terrain';

/**
 * Thousands of paper lanterns that let go of the ground and rise into the dome, and others that are put on the water.
 * One draw call: where each of them is follows from the time alone, in the shader.
 */
export interface SkyLanterns {
  mesh: THREE.Mesh;
  /** They let go now, outwards from this point */
  release(x: number, z: number): void;
  update(dt: number): void;
  dispose(): void;
}

const PAPER = [0xff9a3c, 0xff8a2c, 0xffb060, 0xff7a24, 0xffc27a, 0xf2602c];

/** A bag of paper, open at the bottom, a little wider at the top */
function bag(): THREE.BufferGeometry {
  const profile = [[0.2, 0], [0.3, 0.16], [0.38, 0.42], [0.4, 0.62], [0.33, 0.8], [0.14, 0.9], [0, 0.92]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 9);
}

export function createSkyLanterns(terrain: SectorTerrain, half: [number, number], water: number, dome: number, away: Array<{ x: number; z: number }> = [], count = 3600): SkyLanterns {
  const one = bag();
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = one.index;
  geo.setAttribute('position', one.attributes.position);
  geo.setAttribute('normal', one.attributes.normal);
  const at: number[] = [];
  const how: number[] = [];
  const look: number[] = [];
  const c = new THREE.Color();
  for (let tries = 0; at.length < count * 3 && tries < count * 12; tries++) {
    const x = (Math.random() * 2 - 1) * half[0] * 0.94;
    const z = (Math.random() * 2 - 1) * half[1] * 0.94;
    // None that goes up through somebody
    if (away.some((g) => Math.hypot(g.x - x, g.z - z) < 7)) continue;
    const kind = terrain.kindAt(x, z);
    const lake = kind === 'pit';
    if (lake && Math.random() < 0.5) continue;
    if (kind === 'solid' && Math.random() < 0.45) continue;
    const y = lake ? water + 0.05 : terrain.heightAt(x, z) + (kind === 'solid' ? 5 : 1.6);
    at.push(x, y, z);
    // How high, how fast, its own time, its size
    how.push(lake ? 0 : Math.max(4, dome * (0.45 + 0.52 * Math.random() ** 0.7) - y), 1.6 + Math.random() * 1.5, Math.random(), 0.85 + Math.random() * 0.75);
    c.setHex(PAPER[Math.floor(Math.random() * PAPER.length)]);
    look.push(c.r, c.g, c.b);
  }
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  geo.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(how), 4));
  geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(look), 3));
  geo.instanceCount = at.length / 3;
  const uniforms = { uTime: { value: 0 }, uFrom: { value: new THREE.Vector3(0, 0, -1) } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aAt, aLook;
      attribute vec4 aHow;
      uniform float uTime;
      /** Where it starts, and since when; before that nothing is there */
      uniform vec3 uFrom;
      varying vec3 vLook;
      varying float vUp, vFlame;
      void main(){
        float away = distance(aAt.xz, uFrom.xy);
        float t = uFrom.z < 0. ? -1. : uTime - uFrom.z - away * .035 - aHow.z * 9.;
        float there = smoothstep(0., 1.2, t);
        float swim = step(aHow.x, .01);
        // Slowly off the ground, then steadily, and it comes to rest under the glass
        float go = max(0., t - 1.4) * aHow.y;
        float rise = aHow.x * (1. - exp(-go / max(.1, aHow.x))) * step(.01, aHow.x);
        float ph = aHow.z * 40.;
        vec3 p = position * aHow.w * there;
        float lean = .12 * sin(uTime * .9 + ph);
        p.xy = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * p.xy;
        vec3 w = aAt + vec3(0., rise, 0.);
        float drift = smoothstep(0., 12., rise);
        w.x += sin(uTime * .23 + ph) * (1.4 * drift + .3 * swim) + drift * sin(ph * 3.) * 3.;
        w.z += cos(uTime * .19 + ph * 1.7) * (1.4 * drift + .3 * swim) + drift * cos(ph * 5.) * 3.;
        w.y += sin(uTime * .8 + ph) * mix(.35 * drift, .05, swim);
        vLook = aLook;
        vUp = position.y / .92;
        vFlame = (.86 + .14 * sin(uTime * 7. + ph * 3.) * sin(uTime * 3.1 + ph)) * there;
        gl_Position = projectionMatrix * viewMatrix * vec4(w + p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLook;
      varying float vUp, vFlame;
      void main(){
        if (vFlame < .01) discard;
        // The flame sits low in it
        float k = exp(-pow((vUp - .22) / .42, 2.));
        vec3 c = mix(vLook * .55, vec3(1., .66, .28) * 1.9, k * .7) * vFlame * 1.25;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    release(x, z) {
      mesh.visible = true;
      uniforms.uFrom.value.set(x, z, uniforms.uTime.value);
    },
    update(dt) {
      uniforms.uTime.value += dt;
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      one.dispose();
      mat.dispose();
    },
  };
}
