import * as THREE from 'three';
import { createAlienRig, disposeAlienRig } from '../entities/aliens';
import { createTowerRig, disposeTowerRig } from '../entities/towers';
import { buildWeaponModel } from '../entities/player';
import { ALIEN_SPECIES_ORDER, TOWERS, WEAPONS } from '../game/data';
import { createDungeonEnvironment } from './env';
import type { TextureLibrary } from './textures';

/** Icon data URLs by tower type, `w:` + weapon or species id; filled in shortly after start-up */
export const ICONS = new Map<string, string>();
const listeners = new Set<() => void>();

export function onIconsReady(fn: () => void): void {
  listeners.add(fn);
}

/** Best side of each defence: [turn, camera height factor, zoom] */
const POSE: Record<string, [number, number, number]> = {
  barricade: [0.5, 0.45, 1],
  spikes: [0.6, 1.1, 1],
  cryo: [0.6, 1.0, 1],
  mag_plate: [0.6, 1.1, 1],
  tar: [0.6, 1.1, 1],
  mine: [0.6, 1.0, 1],
  ceil_crusher: [0.6, 0.1, 1],
  ceil_laser: [0.6, -0.2, 1],
  'w:shotgun': [0.35, 0.3, 1],
  'w:plasma': [0.35, 0.3, 1],
  'w:laser': [0.35, 0.3, 1],
  'w:cryo': [0.35, 0.3, 1],
  'w:singularity': [0.35, 0.3, 1],
  'w:pistol': [0.35, 0.3, 1],
  drone: [0.6, 0.55, 0.9],
  stalker: [0.7, 0.12, 0.88],
  squid: [0.5, 0.1, 0.92],
  spitter: [0.6, 0.35, 0.86],
  juggernaut: [0.6, 0.2, 0.84],
  matriarch: [0.7, 0.18, 0.8],
};

const SIZE = 128;

/** Photographs every defence and weapon on a small separate canvas, one at a time so nothing stalls */
export function photographArsenal(tex: TextureLibrary): void {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 2.1;
  const scene = new THREE.Scene();
  const env = createDungeonEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 1.3;
  const key = new THREE.DirectionalLight(0xfff1dc, 3.4);
  key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight(0xff9c4a, 3);
  rim.position.set(4, 2, -4);
  scene.add(key, rim, new THREE.HemisphereLight(0x9fb4c4, 0x2a2420, 1.1));
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 80);

  // Kept until the last shot: dropping them in between makes the browser compile the same shaders again every time
  const mats = new Set<THREE.Material>();

  const shoot = (id: string, subject: THREE.Object3D): void => {
    scene.add(subject);
    subject.updateMatrixWorld(true);
    const box = new THREE.Box3();
    subject.traverse((o) => {
      if (o instanceof THREE.Light) o.visible = false;
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      const src = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
      // Beams, glows and range hints would blow the framing
      const living = ALIEN_SPECIES_ORDER.includes(id as (typeof ALIEN_SPECIES_ORDER)[number]);
      if ((src.transparent && !living) || !src.isMeshStandardMaterial) {
        m.visible = false;
        return;
      }
      const plain = new THREE.MeshStandardMaterial({
        color: src.color,
        map: src.map,
        roughness: src.roughness,
        metalness: Math.min(0.75, src.metalness),
        emissive: src.emissive,
        emissiveIntensity: Math.min(1.4, src.emissiveIntensity),
        vertexColors: src.vertexColors,
        transparent: src.transparent,
        opacity: src.transparent ? Math.max(0.45, src.opacity) : 1,
      });
      mats.add(plain);
      m.material = plain;
      box.expandByObject(m);
    });
    if (!box.isEmpty()) {
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const [turn, up, zoom] = POSE[id] ?? [0.7, 0.42, 1];
      const d = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(12))) * 0.86 * zoom;
      cam.position.copy(sphere.center).add(new THREE.Vector3(Math.sin(turn), up, Math.cos(turn)).normalize().multiplyScalar(d));
      cam.lookAt(sphere.center);
      renderer.render(scene, cam);
      ICONS.set(id, canvas.toDataURL('image/png'));
    }
    scene.remove(subject);
  };

  const jobs: Array<() => void> = [
    ...TOWERS.map((t) => () => {
      const rig = createTowerRig(t.type, 1, tex, 1);
      if (rig.spikeBed) {
        rig.spikeBed.visible = true;
        rig.spikeBed.position.y = 0.05;
      }
      shoot(t.type, rig.root);
      disposeTowerRig(rig);
    }),
    ...WEAPONS.map((w) => () => {
      const holder = new THREE.Group();
      const gun = buildWeaponModel(w.id);
      gun.rotation.y = Math.PI / 2;
      holder.add(gun);
      shoot('w:' + w.id, holder);
    }),
    ...ALIEN_SPECIES_ORDER.map((id) => () => {
      const rig = createAlienRig(id, tex);
      shoot(id, rig.root);
      disposeAlienRig(rig);
    }),
  ];
  const next = (): void => {
    const job = jobs.shift();
    if (job) {
      job();
      window.setTimeout(next, 30);
      return;
    }
    listeners.forEach((fn) => fn());
    mats.forEach((m) => m.dispose());
    env.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  window.setTimeout(next, 400);
}
