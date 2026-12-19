import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import {
  ARENA_DEPTH,
  ARENA_WIDTH,
  CORE_TILES,
  GRID_COLS,
  GRID_ROWS,
  PILLAR_TILES,
  SPAWN_TILES,
  TILE_SIZE,
  gridToWorld,
} from '../game/data';

export interface DungeonVisuals {
  group: THREE.Group;
  portalMesh: THREE.Mesh;
  portalGlowLight: THREE.PointLight;
  coreGroup: THREE.Group;
  coreRings: THREE.Object3D[];
  coreShieldMesh: THREE.Mesh;
  coreLight: THREE.PointLight;
  pathGroup: THREE.Group;
  pathChevrons: Array<{ mesh: THREE.Mesh; tOffset: number }>;
  spores: THREE.Points;
  sconceLights: THREE.PointLight[];
  buildGhost: THREE.Group;
  buildGhostMat: THREE.MeshBasicMaterial;
  buildRangeRing: THREE.Mesh;
  steamPlumes: Array<{ mesh: THREE.Mesh; phase: number; baseX: number; baseZ: number }>;
  updatePathVisual: (points: Array<[number, number]>) => void;
  update: (t: number, dt: number, shieldRatio: number, coreHpRatio: number) => void;
}

export function buildDungeon(tex: TextureLibrary): DungeonVisuals {
  const group = new THREE.Group();

  // Main wet gothic basalt floor
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.dungeonStone.map,
    normalMap: tex.dungeonStone.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: tex.dungeonStone.roughnessMap,
    roughness: 0.72,
    metalness: 0.22,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH + 6, ARENA_DEPTH + 6), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle recessed tactical grid seams so buildable tiles read clearly
  const gridLinesGeo = new THREE.BufferGeometry();
  const verts: number[] = [];
  const halfW = ARENA_WIDTH / 2;
  const halfD = ARENA_DEPTH / 2;
  for (let c = 0; c <= GRID_COLS; c++) {
    const x = -halfW + c * TILE_SIZE;
    verts.push(x, 0.015, -halfD, x, 0.015, halfD);
  }
  for (let r = 0; r <= GRID_ROWS; r++) {
    const z = -halfD + r * TILE_SIZE;
    verts.push(-halfW, 0.015, z, halfW, 0.015, z);
  }
  gridLinesGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const gridLines = new THREE.LineSegments(
    gridLinesGeo,
    new THREE.LineBasicMaterial({ color: 0x3a647a, transparent: true, opacity: 0.22 })
  );
  group.add(gridLines);

  // Industrial steel border curbing framing the arena
  const steelMat = new THREE.MeshStandardMaterial({
    map: tex.gratedSteel.map,
    normalMap: tex.gratedSteel.normalMap,
    roughnessMap: tex.gratedSteel.roughnessMap,
    roughness: 0.45,
    metalness: 0.78,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.wallStone.map,
    normalMap: tex.wallStone.normalMap,
    roughnessMap: tex.wallStone.roughnessMap,
    roughness: 0.76,
    metalness: 0.16,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1b2029,
    roughness: 0.36,
    metalness: 0.85,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: tex.hazardTrim,
    roughness: 0.52,
    metalness: 0.35,
  });

  // Side drainage trenches / steel grated walkways outside North & South bounds
  for (const s of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(ARENA_WIDTH + 6, 0.5, 1.4), hazardMat);
    curb.position.set(0, 0.25, s * (halfD + 0.7));
    curb.receiveShadow = true;
    group.add(curb);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(ARENA_WIDTH + 10, 14, 2.2), wallMat);
    wall.position.set(0, 7, s * (halfD + 3.2));
    wall.receiveShadow = true;
    group.add(wall);

    // Towering vaulted gothic ribs/buttresses + overhead industrial pipes
    for (let i = -3; i <= 3; i++) {
      const x = i * 8.4;
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.5, 14.5, 2.6), darkIronMat);
      buttress.position.set(x, 7.2, s * (halfD + 1.8));
      buttress.castShadow = true;
      group.add(buttress);

      // Slanted overhead arch rib curving into dark rafters
      const arch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 16), darkIronMat);
      arch.position.set(x, 14.2, s * (halfD - 4.2));
      arch.rotation.x = s * 0.24;
      group.add(arch);

      // Cold overhead strip light under alternate ribs
      if (i % 2 === 0) {
        const lightBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.14, 7.5),
          new THREE.MeshBasicMaterial({ color: 0x7be0ff })
        );
        lightBar.position.set(x, 12.1, s * (halfD - 5.5));
        lightBar.rotation.x = s * 0.24;
        group.add(lightBar);
      }
    }

    // Horizontal heavy conduit pipes
    for (const py of [2.6, 5.2, 8.8]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, ARENA_WIDTH + 6, 10), darkIronMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, py, s * (halfD + 1.9));
      group.add(pipe);
    }
  }

  // West & East End Walls
  for (const s of [-1, 1]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 15, ARENA_DEPTH + 9), wallMat);
    endWall.position.set(s * (halfW + 2.6), 7.5, 0);
    endWall.receiveShadow = true;
    group.add(endWall);
  }

  // Four grand architectural dungeon pillars on PILLAR_TILES with flickering amber sconces
  const sconceLights: THREE.PointLight[] = [];
  const sconceMat = new THREE.MeshBasicMaterial({ color: 0xffa842 });
  for (const [pc, pr] of PILLAR_TILES) {
    const [px, pz] = gridToWorld(pc, pr);
    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.65, TILE_SIZE * 0.94), hazardMat);
    plinth.position.y = 0.325;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    pGroup.add(plinth);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.72, 14, TILE_SIZE * 0.72), wallMat);
    shaft.position.y = 7.3;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pGroup.add(shaft);

    // Steel reinforcing collar rings
    for (const ry of [1.6, 4.5, 8.2]) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.84, 0.38, TILE_SIZE * 0.84), darkIronMat);
      collar.position.y = ry;
      pGroup.add(collar);
    }

    // Amber bunker sconce lantern facing center
    const towardZ = pz > 0 ? -1 : 1;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.28), sconceMat);
    lamp.position.set(0, 3.8, towardZ * (TILE_SIZE * 0.44));
    pGroup.add(lamp);

    const sLight = new THREE.PointLight(0xff9b38, 18, 22, 1.5);
    sLight.position.set(px, 3.9, pz + towardZ * 2.2);
    group.add(sLight);
    sconceLights.push(sLight);

    group.add(pGroup);
  }

  // ================== WEST SIDE: ALIEN RIFT BREACH GATE ==================
  const [sx0, sz0] = gridToWorld(SPAWN_TILES[0][0], SPAWN_TILES[0][1]);
  const [sx1, sz1] = gridToWorld(SPAWN_TILES[1][0], SPAWN_TILES[1][1]);
  const spawnX = (sx0 + sx1) * 0.5 - 1.5;
  const spawnZ = (sz0 + sz1) * 0.5;

  const biomassMat = new THREE.MeshPhysicalMaterial({
    map: tex.biomassFloor.map,
    normalMap: tex.biomassFloor.normalMap,
    emissiveMap: tex.biomassFloor.emissiveMap,
    emissive: new THREE.Color(0x52ff6e),
    emissiveIntensity: 0.72,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  // Creeping organic hive infestation pad around the Rift Gate
  const hivePad = new THREE.Mesh(new THREE.CircleGeometry(6.2, 24), biomassMat);
  hivePad.rotation.x = -Math.PI / 2;
  hivePad.position.set(spawnX + 1.8, 0.025, spawnZ);
  hivePad.scale.set(1.1, 1.35, 1);
  group.add(hivePad);

  // Pulsing alien egg clutches framing the gate
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1;
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.42 + (i % 3) * 0.14, 12, 10), biomassMat);
    egg.scale.set(0.85, 1.35, 0.85);
    egg.position.set(spawnX + 0.6 + (i % 3) * 1.1, 0.4, spawnZ + s * (4.1 + (i % 2) * 0.9));
    group.add(egg);
  }

  // Torn heavy bulkhead frame
  const gateFrame = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.68, 12, 28), darkIronMat);
  gateFrame.rotation.y = Math.PI / 2;
  gateFrame.position.set(spawnX - 0.5, 3.6, spawnZ);
  group.add(gateFrame);

  // Swirling animated shader portal disc
  const portalShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float swirl = sin(angle * 5.0 - r * 10.0 + uTime * 3.2) * 0.5 + 0.5;
        float ripple = sin(r * 16.0 - uTime * 4.5) * 0.5 + 0.5;
        vec3 inner = vec3(0.75, 1.0, 0.42);
        vec3 mid = vec3(0.18, 0.92, 0.68);
        vec3 outer = vec3(0.48, 0.14, 0.85);
        vec3 col = mix(inner, mid, smoothstep(0.0, 0.55, r));
        col = mix(col, outer, smoothstep(0.45, 0.95, r));
        col *= (0.7 + 0.55 * swirl * ripple);
        float alpha = smoothstep(1.0, 0.65, r) * (0.75 + 0.25 * ripple);
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
  });
  const portalMesh = new THREE.Mesh(new THREE.CircleGeometry(4.1, 36), portalShaderMat);
  portalMesh.rotation.y = Math.PI / 2;
  portalMesh.position.set(spawnX - 0.5, 3.6, spawnZ);
  group.add(portalMesh);

  const portalGlowLight = new THREE.PointLight(0x4dff8a, 42, 32, 1.3);
  portalGlowLight.position.set(spawnX + 2.8, 3.8, spawnZ);
  group.add(portalGlowLight);

  // ================== EAST SIDE: AEGIS CORE REACTOR ==================
  const [cx0, cz0] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);
  const [cx1, cz1] = gridToWorld(CORE_TILES[1][0], CORE_TILES[1][1]);
  const coreX = (cx0 + cx1) * 0.5 + 0.6;
  const coreZ = (cz0 + cz1) * 0.5;

  const coreGroup = new THREE.Group();
  coreGroup.position.set(coreX, 0, coreZ);
  group.add(coreGroup);

  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 0.55, 8), steelMat);
  dais.position.y = 0.275;
  dais.receiveShadow = true;
  coreGroup.add(dais);

  const coreCrystalMat = new THREE.MeshStandardMaterial({
    color: 0x8ef5ff,
    emissive: 0x2ec8ff,
    emissiveIntensity: 2.2,
    roughness: 0.08,
    metalness: 0.15,
  });
  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), coreCrystalMat);
  coreCrystal.position.y = 3.2;
  coreCrystal.scale.set(0.85, 1.45, 0.85);
  coreGroup.add(coreCrystal);

  const coreRings: THREE.Object3D[] = [coreCrystal];
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xdcb466,
    emissive: 0xffa62b,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.9,
  });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1 + i * 0.55, 0.1, 10, 36), ringMat);
    ring.position.y = 3.2;
    ring.rotation.x = i * 0.8;
    ring.rotation.y = i * 1.1;
    coreGroup.add(ring);
    coreRings.push(ring);
  }

  // Vertical energy column beam
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.15, 14, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x48dcff,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beam.position.y = 7.2;
  coreGroup.add(beam);

  // Protective Aegis Shield Dome (visible when Command branch shield active)
  const coreShieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshBasicMaterial({
      color: 0x4de5ff,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  coreShieldMesh.position.y = 0.2;
  coreGroup.add(coreShieldMesh);

  const coreLight = new THREE.PointLight(0x45d8ff, 46, 34, 1.3);
  coreLight.position.set(coreX - 1.5, 4.0, coreZ);
  group.add(coreLight);

  // ================== ANIMATED PATH CHEVRONS ==================
  const pathGroup = new THREE.Group();
  group.add(pathGroup);
  let pathChevrons: Array<{ mesh: THREE.Mesh; tOffset: number }> = [];
  let currentPathCurve: THREE.CatmullRomCurve3 | null = null;

  const chevShape = new THREE.Shape();
  chevShape.moveTo(-0.45, -0.55);
  chevShape.lineTo(0, 0.25);
  chevShape.lineTo(0.45, -0.55);
  chevShape.lineTo(0.32, -0.75);
  chevShape.lineTo(0, -0.15);
  chevShape.lineTo(-0.32, -0.75);
  chevShape.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevShape);
  chevGeo.rotateX(-Math.PI / 2);
  const chevMat = new THREE.MeshBasicMaterial({
    color: 0x52ffb8,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  function updatePathVisual(points: Array<[number, number]>): void {
    while (pathGroup.children.length > 0) {
      const c = pathGroup.children[0];
      pathGroup.remove(c);
    }
    pathChevrons = [];
    if (points.length < 2) {
      currentPathCurve = null;
      return;
    }
    const vecs = points.map(([x, z]) => new THREE.Vector3(x, 0.045, z));
    currentPathCurve = new THREE.CatmullRomCurve3(vecs, false, 'catmullrom', 0.15);

    // Glowing continuous ribbon guide line
    const ribbonGeo = new THREE.TubeGeometry(currentPathCurve, 96, 0.075, 5, false);
    const ribbon = new THREE.Mesh(
      ribbonGeo,
      new THREE.MeshBasicMaterial({
        color: 0x35ffad,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pathGroup.add(ribbon);

    // Animated directional chevrons marching down the S-curve
    const count = 20;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(chevGeo, chevMat);
      pathGroup.add(m);
      pathChevrons.push({ mesh: m, tOffset: i / count });
    }
  }

  // ================== VOLUMETRIC SPORE & EMBER PARTICLES ==================
  const sporeCount = 260;
  const sporePos = new Float32Array(sporeCount * 3);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (Math.random() - 0.5) * ARENA_WIDTH;
    sporePos[i * 3 + 1] = 0.6 + Math.random() * 10.5;
    sporePos[i * 3 + 2] = (Math.random() - 0.5) * ARENA_DEPTH;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  const spores = new THREE.Points(
    sporeGeo,
    new THREE.PointsMaterial({
      color: 0x9effcf,
      map: tex.particleSoft,
      size: 0.34,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(spores);

  // Rising dungeon steam vent plumes along the edges
  const steamPlumes: DungeonVisuals['steamPlumes'] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0x8cc8e0,
    map: tex.particleSoft,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 6; i++) {
    const x = -20 + i * 8;
    const z = i % 2 === 0 ? -halfD + 0.6 : halfD - 0.6;
    const plume = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), steamMat);
    plume.position.set(x, 1.5, z);
    group.add(plume);
    steamPlumes.push({ mesh: plume, phase: i * 1.3, baseX: x, baseZ: z });
  }

  // ================== BUILD HOVER GHOST PREVIEW ==================
  const buildGhost = new THREE.Group();
  buildGhost.visible = false;
  const buildGhostMat = new THREE.MeshBasicMaterial({
    color: 0x4effb8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const tileBox = new THREE.Mesh(
    new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.25, TILE_SIZE * 0.96),
    buildGhostMat
  );
  tileBox.position.y = 0.14;
  buildGhost.add(tileBox);
  const ghostWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_SIZE * 0.98, 1.6, TILE_SIZE * 0.98)),
    new THREE.LineBasicMaterial({ color: 0x6bffd2 })
  );
  ghostWire.position.y = 0.8;
  buildGhost.add(ghostWire);

  const buildRangeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.0, 48),
    new THREE.MeshBasicMaterial({
      color: 0x48e0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  buildRangeRing.rotation.x = -Math.PI / 2;
  buildRangeRing.position.y = 0.08;
  buildGhost.add(buildRangeRing);
  group.add(buildGhost);

  function update(t: number, dt: number, shieldRatio: number, coreHpRatio: number): void {
    portalShaderMat.uniforms.uTime.value = t;
    portalGlowLight.intensity = 38 + Math.sin(t * 4.2) * 8;

    coreRings[0].rotation.y = t * 1.15;
    coreRings[0].position.y = 3.2 + Math.sin(t * 2.2) * 0.22;
    coreRings[1].rotation.x = t * 0.7;
    coreRings[1].rotation.y = t * 0.9;
    coreRings[2].rotation.z = -t * 0.85;
    coreRings[2].rotation.x = 0.8 + t * 0.3;
    coreRings[3].rotation.y = -t * 0.65;
    coreRings[3].rotation.z = t * 0.45;

    const healthy = new THREE.Color(0x45d8ff);
    const danger = new THREE.Color(0xff3b5c);
    coreLight.color.lerpColors(danger, healthy, coreHpRatio);
    coreCrystalMat.emissive.lerpColors(danger, healthy, coreHpRatio);

    const sm = coreShieldMesh.material as THREE.MeshBasicMaterial;
    sm.opacity = shieldRatio > 0.01 ? 0.14 + 0.1 * Math.sin(t * 3.0) : 0;
    coreShieldMesh.rotation.y = t * 0.25;

    // Flicker dungeon wall sconces slightly
    sconceLights.forEach((l, i) => {
      l.intensity = 18 + Math.sin(t * 7.2 + i * 2.1) * 2.5 + Math.cos(t * 17 + i) * 1.1;
    });

    // Advance path chevrons along active flow path
    if (currentPathCurve) {
      const tangent = new THREE.Vector3();
      for (const ch of pathChevrons) {
        const u = (ch.tOffset + t * 0.12) % 1;
        currentPathCurve.getPointAt(u, ch.mesh.position);
        currentPathCurve.getTangentAt(u, tangent);
        ch.mesh.position.y = 0.06;
        ch.mesh.rotation.y = Math.atan2(tangent.x, tangent.z);
      }
    }

    // Drift ambient spores lazily upward & sideways
    const attr = sporeGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < sporeCount; i++) {
      let y = attr.getY(i) + dt * (0.28 + (i % 5) * 0.06);
      let x = attr.getX(i) + Math.sin(t * 0.6 + i) * dt * 0.22;
      if (y > 11.5) y = 0.4;
      if (x > ARENA_WIDTH / 2) x = -ARENA_WIDTH / 2;
      attr.setXY(i, x, y);
    }
    attr.needsUpdate = true;

    for (const sp of steamPlumes) {
      const s = 0.7 + ((t * 0.25 + sp.phase) % 1) * 1.2;
      sp.mesh.position.y = 0.8 + ((t * 0.25 + sp.phase) % 1) * 4.5;
      sp.mesh.scale.setScalar(s);
    }
  }

  return {
    group,
    portalMesh,
    portalGlowLight,
    coreGroup,
    coreRings,
    coreShieldMesh,
    coreLight,
    pathGroup,
    pathChevrons,
    spores,
    sconceLights,
    buildGhost,
    buildGhostMat,
    buildRangeRing,
    steamPlumes,
    updatePathVisual,
    update,
  };
}
