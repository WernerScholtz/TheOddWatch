import * as THREE from 'three';
import { sectorLight } from '../graphics/sectorLight';
import type { SectorMood } from '../graphics/sectorMoods';
import { createSoftBeamMaterial } from '../graphics/softLight';
import { type SectorDef, sectorGridToWorld } from '../game/sectors';
import { Kit, placeAt, seededRandom, tubeThrough } from './kit';
import type { WallAnchor } from './sectorArchitecture';
import type { SectorTerrain } from './terrain';

interface BakedLight {
  x: number;
  y: number;
  z: number;
  /** Linear RGB, or an emergency beacon when `alarm` */
  color: THREE.Color;
  strength: number;
  reach: number;
  alarm?: boolean;
  /** Light with no single source, such as lava: skips the shadow test */
  soft?: boolean;
}

export interface SectorLamps {
  group: THREE.Group;
  /** Fixtures above the deck that overhead cameras must see past */
  overhead: THREE.Group;
  /** Texture for `sectorLight.uSlMap` */
  bind: () => void;
  /** 0 = calm, 1 = red alert; `power` is the work light level */
  update: (t: number, dt: number, alert: number) => void;
}

/** Light samples per tile edge */
const RES = 2;

/** Accumulates every lamp into one irradiance map; walls and ledges cast soft shadows */
function bake(sector: SectorDef, terrain: SectorTerrain, lights: BakedLight[]): THREE.DataTexture {
  const w = sector.cols * RES;
  const h = sector.rows * RES;
  const step = sector.tileSize / RES;
  let data = new Float32Array(w * h * 4);
  const open = new Uint8Array(w * h);
  const deck = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const x = (c + 0.5) * step - terrain.halfW;
      const z = (r + 0.5) * step - terrain.halfD;
      const kind = terrain.kindAt(x, z);
      if (kind === 'solid') continue;
      open[r * w + c] = 1;
      deck[r * w + c] = kind === 'pit' ? terrain.heightAt(x, z) + 1 : terrain.heightAt(x, z);
    }
  }
  for (const l of lights) {
    const c0 = Math.max(0, Math.floor((l.x - l.reach + terrain.halfW) / step));
    const c1 = Math.min(w - 1, Math.ceil((l.x + l.reach + terrain.halfW) / step));
    const r0 = Math.max(0, Math.floor((l.z - l.reach + terrain.halfD) / step));
    const r1 = Math.min(h - 1, Math.ceil((l.z + l.reach + terrain.halfD) / step));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * w + c;
        if (!open[i]) continue;
        const x = (c + 0.5) * step - terrain.halfW;
        const z = (r + 0.5) * step - terrain.halfD;
        const d = Math.hypot(x - l.x, z - l.z);
        if (d >= l.reach) continue;
        const y = deck[i] + 0.9;
        const rise = Math.max(1.4, l.y - y);
        // Inverse square with a cosine lobe, eased to zero at the reach
        const edge = 1 - (d / l.reach) * (d / l.reach);
        const q = (rise * rise) / (d * d + rise * rise);
        const e = l.strength * Math.pow(q, 1.25) * edge * edge;
        if (e < 0.004) continue;
        if (!l.soft && d > 1.2 && !terrain.hasLineOfSight(l.x, l.y - 0.4, l.z, x, y, z)) continue;
        const p = i * 4;
        if (l.alarm) data[p + 3] += e;
        else {
          data[p] += l.color.r * e;
          data[p + 1] += l.color.g * e;
          data[p + 2] += l.color.b * e;
        }
      }
    }
  }

  // Soften the shadows once, then bleed light into the walls so vertical faces pick it up
  for (let pass = 0; pass < 4; pass++) {
    const src = data;
    data = new Float32Array(src.length);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const i = r * w + c;
        const solid = !open[i];
        if (pass > 0 && !solid) {
          data.set(src.subarray(i * 4, i * 4 + 4), i * 4);
          continue;
        }
        let n = 0;
        const sum = [0, 0, 0, 0];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr < 0 || cc < 0 || rr >= h || cc >= w) continue;
            const j = rr * w + cc;
            const lit = open[j] || src[j * 4] + src[j * 4 + 1] + src[j * 4 + 2] + src[j * 4 + 3] > 0;
            if (!lit) continue;
            const k = dr === 0 && dc === 0 ? 4 : dr === 0 || dc === 0 ? 2 : 1;
            n += k;
            for (let q = 0; q < 4; q++) sum[q] += src[j * 4 + q] * k;
          }
        }
        if (n > 0) for (let q = 0; q < 4; q++) data[i * 4 + q] = sum[q] / n;
      }
    }
  }

  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(60, data[i]));
  const tex = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Hangs, bolts and bakes every lamp in a sector */
export function buildSectorLamps(
  sector: SectorDef,
  terrain: SectorTerrain,
  mood: SectorMood,
  anchors: WallAnchor[],
  glowTex: THREE.Texture,
  housing: THREE.Material,
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
): SectorLamps {
  const group = new THREE.Group();
  group.name = `SectorLamps_${sector.id}`;
  const overhead = new THREE.Group();
  const rnd = seededRandom(sector.index * 31 + 7);
  const lights: BakedLight[] = [];
  const main = new THREE.Color(mood.lampColor);
  const accent = new THREE.Color(mood.lampAccent);
  const halos: Array<{ x: number; y: number; z: number; size: number; color: THREE.Color; alarm: boolean }> = [];

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
  const shade = new THREE.CylinderGeometry(0.42, 1, 1, 18, 1, false);
  const dome = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const kit = new Kit<'metal' | 'lens' | 'beacon'>();
  const overKit = new Kit<'metal' | 'lens'>();
  const beamGeos: THREE.BufferGeometry[] = [];

  // ---------------------------------------------------------------- hanging work lights
  const spots: Array<[number, number]> = [];
  const gap = sector.isFinale ? 19 : 15;
  const tries: Array<[number, number, number]> = [];
  for (let z = -terrain.halfD + 2; z < terrain.halfD; z += 2.4) {
    for (let x = -terrain.halfW + 2; x < terrain.halfW; x += 2.4) {
      if (!terrain.isWalkable(x, z)) continue;
      const d = terrain.wallDistance(x, z);
      if (d > 2.6) tries.push([x, z, Math.min(d, 9) + rnd() * 2.5]);
    }
  }
  tries.sort((a, b) => b[2] - a[2]);
  for (const [x, z] of tries) {
    if (spots.some(([a, b]) => Math.hypot(a - x, b - z) < gap)) continue;
    spots.push([x, z]);
    const deck = terrain.heightAt(x, z);
    const roof = terrain.ceilingAt(x, z);
    const tunnel = roof < terrain.ceilingY;
    const color = (rnd() < 0.24 ? accent : main).clone();
    if (tunnel) {
      const y = roof - 0.12;
      kit.add('metal', box, placeAt(x, y, z, 2.7, 0.2, 0.7), 0x2c343e);
      kit.add('lens', box, placeAt(x, y - 0.12, z, 2.3, 0.06, 0.34), color);
      halos.push({ x, y: y - 0.3, z, size: 2.6, color, alarm: false });
      lights.push({ x, y: y - 0.4, z, color, strength: 0.95 * mood.lamp, reach: 13 });
      continue;
    }
    const y = Math.min(terrain.ceilingY - 1.2, deck + 9.2 + rnd() * 1.6);
    const cable = terrain.ceilingY - y;
    overKit.add('metal', cyl, placeAt(x, y + 0.5 + cable / 2, z, 0.035, cable, 0.035), 0x12161b);
    overKit.add('metal', cyl, placeAt(x, y + 0.62, z, 0.2, 0.36, 0.2), 0x2b333c);
    overKit.add('metal', shade, placeAt(x, y + 0.2, z, 0.98, 0.56, 0.98), 0x39424d);
    overKit.add('metal', cyl, placeAt(x, y - 0.1, z, 1.02, 0.08, 1.02), 0x20262d);
    overKit.add('lens', cyl, placeAt(x, y - 0.12, z, 0.78, 0.08, 0.78), color);
    halos.push({ x, y: y - 0.35, z, size: 4.4, color, alarm: false });
    lights.push({ x, y, z, color, strength: 1.35 * mood.lamp, reach: 19 });
    const len = y - deck - 0.1;
    const beam = new THREE.CylinderGeometry(0.75, 3.6, len, 20, 1, true);
    beam.translate(x, deck + 0.1 + len / 2, z);
    beamGeos.push(beam);
  }

  // ---------------------------------------------------------------- caged wall lights & beacons
  const used: Array<[number, number]> = [];
  const beacons: Array<[number, number]> = [];
  for (const a of anchors) {
    const room = a.topY - a.baseY;
    if (room < 4.4 || !terrain.isWalkable(a.x + a.nx * 0.7, a.z + a.nz * 0.7)) continue;
    const yaw = Math.atan2(a.nx, a.nz);
    const y = a.baseY + Math.min(4.3, room - 0.8);
    const frame = placeAt(a.x + a.nx * 0.26, y, a.z + a.nz * 0.26, 1, 1, 1, 0, yaw, 0);
    const put = (mat: 'metal' | 'lens' | 'beacon', geo: THREE.BufferGeometry, m: THREE.Matrix4, color: THREE.ColorRepresentation) =>
      kit.add(mat, geo, frame.clone().multiply(m), color);
    if (used.every(([x, z]) => Math.hypot(x - a.x, z - a.z) > 12)) {
      used.push([a.x, a.z]);
      const color = (rnd() < 0.35 ? accent : main).clone();
      put('metal', box, placeAt(0, 0, 0.1, 0.52, 1.0, 0.24), 0x2a323b);
      put('lens', box, placeAt(0, 0, 0.26, 0.3, 0.72, 0.12), color);
      for (const by of [-0.3, 0, 0.3]) put('metal', box, placeAt(0, by, 0.35, 0.42, 0.035, 0.05), 0x15191e);
      put('metal', box, placeAt(0, 0, 0.35, 0.035, 0.84, 0.05), 0x15191e);
      const x = a.x + a.nx * 1.0;
      const z = a.z + a.nz * 1.0;
      halos.push({ x: a.x + a.nx * 0.75, y, z: a.z + a.nz * 0.75, size: 3.2, color, alarm: false });
      lights.push({ x, y: y + 0.2, z, color, strength: 0.72 * mood.lamp, reach: 12 });
    } else if (beacons.every(([x, z]) => Math.hypot(x - a.x, z - a.z) > 17)) {
      beacons.push([a.x, a.z]);
      put('metal', cyl, placeAt(0, 0, 0.2, 0.2, 0.18, 0.2, Math.PI / 2), 0x2a2f36);
      put('beacon', dome, placeAt(0, 0, 0.28, 0.17, 0.26, 0.17, Math.PI / 2), 0xffffff);
      const x = a.x + a.nx * 1.0;
      const z = a.z + a.nz * 1.0;
      halos.push({ x: a.x + a.nx * 0.75, y, z: a.z + a.nz * 0.75, size: 3.8, color: new THREE.Color(1, 1, 1), alarm: true });
      lights.push({ x, y: y + 0.4, z, color: main, strength: 1.3, reach: 21, alarm: true });
    }
  }

  // ---------------------------------------------------------------- lava, goo, the core and the skylights
  const glow: Record<string, [number, number]> = { lava: [0xff5a18, 0.5], goo: [0x7dff50, 0.16], abyss: [0x6a3cff, 0.12], water: [0x3cb4e6, 0.12] };
  const pitStep = sector.tileSize * 1.4;
  for (let z = -terrain.halfD; z < terrain.halfD; z += pitStep) {
    for (let x = -terrain.halfW; x < terrain.halfW; x += pitStep) {
      if (terrain.kindAt(x, z) !== 'pit') continue;
      const fill = terrain.layers[terrain.layerIndexAt(x, z)].fill ?? 'abyss';
      const [hex, strength] = glow[fill];
      lights.push({ x, y: terrain.heightAt(x, z) + 5, z, color: new THREE.Color(hex), strength, reach: 11, soft: true });
    }
  }
  for (const [c, r] of sector.coreTiles) {
    const [x, z] = sectorGridToWorld(sector, c, r);
    lights.push({ x, y: terrain.heightAt(x, z) + 5, z, color: new THREE.Color(sector.isFinale ? 0xffd27a : 0x4cc8ff), strength: 0.7 / sector.coreTiles.length + 0.12, reach: 17, soft: true });
  }
  for (const s of sector.skylights) {
    const [x, z] = sectorGridToWorld(sector, s.col, s.row);
    lights.push({ x, y: terrain.heightAt(x, z) + 14, z, color: accent, strength: 0.42, reach: s.radius * sector.tileSize * 1.25, soft: true });
  }

  const texture = bake(sector, terrain, lights);
  track.tex(texture);

  // ---------------------------------------------------------------- draw
  const lensMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x3a0806 });
  track.mat(lensMat);
  track.mat(beaconMat);
  kit.build({ metal: housing, lens: lensMat, beacon: beaconMat }, group, track.geo);
  overKit.build({ metal: housing, lens: lensMat }, overhead, track.geo);

  const beamMat = createSoftBeamMaterial({ color: main.clone().lerp(new THREE.Color(0xffffff), 0.25), opacity: 0.062, tailLevel: 0.08, tailFade: 0.45, edgeSoftness: 2.8 });
  track.mat(beamMat);
  for (const g of beamGeos) {
    track.geo(g);
    const m = new THREE.Mesh(g, beamMat);
    m.matrixAutoUpdate = false;
    m.renderOrder = 3;
    overhead.add(m);
  }

  // One draw call for every lens flare; `aAlarm` halos only show during an alert
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(halos.flatMap((h) => [h.x, h.y, h.z]), 3));
  haloGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(halos.flatMap((h) => [h.color.r, h.color.g, h.color.b]), 3));
  haloGeo.setAttribute('aInfo', new THREE.Float32BufferAttribute(halos.flatMap((h, i) => [h.size, h.alarm ? 1 : 0, i % 7 === 3 ? 1 : 0, i * 1.7]), 4));
  track.geo(haloGeo);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: glowTex },
      uTime: { value: 0 },
      uScale: { value: 700 },
      uPower: sectorLight.uSlPower,
      uAlarm: sectorLight.uSlAlarm,
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute vec4 aInfo;
      uniform float uTime, uScale, uPower;
      uniform vec3 uAlarm;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float flicker = mix(1.0, step(0.28, fract(sin(floor(uTime * 11.0) + aInfo.w) * 43.7)) * 0.9 + 0.1, aInfo.z);
        vColor = mix(aColor * uPower * 0.5 * flicker, uAlarm * 0.9, aInfo.y) * exp(-0.012 * -mv.z);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(420.0, aInfo.x * uScale / max(0.5, -mv.z));
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a;
        gl_FragColor = vec4(vColor, a * a);
      }
    `,
  });
  track.mat(haloMat);
  const haloPoints = new THREE.Points(haloGeo, haloMat);
  haloPoints.frustumCulled = false;
  haloPoints.renderOrder = 4;
  haloPoints.onBeforeRender = (renderer, _scene, camera) => {
    haloMat.uniforms.uScale.value = (renderer.domElement.height * 0.5) * (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5];
  };
  group.add(haloPoints);
  for (const g of [box, cyl, shade, dome]) g.dispose();

  let alertLevel = 0;
  const alarmColor = new THREE.Color(1.0, 0.07, 0.03);
  return {
    group,
    overhead,
    bind: () => {
      sectorLight.uSlMap.value = texture;
      sectorLight.uSlSize.value.set(terrain.halfW * 2, terrain.halfD * 2);
    },
    update: (t, dt, alert) => {
      alertLevel += (alert - alertLevel) * (1 - Math.exp(-dt * 1.6));
      // Mains brown out while the alarm runs, with the odd dip as something heavy lands on the hull
      const dip = alertLevel > 0.3 && Math.sin(t * 0.61) * Math.sin(t * 1.37) > 0.86 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 31)) : 1;
      const power = (1 - alertLevel * 0.42) * dip;
      const sweep = 0.5 + 0.5 * Math.sin(t * 3.1);
      const pulse = alertLevel * (0.22 + 0.95 * sweep * sweep);
      sectorLight.uSlPower.value = power;
      sectorLight.uSlAlarm.value.copy(alarmColor).multiplyScalar(pulse);
      lensMat.color.setScalar(1.7 * power);
      beaconMat.color.setRGB(0.16 + pulse * 2.6, 0.02 + pulse * 0.16, 0.02 + pulse * 0.08);
      beamMat.uniforms.uTime.value = t;
      beamMat.uniforms.uOpacity.value = 0.062 * power;
      haloMat.uniforms.uTime.value = t;
    },
  };
}

/** Sagging cable between two points, for anything that hangs */
export function cableBetween(a: THREE.Vector3, b: THREE.Vector3, sag: number, radius: number): THREE.BufferGeometry {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y -= sag;
  return tubeThrough([a, mid, b], radius, radius, 8, 5);
}
