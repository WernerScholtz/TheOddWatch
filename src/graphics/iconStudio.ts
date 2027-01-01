import * as THREE from 'three';
import { createAlienRig, disposeAlienRig } from '../entities/aliens';
import { applyStiltmothWingMorph } from '../entities/stiltmoth';
import { rootedRig } from '../entities/hive';
import { restPose } from '../entities/hive/rooted';
import { createTowerRig, disposeTowerRig } from '../entities/towers';
import { createWeaponRig } from '../entities/weaponRigs';
import { createCharacterRig } from '../entities/characters';
import { CHARACTERS, type CharacterId } from '../game/characters/roster';
import { ALIEN_SPECIES_ORDER, PERSONAL_WEAPONS, ROOTED_ORDER, TOWERS, WEAPONS } from '../game/data';
import { createDungeonEnvironment } from './env';
import type { TextureLibrary } from './textures';

/**
 * Icon data URLs by tower type, species id, `w:` + weapon (square) or `hero:` + weapon (wide); filled in shortly after
 * start-up. `body:` and `face:` + character are taken from the title, or when somebody first asks for them, see `photographCrew`.
 */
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
  drone: [0.6, 0.55, 0.9],
  stalker: [0.22, 0.12, 0.90],
  squid: [0.5, 0.1, 0.92],
  spitter: [0.6, 0.35, 0.86],
  juggernaut: [0.6, 0.2, 0.84],
  matriarch: [0.7, 0.18, 0.8],
  brood: [0.5, 0.4, 0.9],
  stalk: [0.5, 0.1, 0.9],
  lash: [0.9, 0.15, 0.9],
  auntie: [0.45, 0.08, 0.9],
  mother: [0.3, 0.12, 0.72],
};

const SIZE = 128;
/** Wide enough for the picture beside the weapon name on a high-density screen */
const HERO: [number, number] = [640, 280];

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

  const shoot = (id: string, subject: THREE.Object3D, asItIs = false): void => {
    scene.add(subject);
    subject.updateMatrixWorld(true);
    const box = new THREE.Box3();
    subject.traverse((o) => {
      if (o instanceof THREE.Light) o.visible = false;
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      // Its shape is made in its own shader
      if (asItIs) return void box.expandByObject(m);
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
        alphaMap: src.alphaMap,
        alphaTest: src.alphaTest,
        side: src.side,
        roughness: src.roughness,
        metalness: Math.min(0.75, src.metalness),
        emissive: src.emissive,
        emissiveMap: src.emissiveMap,
        emissiveIntensity: Math.min(1.4, src.emissiveIntensity),
        vertexColors: src.vertexColors,
        transparent: src.transparent,
        opacity: src.transparent ? Math.max(0.45, src.opacity) : 1,
        blending: src.blending,
        depthWrite: src.depthWrite,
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

  // Guns are long and thin, so they are framed by their real outline and keep their own materials
  const gunCam = new THREE.OrthographicCamera();
  const corner = new THREE.Vector3();
  const shootGun = (id: string, gun: THREE.Object3D, w: number, h: number, pitch: number, from: THREE.Vector3, exposure: number): void => {
    // Muzzle to the right, showing the flank the player sees
    gun.rotation.set(-pitch, Math.PI / 2, 0, 'YXZ');
    scene.add(gun);
    gun.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gun, true);
    const mid = box.getCenter(new THREE.Vector3());
    gunCam.position.copy(mid).addScaledVector(from.normalize(), 6);
    gunCam.lookAt(mid);
    gunCam.updateMatrixWorld(true);
    const seen = new THREE.Box2();
    gun.traverse((o) => {
      const pos = (o as THREE.Mesh).geometry?.getAttribute('position');
      if (!pos) return;
      for (let i = 0; i < pos.count; i += 3) {
        corner.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(gunCam.matrixWorldInverse);
        seen.expandByPoint(new THREE.Vector2(corner.x, corner.y));
      }
    });
    const c = seen.getCenter(new THREE.Vector2());
    const size = seen.getSize(new THREE.Vector2());
    const half = Math.max(size.x / w, size.y / h) * 0.52;
    gunCam.left = c.x - half * w;
    gunCam.right = c.x + half * w;
    gunCam.top = c.y + half * h;
    gunCam.bottom = c.y - half * h;
    gunCam.near = 0.1;
    gunCam.far = 12;
    gunCam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.toneMappingExposure = exposure;
    renderer.render(scene, gunCam);
    ICONS.set(id, canvas.toDataURL('image/png'));
    renderer.setSize(SIZE, SIZE, false);
    renderer.toneMappingExposure = 2.1;
    scene.remove(gun);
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
    ...[...WEAPONS, ...PERSONAL_WEAPONS].map((w) => () => {
      const rig = createWeaponRig(w.id);
      rig.update({ t: 1, dt: 0.016, recoil: 0, since: 10, heat: 0.25 });
      shootGun('hero:' + w.id, rig.group, HERO[0], HERO[1], 0.06, new THREE.Vector3(0.3, 0.26, 1), 1.7);
      // Tipped onto the diagonal, where a long gun fills a small square best
      shootGun('w:' + w.id, rig.group, SIZE, SIZE, 0.6, new THREE.Vector3(0.12, 0.12, 1), 2.6);
      rig.dispose();
    }),
    ...ALIEN_SPECIES_ORDER.map((id) => () => {
      const rig = createAlienRig(id, tex);
      if (rig.stiltmoth) {
        applyStiltmothWingMorph(rig.stiltmoth, 0.88);
        rig.stiltmoth.wingForeMat.emissiveIntensity = 0.24;
      }
      shoot(id, rig.root);
      disposeAlienRig(rig);
    }),
    ...ROOTED_ORDER.map((id) => () => {
      const rig = createAlienRig(id, tex);
      const pose = { ...restPose(), open: 1 };
      for (let k = 0; k < 30; k++) rootedRig(rig).pose(0.05, pose);
      shoot(id, rig.root, true);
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

// ------------------------------------------------------------------------------------------------ the watch

/** Standing figures, all to the same scale: this many metres of a room fill the height of the picture */
const ROOM_HEIGHT = 3.15;
const BODY: [number, number] = [920, 860];
const FACE = 176;

/** How each of them likes to be photographed: turn of the body, seconds of standing about, gun, how far it is drawn */
const SITTING: Record<CharacterId, { turn: number; face: { up: number; width: number; turn: number }; light: number; draw?: number }> = {
  patch: { turn: -0.42, face: { up: 1.12, width: 0.8, turn: -0.35 }, light: 1.55 },
  mags: { turn: -0.5, face: { up: 2.13, width: 0.44, turn: -0.3 }, light: 1.5 },
  oona: { turn: -0.55, face: { up: 1.47, width: 0.46, turn: -0.5 }, light: 1.7 },
  hunter: { turn: -0.6, face: { up: 1.78, width: 0.66, turn: -0.55 }, light: 1.7, draw: 0.25 },
};

let sitting = false;

/** Takes the pictures of everybody on the watch. Bodies are heavy to build, so this waits until a menu or the radio needs one */
export function photographCrew(): void {
  if (sitting) return;
  sitting = true;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const env = createDungeonEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.9;
  const key = new THREE.DirectionalLight(0xffecd2, 3.3);
  key.position.set(-3, 4.5, 4);
  const rim = new THREE.DirectionalLight(0xff9c4a, 3.6);
  rim.position.set(3.5, 3, -4.5);
  const cold = new THREE.DirectionalLight(0x7fc4ff, 1.5);
  cold.position.set(-4, 2, -4);
  scene.add(key, rim, cold, new THREE.HemisphereLight(0x9fb4c4, 0x2a2420, 0.9));
  const cam = new THREE.PerspectiveCamera(13, 1, 1, 60);

  const shoot = (id: string, w: number, h: number, up: number, height: number, turn: number): void => {
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const d = height / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    // From a little below the middle: a figure one looks up to
    cam.position.set(Math.sin(turn) * d, up + height * 0.02, Math.cos(turn) * d);
    cam.lookAt(0, up, 0);
    renderer.render(scene, cam);
    ICONS.set(id, canvas.toDataURL('image/png'));
  };

  const queue = CHARACTERS.map((c) => c.id);
  const next = (): void => {
    const who = queue.shift();
    if (!who) {
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      return;
    }
    const s = SITTING[who];
    const rig = createCharacterRig(who, () => null);
    rig.setWeapon(CHARACTERS.find((c) => c.id === who)!.weapon);
    rig.setMood?.('combat');
    scene.add(rig.root);
    rig.setCharge?.(s.draw ?? 0);
    for (let i = 0; i < 90; i++) rig.updateAnim(3 + i / 60, 1 / 60, 0, false, 0, true, 0);
    rig.root.traverse((o) => {
      if (o instanceof THREE.Light) o.visible = false;
    });
    renderer.toneMappingExposure = s.light;
    shoot(`body:${who}`, BODY[0], BODY[1], ROOM_HEIGHT / 2 - 0.16, ROOM_HEIGHT, -s.turn);
    shoot(`face:${who}`, FACE, FACE, s.face.up, s.face.width, -s.face.turn);
    scene.remove(rig.root);
    listeners.forEach((fn) => fn());
    window.setTimeout(next, 60);
  };
  window.setTimeout(next, 30);
}
