import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import type { TileZone } from '../types';
import {
  ARENA_DEPTH,
  ARENA_WIDTH,
  CITADEL_MAP,
  CORE_TILES,
  GRID_COLS,
  GRID_ROWS,
  HARDPOINTS,
  PILLAR_TILES,
  TILE_SIZE,
  gridToWorld,
} from '../game/data';

export interface DungeonVisuals {
  group: THREE.Group;
  raftersGroup: THREE.Group;
  hardpointMarkers: Map<string, THREE.Mesh>;
  portalMeshes: THREE.Mesh[];
  coreRings: THREE.Object3D[];
  coreShieldMesh: THREE.Mesh;
  coreLight: THREE.PointLight;
  spores: THREE.Points;
  sconceLights: THREE.PointLight[];
  buildGhost: THREE.Group;
  buildGhostTile: THREE.Mesh;
  buildGhostWire: THREE.LineSegments;
  buildGhostMat: THREE.MeshBasicMaterial;
  buildRangeRing: THREE.Mesh;
  steamPlumes: Array<{ mesh: THREE.Mesh; phase: number; baseX: number; baseZ: number }>;
  setHardpointHighlight: (mode: 'none' | 'wall' | 'ceiling', occupiedIds: Set<string>, hoveredId: string | null) => void;
  update: (t: number, dt: number, shieldRatio: number, coreHpRatio: number) => void;
}

export function buildDungeon(tex: TextureLibrary): DungeonVisuals {
  const group = new THREE.Group();
  const raftersGroup = new THREE.Group();
  group.add(raftersGroup);

  // Clone material variants per themed room so the entire citadel reads instantly!
  const hiveFloorMat = new THREE.MeshStandardMaterial({
    map: tex.dungeonStone.map,
    normalMap: tex.dungeonStone.normalMap,
    roughnessMap: tex.dungeonStone.roughnessMap,
    color: 0x8ea88f,
    roughness: 0.88,
    metalness: 0.08,
  });
  const cryoFloorMat = new THREE.MeshStandardMaterial({
    map: tex.dungeonStone.map,
    normalMap: tex.dungeonStone.normalMap,
    roughnessMap: tex.dungeonStone.roughnessMap,
    color: 0x9bd6ff,
    roughness: 0.42,
    metalness: 0.28,
  });
  const smelterFloorMat = new THREE.MeshStandardMaterial({
    map: tex.dungeonStone.map,
    normalMap: tex.dungeonStone.normalMap,
    roughnessMap: tex.dungeonStone.roughnessMap,
    color: 0xb88464,
    roughness: 0.78,
    metalness: 0.22,
  });
  const plazaFloorMat = new THREE.MeshStandardMaterial({
    map: tex.gratedSteel.map,
    normalMap: tex.gratedSteel.normalMap,
    roughnessMap: tex.gratedSteel.roughnessMap,
    color: 0x8da0b8,
    roughness: 0.56,
    metalness: 0.65,
  });
  const sanctumFloorMat = new THREE.MeshStandardMaterial({
    map: tex.dungeonStone.map,
    normalMap: tex.dungeonStone.normalMap,
    roughnessMap: tex.dungeonStone.roughnessMap,
    color: 0xb2d2dc,
    roughness: 0.58,
    metalness: 0.24,
  });
  const bridgeMat = new THREE.MeshStandardMaterial({
    map: tex.gratedSteel.map,
    normalMap: tex.gratedSteel.normalMap,
    roughnessMap: tex.gratedSteel.roughnessMap,
    color: 0x9aaec2,
    roughness: 0.48,
    metalness: 0.76,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.wallStone.map,
    normalMap: tex.wallStone.normalMap,
    roughnessMap: tex.wallStone.roughnessMap,
    roughness: 0.78,
    metalness: 0.16,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1b212c,
    roughness: 0.36,
    metalness: 0.85,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: tex.hazardTrim,
    roughness: 0.54,
    metalness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdcb466,
    roughness: 0.26,
    metalness: 0.88,
  });
  const biomassMat = new THREE.MeshPhysicalMaterial({
    map: tex.biomassFloor.map,
    normalMap: tex.biomassFloor.normalMap,
    emissiveMap: tex.biomassFloor.emissiveMap,
    emissive: new THREE.Color(0x4dff6e),
    emissiveIntensity: 0.68,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });

  // Shared tile slab geometry
  const tileGeo = new THREE.BoxGeometry(TILE_SIZE, 0.75, TILE_SIZE);
  const bridgeGeo = new THREE.BoxGeometry(TILE_SIZE, 0.48, TILE_SIZE);
  const wallEdgeGeo = new THREE.BoxGeometry(TILE_SIZE, 10.6, 0.85);
  const railGeo = new THREE.BoxGeometry(TILE_SIZE, 0.92, 0.16);
  const pierGeo = new THREE.BoxGeometry(0.65, 22, 0.65);

  const zoneMat = (z: TileZone) =>
    z === 'hive'
      ? hiveFloorMat
      : z === 'cryo'
      ? cryoFloorMat
      : z === 'smelter'
      ? smelterFloorMat
      : z === 'plaza'
      ? plazaFloorMat
      : z === 'sanctum'
      ? sanctumFloorMat
      : bridgeMat;

  const isSolidFloor = (c: number, r: number) =>
    c >= 0 && c < GRID_COLS && r >= 0 && r < GRID_ROWS && CITADEL_MAP[r][c] !== 'void';

  // ================== GLOWING ABYSSAL CHASM BELOW BRIDGES ==================
  const abyssGeo = new THREE.PlaneGeometry(ARENA_WIDTH + 90, ARENA_DEPTH + 90);
  const abyssShaderMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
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
        vec2 p = vUv * 8.0;
        float wave = sin(p.x * 2.5 + uTime * 0.45) * cos(p.y * 2.2 - uTime * 0.35);
        // Restrict chasm glow strictly beneath the West & East bridge trenches inside a dark cavern!
        float trenchW = smoothstep(0.085, 0.01, abs(vUv.x - 0.39)) * smoothstep(0.28, 0.06, abs(vUv.y - 0.5));
        float trenchE = smoothstep(0.085, 0.01, abs(vUv.x - 0.61)) * smoothstep(0.28, 0.06, abs(vUv.y - 0.5));
        float north = smoothstep(0.55, 0.3, vUv.y);
        float south = smoothstep(0.45, 0.72, vUv.y);
        vec3 base = vec3(0.015, 0.025, 0.045);
        vec3 cryoRiver = vec3(0.04, 0.42, 0.65) * (trenchW + trenchE) * north * (0.6 + 0.4 * wave);
        vec3 magmaRiver = vec3(0.88, 0.24, 0.05) * (trenchW + trenchE) * south * (0.6 + 0.4 * wave);
        gl_FragColor = vec4(base + cryoRiver + magmaRiver, 1.0);
      }
    `,
  });
  const abyssFloor = new THREE.Mesh(abyssGeo, abyssShaderMat);
  abyssFloor.rotation.x = -Math.PI / 2;
  abyssFloor.position.y = -18;
  group.add(abyssFloor);

  // Build every floor slab, suspended bridge deck, chasm pier, guardrail, and room perimeter wall!
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const z = CITADEL_MAP[r][c];
      if (z === 'void') continue;
      const [wx, wz] = gridToWorld(c, r);

      if (z === 'bridge') {
        const deck = new THREE.Mesh(bridgeGeo, bridgeMat);
        deck.position.set(wx, -0.24, wz);
        deck.receiveShadow = true;
        deck.castShadow = true;
        group.add(deck);

        // Deep structural steel support piers plunging into chasm on outer bridge ends
        if ((c === 9 || c === 12 || c === 23 || c === 26) && !isSolidFloor(c, r - 1)) {
          const pier = new THREE.Mesh(pierGeo, darkIronMat);
          pier.position.set(wx, -11.2, wz - TILE_SIZE * 0.42);
          group.add(pier);
        }
        if ((c === 9 || c === 12 || c === 23 || c === 26) && !isSolidFloor(c, r + 1)) {
          const pier = new THREE.Mesh(pierGeo, darkIronMat);
          pier.position.set(wx, -11.2, wz + TILE_SIZE * 0.42);
          group.add(pier);
        }

        // Sleek hazard guardrails along open chasm bridge edges (N/S)
        for (const [dr, s] of [
          [-1, -1],
          [1, 1],
        ]) {
          if (!isSolidFloor(c, r + dr)) {
            const rail = new THREE.Mesh(railGeo, hazardMat);
            rail.position.set(wx, 0.42, wz + s * (TILE_SIZE * 0.48));
            group.add(rail);
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), darkIronMat);
            post.position.set(wx - TILE_SIZE * 0.45, 0.55, wz + s * (TILE_SIZE * 0.48));
            group.add(post);
          }
        }
      } else {
        const slab = new THREE.Mesh(tileGeo, zoneMat(z));
        slab.position.set(wx, -0.375, wz);
        slab.receiveShadow = true;
        group.add(slab);

        // Subtle tile border frame so every room reads like a tactical dungeon grid
        const trim = new THREE.Mesh(
          new THREE.PlaneGeometry(TILE_SIZE * 0.94, TILE_SIZE * 0.94),
          new THREE.MeshBasicMaterial({
            color: z === 'cryo' ? 0x3b8ec4 : z === 'smelter' ? 0xc45e28 : z === 'hive' ? 0x4b8058 : 0x44758a,
            transparent: true,
            opacity: 0.08,
            depthWrite: false,
          })
        );
        trim.rotation.x = -Math.PI / 2;
        trim.position.set(wx, 0.012, wz);
        group.add(trim);

        // Perimeter room walls wherever neighbor is void/out-of-bounds (skip bridge entries!)
        const neighbors: Array<[number, number, number, number, boolean]> = [
          [0, -1, 0, -TILE_SIZE * 0.54, false],
          [0, 1, 0, TILE_SIZE * 0.54, false],
          [-1, 0, -TILE_SIZE * 0.54, 0, true],
          [1, 0, TILE_SIZE * 0.54, 0, true],
        ];
        for (const [dc, dr, ox, oz, rotY] of neighbors) {
          if (!isSolidFloor(c + dc, r + dr)) {
            const wMesh = new THREE.Mesh(wallEdgeGeo, wallMat);
            wMesh.position.set(wx + ox, 5.1, wz + oz);
            if (rotY) wMesh.rotation.y = Math.PI / 2;
            wMesh.receiveShadow = true;
            wMesh.castShadow = true;
            group.add(wMesh);

            const curb = new THREE.Mesh(
              new THREE.BoxGeometry(TILE_SIZE, 0.35, 0.96),
              z === 'sanctum' ? brassMat : hazardMat
            );
            curb.position.set(wx + ox, 0.17, wz + oz);
            if (rotY) curb.rotation.y = Math.PI / 2;
            group.add(curb);
          }
        }
      }
    }
  }

  // ================== STRUCTURAL PILLARS ==================
  const sconceLights: THREE.PointLight[] = [];
  for (const [pc, pr] of PILLAR_TILES) {
    const [px, pz] = gridToWorld(pc, pr);
    const z = pc < 10 ? 'hive' : pr < 8 ? 'cryo' : pc > 26 ? 'sanctum' : 'smelter';
    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.65, TILE_SIZE * 0.94),
      z === 'sanctum' ? brassMat : hazardMat
    );
    plinth.position.y = 0.325;
    plinth.receiveShadow = true;
    pGroup.add(plinth);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.72, 11.6, TILE_SIZE * 0.72), wallMat);
    shaft.position.y = 6.15;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pGroup.add(shaft);

    const lampColor =
      z === 'hive' ? 0x62ff82 : z === 'cryo' ? 0x52e2ff : z === 'smelter' ? 0xff7a24 : 0xffd275;
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.24, 0.28),
      new THREE.MeshBasicMaterial({ color: lampColor })
    );
    lamp.position.set(0, 3.8, pz > 0 ? -TILE_SIZE * 0.44 : TILE_SIZE * 0.44);
    pGroup.add(lamp);

    const sLight = new THREE.PointLight(lampColor, 26, 26, 1.35);
    sLight.position.set(px, 4.1, pz + (pz > 0 ? -2.2 : 2.2));
    group.add(sLight);
    sconceLights.push(sLight);

    group.add(pGroup);
  }

  // ================== THEMED ROOM LANDMARKS & LIGHTING ==================
  // ROOM 1: HIVE BREACH ATRIUM — Twin swirling Alien Rift Portals!
  const portalShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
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
        gl_FragColor = vec4(col * 1.4, smoothstep(1.0, 0.65, r) * (0.75 + 0.25 * ripple));
      }
    `,
  });

  const portalMeshes: THREE.Mesh[] = [];
  for (const rowCenter of [5.5, 11.5]) {
    const [rx, rz] = gridToWorld(0, rowCenter);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24), biomassMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(rx + 1.8, 0.03, rz);
    group.add(pad);

    const frame = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.55, 10, 26), darkIronMat);
    frame.rotation.y = Math.PI / 2;
    frame.position.set(rx - 1.1, 3.3, rz);
    group.add(frame);

    const portal = new THREE.Mesh(new THREE.CircleGeometry(3.55, 32), portalShaderMat);
    portal.rotation.y = Math.PI / 2;
    portal.position.set(rx - 1.1, 3.3, rz);
    group.add(portal);
    portalMeshes.push(portal);

    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), biomassMat);
    egg.scale.set(0.85, 1.35, 0.85);
    egg.position.set(rx + 0.8, 0.6, rz + 3.2);
    group.add(egg);
  }
  const hiveLight = new THREE.PointLight(0x4eff8a, 54, 42, 1.25);
  const [hx, hz] = gridToWorld(3, 8.5);
  hiveLight.position.set(hx, 6.5, hz);
  group.add(hiveLight);

  // ROOM 2: CRYO FOUNDRY LAB — Towering liquid-nitrogen containment vats & ice crystals!
  const cryoVatMat = new THREE.MeshPhysicalMaterial({
    map: tex.frostCrystal.map,
    normalMap: tex.frostCrystal.normalMap,
    emissive: 0x1ea8ff,
    emissiveIntensity: 0.65,
    roughness: 0.14,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.82,
  });
  for (const col of [14, 17.5, 21]) {
    const [cx, cz] = gridToWorld(col, 1.3);
    const vat = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5.8, 16), cryoVatMat);
    vat.position.set(cx, 3.0, cz - 0.9);
    group.add(vat);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.25, 0.55, 16), darkIronMat);
    capTop.position.set(cx, 6.0, cz - 0.9);
    group.add(capTop);
    const ice = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), cryoVatMat);
    ice.scale.set(0.7, 1.8, 0.7);
    ice.position.set(cx + 1.3, 0.9, cz + 0.5);
    group.add(ice);
  }
  const cryoLight = new THREE.PointLight(0x48d8ff, 68, 46, 1.2);
  const [crx, crz] = gridToWorld(17.5, 4.5);
  cryoLight.position.set(crx, 7.2, crz);
  group.add(cryoLight);

  // ROOM 3: MAGMA SMELTER VAULT — Glowing slag lava grates & roaring blast furnaces!
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5e18 });
  for (const col of [14.5, 17.5, 20.5]) {
    const [mx, mz] = gridToWorld(col, 15.6);
    const furnace = new THREE.Mesh(new THREE.BoxGeometry(2.8, 5.8, 1.6), darkIronMat);
    furnace.position.set(mx, 2.9, mz + 0.8);
    group.add(furnace);
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 0.4), lavaMat);
    firebox.position.set(mx, 2.1, mz - 0.05);
    group.add(firebox);
  }
  // Glowing molten trough running along smelter center floor under grate
  const [smx, smz] = gridToWorld(17.5, 13.0);
  const slag = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.2), lavaMat);
  slag.rotation.x = -Math.PI / 2;
  slag.position.set(smx, 0.02, smz + 4.4);
  group.add(slag);

  const smelterLight = new THREE.PointLight(0xff7224, 72, 46, 1.2);
  smelterLight.position.set(smx, 7.2, smz);
  group.add(smelterLight);

  // ROOM 4: AEGIS SANCTUM — Monumental Reactor Altar!
  const [cx0, cz0] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);
  const [cx1, cz1] = gridToWorld(CORE_TILES[1][0], CORE_TILES[1][1]);
  const coreX = (cx0 + cx1) * 0.5;
  const coreZ = (cz0 + cz1) * 0.5;

  const coreGroup = new THREE.Group();
  coreGroup.position.set(coreX, 0, coreZ);
  group.add(coreGroup);

  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.5, 0.65, 8), sanctumFloorMat);
  dais.position.y = 0.325;
  dais.receiveShadow = true;
  coreGroup.add(dais);

  const coreCrystalMat = new THREE.MeshStandardMaterial({
    color: 0x8ef5ff,
    emissive: 0x2ec8ff,
    emissiveIntensity: 1.5,
    roughness: 0.08,
    metalness: 0.15,
  });
  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), coreCrystalMat);
  coreCrystal.position.y = 3.4;
  coreCrystal.scale.set(0.85, 1.45, 0.85);
  coreGroup.add(coreCrystal);

  const coreRings: THREE.Object3D[] = [coreCrystal];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2 + i * 0.58, 0.11, 10, 36), brassMat);
    ring.position.y = 3.4;
    ring.rotation.x = i * 0.8;
    ring.rotation.y = i * 1.1;
    coreGroup.add(ring);
    coreRings.push(ring);
  }
  const coreBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.25, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x48dcff,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreBeam.position.y = 8.2;
  coreGroup.add(coreBeam);

  const coreShieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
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

  const coreLight = new THREE.PointLight(0x45d8ff, 68, 44, 1.25);
  coreLight.position.set(coreX - 1.5, 5.2, coreZ);
  group.add(coreLight);

  // ================== OVERHEAD CEILING GANTRY BEAMS (hidden in Tactical Cam) ==================
  const gantrySpans: Array<[number, number, number]> = [
    // [col, rowStart, rowEnd]
    [10, 3, 14],
    [11, 3, 14],
    [14, 1, 16],
    [17.5, 1, 16],
    [18, 1, 16],
    [21, 1, 16],
    [24, 3, 14],
    [25, 3, 14],
    [29, 3, 14],
    [32, 3, 14],
  ];
  // Group distinct ceiling trap beams cleanly at vaulted cathedral height so camera never clips
  const uniqueGantryCols = new Set(HARDPOINTS.filter((h) => h.kind === 'ceiling').map((h) => h.col));
  for (const col of uniqueGantryCols) {
    const [gx] = gridToWorld(col, 8);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, ARENA_DEPTH * 0.88), darkIronMat);
    beam.position.set(gx, 10.45, 0);
    raftersGroup.add(beam);

    // Subtle cold gantry light rail along underside of vaulted beam
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, ARENA_DEPTH * 0.84),
      new THREE.MeshBasicMaterial({ color: 0x4fb8e8 })
    );
    strip.position.set(gx, 10.06, 0);
    raftersGroup.add(strip);
  }
  void gantrySpans;

  // ================== WALL & CEILING HARDPOINT MARKERS ==================
  const hardpointMarkers = new Map<string, THREE.Mesh>();
  const wpGeo = new THREE.BoxGeometry(1.75, 1.35, 0.14);
  const cpGeo = new THREE.BoxGeometry(2.15, 0.22, 2.15);

  for (const hp of HARDPOINTS) {
    const mat = new THREE.MeshBasicMaterial({
      color: hp.kind === 'wall' ? 0xffa638 : 0x48e0ff,
      transparent: true,
      opacity: 0.25,
      wireframe: true,
    });
    const m = new THREE.Mesh(hp.kind === 'wall' ? wpGeo : cpGeo, mat);
    m.position.set(hp.worldPos[0], hp.worldPos[1], hp.worldPos[2]);
    if (hp.kind === 'wall') {
      m.lookAt(
        hp.worldPos[0] + hp.normal[0],
        hp.worldPos[1] + hp.normal[1],
        hp.worldPos[2] + hp.normal[2]
      );
    }
    group.add(m);
    hardpointMarkers.set(hp.id, m);
  }

  function setHardpointHighlight(
    mode: 'none' | 'wall' | 'ceiling',
    occupiedIds: Set<string>,
    hoveredId: string | null
  ): void {
    for (const hp of HARDPOINTS) {
      const m = hardpointMarkers.get(hp.id);
      if (!m) continue;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (occupiedIds.has(hp.id)) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      if (mode === hp.kind) {
        const isHovered = hoveredId === hp.id;
        mat.opacity = isHovered ? 0.95 : 0.65;
        mat.wireframe = !isHovered;
        mat.color.setHex(isHovered ? 0x4effb8 : hp.kind === 'wall' ? 0xffb84d : 0x48e8ff);
        m.scale.setScalar(isHovered ? 1.18 : 1.0);
      } else {
        mat.opacity = 0.18;
        mat.wireframe = true;
        mat.color.setHex(hp.kind === 'wall' ? 0xffa638 : 0x48e0ff);
        m.scale.setScalar(1.0);
      }
    }
  }

  // ================== VOLUMETRIC SPORE & EMBER PARTICLES ==================
  const sporeCount = 420;
  const sporePos = new Float32Array(sporeCount * 3);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (Math.random() - 0.5) * ARENA_WIDTH;
    sporePos[i * 3 + 1] = -3 + Math.random() * 14;
    sporePos[i * 3 + 2] = (Math.random() - 0.5) * ARENA_DEPTH;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  const spores = new THREE.Points(
    sporeGeo,
    new THREE.PointsMaterial({
      color: 0xa8f5de,
      map: tex.particleSoft,
      size: 0.42,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(spores);

  // Rising steam plumes from chasm bridges & smelter vents
  const steamPlumes: DungeonVisuals['steamPlumes'] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0x7cb8d4,
    map: tex.particleSoft,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const [col, row] of [
    [10.5, 7],
    [10.5, 10],
    [24.5, 7],
    [24.5, 10],
    [18, 13],
  ]) {
    const [x, z] = gridToWorld(col, row);
    const plume = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), steamMat);
    plume.position.set(x, -1, z);
    group.add(plume);
    steamPlumes.push({ mesh: plume, phase: col * 0.4 + row * 0.2, baseX: x, baseZ: z });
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
    new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.28, TILE_SIZE * 0.94),
    buildGhostMat
  );
  tileBox.position.y = 0.14;
  buildGhost.add(tileBox);
  const ghostWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_SIZE * 0.96, 1.6, TILE_SIZE * 0.96)),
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
    abyssShaderMat.uniforms.uTime.value = t;

    coreRings[0].rotation.y = t * 1.15;
    coreRings[0].position.y = 3.4 + Math.sin(t * 2.2) * 0.24;
    coreRings[1].rotation.x = t * 0.7;
    coreRings[1].rotation.y = t * 0.9;
    coreRings[2].rotation.z = -t * 0.85;
    coreRings[3].rotation.y = -t * 0.65;

    const healthy = new THREE.Color(0x45d8ff);
    const danger = new THREE.Color(0xff3b5c);
    coreLight.color.lerpColors(danger, healthy, coreHpRatio);
    coreCrystalMat.emissive.lerpColors(danger, healthy, coreHpRatio);

    const sm = coreShieldMesh.material as THREE.MeshBasicMaterial;
    sm.opacity = shieldRatio > 0.01 ? 0.14 + 0.1 * Math.sin(t * 3.0) : 0;
    coreShieldMesh.rotation.y = t * 0.25;

    sconceLights.forEach((l, i) => {
      l.intensity = 24 + Math.sin(t * 6.5 + i * 2.1) * 3.0;
    });

    const attr = sporeGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < sporeCount; i++) {
      let y = attr.getY(i) + dt * (0.35 + (i % 5) * 0.08);
      if (y > 11.5) y = -3.0;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;

    for (const sp of steamPlumes) {
      const u = (t * 0.2 + sp.phase) % 1;
      sp.mesh.position.y = -4 + u * 8.5;
      sp.mesh.scale.setScalar(0.8 + u * 1.2);
    }
  }

  return {
    group,
    raftersGroup,
    hardpointMarkers,
    portalMeshes,
    coreRings,
    coreShieldMesh,
    coreLight,
    spores,
    sconceLights,
    buildGhost,
    buildGhostTile: tileBox,
    buildGhostWire: ghostWire,
    buildGhostMat,
    buildRangeRing,
    steamPlumes,
    setHardpointHighlight,
    update,
  };
}
