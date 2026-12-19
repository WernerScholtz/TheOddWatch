import * as THREE from 'three';

/**
 * Generates a high-contrast dark subterranean studio environment map via PMREM
 * so wet alien chitin, clearcoated obsidian domes, polished steel, and dungeon
 * floor puddles reflect crisp directional specular ribbons instead of looking flat.
 */
export function createDungeonEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060910);

  // Overhead cold fluorescent dungeon light strips
  const stripMatCool = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.2, 2.8) });
  for (let i = -2; i <= 2; i++) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.3), stripMatCool);
    strip.position.set(i * 6.5, 9, -4);
    strip.rotation.x = Math.PI / 2;
    envScene.add(strip);
  }

  // Dramatic warm amber side sconces
  const stripMatAmber = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.25, 0.45) });
  for (let z = -6; z <= 6; z += 6) {
    const left = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.2), stripMatAmber);
    left.position.set(-14, 2.5, z);
    left.rotation.y = Math.PI / 2;
    envScene.add(left);

    const right = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.2), stripMatAmber);
    right.position.set(14, 2.5, z);
    right.rotation.y = -Math.PI / 2;
    envScene.add(right);
  }

  // Subtle emerald-acid rift glow on the west horizon
  const riftGlow = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.1, 1.1) })
  );
  riftGlow.position.set(-14, 1.5, 0);
  riftGlow.rotation.y = Math.PI / 2;
  envScene.add(riftGlow);

  // Subtle cyan-gold core glow on the east horizon
  const coreGlow = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.9, 2.6) })
  );
  coreGlow.position.set(14, 2.0, 0);
  coreGlow.rotation.y = -Math.PI / 2;
  envScene.add(coreGlow);

  // Cool dark floor bounce
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.11, 0.16) })
  );
  floor.position.set(0, -6, 0);
  floor.rotation.x = -Math.PI / 2;
  envScene.add(floor);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}
