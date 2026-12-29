import * as THREE from 'three';
import { pictureHeight } from '../graphics/pictureSize';
import { sectorLight } from '../graphics/sectorLight';
import type { SectorMood } from '../graphics/sectorMoods';
import { type SectorDef, sectorGridToWorld } from '../game/sectors';
import { Kit, placeAt, seededRandom, tubeThrough } from './kit';
import { type BakedLight, bakeLights } from './lightBake';
import type { ShipPart, WallAnchor } from './sectorArchitecture';
import type { StageLight } from './stage/stage';
import type { FittedRoom } from './stage/wallRuns';
import type { Steps } from './steps';
import type { SectorTerrain } from './terrain';

export interface SectorLamps {
  group: THREE.Group;
  /** Fixtures above the deck that overhead cameras must see past */
  overhead: THREE.Group;
  /** Makes this sector's light the one every material samples */
  bind: () => void;
  /** 0 = calm, 1 = red alert; `power` is the work light level */
  update: (t: number, dt: number, alert: number) => void;
}

/** Brightness close to a lamp that gives `strength` at `dist` metres straight ahead */
const closeUp = (strength: number, dist: number, reach: number, core: number): number =>
  (strength * (1 + (dist / core) ** 2)) / Math.max(0.05, 1 - (dist / reach) ** 2) ** 2;

/** Hangs, bolts and bakes every lamp in a sector. The glow in the air below them is `AirPass`, not geometry. */
export function* buildSectorLamps(
  sector: SectorDef,
  terrain: SectorTerrain,
  mood: SectorMood,
  anchors: WallAnchor[],
  glowTex: THREE.Texture,
  housing: THREE.Material,
  /** What the dressing brought: its own lamps, rooms behind the walls, and which of the ship's lamps it does without */
  own: { lights: StageLight[]; rooms: FittedRoom[]; without: ReadonlySet<ShipPart>; goo?: number; lanterns?: number; wallDepth?: (x: number, y: number, z: number, nx: number, nz: number) => number },
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
): Steps<SectorLamps> {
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
  for (const [x, z] of own.without.has('worklights') ? [] : tries) {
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
      const drop = Math.max(2, y - 0.4 - deck - 0.9);
      lights.push({ x, y: y - 0.3, z, color, strength: closeUp(0.95 * mood.lamp, drop, 13.5, 3.2), reach: 13.5, core: 3.2, aim: [0, -1, 0] });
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
    lights.push({ x, y: y - 0.2, z, color, strength: closeUp(1.35 * mood.lamp, y - deck - 0.9, 21, 6.5), reach: 21, core: 6.5, aim: [0, -1, 0] });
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
    if (!own.without.has('sconces') && used.every(([x, z]) => Math.hypot(x - a.x, z - a.z) > 12)) {
      used.push([a.x, a.z]);
      const color = (rnd() < 0.35 ? accent : main).clone();
      put('metal', box, placeAt(0, 0, 0.1, 0.52, 1.0, 0.24), 0x2a323b);
      put('lens', box, placeAt(0, 0, 0.26, 0.3, 0.72, 0.12), color);
      for (const by of [-0.3, 0, 0.3]) put('metal', box, placeAt(0, by, 0.35, 0.42, 0.035, 0.05), 0x15191e);
      put('metal', box, placeAt(0, 0, 0.35, 0.035, 0.84, 0.05), 0x15191e);
      const x = a.x + a.nx * 1.0;
      const z = a.z + a.nz * 1.0;
      halos.push({ x: a.x + a.nx * 0.75, y, z: a.z + a.nz * 0.75, size: 3.2, color, alarm: false });
      lights.push({ x, y, z, color, strength: closeUp(0.6 * mood.lamp, 3.4, 13, 2.4), reach: 13, core: 2.4 });
    } else if (beacons.every(([x, z]) => Math.hypot(x - a.x, z - a.z) > 17)) {
      beacons.push([a.x, a.z]);
      const wallFrame = placeAt(a.x, y, a.z, 1, 1, 1, 0, yaw, 0);
      const depth = own.wallDepth ? own.wallDepth(a.x, y, a.z, a.nx, a.nz) : 0.26;
      const back = -0.06;
      const front = depth + 0.11;
      kit.add('metal', cyl, wallFrame.clone().multiply(placeAt(0, 0, (back + front) * 0.5, 0.2, front - back, 0.2, Math.PI / 2)), 0x2a2f36);
      kit.add('beacon', dome, wallFrame.clone().multiply(placeAt(0, 0, front - 0.01, 0.17, 0.26, 0.17, Math.PI / 2)), 0xffffff);
      const x = a.x + a.nx * 1.0;
      const z = a.z + a.nz * 1.0;
      const haloDist = Math.max(0.55, front + 0.22);
      halos.push({ x: a.x + a.nx * haloDist, y, z: a.z + a.nz * haloDist, size: 3.8, color: new THREE.Color(1, 1, 1), alarm: true });
      lights.push({ x, y: y + 0.2, z, color: main, strength: closeUp(1.3, 3.6, 21, 6), reach: 21, core: 6, alarm: true });
    }
  }

  // ---------------------------------------------------------------- lava, goo, the core and the skylights
  const glow: Record<string, [number, number]> = { lava: [0xff5a18, 0.5], goo: [own.goo ?? 0x7dff50, 0.16], abyss: [0x6a3cff, 0.12], water: [0x3cb4e6, own.lanterns ? 0.05 : 0.12] };
  const pitStep = sector.tileSize * 1.4;
  for (let z = -terrain.halfD; z < terrain.halfD; z += pitStep) {
    for (let x = -terrain.halfW; x < terrain.halfW; x += pitStep) {
      if (terrain.kindAt(x, z) !== 'pit') continue;
      const fill = terrain.layers[terrain.layerIndexAt(x, z)].fill ?? 'abyss';
      const [hex, strength] = glow[fill];
      lights.push({ x, y: terrain.heightAt(x, z) + 1, z, color: new THREE.Color(hex), strength: strength * 1.7, reach: 12, core: 5, soft: true });
    }
  }
  // A heart on wheels brings its own light
  for (const [c, r] of sector.siege ? [] : sector.coreTiles) {
    const [x, z] = sectorGridToWorld(sector, c, r);
    lights.push({ x, y: terrain.heightAt(x, z) + 5, z, color: new THREE.Color(sector.isFinale ? 0xffd27a : 0x4cc8ff), strength: closeUp(0.7 / sector.coreTiles.length + 0.12, 4, 18, 5), reach: 18, core: 5, soft: true });
  }
  for (const s of sector.skylights) {
    const [x, z] = sectorGridToWorld(sector, s.col, s.row);
    const reach = Math.hypot(13, s.radius * sector.tileSize * 1.25);
    lights.push({ x, y: terrain.heightAt(x, z) + 14, z, color: accent, strength: closeUp(0.42, 13, reach, 13), reach, core: 13, soft: true });
  }
  for (const l of own.lights) lights.push({ ...l, color: new THREE.Color(l.color), core: l.core ?? l.reach * 0.3, alarm: l.lantern });

  const field = yield* bakeLights(sector, terrain, own.rooms, lights, own.lanterns !== undefined);
  track.tex(field.texture);
  track.tex(field.way);

  // ---------------------------------------------------------------- draw
  const lensMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x3a0806 });
  track.mat(lensMat);
  track.mat(beaconMat);
  kit.build({ metal: housing, lens: lensMat, beacon: beaconMat }, group, track.geo);
  overKit.build({ metal: housing, lens: lensMat }, overhead, track.geo);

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
    haloMat.uniforms.uScale.value = pictureHeight(renderer) * 0.5 * (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5];
  };
  group.add(haloPoints);
  for (const g of [box, cyl, shade, dome]) g.dispose();

  let alertLevel = 0;
  const alarmColor = new THREE.Color(1.0, 0.07, 0.03);
  const paper = own.lanterns !== undefined ? new THREE.Color(own.lanterns) : null;
  return {
    group,
    overhead,
    bind: () => {
      sectorLight.uSlMap.value = field.texture;
      sectorLight.uSlWay.value = field.way;
      sectorLight.uSlRange.value.copy(field.range);
      sectorLight.uSlSize.value.set(terrain.halfW * 2, terrain.halfD * 2);
      sectorLight.uSlFront.value.set(0, 0, 1e5, 1e5);
      sectorLight.uSlKept.value.set(0, 0, 0, -1e5);
    },
    update: (t, dt, alert) => {
      alertLevel += (alert - alertLevel) * (1 - Math.exp(-dt * 1.6));
      // Mains brown out while the alarm runs, with the odd dip as something heavy lands on the hull
      const dip = alertLevel > 0.3 && Math.sin(t * 0.61) * Math.sin(t * 1.37) > 0.86 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 31)) : 1;
      const power = (1 - alertLevel * 0.42) * dip;
      const sweep = 0.5 + 0.5 * Math.sin(t * 3.1);
      const pulse = alertLevel * (0.22 + 0.95 * sweep * sweep);
      sectorLight.uSlPower.value = power;
      if (paper) sectorLight.uSlAlarm.value.copy(paper).multiplyScalar(sectorLight.uSlFeast.value);
      else sectorLight.uSlAlarm.value.copy(alarmColor).multiplyScalar(pulse);
      lensMat.color.setScalar(1.7 * power);
      beaconMat.color.setRGB(0.16 + pulse * 2.6, 0.02 + pulse * 0.16, 0.02 + pulse * 0.08);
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
