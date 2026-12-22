import * as THREE from 'three';
import type { SectorMood } from './sectorMoods';

const STUDIO: SectorMood['env'] = { top: 0xc4dcf0, side: 0xb07040, floor: 0x222a34, intensity: 1 };

/**
 * Soft high-contrast reflection map via PMREM: a dark hall with long overhead light strips and
 * low side washes, so wet chitin, smoked domes and steel pick up long specular ribbons.
 * Overhead light stays close to neutral; only the sides carry the sector's colour.
 */
export function createDungeonEnvironment(renderer: THREE.WebGLRenderer, look: SectorMood['env'] = STUDIO): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const floorColor = new THREE.Color(look.floor);
  envScene.background = floorColor.clone().multiplyScalar(0.35);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const panel = (w: number, h: number, color: THREE.Color): THREE.Mesh => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    geos.push(geo);
    mats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    envScene.add(m);
    return m;
  };

  // Long ceiling strips with gaps: these draw the highlights on wet surfaces
  const top = new THREE.Color(look.top);
  for (let i = -2; i <= 2; i++) {
    const strip = panel(26, 1.5, top.clone().multiplyScalar(i === 0 ? 2.6 : 1.7));
    strip.position.set(0, 10, i * 6.4);
    strip.rotation.x = Math.PI / 2;
  }
  // Uneven side washes
  const side = new THREE.Color(look.side);
  for (const [x, y, z, w, h, k] of [
    [-16, 1.5, -5, 7, 3, 1.5],
    [-16, 3.5, 8, 4, 6, 0.8],
    [16, 2.5, 3, 9, 2.4, 1.2],
    [16, 1.0, -9, 4, 5, 0.7],
  ]) {
    const p = panel(w, h, side.clone().multiplyScalar(k));
    p.position.set(x, y, z);
    p.rotation.y = Math.PI / 2;
  }
  const floor = panel(44, 44, floorColor);
  floor.position.y = -6;
  floor.rotation.x = -Math.PI / 2;

  const rt = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
  return rt;
}
