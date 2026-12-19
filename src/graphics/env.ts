import * as THREE from 'three';

/**
 * Generates a soft high-contrast dark subterranean studio environment map via PMREM
 * so wet alien chitin, smoked obsidian domes, steel, and damp stone puddles reflect
 * smooth cinematic specular ribbons with zero harsh square bloom dots.
 */
export function createDungeonEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x05080f);

  // Broad soft overhead cold fluorescent canopy strips
  const stripMatCool = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.15, 1.55) });
  for (let i = -2; i <= 2; i++) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.2), stripMatCool);
    strip.position.set(i * 6.8, 10, -2);
    strip.rotation.x = Math.PI / 2;
    envScene.add(strip);
  }

  // Broad warm amber side wall washes
  const stripMatAmber = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.65, 0.28) });
  for (let z = -6; z <= 6; z += 6) {
    const left = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.2), stripMatAmber);
    left.position.set(-15, 2.5, z);
    left.rotation.y = Math.PI / 2;
    envScene.add(left);

    const right = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.2), stripMatAmber);
    right.position.set(15, 2.5, z);
    right.rotation.y = -Math.PI / 2;
    envScene.add(right);
  }

  const riftGlow = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 1.15, 0.68) })
  );
  riftGlow.position.set(-15, 2.0, 0);
  riftGlow.rotation.y = Math.PI / 2;
  envScene.add(riftGlow);

  const coreGlow = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.05, 1.45) })
  );
  coreGlow.position.set(15, 2.0, 0);
  coreGlow.rotation.y = -Math.PI / 2;
  envScene.add(coreGlow);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.08, 0.13) })
  );
  floor.position.set(0, -6, 0);
  floor.rotation.x = -Math.PI / 2;
  envScene.add(floor);

  const rt = pmrem.fromScene(envScene, 0.038);
  pmrem.dispose();
  return rt.texture;
}
