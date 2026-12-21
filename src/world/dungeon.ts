import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { batchStaticMeshes } from '../graphics/staticBatcher';
import type { TileZone } from '../types';
import {
  ARENA_DEPTH,
  ARENA_WIDTH,
  CITADEL_MAP,
  CONDUIT_HEIGHT,
  CORE_TILES,
  CRYO_BULKHEAD_DOORS,
  GRID_COLS,
  GRID_ROWS,
  PILLAR_TILES,
  SHIP_WINGS,
  SHUTTER_DOOR_ANCHOR,
  TILE_SIZE,
  getWingForTile,
  gridToWorld,
} from '../game/data';

export interface StaticPropCollider {
  shape: 'circle' | 'obb';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  radius: number;
}

export interface DroneHatchHandle {
  id: number;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  exitPoint: THREE.Vector3;
  openTarget: boolean;
  openProgress: number;
}

export interface DungeonVisuals {
  group: THREE.Group;
  raftersGroup: THREE.Group;
  wallSurfaces: THREE.Object3D[];
  conduitSurfaces: THREE.Object3D[];
  propColliders: StaticPropCollider[];
  ceilingSurfaces: THREE.Object3D[];
  droneHatches: DroneHatchHandle[];
  ceilingY: number;
  atriumCeilingY: number;
  skylights: Array<{ x: number; z: number; radius: number }>;
  portals: Array<{ x: number; y: number; z: number; radius: number }>;
  portalMeshes: THREE.Mesh[];
  cryoPortalMeshes: THREE.Mesh[];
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
  steamPlumes: Array<{ mesh: THREE.Mesh; phase: number; baseX: number; baseY: number; baseZ: number }>;
  isInsideSkylight: (x: number, z: number, margin?: number) => boolean;
  setBuildSurfaceMode: (mode: 'none' | 'wall' | 'ceiling' | 'floor') => void;
  setCryoWingUnlocked: (unlocked: boolean, instant?: boolean) => void;
  setShutterClosed: (closed: boolean) => void;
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
  const wallSurfaces: THREE.Object3D[] = [];
  const conduitSurfaces: THREE.Object3D[] = [];
  const propColliders: StaticPropCollider[] = [];
  const ceilingSurfaces: THREE.Object3D[] = [];
  const portals: Array<{ x: number; y: number; z: number; radius: number }> = [];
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
  const wallCurbGeo = new THREE.BoxGeometry(TILE_SIZE, 0.35, 0.96);
  const trimPlaneGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.94, TILE_SIZE * 0.94);
  const trimMatCryo = new THREE.MeshBasicMaterial({ color: 0x3b8ec4, transparent: true, opacity: 0.08, depthWrite: false });
  const trimMatSmelter = new THREE.MeshBasicMaterial({ color: 0xc45e28, transparent: true, opacity: 0.08, depthWrite: false });
  const trimMatHive = new THREE.MeshBasicMaterial({ color: 0x4b8058, transparent: true, opacity: 0.08, depthWrite: false });
  const trimMatDefault = new THREE.MeshBasicMaterial({ color: 0x44758a, transparent: true, opacity: 0.08, depthWrite: false });
  const conduitPlinthGeo = new THREE.BoxGeometry(TILE_SIZE, 0.34, TILE_SIZE * 0.98);
  const conduitCoreGeo = new THREE.BoxGeometry(TILE_SIZE, CONDUIT_HEIGHT - 0.56, TILE_SIZE * 0.76);
  const conduitTopDeckGeo = new THREE.BoxGeometry(TILE_SIZE, 0.28, TILE_SIZE * 0.98);
  const conduitRailGeo = new THREE.BoxGeometry(TILE_SIZE, 0.14, 0.22);
  const conduitEndCapGeo = new THREE.BoxGeometry(0.28, CONDUIT_HEIGHT - 0.56, TILE_SIZE * 0.96);
  const conduitEndStripGeo = new THREE.BoxGeometry(0.08, 0.18, TILE_SIZE * 0.62);
  const conduitPlateGeo = new THREE.BoxGeometry(TILE_SIZE * 0.56, 0.08, TILE_SIZE * 0.56);
  const conduitSideGlassGeo = new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.62, 0.06);
  const conduitPipeGeo = new THREE.CylinderGeometry(0.14, 0.14, TILE_SIZE, 12);
  conduitPipeGeo.rotateZ(Math.PI / 2);
  const conduitCollarGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.22, 10);
  conduitCollarGeo.rotateZ(Math.PI / 2);
  const conduitStudGeo = new THREE.BoxGeometry(0.22, 0.1, 0.22);
  const conduitColliderGeo = new THREE.BoxGeometry(TILE_SIZE, CONDUIT_HEIGHT, TILE_SIZE);
  const conduitColliderMat = new THREE.MeshBasicMaterial({ visible: false });

  const cryoPipeMat = new THREE.MeshStandardMaterial({
    color: 0x62e8ff,
    emissive: new THREE.Color(0x16b8ff),
    emissiveIntensity: 1.55,
    roughness: 0.18,
    metalness: 0.22,
  });
  const magmaPipeMat = new THREE.MeshStandardMaterial({
    color: 0xffaa48,
    emissive: new THREE.Color(0xff5210),
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.18,
  });
  const conduitGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8fb4c8,
    roughness: 0.12,
    metalness: 0.18,
    transparent: true,
    opacity: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    depthWrite: false,
  });
  const conduitFrameMat = new THREE.MeshStandardMaterial({
    map: tex.sciFiRibMetal.map,
    normalMap: tex.sciFiRibMetal.normalMap,
    roughnessMap: tex.sciFiRibMetal.roughnessMap,
    color: 0x6f7f91,
    roughness: 0.44,
    metalness: 0.78,
  });
  const cryoGlowNodes: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({ color: 0x5ae6ff });
  const magmaGlowNodes: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({ color: 0xff8c28 });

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
      : z === 'conduit'
      ? conduitFrameMat
      : bridgeMat;

  const isSolidFloor = (c: number, r: number) =>
    c >= 0 && c < GRID_COLS && r >= 0 && r < GRID_ROWS && CITADEL_MAP[r][c] !== 'void';
  const isConduitTile = (c: number, r: number) =>
    c >= 0 && c < GRID_COLS && r >= 0 && r < GRID_ROWS && CITADEL_MAP[r][c] === 'conduit';

  // ================== SOLID ARMORED SUB-DECK FOUNDATION (NO VOID HOLES) ==================
  const subDeck = new THREE.Mesh(
    new THREE.BoxGeometry(ARENA_WIDTH + 24, 0.8, ARENA_DEPTH + 24),
    darkIronMat
  );
  subDeck.position.y = -0.92;
  subDeck.receiveShadow = true;
  group.add(subDeck);

  // Hidden drone bay hatch definitions — declared before wall generation so REAL cutouts are carved in the wall!
  const hatchW = 6.2;
  const hatchH = 4.0;
  const innerWallOffset = TILE_SIZE * 0.54 - 0.425; // exact inner face of wallEdgeGeo
  const droneHatchDefs: Array<{ cols: [number, number]; row: number; side: 'north' | 'south'; y: number }> = [
    { cols: [5, 6], row: 2, side: 'north', y: 6.6 },
    { cols: [5, 6], row: 15, side: 'south', y: 6.6 },
    { cols: [17, 18], row: 16, side: 'south', y: 8.3 },
    { cols: [31, 32], row: 3, side: 'north', y: 6.6 },
    { cols: [31, 32], row: 14, side: 'south', y: 6.6 },
  ];
  const findHatchCutout = (col: number, row: number, dc: number, dr: number) => {
    for (const def of droneHatchDefs) {
      const targetDr = def.side === 'north' ? -1 : 1;
      if (def.row === row && dc === 0 && dr === targetDr && (col === def.cols[0] || col === def.cols[1])) {
        return def;
      }
    }
    return null;
  };
  const WALL_BOTTOM_Y = -0.2;
  const WALL_TOP_Y = 10.4;

  // Build every solid floor slab, transit lane, armored conduit turret deck, and fortified perimeter wall!
  const wallNeighbors: Array<[number, number, number, number, boolean]> = [
    [0, -1, 0, -TILE_SIZE * 0.54, false],
    [0, 1, 0, TILE_SIZE * 0.54, false],
    [-1, 0, -TILE_SIZE * 0.54, 0, true],
    [1, 0, TILE_SIZE * 0.54, 0, true],
  ];
  const conduitLights: THREE.PointLight[] = [];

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
      } else if (z === 'conduit') {
        // Solid sub-floor slab sealing beneath the elevated armored turret bastion
        const base = new THREE.Mesh(tileGeo, darkIronMat);
        base.position.set(wx, -0.375, wz);
        base.receiveShadow = true;
        group.add(base);

        const isCryoConduit = r <= 8;
        const pipeMat = isCryoConduit ? cryoPipeMat : magmaPipeMat;
        const beaconMat = isCryoConduit ? cryoGlowNodes : magmaGlowNodes;

        // 1. Solid hazard-striped lower plinth grounding the bastion cleanly against bridge lanes
        const plinth = new THREE.Mesh(conduitPlinthGeo, hazardMat);
        plinth.position.set(wx, 0.17, wz);
        plinth.receiveShadow = true;
        plinth.castShadow = true;
        group.add(plinth);

        // 2. Solid ribbed armored bulkhead core rising from plinth up to the top deck cap
        const core = new THREE.Mesh(conduitCoreGeo, conduitFrameMat);
        core.position.set(wx, 0.34 + (CONDUIT_HEIGHT - 0.56) * 0.5, wz);
        core.receiveShadow = true;
        core.castShadow = true;
        group.add(core);

        // 3. Recessed horizontal pressurized coolant / magma pipes flanking north & south faces
        const pipeY = 1.02;
        for (const sz of [-1, 1]) {
          const pipe = new THREE.Mesh(conduitPipeGeo, pipeMat);
          pipe.position.set(wx, pipeY, wz + sz * (TILE_SIZE * 0.415));
          group.add(pipe);

          for (const sx of [-1.08, 1.08]) {
            const collar = new THREE.Mesh(conduitCollarGeo, darkIronMat);
            collar.position.set(wx + sx, pipeY, wz + sz * (TILE_SIZE * 0.415));
            group.add(collar);
          }

          const sideGlass = new THREE.Mesh(conduitSideGlassGeo, conduitGlassMat);
          sideGlass.position.set(wx, pipeY, wz + sz * (TILE_SIZE * 0.475));
          group.add(sideGlass);
        }

        // 4. Solid capped west/east end bulkheads so no hollow pipe ends are ever exposed
        for (const dir of [-1, 1]) {
          if (!isConduitTile(c + dir, r)) {
            const endCap = new THREE.Mesh(conduitEndCapGeo, darkIronMat);
            endCap.position.set(wx + dir * (TILE_SIZE * 0.5 - 0.12), 0.34 + (CONDUIT_HEIGHT - 0.56) * 0.5, wz);
            endCap.receiveShadow = true;
            endCap.castShadow = true;
            group.add(endCap);

            const endStrip = new THREE.Mesh(conduitEndStripGeo, beaconMat);
            endStrip.position.set(wx + dir * (TILE_SIZE * 0.5 + 0.03), pipeY, wz);
            group.add(endStrip);
          }
        }

        // 5. Heavy armored top turret hard-deck flush at y = CONDUIT_HEIGHT
        const topDeck = new THREE.Mesh(conduitTopDeckGeo, conduitFrameMat);
        topDeck.position.set(wx, CONDUIT_HEIGHT - 0.14, wz);
        topDeck.receiveShadow = true;
        topDeck.castShadow = true;
        group.add(topDeck);

        // Perimeter hazard edge rails flanking the elevated hard-deck
        for (const sz of [-1, 1]) {
          const rail = new THREE.Mesh(conduitRailGeo, hazardMat);
          rail.position.set(wx, CONDUIT_HEIGHT + 0.03, wz + sz * (TILE_SIZE * 0.455));
          rail.receiveShadow = true;
          rail.castShadow = true;
          group.add(rail);
        }

        // Center bolted steel turret hard-deck mounting plate + glowing lock studs
        const mountPlate = new THREE.Mesh(conduitPlateGeo, darkIronMat);
        mountPlate.position.set(wx, CONDUIT_HEIGHT - 0.035, wz);
        mountPlate.receiveShadow = true;
        mountPlate.castShadow = true;
        group.add(mountPlate);

        for (const [bx, bz] of [
          [-0.78, -0.78],
          [0.78, -0.78],
          [-0.78, 0.78],
          [0.78, 0.78],
        ]) {
          const stud = new THREE.Mesh(conduitStudGeo, beaconMat);
          stud.position.set(wx + bx, CONDUIT_HEIGHT - 0.01, wz + bz);
          group.add(stud);
        }

        // Invisible exact bounding-box collider for projectile & weapon aim raycasts
        const colBox = new THREE.Mesh(conduitColliderGeo, conduitColliderMat);
        colBox.position.set(wx, CONDUIT_HEIGHT * 0.5, wz);
        group.add(colBox);
        conduitSurfaces.push(colBox);
      } else {
        const slab = new THREE.Mesh(tileGeo, zoneMat(z));
        slab.position.set(wx, -0.375, wz);
        slab.receiveShadow = true;
        group.add(slab);

        // Subtle tile border frame so every room reads like a tactical dungeon grid
        const trimMat =
          z === 'cryo' ? trimMatCryo : z === 'smelter' ? trimMatSmelter : z === 'hive' ? trimMatHive : trimMatDefault;
        const trim = new THREE.Mesh(trimPlaneGeo, trimMat);
        trim.rotation.x = -Math.PI / 2;
        trim.position.set(wx, 0.012, wz);
        group.add(trim);
      }

      // Fortified perimeter bulkhead walls on EVERY tile bordering exterior void (with real cutouts for drone bays!)
      for (const [dc, dr, ox, oz, rotY] of wallNeighbors) {
        if (!isSolidFloor(c + dc, r + dr)) {
          const hatchCut = findHatchCutout(c, r, dc, dr);
          if (hatchCut) {
            // Carve an actual opening in the perimeter wall for the oversized 6.2m x 4.0m drone hangar bay
            const bayBot = hatchCut.y - hatchH * 0.5;
            const bayTop = hatchCut.y + hatchH * 0.5;
            if (bayBot > WALL_BOTTOM_Y + 0.05) {
              const lowerH = bayBot - WALL_BOTTOM_Y;
              const lowerMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, lowerH, 0.85), wallMat);
              lowerMesh.position.set(wx + ox, WALL_BOTTOM_Y + lowerH * 0.5, wz + oz);
              lowerMesh.receiveShadow = true;
              lowerMesh.castShadow = true;
              group.add(lowerMesh);
              wallSurfaces.push(lowerMesh);
            }
            if (WALL_TOP_Y > bayTop + 0.05) {
              const upperH = WALL_TOP_Y - bayTop;
              const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, upperH, 0.85), wallMat);
              upperMesh.position.set(wx + ox, bayTop + upperH * 0.5, wz + oz);
              upperMesh.receiveShadow = true;
              upperMesh.castShadow = true;
              group.add(upperMesh);
              wallSurfaces.push(upperMesh);
            }
            // Thin side jamb strips (0.1m each) framing the 6.2m cutout inside the 6.4m 2-tile span
            const isLeft = c === hatchCut.cols[0];
            const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, hatchH + 0.08, 0.86), darkIronMat);
            jamb.position.set(wx + ox + (isLeft ? -TILE_SIZE * 0.5 + 0.05 : TILE_SIZE * 0.5 - 0.05), hatchCut.y, wz + oz);
            group.add(jamb);
          } else {
            const wMesh = new THREE.Mesh(wallEdgeGeo, wallMat);
            wMesh.position.set(wx + ox, 5.1, wz + oz);
            if (rotY) wMesh.rotation.y = Math.PI / 2;
            wMesh.receiveShadow = true;
            wMesh.castShadow = true;
            group.add(wMesh);
            wallSurfaces.push(wMesh);
          }

          const curb = new THREE.Mesh(wallCurbGeo, z === 'sanctum' ? brassMat : hazardMat);
          curb.position.set(wx + ox, 0.17, wz + oz);
          if (rotY) curb.rotation.y = Math.PI / 2;
          group.add(curb);
        }
      }
    }
  }

  // Subtle practical glow lights centered above the 4 elevated conduit turret bastions
  for (const [col, row, color] of [
    [10.5, 7, 0x36d4ff],
    [10.5, 10, 0xff6e24],
    [24.5, 7, 0x36d4ff],
    [24.5, 10, 0xff6e24],
  ] as Array<[number, number, number]>) {
    const [lx, lz] = gridToWorld(col, row);
    const l = new THREE.PointLight(color, 18, 22, 1.35);
    l.position.set(lx, CONDUIT_HEIGHT + 1.35, lz);
    group.add(l);
    conduitLights.push(l);
  }

  // ================== STRUCTURAL PILLARS ==================
  const sconceLights: THREE.PointLight[] = [];
  const pillarLampMats = new Map<number, THREE.MeshBasicMaterial>();
  const getPillarLampMat = (hex: number) => {
    let m = pillarLampMats.get(hex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: hex });
      pillarLampMats.set(hex, m);
    }
    return m;
  };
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
    wallSurfaces.push(shaft);

    const lampColor =
      z === 'hive' ? 0x62ff82 : z === 'cryo' ? 0x52e2ff : z === 'smelter' ? 0xff7a24 : 0xffd275;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.28), getPillarLampMat(lampColor));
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
    portals.push({ x: rx - 1.1, y: 3.3, z: rz, radius: 3.7 });

    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), biomassMat);
    egg.scale.set(0.85, 1.35, 0.85);
    egg.position.set(rx + 0.8, 0.6, rz + 3.2);
    group.add(egg);
    propColliders.push({ shape: 'circle', x: rx + 0.8, z: rz + 3.2, halfW: 0.52, halfD: 0.52, radius: 0.52 });
  }
  const hiveLight = new THREE.PointLight(0x4eff8a, 54, 42, 1.25);
  const [hx, hz] = gridToWorld(3, 8.5);
  hiveLight.position.set(hx, 6.5, hz);
  group.add(hiveLight);

  // ROOM 2: CRYO FOUNDRY LAB — Towering liquid-nitrogen containment vats, cracked pods & Cryo Breach Portal!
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
  for (const col of [14, 15.8, 19.2, 21]) {
    const [cx, cz] = gridToWorld(col, 1.3);
    const vat = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 5.6, 16), cryoVatMat);
    vat.position.set(cx, 2.9, cz - 0.9);
    group.add(vat);
    propColliders.push({ shape: 'circle', x: cx, z: cz - 0.9, halfW: 1.05, halfD: 1.05, radius: 1.05 });
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.18, 0.55, 16), darkIronMat);
    capTop.position.set(cx, 5.8, cz - 0.9);
    group.add(capTop);
    if (col === 14 || col === 21) {
      const ice = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), cryoVatMat);
      ice.scale.set(0.7, 1.8, 0.7);
      ice.position.set(cx + (col === 14 ? 1.25 : -1.25), 0.9, cz + 0.5);
      group.add(ice);
      propColliders.push({
        shape: 'circle',
        x: cx + (col === 14 ? 1.25 : -1.25),
        z: cz + 0.5,
        halfW: 0.5,
        halfD: 0.5,
        radius: 0.5,
      });
    }
  }

  // Ruptured Cryo-Pod Spawn Portal centered at CRYO_SPAWN_TILES ([17, 1], [18, 1]) facing south (+Z)
  const cryoPortalShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uActive: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uActive;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float swirl = sin(angle * 6.0 + r * 11.0 - uTime * 3.6) * 0.5 + 0.5;
        float ripple = sin(r * 18.0 - uTime * 5.0) * 0.5 + 0.5;
        vec3 inner = vec3(0.86, 0.99, 1.0);
        vec3 mid = vec3(0.18, 0.82, 1.0);
        vec3 outer = vec3(0.32, 0.24, 0.92);
        vec3 col = mix(inner, mid, smoothstep(0.0, 0.52, r));
        col = mix(col, outer, smoothstep(0.45, 0.95, r));
        col *= (0.68 + 0.6 * swirl * ripple);
        float alpha = smoothstep(1.0, 0.62, r) * (0.72 + 0.28 * ripple) * uActive;
        gl_FragColor = vec4(col * (1.25 + 0.3 * uActive), alpha);
      }
    `,
  });
  const [cpX, cpZ] = gridToWorld(17.5, 1.0);
  const cryoPortalGroup = new THREE.Group();
  cryoPortalGroup.position.set(cpX, 0, cpZ - 1.12);
  group.add(cryoPortalGroup);

  const cryoPortalFrame = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.36, 10, 28), conduitFrameMat);
  cryoPortalFrame.position.set(0, 2.75, 0);
  cryoPortalGroup.add(cryoPortalFrame);

  const cryoPortalTrim = new THREE.Mesh(
    new THREE.TorusGeometry(2.96, 0.08, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x62ebff })
  );
  cryoPortalTrim.position.set(0, 2.75, 0.06);
  cryoPortalGroup.add(cryoPortalTrim);

  // Twin cracked frosty shard pillars flanking the breach portal
  for (const s of [-1, 1]) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), cryoVatMat);
    shard.scale.set(0.65, 2.2, 0.65);
    shard.position.set(s * 2.75, 1.2, 0.45);
    shard.rotation.z = s * -0.22;
    cryoPortalGroup.add(shard);
  }

  const cryoPortalMesh = new THREE.Mesh(new THREE.CircleGeometry(2.45, 32), cryoPortalShaderMat);
  cryoPortalMesh.position.set(0, 2.75, 0.08);
  cryoPortalMesh.visible = false;
  cryoPortalGroup.add(cryoPortalMesh);
  const cryoPortalMeshes: THREE.Mesh[] = [cryoPortalMesh];

  const cryoPortalPad = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 24),
    new THREE.MeshBasicMaterial({
      color: 0x45d8ff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  cryoPortalPad.rotation.x = -Math.PI / 2;
  cryoPortalPad.position.set(0, 0.03, 1.65);
  cryoPortalGroup.add(cryoPortalPad);

  const cryoBreachLight = new THREE.PointLight(0x52e8ff, 0, 28, 1.3);
  cryoBreachLight.position.set(cpX, 3.2, cpZ + 0.8);
  group.add(cryoBreachLight);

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
    propColliders.push({ shape: 'obb', x: mx, z: mz + 0.8, halfW: 1.4, halfD: 0.85, radius: 1.4 });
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
  propColliders.push({ shape: 'circle', x: coreX, z: coreZ, halfW: 4.3, halfD: 4.3, radius: 4.3 });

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

  // ================== SCI-FI COFFERED CEILING, SOARING 22m GRAND AEGIS ATRIUM & SKYLIGHTS ==================
  // All placed inside raftersGroup so they auto-hide in Title & Tactical Overview cameras.
  const CEILING_Y = 10.65;
  const ATRIUM_Y = SHIP_WINGS.atrium.ceilingHeight; // 22.0m soaring vaulted rotunda!
  const ceilingHalfW = ARENA_WIDTH / 2 + 12;
  const ceilingHalfD = ARENA_DEPTH / 2 + 12;

  const isAtriumTile = (c: number, r: number) =>
    c >= 0 && c < GRID_COLS && r >= 0 && r < GRID_ROWS && getWingForTile(c, r) === 'atrium';
  const gridEdgeX = (cEdge: number) => (cEdge - GRID_COLS * 0.5) * TILE_SIZE;
  const gridEdgeZ = (rEdge: number) => (rEdge - GRID_ROWS * 0.5) * TILE_SIZE;
  const isAtriumWorld = (wx: number, wz: number) => {
    const tc = Math.floor(wx / TILE_SIZE + GRID_COLS * 0.5);
    const tr = Math.floor(wz / TILE_SIZE + GRID_ROWS * 0.5);
    return isAtriumTile(tc, tr);
  };

  // Exact 12-vertex rectilinear boundary of SHIP_WINGS.atrium (in tile edge coords)
  const ATRIUM_POLY_EDGES: Array<[number, number]> = [
    [13, 8],
    [23, 8],
    [23, 4],
    [27, 4],
    [27, 3],
    [36, 3],
    [36, 15],
    [27, 15],
    [27, 14],
    [23, 14],
    [23, 17],
    [13, 17],
  ];

  const ceilingPanelMat = new THREE.MeshStandardMaterial({
    map: tex.sciFiCeilingPanel.map,
    normalMap: tex.sciFiCeilingPanel.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: tex.sciFiCeilingPanel.roughnessMap,
    color: 0xbec9d6,
    emissive: new THREE.Color(0x16202c),
    emissiveIntensity: 0.42,
    roughness: 0.72,
    metalness: 0.42,
    envMapIntensity: 1.35,
  });

  const ribMat = new THREE.MeshStandardMaterial({
    map: tex.sciFiRibMetal.map,
    normalMap: tex.sciFiRibMetal.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: tex.sciFiRibMetal.roughnessMap,
    color: 0x8e9bab,
    emissive: new THREE.Color(0x0d141d),
    emissiveIntensity: 0.28,
    roughness: 0.52,
    metalness: 0.68,
    envMapIntensity: 1.4,
  });

  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x7b8999,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.6,
  });

  const skylightHaloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.95, 0.99, 1.0),
    side: THREE.BackSide,
    fog: false,
  });

  const skylightStripMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.0, 1.0, 1.0),
    fog: false,
  });

  const spaceDomeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    fog: false,
    side: THREE.FrontSide,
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

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.02;
          a *= 0.5;
        }
        return v;
      }

      float starLayer(vec2 uv, float scale, float seed, float speed) {
        vec2 g = uv * scale;
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float h = hash(id + seed);
        if (h < 0.90) return 0.0;
        vec2 off = vec2(hash(id + seed + 1.3), hash(id + seed + 7.1)) - 0.5;
        float d = length(f - off * 0.55);
        float size = 0.045 + 0.08 * fract(h * 19.3);
        float twinkle = 0.72 + 0.28 * sin(uTime * speed + h * 42.0);
        return smoothstep(size, 0.0, d) * twinkle;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);

        // Deep cosmic backdrop with diagonal cool teal-blue nebula haze
        vec3 col = mix(vec3(0.015, 0.032, 0.062), vec3(0.008, 0.016, 0.032), smoothstep(0.0, 1.0, r));
        float neb1 = fbm(p * 2.3 + vec2(uTime * 0.008, -uTime * 0.004));
        float neb2 = fbm(p * 3.8 - vec2(1.7, 2.3) + vec2(0.0, uTime * 0.006));
        float band = smoothstep(0.95, 0.15, abs(p.y * 0.75 + p.x * 0.45 - 0.08));
        col += vec3(0.05, 0.18, 0.26) * pow(neb1, 1.6) * (0.45 + 0.55 * band);
        col += vec3(0.08, 0.26, 0.30) * pow(neb2, 2.4) * band * 0.65;

        // Multi-scale crisp twinkling stars
        float s1 = starLayer(p, 16.0, 1.0, 1.6);
        float s2 = starLayer(p, 30.0, 13.7, 2.3);
        float s3 = starLayer(p, 48.0, 29.4, 3.1);
        col += vec3(0.92, 0.96, 1.0) * s1 * 1.15;
        col += vec3(0.75, 0.90, 1.0) * s2 * 0.85;
        col += vec3(1.0, 0.92, 0.82) * s3 * 0.65;

        // Subtle viewport glass rim sheen near outer collar
        float rimGlow = smoothstep(0.76, 0.99, r) * 0.28;
        col += vec3(0.42, 0.68, 0.84) * rimGlow;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // Hero octagonal skylight viewports positioned cleanly between pillars & ceiling hardpoints
  const [hiveSx, hiveSz] = gridToWorld(4.0, 8.5);
  const [cryoSx, cryoSz] = gridToWorld(17.5, 3.2);
  const [plazaSx, plazaSz] = gridToWorld(19.3, 8.5);
  const [meltSx, meltSz] = gridToWorld(17.5, 13.8);
  const skylights: Array<{
    x: number;
    z: number;
    radius: number;
    y: number;
    inAtrium: boolean;
    lightIntensity: number;
    lightDist: number;
  }> = [
    { x: hiveSx, z: hiveSz, radius: 4.5, y: CEILING_Y, inAtrium: false, lightIntensity: 48, lightDist: 38 },
    { x: cryoSx, z: cryoSz, radius: 3.15, y: CEILING_Y, inAtrium: false, lightIntensity: 38, lightDist: 32 },
    { x: plazaSx, z: plazaSz, radius: 2.8, y: ATRIUM_Y, inAtrium: true, lightIntensity: 78, lightDist: 52 },
    { x: meltSx, z: meltSz, radius: 3.4, y: ATRIUM_Y, inAtrium: true, lightIntensity: 84, lightDist: 54 },
    { x: coreX, z: coreZ, radius: 4.6, y: ATRIUM_Y, inAtrium: true, lightIntensity: 105, lightDist: 62 },
  ];

  // Build lower coffered ceiling hull (Wing 1 Airlock + Wing 2 Cryo) with skylight holes & Atrium cutout!
  // Note: rotation.x = +Math.PI/2 maps local (x, y, 0) -> world (x, CEILING_Y, y) and normal (0,0,+1) -> (0,-1,0) downward.
  const ceilingShape = new THREE.Shape();
  ceilingShape.moveTo(-ceilingHalfW, -ceilingHalfD);
  ceilingShape.lineTo(ceilingHalfW, -ceilingHalfD);
  ceilingShape.lineTo(ceilingHalfW, ceilingHalfD);
  ceilingShape.lineTo(-ceilingHalfW, ceilingHalfD);
  ceilingShape.closePath();

  const OCT_OFFSET = Math.PI / 8;
  for (const sk of skylights) {
    if (sk.inAtrium) continue;
    const hole = new THREE.Path();
    for (let i = 8; i >= 0; i--) {
      const a = (i / 8) * Math.PI * 2 + OCT_OFFSET;
      const hx = sk.x + Math.cos(a) * sk.radius;
      const hz = sk.z + Math.sin(a) * sk.radius;
      if (i === 8) hole.moveTo(hx, hz);
      else hole.lineTo(hx, hz);
    }
    hole.closePath();
    ceilingShape.holes.push(hole);
  }

  // Punch exact rectilinear hole for the soaring 22m Grand Aegis Atrium!
  const atriumCutHole = new THREE.Path();
  for (let i = ATRIUM_POLY_EDGES.length - 1; i >= 0; i--) {
    const [ce, re] = ATRIUM_POLY_EDGES[i];
    const hx = gridEdgeX(ce);
    const hz = gridEdgeZ(re);
    if (i === ATRIUM_POLY_EDGES.length - 1) atriumCutHole.moveTo(hx, hz);
    else atriumCutHole.lineTo(hx, hz);
  }
  atriumCutHole.closePath();
  ceilingShape.holes.push(atriumCutHole);

  const ceilingGeo = new THREE.ShapeGeometry(ceilingShape);
  const ceilUv = ceilingGeo.getAttribute('uv') as THREE.BufferAttribute;
  const ceilTileWorld = 6.4; // 2x2 coffered bays per 6.4m => 1 crisp 3.2m panel per dungeon tile!
  for (let i = 0; i < ceilUv.count; i++) {
    ceilUv.setXY(i, ceilUv.getX(i) / ceilTileWorld, ceilUv.getY(i) / ceilTileWorld);
  }
  ceilUv.needsUpdate = true;
  const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingPanelMat);
  ceilingMesh.rotation.x = Math.PI / 2;
  ceilingMesh.position.y = CEILING_Y;
  ceilingMesh.receiveShadow = true;
  raftersGroup.add(ceilingMesh);
  ceilingSurfaces.push(ceilingMesh);

  // Build soaring 22m GRAND AEGIS ATRIUM vaulted ceiling polygon with skylight holes!
  const atriumCeilShape = new THREE.Shape();
  for (let i = 0; i < ATRIUM_POLY_EDGES.length; i++) {
    const [ce, re] = ATRIUM_POLY_EDGES[i];
    const ax = gridEdgeX(ce);
    const az = gridEdgeZ(re);
    if (i === 0) atriumCeilShape.moveTo(ax, az);
    else atriumCeilShape.lineTo(ax, az);
  }
  atriumCeilShape.closePath();
  for (const sk of skylights) {
    if (!sk.inAtrium) continue;
    const hole = new THREE.Path();
    for (let i = 8; i >= 0; i--) {
      const a = (i / 8) * Math.PI * 2 + OCT_OFFSET;
      const hx = sk.x + Math.cos(a) * sk.radius;
      const hz = sk.z + Math.sin(a) * sk.radius;
      if (i === 8) hole.moveTo(hx, hz);
      else hole.lineTo(hx, hz);
    }
    hole.closePath();
    atriumCeilShape.holes.push(hole);
  }
  const atriumCeilGeo = new THREE.ShapeGeometry(atriumCeilShape);
  const aCeilUv = atriumCeilGeo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < aCeilUv.count; i++) {
    aCeilUv.setXY(i, aCeilUv.getX(i) / 8.0, aCeilUv.getY(i) / 8.0);
  }
  aCeilUv.needsUpdate = true;
  const atriumCeilMesh = new THREE.Mesh(atriumCeilGeo, ceilingPanelMat);
  atriumCeilMesh.rotation.x = Math.PI / 2;
  atriumCeilMesh.position.y = ATRIUM_Y;
  atriumCeilMesh.receiveShadow = true;
  raftersGroup.add(atriumCeilMesh);

  // ================== GRAND AEGIS ATRIUM UPPER WALLS, CATWALKS, VAULT ARCHES & CHANDELIERS ==================
  const upperWallH = ATRIUM_Y - CEILING_Y + 0.85;
  const upperWallMidY = CEILING_Y - 0.3 + upperWallH * 0.5;
  const upperWallGeo = new THREE.BoxGeometry(TILE_SIZE + 0.08, upperWallH, 0.82);
  const clerestoryStripMat = new THREE.MeshBasicMaterial({ color: 0x58e2ff, fog: false });
  const catwalkAmberMat = new THREE.MeshBasicMaterial({ color: 0xffc668, fog: false });
  const catwalkDeckGeo = new THREE.BoxGeometry(TILE_SIZE + 0.04, 0.24, 1.35);
  const catwalkRailGeo = new THREE.BoxGeometry(TILE_SIZE + 0.04, 0.09, 0.09);

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (!isAtriumTile(c, r)) continue;
      const [wx, wz] = gridToWorld(c, r);

      const atriumEdges: Array<[number, number, number, number, number]> = [
        [0, -1, 0, 1, 0], // north edge faces +Z into atrium
        [0, 1, 0, -1, Math.PI], // south edge faces -Z
        [-1, 0, 1, 0, Math.PI / 2], // west edge faces +X
        [1, 0, -1, 0, -Math.PI / 2], // east edge faces -X
      ];

      for (const [dc, dr, inX, inZ, rotY] of atriumEdges) {
        if (isAtriumTile(c + dc, r + dr)) continue;

        const edgeX = wx - inX * (TILE_SIZE * 0.52);
        const edgeZ = wz - inZ * (TILE_SIZE * 0.52);

        // Tall upper bulkhead wall from low ceiling (10.35m) up to vaulted Atrium roof (22.5m)
        const uw = new THREE.Mesh(upperWallGeo, wallMat);
        uw.position.set(edgeX, upperWallMidY, edgeZ);
        uw.rotation.y = rotY;
        uw.receiveShadow = true;
        raftersGroup.add(uw);

        // Glowing recessed clerestory band high along the Atrium wall (17.2m)
        if ((c + r) % 2 === 0) {
          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE * 0.82, 0.32, 0.14),
            c >= 27 ? catwalkAmberMat : clerestoryStripMat
          );
          strip.position.set(edgeX + inX * 0.44, 17.4, edgeZ + inZ * 0.44);
          strip.rotation.y = rotY;
          raftersGroup.add(strip);
        }

        // Upper perimeter catwalk balcony ledge at y = 13.8m overlooking the Atrium floor!
        const catGroup = new THREE.Group();
        catGroup.position.set(edgeX + inX * 0.88, 13.8, edgeZ + inZ * 0.88);
        catGroup.rotation.y = rotY;

        const deck = new THREE.Mesh(catwalkDeckGeo, conduitFrameMat);
        catGroup.add(deck);

        const railTop = new THREE.Mesh(catwalkRailGeo, brassMat);
        railTop.position.set(0, 0.92, 0.62);
        catGroup.add(railTop);

        const edgeGlow = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.08, 0.08),
          c >= 27 ? catwalkAmberMat : clerestoryStripMat
        );
        edgeGlow.position.set(0, -0.04, 0.69);
        catGroup.add(edgeGlow);

        for (const sx of [-1.2, 1.2]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 0.1), darkIronMat);
          post.position.set(sx, 0.48, 0.62);
          catGroup.add(post);
        }
        raftersGroup.add(catGroup);
      }
    }
  }

  // Extend Atrium structural pillars upward to the soaring 22m vaulted ceiling!
  for (const [pc, pr] of PILLAR_TILES) {
    if (!isAtriumTile(pc, pr)) continue;
    const [px, pz] = gridToWorld(pc, pr);
    const upperShaftH = ATRIUM_Y - 11.2;
    const upperShaft = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.68, upperShaftH, TILE_SIZE * 0.68),
      wallMat
    );
    upperShaft.position.set(px, 11.2 + upperShaftH * 0.5, pz);
    raftersGroup.add(upperShaft);

    const capital = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.95, TILE_SIZE * 0.98),
      pc > 26 ? brassMat : ribMat
    );
    capital.position.set(px, ATRIUM_Y - 0.55, pz);
    raftersGroup.add(capital);
  }

  // Tall arched steel vault ribs spanning the soaring Grand Aegis Atrium ceiling!
  const archTrimMats = new Map<number, THREE.MeshBasicMaterial>();
  const getArchTrimMat = (hex: number) => {
    let m = archTrimMats.get(hex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: hex, fog: false });
      archTrimMats.set(hex, m);
    }
    return m;
  };
  const addVaultArch = (x: number, zMin: number, zMax: number, accentHex: number) => {
    const span = zMax - zMin;
    const midZ = (zMin + zMax) * 0.5;
    const archGroup = new THREE.Group();
    archGroup.position.set(x, 0, midZ);
    const halfSpan = span * 0.5 - 0.25;
    const riseStart = 12.6;
    const crownY = ATRIUM_Y - 0.55;
    // Quadratic Bezier hits apex at 0.5*(riseStart + controlY) => solve for exact crownY kiss!
    const controlY = 2 * crownY - riseStart;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, riseStart, -halfSpan),
      new THREE.Vector3(0, controlY, 0),
      new THREE.Vector3(0, riseStart, halfSpan)
    );
    const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.42, 8, false);
    const tube = new THREE.Mesh(tubeGeo, ribMat);
    archGroup.add(tube);

    const trimCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, riseStart - 0.15, -halfSpan + 0.35),
      new THREE.Vector3(0, controlY - 0.48, 0),
      new THREE.Vector3(0, riseStart - 0.15, halfSpan - 0.35)
    );
    const trimMesh = new THREE.Mesh(
      new THREE.TubeGeometry(trimCurve, 26, 0.08, 6, false),
      getArchTrimMat(accentHex)
    );
    archGroup.add(trimMesh);
    raftersGroup.add(archGroup);
  };

  for (const col of [14.5, 17.5, 20.5]) {
    const [ax] = gridToWorld(col, 12);
    addVaultArch(ax, gridEdgeZ(8), gridEdgeZ(17), 0x4fdcff);
  }
  for (const col of [24, 26]) {
    const [ax] = gridToWorld(col, 8);
    addVaultArch(ax, gridEdgeZ(4), gridEdgeZ(14), 0x58e2ff);
  }
  for (const col of [28.5, 31.5, 34.0]) {
    const [ax] = gridToWorld(col, 8);
    addVaultArch(ax, gridEdgeZ(3), gridEdgeZ(15), 0xffcf70);
  }

  // Warm golden-amber Reactor Chandeliers suspended inside the soaring Atrium!
  const chandelierLights: THREE.PointLight[] = [];
  const chandelierRings: THREE.Group[] = [];
  const chandelierSpecs: Array<[number, number, number]> = [
    [16.0, 11.8, 14.6], // Central Atrium Hall (Plaza/Smelter)
    [24.5, 8.5, 14.8],  // East Crossing Gatehouse
    [30.2, 8.5, 14.5],  // Core Sanctum Rotunda
  ];
  const chanGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false });
  for (const [col, row, cy] of chandelierSpecs) {
    const [chX, chZ] = gridToWorld(col, row);
    const chGroup = new THREE.Group();
    chGroup.position.set(chX, cy, chZ);

    // Suspension rod anchored all the way up to the 22m vaulted roof
    const rodLen = ATRIUM_Y - cy;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, rodLen, 8), darkIronMat);
    rod.position.y = rodLen * 0.5;
    chGroup.add(rod);

    // Tiered brass & warm-amber reactor halo rings
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.14, 10, 32), brassMat);
    outerRing.rotation.x = Math.PI / 2;
    chGroup.add(outerRing);

    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.09, 8, 32), chanGlowMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = -0.14;
    chGroup.add(glowRing);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.11, 8, 24), brassMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.55;
    chGroup.add(innerRing);

    const coreBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), chanGlowMat);
    coreBulb.position.y = -0.55;
    chGroup.add(coreBulb);

    batchStaticMeshes(chGroup);
    raftersGroup.add(chGroup);
    chandelierRings.push(chGroup);

    const cLight = new THREE.PointLight(0xffbe5c, 92, 48, 1.15);
    cLight.position.set(chX, cy - 0.85, chZ);
    raftersGroup.add(cLight);
    chandelierLights.push(cLight);
  }

  // Soft radial Gaussian floor light-pool texture (matching the cleanup drones' natural beam pools)
  function createSkylightFloorPoolTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.48)');
    grad.addColorStop(0.62, 'rgba(255,255,255,0.14)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const poolTex = new THREE.CanvasTexture(canvas);
    poolTex.generateMipmaps = false;
    poolTex.minFilter = THREE.LinearFilter;
    poolTex.magFilter = THREE.LinearFilter;
    poolTex.needsUpdate = true;
    return poolTex;
  }

  // Soft Fresnel + vertical-fade volumetric skylight beam material (modeled on the cleanup drones' beams)
  // Eliminates hard silhouette edges, top seams, and flat bottom cutoffs.
  function createSkylightVolumetricMaterial(
    colorHex: number,
    opacity: number,
    phase: number
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0.0 },
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity },
        uPhase: { value: phase },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uPhase;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          // vUv.y == 1.0 at skylight aperture, 0.0 at floor
          float topFade = smoothstep(1.0, 0.86, vUv.y);
          float bottomFade = smoothstep(0.0, 0.2, vUv.y) * (0.26 + 0.74 * pow(clamp(vUv.y, 0.0, 1.0), 1.3));
          float edge = abs(dot(normalize(vNormalView), normalize(vViewPos)));
          float fresnel = pow(edge, 2.45);
          // Subtle, seamlessly wrapped drifting haze shimmer
          float haze = 0.88 + 0.08 * sin(vUv.y * 10.0 - uTime * 0.45 + uPhase)
                     + 0.04 * sin(vUv.x * 18.849556 + uTime * 0.22 + uPhase * 1.7);
          float alpha = topFade * bottomFade * fresnel * haze * uOpacity;
          if (alpha < 0.0008) discard;
          gl_FragColor = vec4(uColor * (0.88 + 0.35 * vUv.y), alpha);
        }
      `,
    });
  }

  // Soft volumetric skylight shafts + Gaussian floor light-pools + real lower-level bounce lights
  // descending from the 22m Atrium skylights (zero hard edges, matching cleanup drone lighting).
  const skylightShaftMats: THREE.ShaderMaterial[] = [];
  const skylightDynamicObjects: THREE.Object3D[] = [];
  const skylightFloorPoolTex = createSkylightFloorPoolTexture();
  let skShaftIdx = 0;
  for (const sk of skylights) {
    if (!sk.inAtrium) continue;
    const isEast = sk.x > 25;
    const beamColor = isEast ? 0xb8f0ff : 0x9cdfff;
    const floorY = 0.0;
    const topY = sk.y - 0.1;
    const shaftH = topY - floorY;
    const shaftMat = createSkylightVolumetricMaterial(
      beamColor,
      isEast ? 0.056 : 0.062,
      skShaftIdx * 2.1
    );
    skylightShaftMats.push(shaftMat);
    const lightShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(sk.radius * 0.78, sk.radius * 1.48, shaftH, 32, 1, true),
      shaftMat
    );
    lightShaft.position.set(sk.x, floorY + shaftH * 0.5, sk.z);
    raftersGroup.add(lightShaft);
    skylightDynamicObjects.push(lightShaft);

    // Soft Gaussian floor light-pool decal right beneath the skylight
    const poolRadius = sk.radius * (isEast ? 2.15 : 1.95);
    const poolMat = new THREE.MeshBasicMaterial({
      map: skylightFloorPoolTex,
      color: beamColor,
      transparent: true,
      opacity: isEast ? 0.14 : 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(poolRadius * 2, poolRadius * 2), poolMat);
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.set(sk.x, 0.045, sk.z);
    raftersGroup.add(poolMesh);
    skylightDynamicObjects.push(poolMesh);

    // Real lower-height cool starlight illuminating the floor, props, catwalk & wet-chitin aliens
    // (Aegis Core already has coreLight at y=5.2, so skip duplicating a floor light there)
    if (!isEast) {
      const floorFillLight = new THREE.PointLight(0xc2e9ff, 54, 42, 1.25);
      floorFillLight.position.set(sk.x, 5.2, sk.z);
      raftersGroup.add(floorFillLight);
    }

    skShaftIdx++;
  }

  // Build multi-tiered octagonal skylight bezels, bright glowing LED wells, linear light bars & starry space domes
  const sharedShaftCapMat = new THREE.MeshStandardMaterial({
    color: 0x3b4654,
    side: THREE.BackSide,
    roughness: 0.6,
    metalness: 0.55,
  });
  const sharedGantryStripMat = new THREE.MeshBasicMaterial({ color: 0x62ccf0, fog: false });
  for (const sk of skylights) {
    const sg = new THREE.Group();
    sg.position.set(sk.x, sk.y, sk.z);

    // 1. Thick chamfered octagonal gunmetal bezel ring framing the ceiling opening
    const outerFrameShape = new THREE.Shape();
    const frameOuterR = sk.radius + 0.92;
    const frameInnerR = sk.radius - 0.04;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + OCT_OFFSET;
      const x = Math.cos(a) * frameOuterR;
      const y = Math.sin(a) * frameOuterR;
      if (i === 0) outerFrameShape.moveTo(x, y);
      else outerFrameShape.lineTo(x, y);
    }
    outerFrameShape.closePath();
    const frameHole = new THREE.Path();
    for (let i = 8; i >= 0; i--) {
      const a = (i / 8) * Math.PI * 2 + OCT_OFFSET;
      const x = Math.cos(a) * frameInnerR;
      const y = Math.sin(a) * frameInnerR;
      if (i === 8) frameHole.moveTo(x, y);
      else frameHole.lineTo(x, y);
    }
    frameHole.closePath();
    outerFrameShape.holes.push(frameHole);

    const frameGeo = new THREE.ExtrudeGeometry(outerFrameShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    const frameMesh = new THREE.Mesh(frameGeo, ribMat);
    frameMesh.rotation.x = Math.PI / 2;
    frameMesh.position.y = 0.06; // protrudes ~0.36m down beneath ceiling soffit
    raftersGroup.add(sg);
    sg.add(frameMesh);

    // Corner bolt studs around octagonal bezel
    const boltGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.14, 6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + OCT_OFFSET;
      const bolt = new THREE.Mesh(boltGeo, pipeMat);
      bolt.position.set(
        Math.cos(a) * (sk.radius + 0.52),
        -0.36,
        Math.sin(a) * (sk.radius + 0.52)
      );
      sg.add(bolt);
    }

    // 2. Bright glowing white/cool-ice recessed LED halo liner beveling upward inside the octagon well
    const haloGeo = new THREE.CylinderGeometry(sk.radius * 0.87, sk.radius * 1.0, 0.92, 8, 1, true);
    haloGeo.rotateY(OCT_OFFSET);
    const haloMesh = new THREE.Mesh(haloGeo, skylightHaloMat);
    haloMesh.position.y = 0.44;
    sg.add(haloMesh);

    // 3. Recessed circular machined viewport collar above the glowing ring
    const collarGeo = new THREE.TorusGeometry(sk.radius * 0.82, 0.24, 10, 32);
    const collarMesh = new THREE.Mesh(collarGeo, ribMat);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = 1.02;
    sg.add(collarMesh);

    // Outer dark recessed shaft wall sealing gap between octagonal halo and circular porthole collar
    const shaftCapGeo = new THREE.CylinderGeometry(sk.radius * 0.9, sk.radius * 0.9, 0.55, 16, 1, true);
    const shaftCap = new THREE.Mesh(shaftCapGeo, sharedShaftCapMat);
    shaftCap.position.y = 1.12;
    sg.add(shaftCap);

    // 4. Twin crisp linear recessed LED fixture bars along opposite inner lips (exact reference detail!)
    const barLen = sk.radius * 0.78;
    const barGeo = new THREE.BoxGeometry(barLen, 0.14, 0.28);
    for (const s of [-1, 1]) {
      const bar = new THREE.Mesh(barGeo, skylightStripMat);
      bar.position.set(0, 0.36, s * (sk.radius * 0.84));
      sg.add(bar);
    }

    // 5. Starry deep-space & teal nebula viewport opening above the circular collar
    const spaceDisc = new THREE.Mesh(new THREE.CircleGeometry(sk.radius * 0.92, 32), spaceDomeMat);
    spaceDisc.rotation.x = Math.PI / 2;
    spaceDisc.position.y = 1.38;
    sg.add(spaceDisc);

    // 6. Soft cool bounce light beneath the skylight illuminating the surrounding coffered ceiling & ribs!
    const skLight = new THREE.PointLight(0xd8efff, sk.lightIntensity, sk.lightDist, 1.15);
    skLight.position.set(sk.x, sk.y - 1.55, sk.z);
    raftersGroup.add(skLight);
  }

  // Heavy transverse ribbed arch beams running across Wing 1 & Wing 2 ceilings AND suspended steel weapon gantry
  // trusses at y = CEILING_Y inside the soaring 22m Atrium (anchored by vertical hanger rods to the vaulted roof!)
  const ribSpacingCols = [2, 6, 9.5, 11.5, 13.8, 16, 19, 21.5, 23.5, 25.5, 28, 30.5, 32.5];
  const uniqueGantryCols = new Set([10, 11, 14, 17, 18, 21, 24, 25, 29, 32]);
  const allRibCols = new Set<number>(ribSpacingCols);
  for (const c of uniqueGantryCols) allRibCols.add(c);

  for (const col of allRibCols) {
    const [gx] = gridToWorld(col, 8);
    const isGantry = uniqueGantryCols.has(col);
    const zMin = -ARENA_DEPTH * 0.48;
    const zMax = ARENA_DEPTH * 0.48;

    // Split rib neatly around any skylight it would cross so no beam slices across the starry viewport
    const blockers = skylights
      .filter((sk) => Math.abs(gx - sk.x) < sk.radius + 0.6 && (!sk.inAtrium || !isGantry))
      .map((sk) => [sk.z - (sk.radius + 0.55), sk.z + (sk.radius + 0.55)] as [number, number])
      .sort((a, b) => a[0] - b[0]);

    const segments: Array<[number, number]> = [];
    let cursor = zMin;
    for (const [b0, b1] of blockers) {
      if (b0 > cursor + 0.6) segments.push([cursor, b0]);
      cursor = Math.max(cursor, b1);
    }
    if (zMax > cursor + 0.6) segments.push([cursor, zMax]);

    for (const [seg0, seg1] of segments) {
      const len = seg1 - seg0;
      const midZ = (seg0 + seg1) * 0.5;
      // For Atrium non-gantry columns, keep the space wide open & soaring! Only build suspended trap gantries.
      const midInAtrium = isAtriumWorld(gx, midZ);
      if (midInAtrium && !isGantry) continue;

      const beamH = isGantry ? 0.64 : 0.46;
      const beamW = isGantry ? 0.92 : 0.62;
      const beamY = CEILING_Y - beamH * 0.5 + 0.04;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(beamW, beamH, len), ribMat);
      beam.position.set(gx, beamY, midZ);
      raftersGroup.add(beam);
      ceilingSurfaces.push(beam);

      // Add sleek vertical steel hanger rods suspending Atrium gantry beams from the 22m vaulted roof
      if (midInAtrium && isGantry) {
        const hangerH = ATRIUM_Y - CEILING_Y;
        const step = Math.max(10, len * 0.38);
        for (let hz = seg0 + 2.5; hz <= seg1 - 2.5; hz += step) {
          if (!isAtriumWorld(gx, hz)) continue;
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, hangerH, 8), darkIronMat);
          rod.position.set(gx, CEILING_Y + hangerH * 0.5, hz);
          raftersGroup.add(rod);
        }
      }

      // Subtle cool recessed light strip along underside of trap gantries
      if (isGantry) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.07, Math.max(0.4, len - 0.8)),
          sharedGantryStripMat
        );
        strip.position.set(gx, beamY - beamH * 0.5 - 0.015, midZ);
        raftersGroup.add(strip);
      }
    }
  }

  // Secondary longitudinal ribs intersecting the transverse arches for true coffered depth (low ceiling wings)
  for (const row of [2.5, 5.5, 11.5, 14.5]) {
    const [, gz] = gridToWorld(0, row);
    const xMin = -ARENA_WIDTH * 0.49;
    const xMax = row < 8 ? gridEdgeX(23) : gridEdgeX(13);
    const blockers = skylights
      .filter((sk) => !sk.inAtrium && Math.abs(gz - sk.z) < sk.radius + 0.5)
      .map((sk) => [sk.x - (sk.radius + 0.55), sk.x + (sk.radius + 0.55)] as [number, number])
      .sort((a, b) => a[0] - b[0]);

    let cursor = xMin;
    for (const [b0, b1] of blockers) {
      if (b0 > cursor + 0.8 && b0 <= xMax) {
        const len = b0 - cursor;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 0.48), ribMat);
        rib.position.set((cursor + b0) * 0.5, CEILING_Y - 0.14, gz);
        raftersGroup.add(rib);
        ceilingSurfaces.push(rib);
      }
      cursor = Math.max(cursor, b1);
    }
    if (xMax > cursor + 0.8) {
      const len = xMax - cursor;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 0.48), ribMat);
      rib.position.set((cursor + xMax) * 0.5, CEILING_Y - 0.14, gz);
      raftersGroup.add(rib);
      ceilingSurfaces.push(rib);
    }
  }

  // Angled chamfered upper-wall haunches (coves), horizontal conduit pipes & cyan indicator nodes
  // Low ceiling wings keep coves at CEILING_Y (10.65m); soaring Grand Aegis Atrium gets coves at ATRIUM_Y (22.0m)!
  const haunchW = TILE_SIZE + 0.08;
  const haunchRun = 1.05; // horizontal inset from wall top to ceiling
  const haunchRise = 1.75; // vertical span from y = 8.9 to y = 10.65
  const haunchLen = Math.hypot(haunchRun, haunchRise);
  const haunchTilt = Math.atan2(haunchRun, haunchRise); // tilt angle from vertical toward room center
  const haunchGeo = new THREE.BoxGeometry(haunchW, haunchLen, 0.32);
  const pipeSegGeo = new THREE.CylinderGeometry(0.11, 0.11, TILE_SIZE + 0.04, 10);
  pipeSegGeo.rotateZ(Math.PI / 2);
  const nodeGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0x5bd4ff, fog: false });

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const z = CITADEL_MAP[r][c];
      if (z === 'void') continue;
      const [wx, wz] = gridToWorld(c, r);
      const inAtrium = isAtriumTile(c, r);
      const targetCeilY = inAtrium ? ATRIUM_Y : CEILING_Y;

      const wallEdges: Array<[number, number, number, number, number, number]> = [
        // [dc, dr, dirX (into room), dirZ (into room), rotY, offsetScale]
        [0, -1, 0, 1, 0, 1], // north wall -> faces +Z
        [0, 1, 0, -1, Math.PI, 1], // south wall -> faces -Z
        [-1, 0, 1, 0, Math.PI / 2, 1], // west wall -> faces +X
        [1, 0, -1, 0, -Math.PI / 2, 1], // east wall -> faces -X
      ];
      for (const [dc, dr, inX, inZ, rotY] of wallEdges) {
        if (inAtrium ? isAtriumTile(c + dc, r + dr) : isSolidFloor(c + dc, r + dr)) continue;

        const hx = wx - inX * (TILE_SIZE * 0.50 - 0.55);
        const hz = wz - inZ * (TILE_SIZE * 0.50 - 0.55);

        const hg = new THREE.Group();
        hg.position.set(hx, targetCeilY - haunchRise * 0.48, hz);
        hg.rotation.y = rotY;

        // Positive X rotation tilts top (+Y) inward (+Z toward room) and bottom (-Y) flush into wall (-Z)
        const cove = new THREE.Mesh(haunchGeo, ceilingPanelMat);
        cove.rotation.x = haunchTilt;
        hg.add(cove);

        // Twin metallic conduit pipes hugging the lower cornice transition proud of the wall face
        const pipe1 = new THREE.Mesh(pipeSegGeo, pipeMat);
        pipe1.position.set(0, -haunchRise * 0.46, -0.16);
        hg.add(pipe1);
        const pipe2 = new THREE.Mesh(pipeSegGeo, pipeMat);
        pipe2.position.set(0, -haunchRise * 0.56, -0.19);
        hg.add(pipe2);

        // Periodic cool-cyan status indicator node (just like the tiny glowing dots on the reference wall!)
        if ((c + r) % 4 === 0) {
          const node = new THREE.Mesh(nodeGeo, nodeMat);
          node.position.set(0, -haunchRise * 0.66, -0.14);
          hg.add(node);
        }

        raftersGroup.add(hg);
      }
    }
  }

  // ================== ANIMATED SLIDING BLAST BULKHEADS (WING 2 CRYO MED-BAY) ==================
  let cryoUnlocked = false;
  let cryoDoorOpen = 0; // 0 = sealed, 1 = fully open

  interface BulkheadVisual {
    leftLeaf: THREE.Group;
    rightLeaf: THREE.Group;
    halfWidth: number;
    beaconMats: THREE.MeshBasicMaterial[];
    light: THREE.PointLight;
  }
  const cryoBulkheads: BulkheadVisual[] = [];
  const cryoBulkheadGroups: THREE.Group[] = [];

  for (const bh of CRYO_BULKHEAD_DOORS) {
    const bhGroup = new THREE.Group();
    bhGroup.position.set(bh.x, 0, bh.z);
    bhGroup.rotation.y = bh.yaw;
    group.add(bhGroup);
    cryoBulkheadGroups.push(bhGroup);

    const doorH = 6.2;
    const transomH = CEILING_Y - doorH + 0.1;
    const halfW = bh.width * 0.5;
    const sharedBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff4238 });
    const beaconMats: THREE.MeshBasicMaterial[] = [sharedBeaconMat];

    // Floor hazard threshold strip marking the blast bulkhead seal line
    const thresh = new THREE.Mesh(new THREE.BoxGeometry(bh.width + 0.4, 0.06, 1.35), hazardMat);
    thresh.position.y = 0.03;
    bhGroup.add(thresh);

    // Armored upper lintel header & transom sealing solidly up to the 10.65m Wing ceiling!
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(bh.width + 1.2, 0.85, 1.15), darkIronMat);
    lintel.position.y = doorH + 0.35;
    bhGroup.add(lintel);

    const transom = new THREE.Mesh(new THREE.BoxGeometry(bh.width + 0.9, transomH, 0.72), conduitFrameMat);
    transom.position.y = doorH + transomH * 0.5;
    bhGroup.add(transom);

    // Heavy left & right armored jamb housings + lock beacons
    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.95, CEILING_Y + 0.2, 1.25), darkIronMat);
      jamb.position.set(s * (halfW + 0.35), CEILING_Y * 0.5, 0);
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      bhGroup.add(jamb);

      for (const faceZ of [-0.66, 0.66]) {
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 0.14), sharedBeaconMat);
        beacon.position.set(s * (halfW + 0.35), 3.4, faceZ);
        bhGroup.add(beacon);
      }
    }

    // Center overhead lock status bar (both sides)
    for (const faceZ of [-0.62, 0.62]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(Math.min(bh.width * 0.48, 5.2), 0.26, 0.12), sharedBeaconMat);
      bar.position.set(0, doorH + 0.35, faceZ);
      bhGroup.add(bar);
    }

    // Telescoping two-leaf armored sliding blast doors (retract cleanly into jamb pockets with zero clipping!)
    const makeLeaf = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * halfW, 0, 0);

      const leafW = halfW + 0.04;
      const body = new THREE.Mesh(new THREE.BoxGeometry(leafW, doorH, 0.62), conduitFrameMat);
      body.position.set(-side * (leafW * 0.5), doorH * 0.5, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      pivot.add(body);

      const chevron = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.98, 0.72, 0.68), hazardMat);
      chevron.position.set(-side * (leafW * 0.5), 1.55, 0);
      pivot.add(chevron);

      const upperBand = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.98, 0.52, 0.68), darkIronMat);
      upperBand.position.set(-side * (leafW * 0.5), doorH - 0.75, 0);
      pivot.add(upperBand);

      // Leading edge glowing seal bar
      const edgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorH - 0.6, 0.72), sharedBeaconMat);
      edgeBar.position.set(-side * (leafW - 0.08), doorH * 0.5, 0);
      pivot.add(edgeBar);

      // Vertical reinforcement ribs spaced cleanly along leaf
      const ribCount = Math.max(2, Math.round(leafW / 2.8));
      for (let i = 1; i < ribCount; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, doorH - 0.3, 0.74), darkIronMat);
        rib.position.set(-side * (leafW * (i / ribCount)), doorH * 0.5, 0);
        pivot.add(rib);
      }

      batchStaticMeshes(pivot);
      return pivot;
    };

    const leftLeaf = makeLeaf(-1);
    const rightLeaf = makeLeaf(1);
    bhGroup.add(leftLeaf, rightLeaf);
    batchStaticMeshes(bhGroup, { exclude: [leftLeaf, rightLeaf] });

    const doorLight = new THREE.PointLight(0xff4238, 22, 18, 1.35);
    doorLight.position.set(0, 3.6, 1.6);
    bhGroup.add(doorLight);

    cryoBulkheads.push({ leftLeaf, rightLeaf, halfWidth: halfW, beaconMats, light: doorLight });
  }

  const bhLockedColor = new THREE.Color(0xff4238);
  const bhOpenColor = new THREE.Color(0x46ffd4);
  const bhTintScratch = new THREE.Color();

  function applyCryoBulkheadPose(openAmt: number): void {
    // Ease smoothstep for heavy armored slide sensation
    const s = openAmt * openAmt * (3 - 2 * openAmt);
    const leafScale = Math.max(0.03, 1 - s * 0.94);
    const tint = bhTintScratch.copy(bhLockedColor).lerp(bhOpenColor, s);

    for (const bh of cryoBulkheads) {
      bh.leftLeaf.scale.x = leafScale;
      bh.rightLeaf.scale.x = leafScale;
      bh.light.color.copy(tint);
      bh.light.intensity = 16 + (1 - s) * 10;
      for (const bm of bh.beaconMats) {
        bm.color.copy(tint);
      }
    }

    // Activate Cryo-Pod Spawn Breach Portal smoothly as Wing 2 opens
    cryoPortalShaderMat.uniforms.uActive.value = s;
    cryoPortalMesh.visible = s > 0.02;
    cryoBreachLight.intensity = s * 46;
  }

  function setCryoWingUnlocked(unlocked: boolean, instant = false): void {
    cryoUnlocked = unlocked;
    if (instant) {
      cryoDoorOpen = unlocked ? 1 : 0;
      applyCryoBulkheadPose(cryoDoorOpen);
    }
  }
  applyCryoBulkheadPose(0);

  // ================== TEMPORARY EMERGENCY BLAST SHUTTER (EAST CROSSING SOUTH LANE) ==================
  let shutterClosed = false;
  let shutterProgress = 0; // 0 = open (raised), 1 = slammed shut
  const shutterH = 5.4;

  const shutterGroup = new THREE.Group();
  shutterGroup.position.set(SHUTTER_DOOR_ANCHOR.x, 0, SHUTTER_DOOR_ANCHOR.z);
  shutterGroup.rotation.y = SHUTTER_DOOR_ANCHOR.yaw;
  group.add(shutterGroup);

  // Overhead armored winch housing spanning the south lane
  const shutterHousing = new THREE.Mesh(
    new THREE.BoxGeometry(SHUTTER_DOOR_ANCHOR.width + 1.1, 1.35, 1.15),
    darkIronMat
  );
  shutterHousing.position.y = shutterH + 0.65;
  shutterHousing.castShadow = true;
  shutterGroup.add(shutterHousing);

  const shutterThresh = new THREE.Mesh(
    new THREE.BoxGeometry(SHUTTER_DOOR_ANCHOR.width + 0.2, 0.05, 0.95),
    hazardMat
  );
  shutterThresh.position.y = 0.025;
  shutterGroup.add(shutterThresh);

  for (const s of [-1, 1]) {
    const guide = new THREE.Mesh(new THREE.BoxGeometry(0.45, shutterH + 1.2, 0.72), conduitFrameMat);
    guide.position.set(s * (SHUTTER_DOOR_ANCHOR.width * 0.5 + 0.2), (shutterH + 1.2) * 0.5, 0);
    guide.castShadow = true;
    shutterGroup.add(guide);
  }

  // Sliding hazard-striped emergency shutter gate plate
  const shutterPlate = new THREE.Group();
  shutterPlate.position.y = shutterH + 0.1;
  const shutterSlab = new THREE.Mesh(
    new THREE.BoxGeometry(SHUTTER_DOOR_ANCHOR.width + 0.04, shutterH, 0.48),
    conduitFrameMat
  );
  shutterSlab.position.y = shutterH * 0.5;
  shutterSlab.castShadow = true;
  shutterSlab.receiveShadow = true;
  shutterPlate.add(shutterSlab);

  for (const bandY of [1.0, 2.7, 4.4]) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(SHUTTER_DOOR_ANCHOR.width - 0.1, 0.58, 0.54),
      hazardMat
    );
    stripe.position.y = bandY;
    shutterPlate.add(stripe);
  }
  const shutterLedMat = new THREE.MeshBasicMaterial({ color: 0xff5a24 });
  const shutterLed = new THREE.Mesh(
    new THREE.BoxGeometry(SHUTTER_DOOR_ANCHOR.width * 0.86, 0.18, 0.56),
    shutterLedMat
  );
  shutterLed.position.y = 0.28;
  shutterPlate.add(shutterLed);
  batchStaticMeshes(shutterPlate);
  shutterGroup.add(shutterPlate);

  // Rotating warning strobe beacon atop the emergency shutter housing
  const shutterBeaconPivot = new THREE.Group();
  shutterBeaconPivot.position.set(0, shutterH + 1.55, 0);
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xff9d2e });
  const strobeDome = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.46, 12), strobeMat);
  shutterBeaconPivot.add(strobeDome);
  const strobeArm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.18), strobeMat);
  shutterBeaconPivot.add(strobeArm);
  batchStaticMeshes(shutterBeaconPivot);
  shutterGroup.add(shutterBeaconPivot);
  batchStaticMeshes(shutterGroup, { exclude: [shutterPlate, shutterBeaconPivot] });

  const shutterLight = new THREE.PointLight(0xff5224, 0, 22, 1.3);
  shutterLight.position.set(0, shutterH + 1.85, 0);
  shutterGroup.add(shutterLight);

  function setShutterClosed(closed: boolean): void {
    shutterClosed = closed;
  }

  // ================== FREE-PLACEMENT SURFACE HIGHLIGHTING ==================
  let activeSurfaceMode: 'none' | 'wall' | 'ceiling' | 'floor' = 'none';

  function isInsideSkylight(x: number, z: number, margin = 0.55): boolean {
    for (const sk of skylights) {
      if (sk.inAtrium) continue;
      const dx = x - sk.x;
      const dz = z - sk.z;
      const r = sk.radius + margin;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  function setBuildSurfaceMode(mode: 'none' | 'wall' | 'ceiling' | 'floor'): void {
    activeSurfaceMode = mode;
    if (mode !== 'wall') {
      wallMat.emissive.setHex(0x000000);
      wallMat.emissiveIntensity = 0;
    }
    if (mode !== 'ceiling') {
      ceilingPanelMat.emissive.setHex(0x16202c);
      ceilingPanelMat.emissiveIntensity = 0.42;
      ribMat.emissive.setHex(0x0d141d);
      ribMat.emissiveIntensity = 0.28;
    }
  }

  // ================== VOLUMETRIC SPORE & EMBER PARTICLES (GPU-DRIVEN) ==================
  const sporeCount = 420;
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeSpeed = new Float32Array(sporeCount);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (Math.random() - 0.5) * ARENA_WIDTH;
    sporePos[i * 3 + 1] = -3 + Math.random() * 14;
    sporePos[i * 3 + 2] = (Math.random() - 0.5) * ARENA_DEPTH;
    sporeSpeed[i] = 0.35 + (i % 5) * 0.08;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  sporeGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sporeSpeed, 1));
  const sporeUniforms = { uTime: { value: 0 } };
  const sporeMat = new THREE.PointsMaterial({
    color: 0xa8f5de,
    map: tex.particleSoft,
    size: 0.42,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  sporeMat.customProgramCacheKey = () => 'xenocrypt-gpu-spores-v1';
  sporeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sporeUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aSpeed;
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y = mod(transformed.y + uTime * aSpeed + 3.0, 14.5) - 3.0;`
      );
  };
  const spores = new THREE.Points(sporeGeo, sporeMat);
  spores.frustumCulled = false;
  group.add(spores);

  // Rising pressurized coolant & smelter steam plumes from conduit decks & furnaces
  const steamPlumes: DungeonVisuals['steamPlumes'] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0x7cb8d4,
    map: tex.particleSoft,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const [col, row, baseY] of [
    [10.5, 7, CONDUIT_HEIGHT + 0.15],
    [10.5, 10, CONDUIT_HEIGHT + 0.15],
    [24.5, 7, CONDUIT_HEIGHT + 0.15],
    [24.5, 10, CONDUIT_HEIGHT + 0.15],
    [18, 13, 0.65],
  ]) {
    const [x, z] = gridToWorld(col, row);
    const plume = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), steamMat);
    plume.position.set(x, baseY + 0.55, z);
    group.add(plume);
    steamPlumes.push({ mesh: plume, phase: col * 0.4 + row * 0.2, baseX: x, baseY, baseZ: z });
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

  const healthyColorScratch = new THREE.Color(0x45d8ff);
  const dangerColorScratch = new THREE.Color(0xff3b5c);

  // ================== OVERSIZED DEEP HANGAR DRONE BAYS (5 Bays x 3 Drones = 15 Cleanup Drones) ==================
  interface InternalDroneHatch extends DroneHatchHandle {
    group: THREE.Group;
    leftLeaf: THREE.Mesh;
    rightLeaf: THREE.Mesh;
    bayGlowMat: THREE.MeshBasicMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    stripMat: THREE.MeshBasicMaterial;
    innerHalfSlide: number;
  }
  const droneHatches: InternalDroneHatch[] = [];
  const droneHatchGroups: THREE.Group[] = [];
  const bayDepth = 5.8;

  const bayWallMat = new THREE.MeshStandardMaterial({
    color: 0x0b1118,
    roughness: 0.78,
    metalness: 0.52,
  });
  const bayFloorMat = new THREE.MeshStandardMaterial({
    map: tex.gratedSteel.map,
    normalMap: tex.gratedSteel.normalMap,
    color: 0x26313d,
    roughness: 0.62,
    metalness: 0.74,
  });

  droneHatchDefs.forEach((def, idx) => {
    const centerCol = (def.cols[0] + def.cols[1]) * 0.5;
    const [wx, wz] = gridToWorld(centerCol, def.row);
    const isNorth = def.side === 'north';
    const nz = isNorth ? 1 : -1;
    // Anchor hGroup flush at the EXACT inner face of the perimeter wall (z = 0 is inner wall face, z < 0 goes INSIDE the wall & deep bay!)
    const hz = wz + (isNorth ? -innerWallOffset : innerWallOffset);

    const hGroup = new THREE.Group();
    hGroup.position.set(wx, def.y, hz);
    if (!isNorth) hGroup.rotation.y = Math.PI;
    group.add(hGroup);
    droneHatchGroups.push(hGroup);

    // Armored recessed bulkhead frame around the 6.2m x 4.0m opening
    const frameThick = 0.22;
    const frameDepth = 0.92;
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(hatchW + frameThick * 2, frameThick, frameDepth), darkIronMat);
    frameTop.position.set(0, hatchH * 0.5 + frameThick * 0.5, -frameDepth * 0.5 + 0.08);
    hGroup.add(frameTop);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(hatchW + frameThick * 2, frameThick, frameDepth + 0.08), hazardMat);
    frameBot.position.set(0, -hatchH * 0.5 - frameThick * 0.5, -frameDepth * 0.5 + 0.12);
    hGroup.add(frameBot);
    for (const sx of [-1, 1]) {
      const sideBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, hatchH, frameDepth), darkIronMat);
      sideBar.position.set(sx * (hatchW * 0.5 + frameThick * 0.5), 0, -frameDepth * 0.5 + 0.08);
      hGroup.add(sideBar);
    }

    // TRUE DEEP 3D RECESSED HANGAR BAY extending behind the wall opening (z = -0.82 to -6.62)
    const bayStartZ = -0.82;
    const bayCenterZ = bayStartZ - bayDepth * 0.5;
    const bayBackZ = bayStartZ - bayDepth;

    // Interior floor deck, ceiling, left/right side walls, and deep dark back wall
    const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(hatchW + 0.4, 0.22, bayDepth + 1.0), bayFloorMat);
    bayFloor.position.set(0, -hatchH * 0.5 - 0.1, bayCenterZ + 0.45);
    hGroup.add(bayFloor);

    const bayCeil = new THREE.Mesh(new THREE.BoxGeometry(hatchW + 0.4, 0.22, bayDepth + 1.0), bayWallMat);
    bayCeil.position.set(0, hatchH * 0.5 + 0.1, bayCenterZ + 0.45);
    hGroup.add(bayCeil);

    for (const sx of [-1, 1]) {
      const bWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, hatchH + 0.4, bayDepth + 0.4), bayWallMat);
      bWall.position.set(sx * (hatchW * 0.5 + 0.1), 0, bayCenterZ);
      hGroup.add(bWall);
    }

    const bayBackWall = new THREE.Mesh(new THREE.BoxGeometry(hatchW + 0.6, hatchH + 0.6, 0.25), bayWallMat);
    bayBackWall.position.set(0, 0, bayBackZ);
    hGroup.add(bayBackWall);

    // Subtle interior glowing amber back grate + overhead & floor runway guide strips for deep 3D perspective
    const bayGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff9a28,
      transparent: true,
      opacity: 0.18,
    });
    const backGlow = new THREE.Mesh(new THREE.PlaneGeometry(hatchW * 0.68, hatchH * 0.34), bayGlowMat);
    backGlow.position.set(0, 0.2, bayBackZ + 0.15);
    hGroup.add(backGlow);

    const stripMat = new THREE.MeshBasicMaterial({
      color: 0x38d8ff,
      transparent: true,
      opacity: 0.45,
    });
    for (const sx of [-hatchW * 0.36, hatchW * 0.36]) {
      const floorRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, bayDepth * 0.85), stripMat);
      floorRail.position.set(sx, -hatchH * 0.5 + 0.04, bayCenterZ + 0.3);
      hGroup.add(floorRail);

      const ceilBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, bayDepth * 0.72), stripMat);
      ceilBar.position.set(sx, hatchH * 0.5 - 0.04, bayCenterZ + 0.2);
      hGroup.add(ceilBar);
    }
    // Interior steel structural ribs along the tunnel walls
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const rz = bayStartZ - 1.2 - rIdx * 1.85;
      for (const sx of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, hatchH, 0.28), darkIronMat);
        rib.position.set(sx * (hatchW * 0.5 - 0.05), 0, rz);
        hGroup.add(rib);
      }
      const topRib = new THREE.Mesh(new THREE.BoxGeometry(hatchW, 0.22, 0.28), darkIronMat);
      topRib.position.set(0, hatchH * 0.5 - 0.08, rz);
      hGroup.add(topRib);
    }

    // Twin heavy armored sliding leaves recessed INSIDE the wall thickness (z = -0.36)
    // When sliding open, they retract cleanly behind the neighboring solid wall faces!
    const leafW = hatchW * 0.5 + 0.04;
    const leafGeo = new THREE.BoxGeometry(leafW, hatchH + 0.04, 0.14);
    const leafMat = new THREE.MeshStandardMaterial({
      map: tex.wallStone.map,
      normalMap: tex.wallStone.normalMap,
      roughnessMap: tex.wallStone.roughnessMap,
      color: 0x7e8a98,
      roughness: 0.68,
      metalness: 0.38,
    });
    const leftLeaf = new THREE.Mesh(leafGeo, leafMat);
    leftLeaf.position.set(-hatchW * 0.25, 0, -0.34);
    hGroup.add(leftLeaf);

    const rightLeaf = new THREE.Mesh(leafGeo, leafMat);
    rightLeaf.position.set(hatchW * 0.25, 0, -0.34);
    hGroup.add(rightLeaf);

    // Subtle warning chevrons painted at the top/bottom corners of the recessed frame
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x1b303a });
    for (const sx of [-1, 1]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), beaconMat);
      led.position.set(sx * (hatchW * 0.5 - 0.42), hatchH * 0.5 + frameThick * 0.5, 0.08);
      hGroup.add(led);
    }

    // Batch static bay frame, tunnel walls, ribs, guide strips & beacons while keeping sliding doors independent
    batchStaticMeshes(hGroup, { exclude: [leftLeaf, rightLeaf] });

    const pos = new THREE.Vector3(wx, def.y, hz);
    const norm = new THREE.Vector3(0, 0, nz);
    const exitPoint = pos.clone().addScaledVector(norm, 3.8);

    droneHatches.push({
      id: idx,
      position: pos,
      normal: norm,
      exitPoint,
      openTarget: false,
      openProgress: 0,
      group: hGroup,
      leftLeaf,
      rightLeaf,
      bayGlowMat,
      beaconMat,
      stripMat,
      innerHalfSlide: hatchW * 0.5 + 0.08,
    });
  });

  // Batch all static architectural geometry in `group` and `raftersGroup` separately
  // (~3,000 individual tile/wall/conduit/catwalk/cove meshes -> ~35 single-draw-call meshes).
  batchStaticMeshes(group, {
    exclude: [
      raftersGroup,
      cryoPortalGroup,
      coreGroup,
      shutterGroup,
      buildGhost,
      ...droneHatchGroups,
      ...cryoBulkheadGroups,
      ...portalMeshes,
      ...conduitSurfaces,
      ...steamPlumes.map((sp) => sp.mesh),
    ],
    surfaceLists: { wall: wallSurfaces },
  });
  batchStaticMeshes(raftersGroup, {
    exclude: [...chandelierRings, ...skylightDynamicObjects],
    surfaceLists: { ceiling: ceilingSurfaces },
  });

  function update(t: number, dt: number, shieldRatio: number, coreHpRatio: number): void {
    portalShaderMat.uniforms.uTime.value = t;
    cryoPortalShaderMat.uniforms.uTime.value = t;
    spaceDomeMat.uniforms.uTime.value = t;
    for (let i = 0; i < skylightShaftMats.length; i++) {
      skylightShaftMats[i].uniforms.uTime.value = t;
    }

    // Smoothly animate Cryo Wing blast bulkheads & breach portal activation
    const targetOpen = cryoUnlocked ? 1 : 0;
    if (Math.abs(cryoDoorOpen - targetOpen) > 0.001) {
      const step = Math.min(1, dt * 1.45);
      cryoDoorOpen += targetOpen > cryoDoorOpen ? Math.min(targetOpen - cryoDoorOpen, step) : Math.max(targetOpen - cryoDoorOpen, -step);
      applyCryoBulkheadPose(cryoDoorOpen);
    }

    // Animate Emergency Blast Shutter slamming down fast / winching open smoothly
    const targetShutter = shutterClosed ? 1 : 0;
    if (Math.abs(shutterProgress - targetShutter) > 0.001) {
      const speed = shutterClosed ? 4.2 : 1.65;
      const step = dt * speed;
      shutterProgress +=
        targetShutter > shutterProgress
          ? Math.min(targetShutter - shutterProgress, step)
          : Math.max(targetShutter - shutterProgress, -step);
    }
    const shEase = shutterClosed
      ? Math.min(1, shutterProgress * shutterProgress)
      : shutterProgress * (2 - shutterProgress);
    shutterPlate.position.y = (1 - shEase) * (shutterH + 0.1);
    shutterPlate.visible = shutterProgress > 0.01;
    const alertActive = shutterClosed || shutterProgress > 0.05;
    shutterBeaconPivot.rotation.y = t * (alertActive ? 9.5 : 1.2);
    const strobePulse = alertActive ? 0.55 + 0.45 * Math.sin(t * 14.0) : 0.28;
    strobeMat.color.setHex(alertActive ? 0xff3b30 : 0xff9d2e);
    shutterLedMat.color.setHex(alertActive ? 0xff3b30 : 0x48e0ff);
    shutterLight.color.setHex(alertActive ? 0xff3b30 : 0xff9d2e);
    shutterLight.intensity = alertActive ? 28 * strobePulse : 4;

    // Gentle breathing sway on Atrium golden chandeliers
    chandelierRings.forEach((ch, i) => {
      ch.rotation.y = t * (0.08 + i * 0.02) * (i % 2 === 0 ? 1 : -1);
    });
    chandelierLights.forEach((l, i) => {
      l.intensity = 90 + Math.sin(t * 1.9 + i * 1.7) * 8;
    });

    coreRings[0].rotation.y = t * 1.15;
    coreRings[0].position.y = 3.4 + Math.sin(t * 2.2) * 0.24;
    coreRings[1].rotation.x = t * 0.7;
    coreRings[1].rotation.y = t * 0.9;
    coreRings[2].rotation.z = -t * 0.85;
    coreRings[3].rotation.y = -t * 0.65;

    coreLight.color.lerpColors(dangerColorScratch, healthyColorScratch, coreHpRatio);
    coreCrystalMat.emissive.lerpColors(dangerColorScratch, healthyColorScratch, coreHpRatio);

    const sm = coreShieldMesh.material as THREE.MeshBasicMaterial;
    sm.opacity = shieldRatio > 0.01 ? 0.14 + 0.1 * Math.sin(t * 3.0) : 0;
    coreShieldMesh.rotation.y = t * 0.25;

    sconceLights.forEach((l, i) => {
      l.intensity = 24 + Math.sin(t * 6.5 + i * 2.1) * 3.0;
    });

    sporeUniforms.uTime.value = t;

    conduitLights.forEach((l, i) => {
      l.intensity = 17 + Math.sin(t * 3.2 + i * 1.4) * 3.2;
    });

    for (const sp of steamPlumes) {
      const u = (t * 0.2 + sp.phase) % 1;
      sp.mesh.position.y = sp.baseY + u * 5.2;
      sp.mesh.scale.setScalar(0.6 + u * 0.95);
    }

    // Smoothly slide hidden wall drone bay hatches open/shut
    for (const h of droneHatches) {
      const target = h.openTarget ? 1 : 0;
      if (Math.abs(h.openProgress - target) > 0.002) {
        const rate = h.openTarget ? 3.2 : 1.75;
        const delta = target > h.openProgress ? dt * rate : -dt * rate;
        h.openProgress = THREE.MathUtils.clamp(h.openProgress + delta, 0, 1);
      }
      const ease = h.openProgress * h.openProgress * (3 - 2 * h.openProgress);
      const baseHalf = hatchW * 0.25;
      h.leftLeaf.position.x = -baseHalf - ease * h.innerHalfSlide;
      h.rightLeaf.position.x = baseHalf + ease * h.innerHalfSlide;
      h.leftLeaf.visible = ease < 0.99;
      h.rightLeaf.visible = ease < 0.99;
      h.bayGlowMat.opacity = ease * (0.48 + 0.12 * Math.sin(t * 7.5 + h.id));
      h.stripMat.opacity = ease * (0.65 + 0.2 * Math.sin(t * 4.5 + h.id * 1.4));
      if (h.openTarget || h.openProgress > 0.05) {
        const pulse = Math.sin(t * 9.0 + h.id * 1.3) > 0;
        h.beaconMat.color.setHex(pulse ? 0xffb830 : 0xff6218);
      } else {
        h.beaconMat.color.setHex(0x1b303a);
      }
    }

    if (activeSurfaceMode === 'wall') {
      const pulse = 0.16 + 0.08 * Math.sin(t * 4.5);
      wallMat.emissive.setHex(0xff8f28);
      wallMat.emissiveIntensity = pulse;
    } else if (activeSurfaceMode === 'ceiling') {
      const pulse = 0.56 + 0.18 * Math.sin(t * 4.5);
      ceilingPanelMat.emissive.setHex(0x1f6c8a);
      ceilingPanelMat.emissiveIntensity = pulse;
      ribMat.emissive.setHex(0x1a5a75);
      ribMat.emissiveIntensity = pulse * 0.85;
    }
  }

  return {
    group,
    raftersGroup,
    wallSurfaces,
    conduitSurfaces,
    propColliders,
    ceilingSurfaces,
    droneHatches,
    ceilingY: CEILING_Y,
    atriumCeilingY: ATRIUM_Y,
    skylights: skylights.map((s) => ({ x: s.x, z: s.z, radius: s.radius })),
    portals,
    portalMeshes,
    cryoPortalMeshes,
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
    isInsideSkylight,
    setBuildSurfaceMode,
    setCryoWingUnlocked,
    setShutterClosed,
    update,
  };
}
