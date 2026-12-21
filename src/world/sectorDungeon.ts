import * as THREE from 'three';
import { createSoftBeamMaterial, createSoftLightPoolTexture } from '../graphics/softLight';
import type { TextureLibrary } from '../graphics/textures';
import { CONDUIT_HEIGHT } from '../game/data';
import {
  type SectorDef,
  type WindowWallSpan,
  sectorGridToWorld,
} from '../game/sectors';
import type {
  DroneHatchHandle,
  DungeonVisuals,
  StaticPropCollider,
} from './dungeon';
import {
  type SpaceExteriorSystem,
  createSpaceExterior,
} from './spaceExterior';

export interface SectorBoostPadRuntime {
  id: string;
  x: number;
  z: number;
  radius: number;
  dirX: number;
  dirZ: number;
  speed: number;
  color: string;
}

export interface SectorDungeonVisuals extends DungeonVisuals {
  sector: SectorDef;
  spaceExterior: SpaceExteriorSystem;
  boostPads: SectorBoostPadRuntime[];
  dispose: () => void;
}

interface InternalDroneHatch extends DroneHatchHandle {
  leftLeaf: THREE.Mesh;
  rightLeaf: THREE.Mesh;
  bayGlowMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshBasicMaterial;
  stripMat: THREE.MeshBasicMaterial;
  innerHalfSlide: number;
}

function makeInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrices: THREE.Matrix4[],
  colors?: THREE.Color[],
  castShadow = false,
  receiveShadow = true
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
  for (let i = 0; i < matrices.length; i++) {
    mesh.setMatrixAt(i, matrices[i]);
    if (colors && colors[i]) mesh.setColorAt(i, colors[i]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.computeBoundingSphere();
  return mesh;
}

function composeMat(
  px: number,
  py: number,
  pz: number,
  sx = 1,
  sy = 1,
  sz = 1,
  ry = 0,
  rx = 0,
  rz = 0
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

function clusterSpawnTiles(tiles: Array<[number, number]>, maxDist = 4.5): Array<{ col: number; row: number }> {
  const clusters: Array<{ sumC: number; sumR: number; n: number }> = [];
  for (const [c, r] of tiles) {
    let found = clusters.find((cl) => Math.hypot(cl.sumC / cl.n - c, cl.sumR / cl.n - r) <= maxDist);
    if (found) {
      found.sumC += c;
      found.sumR += r;
      found.n++;
    } else {
      clusters.push({ sumC: c, sumR: r, n: 1 });
    }
  }
  return clusters.map((cl) => ({ col: cl.sumC / cl.n, row: cl.sumR / cl.n }));
}

export function buildSectorDungeon(tex: TextureLibrary, sector: SectorDef): SectorDungeonVisuals {
  const group = new THREE.Group();
  group.name = `SectorDungeon_${sector.id}`;
  const raftersGroup = new THREE.Group();
  raftersGroup.name = `SectorRafters_${sector.id}`;
  group.add(raftersGroup);

  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];
  const disposablesTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };

  const T = sector.tileSize;
  const COLS = sector.cols;
  const ROWS = sector.rows;
  const ARENA_W = COLS * T;
  const ARENA_D = ROWS * T;
  const CEIL_Y = sector.ceilingHeight; // e.g. 50.0m in Grand Starlight Atrium!
  const IS_ATRIUM = sector.id === 'atrium';
  const IS_TALL = CEIL_Y >= 24;
  // Practical weapon-gantry height for ceiling traps inside soaring cathedral rooms
  const GANTRY_CEIL_Y = IS_ATRIUM ? 14.5 : IS_TALL ? 12.6 : Math.min(11.2, CEIL_Y - 0.8);

  const wallSurfaces: THREE.Object3D[] = [];
  const conduitSurfaces: THREE.Object3D[] = [];
  const propColliders: StaticPropCollider[] = [];
  const ceilingSurfaces: THREE.Object3D[] = [];
  const portals: Array<{ x: number; y: number; z: number; radius: number }> = [];
  const portalMeshes: THREE.Mesh[] = [];
  const sconceLights: THREE.PointLight[] = [];

  // ================== BREATHING DEEP-SPACE EXTERIOR BACKDROP ==================
  const spaceExterior = createSpaceExterior(tex, sector);
  group.add(spaceExterior.group);

  // ================== SECTOR-PALETTE PBR MATERIALS ==================
  const pal = sector.palette;
  const accentColor = new THREE.Color(sector.accentColor);
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a212d,
      roughness: 0.38,
      metalness: 0.86,
    })
  );
  const steelFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sciFiRibMetal.map,
      normalMap: tex.sciFiRibMetal.normalMap,
      roughnessMap: tex.sciFiRibMetal.roughnessMap,
      color: IS_ATRIUM ? 0x5c6e82 : 0x566474,
      roughness: 0.42,
      metalness: 0.82,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdcb466,
      roughness: 0.24,
      metalness: 0.9,
    })
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.hazardTrim,
      roughness: 0.54,
      metalness: 0.34,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.wallStone.map,
      normalMap: tex.wallStone.normalMap,
      roughnessMap: tex.wallStone.roughnessMap,
      color: pal.wallTint,
      roughness: 0.72,
      metalness: 0.24,
    })
  );
  const ceilingPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sciFiCeilingPanel.map,
      normalMap: tex.sciFiCeilingPanel.normalMap,
      roughnessMap: tex.sciFiCeilingPanel.roughnessMap,
      color: pal.ceilingTint,
      emissive: new THREE.Color(0x162230),
      emissiveIntensity: IS_ATRIUM ? 0.55 : 0.42,
      roughness: 0.46,
      metalness: 0.72,
    })
  );
  const ribMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sciFiRibMetal.map,
      normalMap: tex.sciFiRibMetal.normalMap,
      roughnessMap: tex.sciFiRibMetal.roughnessMap,
      color: pal.ceilingTint,
      emissive: new THREE.Color(0x0c1420),
      emissiveIntensity: 0.3,
      roughness: 0.38,
      metalness: 0.84,
    })
  );
  const zoneMats: Record<string, THREE.MeshStandardMaterial> = {
    hive: trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.dungeonStone.map,
        normalMap: tex.dungeonStone.normalMap,
        roughnessMap: tex.dungeonStone.roughnessMap,
        color: sector.id === 'hydroponics' ? pal.floorPrimary : 0x7c967e,
        roughness: 0.84,
        metalness: 0.1,
      })
    ),
    cryo: trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.dungeonStone.map,
        normalMap: tex.dungeonStone.normalMap,
        roughnessMap: tex.dungeonStone.roughnessMap,
        color: 0x9bd6ff,
        roughness: 0.38,
        metalness: 0.32,
      })
    ),
    smelter: trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.dungeonStone.map,
        normalMap: tex.dungeonStone.normalMap,
        roughnessMap: tex.dungeonStone.roughnessMap,
        color: 0xb88464,
        roughness: 0.74,
        metalness: 0.24,
      })
    ),
    plaza: trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.gratedSteel.map,
        normalMap: tex.gratedSteel.normalMap,
        roughnessMap: tex.gratedSteel.roughnessMap,
        color: pal.floorPrimary,
        roughness: 0.5,
        metalness: 0.65,
      })
    ),
    sanctum: trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.dungeonStone.map,
        normalMap: tex.dungeonStone.normalMap,
        roughnessMap: tex.dungeonStone.roughnessMap,
        color: IS_ATRIUM ? 0xd4e2ea : pal.floorSecondary,
        roughness: IS_ATRIUM ? 0.36 : 0.48,
        metalness: IS_ATRIUM ? 0.32 : 0.28,
      })
    ),
    bridge: trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.gratedSteel.map,
        normalMap: tex.gratedSteel.normalMap,
        roughnessMap: tex.gratedSteel.roughnessMap,
        color: pal.bridgeTint,
        roughness: 0.44,
        metalness: 0.76,
      })
    ),
  };

  const conduitGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: pal.conduitAccent })
  );
  const windowGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: IS_ATRIUM ? 0x9cd8ff : 0x8cc8ee,
      transparent: true,
      opacity: 0.14,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
  );
  const trimPlaneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
    })
  );
  const accentStripMat = trackMat(
    new THREE.MeshBasicMaterial({ color: accentColor })
  );

  // ================== WINDOW SPAN LOOKUP ==================
  const windowWallMap = new Map<string, WindowWallSpan>();
  const isWindowEdge = (c: number, r: number, dc: number, dr: number): WindowWallSpan | null => {
    const side =
      dc === 0 && dr === -1
        ? 'north'
        : dc === 0 && dr === 1
        ? 'south'
        : dc === -1 && dr === 0
        ? 'west'
        : 'east';
    const key = `${side}:${c}:${r}`;
    return windowWallMap.get(key) ?? null;
  };
  if (sector.hasSpaceWindows) {
    for (const span of sector.windowWalls) {
      for (let i = span.start; i <= span.end; i++) {
        const c = span.side === 'west' || span.side === 'east' ? span.edgeIndex : i;
        const r = span.side === 'north' || span.side === 'south' ? span.edgeIndex : i;
        windowWallMap.set(`${span.side}:${c}:${r}`, span);
      }
    }
  }

  // ================== COLLECT INSTANCED MATRICES ==================
  const floorBuckets: Record<string, THREE.Matrix4[]> = {
    hive: [],
    cryo: [],
    smelter: [],
    plaza: [],
    sanctum: [],
    bridge: [],
  };
  const trimMats: THREE.Matrix4[] = [];
  const trimCols: THREE.Color[] = [];
  const trimColHive = new THREE.Color(0x4b9464);
  const trimColCryo = new THREE.Color(0x4eb8ec);
  const trimColSmelt = new THREE.Color(0xd96e2c);
  const trimColSanctum = new THREE.Color(IS_ATRIUM ? 0xe6c878 : 0x5ab2c8);
  const trimColDefault = new THREE.Color(0x4c7c94);

  const conduitPlinthMats: THREE.Matrix4[] = [];
  const conduitCoreMats: THREE.Matrix4[] = [];
  const conduitTopMats: THREE.Matrix4[] = [];
  const conduitPipeMats: THREE.Matrix4[] = [];
  const conduitStudMats: THREE.Matrix4[] = [];
  const conduitColMats: THREE.Matrix4[] = [];

  // Axis-aligned wall buckets so Raycaster face.normal is ALWAYS exact in world space!
  const wallNSMats: THREE.Matrix4[] = []; // spans along X, normal +/-Z
  const wallEWMats: THREE.Matrix4[] = []; // spans along Z, normal +/-X
  const curbNSMats: THREE.Matrix4[] = [];
  const curbEWMats: THREE.Matrix4[] = [];
  const solidWallRecords: Array<{ c: number; r: number; wx: number; wz: number; side: 'north' | 'south' | 'east' | 'west' }> = [];

  const isSolid = (c: number, r: number) =>
    c >= 0 && c < COLS && r >= 0 && r < ROWS && sector.grid[r][c] !== 'void';

  const wallNeighbors: Array<[number, number, number, number, 'north' | 'south' | 'east' | 'west']> = [
    [0, -1, 0, -T * 0.54, 'north'],
    [0, 1, 0, T * 0.54, 'south'],
    [-1, 0, -T * 0.54, 0, 'west'],
    [1, 0, T * 0.54, 0, 'east'],
  ];

  // Solid deep foundation slab (slightly inset so chasm trenches plunge down to space/girders)
  const subDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(ARENA_W + 16, 0.9, ARENA_D + 16)),
    darkIronMat
  );
  subDeck.position.y = -3.8;
  subDeck.receiveShadow = true;
  group.add(subDeck);

  // Subtle glowing trench floor accent below void pockets
  const trenchGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: sector.id === 'smelter' ? 0xff4f18 : sector.id === 'cryo' ? 0x1a7ec2 : sector.id === 'xenocrypt' ? 0x481a7a : 0x0b2038,
      transparent: true,
      opacity: sector.id === 'smelter' ? 0.55 : 0.34,
    })
  );
  const trenchPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(ARENA_W, ARENA_D)),
    trenchGlowMat
  );
  trenchPlane.rotation.x = -Math.PI * 0.5;
  trenchPlane.position.y = -3.28;
  group.add(trenchPlane);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const z = sector.grid[r][c];
      if (z === 'void') continue;
      const [wx, wz] = sectorGridToWorld(sector, c, r);

      if (z === 'conduit') {
        floorBuckets.plaza.push(composeMat(wx, -0.375, wz));
        conduitPlinthMats.push(composeMat(wx, 0.17, wz));
        conduitCoreMats.push(composeMat(wx, 0.34 + (CONDUIT_HEIGHT - 0.56) * 0.5, wz));
        conduitTopMats.push(composeMat(wx, CONDUIT_HEIGHT - 0.14, wz));
        conduitPipeMats.push(composeMat(wx, 1.02, wz + T * 0.42));
        conduitPipeMats.push(composeMat(wx, 1.02, wz - T * 0.42));
        conduitStudMats.push(composeMat(wx - 0.78, CONDUIT_HEIGHT - 0.01, wz - 0.78));
        conduitStudMats.push(composeMat(wx + 0.78, CONDUIT_HEIGHT - 0.01, wz - 0.78));
        conduitStudMats.push(composeMat(wx - 0.78, CONDUIT_HEIGHT - 0.01, wz + 0.78));
        conduitStudMats.push(composeMat(wx + 0.78, CONDUIT_HEIGHT - 0.01, wz + 0.78));
        conduitColMats.push(composeMat(wx, CONDUIT_HEIGHT * 0.5, wz));
      } else if (z === 'pillar') {
        floorBuckets.plaza.push(composeMat(wx, -0.375, wz));
      } else if (z === 'bridge') {
        floorBuckets.bridge.push(composeMat(wx, -0.24, wz));
      } else {
        (floorBuckets[z] ?? floorBuckets.plaza).push(composeMat(wx, -0.375, wz));
        if ((c + r) % 2 === 0) {
          trimMats.push(composeMat(wx, 0.012, wz, 1, 1, 1, 0, -Math.PI * 0.5));
          trimCols.push(
            z === 'hive'
              ? trimColHive
              : z === 'cryo'
              ? trimColCryo
              : z === 'smelter'
              ? trimColSmelt
              : z === 'sanctum'
              ? trimColSanctum
              : trimColDefault
          );
        }
      }

      // Perimeter bulkhead walls (skip any segment spanned by panoramic space windows!)
      for (const [dc, dr, ox, oz, side] of wallNeighbors) {
        if (!isSolid(c + dc, r + dr)) {
          if (isWindowEdge(c, r, dc, dr)) continue;
          const isEW = side === 'west' || side === 'east';
          const wm = composeMat(wx + ox, CEIL_Y * 0.5 - 0.15, wz + oz);
          const cm = composeMat(wx + ox, 0.18, wz + oz);
          if (isEW) {
            wallEWMats.push(wm);
            curbEWMats.push(cm);
          } else {
            wallNSMats.push(wm);
            curbNSMats.push(cm);
          }
          // Record candidate interior wall segments for recessed drone bay hatches
          if (r >= 6 && r <= ROWS - 7 && c >= 6 && c <= COLS - 7) {
            solidWallRecords.push({ c, r, wx: wx + ox, wz: wz + oz, side });
          }
        }
      }
    }
  }

  // Emit ultra-fast InstancedMeshes for all floors, trims, conduits & walls (~20 draw calls!)
  const tileGeo = trackGeo(new THREE.BoxGeometry(T, 0.75, T));
  const bridgeGeo = trackGeo(new THREE.BoxGeometry(T, 0.48, T));
  for (const [zone, mats] of Object.entries(floorBuckets)) {
    if (mats.length === 0) continue;
    const mesh = makeInstanced(
      zone === 'bridge' ? bridgeGeo : tileGeo,
      zoneMats[zone],
      mats,
      undefined,
      false,
      true
    );
    group.add(mesh);
  }
  if (trimMats.length > 0) {
    const trimGeo = trackGeo(new THREE.PlaneGeometry(T * 0.94, T * 0.94));
    group.add(makeInstanced(trimGeo, trimPlaneMat, trimMats, trimCols, false, false));
  }
  if (conduitPlinthMats.length > 0) {
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(T, 0.34, T * 0.98)), hazardMat, conduitPlinthMats));
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(T, CONDUIT_HEIGHT - 0.56, T * 0.76)), steelFrameMat, conduitCoreMats));
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(T, 0.28, T * 0.98)), steelFrameMat, conduitTopMats));
    const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, T, 8));
    pipeGeo.rotateZ(Math.PI * 0.5);
    group.add(makeInstanced(pipeGeo, conduitGlowMat, conduitPipeMats));
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.24)), conduitGlowMat, conduitStudMats));

    const colMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const colInst = makeInstanced(trackGeo(new THREE.BoxGeometry(T, CONDUIT_HEIGHT, T)), colMat, conduitColMats);
    group.add(colInst);
    conduitSurfaces.push(colInst);
  }
  if (wallNSMats.length > 0) {
    const wNS = makeInstanced(
      trackGeo(new THREE.BoxGeometry(T, CEIL_Y + 0.3, 0.85)),
      wallMat,
      wallNSMats,
      undefined,
      false,
      true
    );
    group.add(wNS);
    wallSurfaces.push(wNS);
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(T, 0.36, 0.96)), IS_ATRIUM ? brassMat : hazardMat, curbNSMats));
  }
  if (wallEWMats.length > 0) {
    const wEW = makeInstanced(
      trackGeo(new THREE.BoxGeometry(0.85, CEIL_Y + 0.3, T)),
      wallMat,
      wallEWMats,
      undefined,
      false,
      true
    );
    group.add(wEW);
    wallSurfaces.push(wEW);
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(0.96, 0.36, T)), IS_ATRIUM ? brassMat : hazardMat, curbEWMats));
  }

  // ================== MASSIVE PANORAMIC SPACE WINDOWS (NO SOLID BACKING!) ==================
  if (sector.hasSpaceWindows && sector.windowWalls.length > 0) {
    const winMullionMats: THREE.Matrix4[] = [];
    const winGlassMats: THREE.Matrix4[] = [];
    const winSillMats: THREE.Matrix4[] = [];
    const winHeaderMats: THREE.Matrix4[] = [];
    const winGlowMats: THREE.Matrix4[] = [];
    const winBraceMats: THREE.Matrix4[] = [];

    for (const span of sector.windowWalls) {
      const len = (span.end - span.start + 1) * T;
      const mid = (span.start + span.end) * 0.5;
      const isEW = span.side === 'west' || span.side === 'east';
      const ry = isEW ? Math.PI * 0.5 : 0;
      const openH = Math.max(2, span.windowTopY - span.windowBottomY);
      const openMidY = (span.windowTopY + span.windowBottomY) * 0.5;

      let cx = 0;
      let cz = 0;
      if (span.side === 'north') [cx, cz] = sectorGridToWorld(sector, mid, span.edgeIndex), (cz -= T * 0.54);
      else if (span.side === 'south') [cx, cz] = sectorGridToWorld(sector, mid, span.edgeIndex), (cz += T * 0.54);
      else if (span.side === 'west') [cx, cz] = sectorGridToWorld(sector, span.edgeIndex, mid), (cx -= T * 0.54);
      else [cx, cz] = sectorGridToWorld(sector, span.edgeIndex, mid), (cx += T * 0.54);

      // Low protective bulkhead sill curb below glass
      if (span.windowBottomY > 0.1) {
        winSillMats.push(composeMat(cx, span.windowBottomY * 0.5 - 0.1, cz, len, span.windowBottomY + 0.2, 0.95, ry));
      }
      // Upper armored spandrel beam above glass up to ceiling
      const headerH = Math.max(0.8, CEIL_Y - span.windowTopY + 0.4);
      winHeaderMats.push(composeMat(cx, span.windowTopY + headerH * 0.5, cz, len, headerH, 0.98, ry));

      // Giant single-sheet ultra-clear armored glass pane (zero fog blocking the cosmos!)
      winGlassMats.push(composeMat(cx, openMidY, cz, len, openH, 1, ry));

      // Glowing horizon sill & top cornice strips framing the stars
      winGlowMats.push(composeMat(cx, span.windowBottomY + 0.12, cz, len, 0.2, 0.28, ry));
      winGlowMats.push(composeMat(cx, span.windowTopY - 0.12, cz, len, 0.2, 0.28, ry));

      // Towering vertical steel mullions every 2 tiles + horizontal transoms
      const mulStep = IS_ATRIUM ? 3 : 2;
      const count = Math.ceil((span.end - span.start + 1) / mulStep) + 1;
      for (let i = 0; i < count; i++) {
        const frac = i / Math.max(1, count - 1);
        const off = (frac - 0.5) * len;
        const mx = isEW ? cx : cx + off;
        const mz = isEW ? cz + off : cz;
        winMullionMats.push(composeMat(mx, openMidY, mz, IS_ATRIUM ? 0.92 : 0.58, openH + 0.6, IS_ATRIUM ? 1.45 : 0.92, ry));
      }
      const transomTiers = openH >= 24 ? [0.28, 0.58, 0.82] : openH >= 12 ? [0.45, 0.78] : [0.55];
      for (const tf of transomTiers) {
        winMullionMats.push(composeMat(cx, span.windowBottomY + openH * tf, cz, len, 0.42, 0.72, ry));
      }

      // Diagonal cathedral cross-bracing on panoramic hero bays!
      if (span.isPanoramicHero) {
        const bays = Math.max(2, Math.round(len / 26));
        const bayW = len / bays;
        const diagLen = Math.hypot(bayW, openH * 0.55);
        const diagAng = Math.atan2(openH * 0.55, bayW);
        for (let b = 0; b < bays; b++) {
          const off = -len * 0.5 + (b + 0.5) * bayW;
          const bx = isEW ? cx : cx + off;
          const bz = isEW ? cz + off : cz;
          winBraceMats.push(composeMat(bx, openMidY, bz, diagLen, 0.28, 0.42, ry, 0, diagAng));
          winBraceMats.push(composeMat(bx, openMidY, bz, diagLen, 0.28, 0.42, ry, 0, -diagAng));
        }
      }
    }

    const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const unitPlane = trackGeo(new THREE.PlaneGeometry(1, 1));
    if (winSillMats.length > 0) group.add(makeInstanced(unitBox, steelFrameMat, winSillMats));
    if (winHeaderMats.length > 0) group.add(makeInstanced(unitBox, wallMat, winHeaderMats));
    if (winMullionMats.length > 0) group.add(makeInstanced(unitBox, darkIronMat, winMullionMats));
    if (winBraceMats.length > 0) group.add(makeInstanced(unitBox, IS_ATRIUM ? brassMat : steelFrameMat, winBraceMats));
    if (winGlowMats.length > 0) group.add(makeInstanced(unitBox, accentStripMat, winGlowMats));
    if (winGlassMats.length > 0) {
      const glassInst = makeInstanced(unitPlane, windowGlassMat, winGlassMats, undefined, false, false);
      glassInst.renderOrder = 1;
      group.add(glassInst);
    }
  }

  // ================== STRUCTURAL PILLARS (UP TO 50m FLUTED COLONNADE!) ==================
  if (sector.pillars.length > 0) {
    const pPlinthMats: THREE.Matrix4[] = [];
    const pShaftMats: THREE.Matrix4[] = [];
    const pCapMats: THREE.Matrix4[] = [];
    const pStripMats: THREE.Matrix4[] = [];

    for (const [pc, pr] of sector.pillars) {
      const [px, pz] = sectorGridToWorld(sector, pc, pr);
      pPlinthMats.push(composeMat(px, 0.45, pz));
      pShaftMats.push(composeMat(px, CEIL_Y * 0.5, pz));
      pCapMats.push(composeMat(px, CEIL_Y - 0.85, pz));
      pStripMats.push(composeMat(px, CEIL_Y * 0.42, pz - T * 0.37));
      pStripMats.push(composeMat(px, CEIL_Y * 0.42, pz + T * 0.37));
    }

    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(T * 0.94, 0.9, T * 0.94)), IS_ATRIUM ? brassMat : hazardMat, pPlinthMats));
    const pillarShafts = makeInstanced(
      trackGeo(new THREE.BoxGeometry(T * 0.72, CEIL_Y, T * 0.72)),
      wallMat,
      pShaftMats,
      undefined,
      false,
      true
    );
    group.add(pillarShafts);
    wallSurfaces.push(pillarShafts);
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(T * 1.05, 1.35, T * 1.05)), IS_ATRIUM ? brassMat : darkIronMat, pCapMats));
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(0.24, CEIL_Y * 0.72, 0.14)), accentStripMat, pStripMats));
  }

  // ================== CEILING, VAULTED ARCHES & SUSPENDED WEAPON GANTRIES ==================
  const skylights = sector.skylights.map((s) => {
    const [sx, sz] = sectorGridToWorld(sector, s.col, s.row);
    return { x: sx, z: sz, radius: s.radius * T * 0.52 };
  });
  const isInsideSkylight = (x: number, z: number, margin = 0.55): boolean => {
    for (const sk of skylights) {
      const r = sk.radius + margin;
      if ((x - sk.x) * (x - sk.x) + (z - sk.z) * (z - sk.z) < r * r) return true;
    }
    return false;
  };

  // Roof ceiling panels (perforated around monumental skylights so the spiral galaxy shines right down!)
  const ceilTileSpan = IS_ATRIUM ? 8 : 6;
  const ceilMats: THREE.Matrix4[] = [];
  const ribMats: THREE.Matrix4[] = [];
  for (let r = 0; r < ROWS; r += ceilTileSpan) {
    for (let c = 0; c < COLS; c += ceilTileSpan) {
      const [wx, wz] = sectorGridToWorld(sector, c + ceilTileSpan * 0.5 - 0.5, r + ceilTileSpan * 0.5 - 0.5);
      if (isInsideSkylight(wx, wz, -2.0)) continue;
      ceilMats.push(composeMat(wx, CEIL_Y + 0.35, wz));
    }
  }
  if (ceilMats.length > 0) {
    const cGeo = trackGeo(new THREE.BoxGeometry(ceilTileSpan * T, 0.7, ceilTileSpan * T));
    const cInst = makeInstanced(cGeo, ceilingPanelMat, ceilMats, undefined, false, false);
    raftersGroup.add(cInst);
    if (!IS_TALL) ceilingSurfaces.push(cInst);
  }

  // Sweeping structural ceiling ribs every 14 tiles
  const ribStep = IS_ATRIUM ? 11 : 12;
  for (let c = 4; c < COLS; c += ribStep) {
    const [wx] = sectorGridToWorld(sector, c, 0);
    ribMats.push(composeMat(wx, CEIL_Y - 0.65, 0, 1.4, 1.5, ARENA_D));
  }
  for (let r = 6; r < ROWS; r += ribStep) {
    const [, wz] = sectorGridToWorld(sector, 0, r);
    ribMats.push(composeMat(0, CEIL_Y - 0.65, wz, ARENA_W, 1.5, 1.4));
  }
  if (ribMats.length > 0) {
    raftersGroup.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), ribMat, ribMats));
  }

  // Suspended Steel Weapon Gantries inside tall rooms (so ceiling traps mount cleanly above lanes!)
  if (IS_TALL) {
    const gMats: THREE.Matrix4[] = [];
    const gCableMats: THREE.Matrix4[] = [];
    const gStep = IS_ATRIUM ? 14 : 16;
    for (let r = 10; r < ROWS - 8; r += gStep) {
      const [, wz] = sectorGridToWorld(sector, 0, r);
      gMats.push(composeMat(0, GANTRY_CEIL_Y + 0.45, wz, ARENA_W * 0.86, 0.9, 4.2));
      for (const fx of [-0.36, 0, 0.36]) {
        const ch = CEIL_Y - GANTRY_CEIL_Y;
        gCableMats.push(composeMat(ARENA_W * fx, GANTRY_CEIL_Y + ch * 0.5, wz, 0.32, ch, 0.32));
      }
    }
    if (gMats.length > 0) {
      const gInst = makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), steelFrameMat, gMats);
      raftersGroup.add(gInst);
      ceilingSurfaces.push(gInst);
      raftersGroup.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), darkIronMat, gCableMats));
    }
  }

  // Skylight Oculus Rings + Soft Volumetric Starlight Shafts descending to the deck!
  const shaftMats: THREE.ShaderMaterial[] = [];
  const lightPoolTex = createSoftLightPoolTexture();
  disposablesTex.push(lightPoolTex);
  const oculusMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: IS_ATRIUM ? 0xffe49e : pal.lightSecondary,
      fog: false,
    })
  );
  skylights.forEach((sk, i) => {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(sk.radius, IS_ATRIUM && i === 0 ? 1.1 : 0.65, 10, 48)),
      IS_ATRIUM ? brassMat : darkIronMat
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(sk.x, CEIL_Y + 0.1, sk.z);
    raftersGroup.add(ring);

    const glowRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(sk.radius - 0.5, 0.22, 8, 48)),
      oculusMat
    );
    glowRing.rotation.x = Math.PI * 0.5;
    glowRing.position.set(sk.x, CEIL_Y - 0.25, sk.z);
    raftersGroup.add(glowRing);

    const beamColor = IS_ATRIUM && i === 0 ? 0xffdd88 : pal.lightSecondary;
    const sMat = trackMat(
      createSoftBeamMaterial({
        color: beamColor,
        opacity: IS_ATRIUM && i === 0 ? 0.075 : 0.058,
        phase: i * 2.1,
      })
    );
    shaftMats.push(sMat);
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(sk.radius * 0.78, sk.radius * 1.48, CEIL_Y, 32, 1, true)),
      sMat
    );
    shaft.position.set(sk.x, CEIL_Y * 0.5, sk.z);
    raftersGroup.add(shaft);

    // Pool of light where the shaft lands, skipped where it would float over a chasm
    const poolRadius = sk.radius * 1.95;
    const { col, row } = sector.skylights[i];
    const reach = Math.round((poolRadius * 0.6) / T);
    const overChasm = [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]].some(
      ([dc, dr]) => sector.grid[Math.round(row) + dr]?.[Math.round(col) + dc] === 'void'
    );
    if (overChasm) return;
    const pool = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(poolRadius * 2, poolRadius * 2)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: lightPoolTex,
          color: beamColor,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(sk.x, 0.045, sk.z);
    raftersGroup.add(pool);
  });

  // ================== GRAND STARLIGHT ATRIUM 50m CATHEDRAL EXTRAS ==================
  const chandelierPivots: THREE.Object3D[] = [];
  if (IS_ATRIUM) {
    // Soaring parabolic cathedral steel arches curving all the way up to y = 49.5m!
    const archGeo = trackGeo(new THREE.TorusGeometry(ARENA_D * 0.46, 1.15, 10, 48, Math.PI));
    const archCols = [14, 28, 43.5, 59, 73];
    for (const ac of archCols) {
      const [ax] = sectorGridToWorld(sector, ac, 0);
      const arch = new THREE.Mesh(archGeo, brassMat);
      arch.rotation.y = Math.PI * 0.5;
      arch.position.set(ax, 1.0, 0);
      arch.scale.set(1.0, 48.2 / (ARENA_D * 0.46), 1.0);
      raftersGroup.add(arch);
    }

    // Two stacked tiers of illuminated upper catwalk observation galleries at y = 16m and y = 30m!
    const galleryDeckGeo = trackGeo(new THREE.BoxGeometry(1, 0.75, 1));
    const galMats: THREE.Matrix4[] = [];
    const galGlowMats: THREE.Matrix4[] = [];
    for (const gy of [16.0, 30.0]) {
      const gxOff = ARENA_W * 0.46;
      const gzOff = ARENA_D * 0.46;
      galMats.push(composeMat(0, gy, -gzOff, ARENA_W * 0.92, 0.75, 5.2));
      galMats.push(composeMat(0, gy, gzOff, ARENA_W * 0.92, 0.75, 5.2));
      galMats.push(composeMat(-gxOff, gy, 0, 5.2, 0.75, ARENA_D * 0.92));
      galMats.push(composeMat(gxOff, gy, 0, 5.2, 0.75, ARENA_D * 0.92));
      galGlowMats.push(composeMat(0, gy + 0.48, -gzOff + 2.5, ARENA_W * 0.9, 0.2, 0.2));
      galGlowMats.push(composeMat(0, gy + 0.48, gzOff - 2.5, ARENA_W * 0.9, 0.2, 0.2));
      galGlowMats.push(composeMat(-gxOff + 2.5, gy + 0.48, 0, 0.2, 0.2, ARENA_D * 0.9));
      galGlowMats.push(composeMat(gxOff - 2.5, gy + 0.48, 0, 0.2, 0.2, ARENA_D * 0.9));
    }
    raftersGroup.add(makeInstanced(galleryDeckGeo, steelFrameMat, galMats));
    raftersGroup.add(makeInstanced(galleryDeckGeo, oculusMat, galGlowMats));

    // Giant suspended golden-amber Reactor Chandeliers hanging from 50m!
    const chandPositions: Array<[number, number, number, number]> = [
      [0, 34.0, 0, 11.5],
      [-52, 24.5, 0, 6.2],
      [52, 24.5, 0, 6.2],
      [0, 24.5, -42, 6.2],
      [0, 24.5, 42, 6.2],
    ];
    chandPositions.forEach(([lx, ly, lz, rad]) => {
      const ch = new THREE.Group();
      ch.position.set(lx, ly, lz);
      const r1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(rad, 0.42, 10, 42)), brassMat);
      r1.rotation.x = Math.PI * 0.5;
      ch.add(r1);
      const r2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(rad * 0.68, 0.28, 8, 36)), oculusMat);
      r2.rotation.x = Math.PI * 0.5;
      r2.position.y = -1.8;
      ch.add(r2);
      const cableH = CEIL_Y - ly;
      const cable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, cableH, 8)), darkIronMat);
      cable.position.y = cableH * 0.5;
      ch.add(cable);
      raftersGroup.add(ch);
      chandelierPivots.push(ch);
    });
  }

  // ================== THEMED ARCHITECTURAL SIGNATURES (OTHER 7 SECTORS) ==================
  const animatedSignatures: Array<(t: number) => void> = [];
  if (sector.id === 'airlock') {
    const cargoMats: THREE.Matrix4[] = [];
    const cargoCols: THREE.Color[] = [];
    const palette = [new THREE.Color(0xc26e28), new THREE.Color(0x3a6486), new THREE.Color(0x6e7844)];
    const spots: Array<[number, number]> = [[12, 8], [16, 44], [38, 6], [42, 47], [58, 9], [60, 44]];
    spots.forEach(([sc, sr], i) => {
      const [sx, sz] = sectorGridToWorld(sector, sc, sr);
      cargoMats.push(composeMat(sx, 2.2, sz, 7.2, 4.4, 3.8));
      cargoCols.push(palette[i % palette.length]);
    });
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), steelFrameMat, cargoMats, cargoCols));
  } else if (sector.id === 'cryo') {
    const podMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: tex.frostCrystal.map,
        normalMap: tex.frostCrystal.normalMap,
        emissive: 0x22b8ff,
        emissiveIntensity: 0.72,
        roughness: 0.14,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.84,
      })
    );
    const podMats: THREE.Matrix4[] = [];
    for (const [pc, pr] of [[14, 7], [18, 7], [28, 6], [44, 6], [28, 47], [44, 47], [60, 10], [60, 43]]) {
      const [px, pz] = sectorGridToWorld(sector, pc, pr);
      podMats.push(composeMat(px, 3.2, pz));
      propColliders.push({ shape: 'circle', x: px, z: pz, halfW: 1.25, halfD: 1.25, radius: 1.25 });
    }
    group.add(makeInstanced(trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 6.4, 14)), podMat, podMats));
  } else if (sector.id === 'smelter') {
    const lavaMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff5a18 }));
    const slagMats: THREE.Matrix4[] = [];
    const [lx1, lz1] = sectorGridToWorld(sector, 21, 26.5);
    const [lx2, lz2] = sectorGridToWorld(sector, 50.5, 26.5);
    slagMats.push(composeMat(lx1, -2.1, lz1, 16, 0.3, ARENA_D * 0.82));
    slagMats.push(composeMat(lx2, -2.1, lz2, 16, 0.3, ARENA_D * 0.82));
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), lavaMat, slagMats, undefined, false, false));
  } else if (sector.id === 'hydroponics') {
    const canopyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x36c878,
        emissive: 0x18e090,
        emissiveIntensity: 0.65,
        roughness: 0.42,
      })
    );
    const trunkMats: THREE.Matrix4[] = [];
    const canopyMats: THREE.Matrix4[] = [];
    for (const [tc, tr] of [[21, 10], [50, 10], [21, 43], [50, 43], [35, 16], [35, 37]]) {
      const [tx, tz] = sectorGridToWorld(sector, tc, tr);
      trunkMats.push(composeMat(tx, 6.5, tz, 1.3, 13.0, 1.3));
      canopyMats.push(composeMat(tx, 14.5, tz, 7.2, 4.8, 7.2));
      propColliders.push({ shape: 'circle', x: tx, z: tz, halfW: 0.9, halfD: 0.9, radius: 0.9 });
    }
    group.add(makeInstanced(trackGeo(new THREE.CylinderGeometry(0.65, 1.0, 1, 10)), darkIronMat, trunkMats));
    group.add(makeInstanced(trackGeo(new THREE.DodecahedronGeometry(0.55, 1)), canopyMat, canopyMats));
  } else if (sector.id === 'commons') {
    const neonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff70d6 }));
    const viaductMats: THREE.Matrix4[] = [];
    const railGlowMats: THREE.Matrix4[] = [];
    for (const mr of [14, 39]) {
      const [, mz] = sectorGridToWorld(sector, 35, mr);
      viaductMats.push(composeMat(0, -1.6, mz, ARENA_W * 0.72, 1.0, 4.2));
      railGlowMats.push(composeMat(0, -1.05, mz - 1.9, ARENA_W * 0.72, 0.22, 0.22));
      railGlowMats.push(composeMat(0, -1.05, mz + 1.9, ARENA_W * 0.72, 0.22, 0.22));
    }
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), steelFrameMat, viaductMats));
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), neonMat, railGlowMats));
  } else if (sector.id === 'bridge') {
    const holoMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x56e8ff,
        wireframe: true,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const [hx, hz] = sectorGridToWorld(sector, 50, 26.5);
    const starMap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(5.2, 20, 14)), holoMat);
    starMap.position.set(hx, 8.2, hz);
    group.add(starMap);
    animatedSignatures.push((t) => {
      starMap.rotation.y = t * 0.28;
      starMap.rotation.x = Math.sin(t * 0.2) * 0.12;
    });
  } else if (sector.id === 'xenocrypt') {
    // Monumental floating rotating violet Warp Ring monolith above the central dais!
    const [wx, wz] = sectorGridToWorld(sector, 35.5, 26.5);
    const ringMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd05bff,
        emissive: 0x9b28ff,
        emissiveIntensity: 1.65,
        roughness: 0.2,
        metalness: 0.7,
      })
    );
    const outerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(11.5, 0.78, 12, 48)), ringMat);
    outerRing.position.set(wx, 14.5, wz);
    group.add(outerRing);
    const innerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(8.2, 0.42, 10, 40)), brassMat);
    innerRing.position.set(wx, 14.5, wz);
    group.add(innerRing);
    animatedSignatures.push((t) => {
      outerRing.rotation.y = t * 0.35;
      outerRing.rotation.x = Math.sin(t * 0.28) * 0.25;
      innerRing.rotation.y = -t * 0.55;
      innerRing.rotation.z = t * 0.22;
    });
  }

  // ================== ANIMATED MAG-LEV BOOST PADS ==================
  const boostPads: SectorBoostPadRuntime[] = [];
  const boostUniformsList: Array<{ uTime: { value: number } }> = [];
  for (const bp of sector.boostPads) {
    const [bx, bz] = sectorGridToWorld(sector, bp.col, bp.row);
    const yaw = Math.atan2(bp.dirX, bp.dirZ);
    const uniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(bp.color) },
    };
    boostUniformsList.push(uniforms);

    const padMat = trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            float border = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
            float cy = fract(vUv.y * 3.0 - uTime * 2.4);
            float chevron = smoothstep(0.18, 0.32, cy - abs(vUv.x - 0.5) * 0.85) *
                            smoothstep(0.76, 0.58, cy - abs(vUv.x - 0.5) * 0.85);
            float rail = step(0.88, abs(vUv.x * 2.0 - 1.0));
            float a = (chevron * 0.9 + rail * 0.72 + 0.14) * border;
            gl_FragColor = vec4(uColor * (1.2 + chevron * 0.65), a * 0.92);
          }
        `,
      })
    );
    const padPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(T * 1.15, T * 2.4)), padMat);
    padPlane.rotation.x = -Math.PI * 0.5;
    padPlane.rotation.z = yaw;
    padPlane.position.set(bx, 0.045, bz);
    group.add(padPlane);

    boostPads.push({
      id: bp.id,
      x: bx,
      z: bz,
      radius: T * 1.05,
      dirX: bp.dirX,
      dirZ: bp.dirZ,
      speed: bp.speed,
      color: bp.color,
    });
  }

  // ================== SWIRLING BREACH PORTALS ==================
  const portalShaderMats: THREE.ShaderMaterial[] = [];
  const spawnClusters = clusterSpawnTiles(sector.spawnTiles, 4.5);
  spawnClusters.forEach((cl, idx) => {
    const [px, pz] = sectorGridToWorld(sector, cl.col, cl.row);
    const nearNorth = cl.row < ROWS * 0.18;
    const nearSouth = cl.row > ROWS * 0.82;
    const nearEast = cl.col > COLS * 0.82;
    const ry = nearNorth ? 0 : nearSouth ? Math.PI : nearEast ? -Math.PI * 0.5 : Math.PI * 0.5;

    // Color-code Atrium's 4 sweeping flank portals!
    const colA = IS_ATRIUM
      ? nearNorth ? 0x62ebff : nearSouth ? 0xff7224 : nearEast ? 0xc864ff : 0x56ff88
      : pal.lightPrimary;
    const colB = IS_ATRIUM ? 0x2a6bff : pal.lightSecondary;

    const pMat = trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uColA: { value: new THREE.Color(colA) },
          uColB: { value: new THREE.Color(colB) },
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
          uniform vec3 uColA;
          uniform vec3 uColB;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            float r = length(p);
            if (r > 1.0) discard;
            float angle = atan(p.y, p.x);
            float swirl = sin(angle * 5.0 - r * 10.0 + uTime * 3.4) * 0.5 + 0.5;
            float ripple = sin(r * 16.0 - uTime * 4.5) * 0.5 + 0.5;
            vec3 col = mix(uColA, uColB, smoothstep(0.1, 0.9, r));
            col *= (0.72 + 0.58 * swirl * ripple);
            gl_FragColor = vec4(col * 1.45, smoothstep(1.0, 0.62, r) * (0.78 + 0.22 * ripple));
          }
        `,
      })
    );
    portalShaderMats.push(pMat);

    const frame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.4, 0.6, 10, 28)), darkIronMat);
    frame.position.set(px, 4.1, pz);
    frame.rotation.y = ry;
    group.add(frame);

    const pMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.1, 32)), pMat);
    pMesh.position.set(px, 4.1, pz);
    pMesh.rotation.y = ry;
    group.add(pMesh);
    portalMeshes.push(pMesh);
    portals.push({ x: px, y: 4.1, z: pz, radius: 4.2 });

    if (idx < 4) {
      const pLight = new THREE.PointLight(colA, 48, 38, 1.3);
      pLight.position.set(px, 6.2, pz);
      group.add(pLight);
      sconceLights.push(pLight);
    }
  });

  // ================== MONUMENTAL AEGIS CORE DAIS ==================
  let sumCx = 0;
  let sumCz = 0;
  for (const [cc, cr] of sector.coreTiles) {
    const [wx, wz] = sectorGridToWorld(sector, cc, cr);
    sumCx += wx;
    sumCz += wz;
  }
  const coreX = sumCx / Math.max(1, sector.coreTiles.length);
  const coreZ = sumCz / Math.max(1, sector.coreTiles.length);

  const coreGroup = new THREE.Group();
  coreGroup.position.set(coreX, 0, coreZ);
  group.add(coreGroup);

  const daisRad = IS_ATRIUM ? 6.4 : 4.6;
  const dais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(daisRad * 0.85, daisRad, 0.72, 12)), zoneMats.sanctum);
  dais.position.y = 0.36;
  dais.receiveShadow = true;
  coreGroup.add(dais);
  propColliders.push({ shape: 'circle', x: coreX, z: coreZ, halfW: daisRad * 0.92, halfD: daisRad * 0.92, radius: daisRad * 0.92 });

  const coreCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xaef8ff,
      emissive: new THREE.Color(IS_ATRIUM ? 0xffd27a : 0x2ec8ff),
      emissiveIntensity: 1.6,
      roughness: 0.08,
      metalness: 0.15,
    })
  );
  const coreCrystal = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(IS_ATRIUM ? 2.4 : 1.65, 0)),
    coreCrystalMat
  );
  coreCrystal.position.y = IS_ATRIUM ? 4.8 : 3.6;
  coreCrystal.scale.set(0.85, 1.48, 0.85);
  coreGroup.add(coreCrystal);

  const coreRings: THREE.Object3D[] = [coreCrystal];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry((IS_ATRIUM ? 3.4 : 2.3) + i * 0.82, 0.14, 10, 40)),
      brassMat
    );
    r.position.y = coreCrystal.position.y;
    r.rotation.x = i * 0.8;
    r.rotation.y = i * 1.1;
    coreGroup.add(r);
    coreRings.push(r);
  }
  const coreBeamMat = trackMat(
    createSoftBeamMaterial({
      color: IS_ATRIUM ? 0xffdf88 : 0x48dcff,
      opacity: 0.16,
      source: 'bottom',
      sourceFade: 0.25,
      tailFade: 0.3,
      tailLevel: 0.1,
    })
  );
  shaftMats.push(coreBeamMat);
  const coreBeam = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.85, 1.75, CEIL_Y * 0.9, 24, 1, true)),
    coreBeamMat
  );
  coreBeam.position.y = CEIL_Y * 0.45;
  coreGroup.add(coreBeam);

  const coreShieldMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(daisRad * 1.12, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x4de5ff,
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    )
  );
  coreShieldMesh.position.y = 0.25;
  coreGroup.add(coreShieldMesh);

  const coreLight = new THREE.PointLight(IS_ATRIUM ? 0xffd27a : 0x45d8ff, 88, 72, 1.2);
  coreLight.position.set(coreX, 8.5, coreZ);
  group.add(coreLight);

  // Subtle hero room fill lights (kept small for fast 60+ FPS shader lighting!)
  const roomLightSpecs: Array<[number, number, number, number, number]> = [
    [-ARENA_W * 0.24, Math.min(20, CEIL_Y * 0.65), -ARENA_D * 0.2, pal.lightPrimary, 72],
    [ARENA_W * 0.24, Math.min(20, CEIL_Y * 0.65), -ARENA_D * 0.2, pal.lightSecondary, 72],
    [-ARENA_W * 0.24, Math.min(20, CEIL_Y * 0.65), ARENA_D * 0.2, pal.lightSecondary, 72],
    [ARENA_W * 0.24, Math.min(20, CEIL_Y * 0.65), ARENA_D * 0.2, pal.lightAccent, 72],
  ];
  for (const [lx, ly, lz, hex, intensity] of roomLightSpecs) {
    const l = new THREE.PointLight(hex, intensity, 96, 1.1);
    l.position.set(lx, ly, lz);
    group.add(l);
    sconceLights.push(l);
  }

  // ================== DRONE HANGAR BAY HATCHES ==================
  const droneHatches: InternalDroneHatch[] = [];
  const hatchW = 5.4;
  const hatchH = 3.6;
  const pickHatchSpots: typeof solidWallRecords = [];
  const stepH = Math.max(1, Math.floor(solidWallRecords.length / 5));
  for (let i = 0; i < solidWallRecords.length && pickHatchSpots.length < 4; i += stepH) {
    const rec = solidWallRecords[i];
    if (pickHatchSpots.every((p) => Math.hypot(p.wx - rec.wx, p.wz - rec.wz) > 28)) {
      pickHatchSpots.push(rec);
    }
  }
  const leafGeo = trackGeo(new THREE.BoxGeometry(hatchW * 0.5 + 0.04, hatchH, 0.16));
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c6978,
      roughness: 0.58,
      metalness: 0.55,
    })
  );
  pickHatchSpots.forEach((rec, idx) => {
    const hGroup = new THREE.Group();
    const nVec =
      rec.side === 'north'
        ? new THREE.Vector3(0, 0, 1)
        : rec.side === 'south'
        ? new THREE.Vector3(0, 0, -1)
        : rec.side === 'west'
        ? new THREE.Vector3(1, 0, 0)
        : new THREE.Vector3(-1, 0, 0);
    hGroup.position.set(rec.wx + nVec.x * 0.5, 6.2, rec.wz + nVec.z * 0.5);
    hGroup.rotation.y = Math.atan2(nVec.x, nVec.z);
    group.add(hGroup);

    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hatchW + 0.5, hatchH + 0.5, 0.45)), darkIronMat);
    frame.position.z = -0.18;
    hGroup.add(frame);

    const bayGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff9a28, transparent: true, opacity: 0.18 }));
    const stripMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38d8ff, transparent: true, opacity: 0.42 }));
    const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x1b303a }));

    const leftLeaf = new THREE.Mesh(leafGeo, leafMat);
    leftLeaf.position.set(-hatchW * 0.25, 0, 0.04);
    const rightLeaf = new THREE.Mesh(leafGeo, leafMat);
    rightLeaf.position.set(hatchW * 0.25, 0, 0.04);
    hGroup.add(leftLeaf, rightLeaf);

    const pos = hGroup.position.clone();
    droneHatches.push({
      id: idx,
      position: pos,
      normal: nVec,
      exitPoint: pos.clone().addScaledVector(nVec, 3.8),
      openTarget: false,
      openProgress: 0,
      leftLeaf,
      rightLeaf,
      bayGlowMat,
      beaconMat,
      stripMat,
      innerHalfSlide: hatchW * 0.5 + 0.08,
    });
  });

  // ================== VOLUMETRIC SPORE & STARLIGHT MOTES (GPU) ==================
  const sporeCount = IS_ATRIUM ? 620 : 420;
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeSpeed = new Float32Array(sporeCount);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (Math.random() - 0.5) * ARENA_W * 0.92;
    sporePos[i * 3 + 1] = Math.random() * Math.min(28, CEIL_Y);
    sporePos[i * 3 + 2] = (Math.random() - 0.5) * ARENA_D * 0.92;
    sporeSpeed[i] = 0.28 + (i % 6) * 0.08;
  }
  const sporeGeo = trackGeo(new THREE.BufferGeometry());
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  sporeGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sporeSpeed, 1));
  const sporeUniforms = { uTime: { value: 0 } };
  const maxSporeH = Math.min(28, CEIL_Y);
  const sporeMat = trackMat(
    new THREE.PointsMaterial({
      color: IS_ATRIUM ? 0xffe8a6 : pal.lightSecondary,
      map: tex.particleSoft,
      size: IS_ATRIUM ? 0.62 : 0.44,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sporeMat.customProgramCacheKey = () => `xenocrypt-sector-spores-${sector.id}`;
  sporeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sporeUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aSpeed;\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\ntransformed.y = mod(transformed.y + uTime * aSpeed, ${maxSporeH.toFixed(1)});`
      );
  };
  const spores = new THREE.Points(sporeGeo, sporeMat);
  spores.frustumCulled = false;
  group.add(spores);

  // Subtle ambient steam plumes
  const steamPlumes: DungeonVisuals['steamPlumes'] = [];
  const steamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: pal.lightSecondary,
      map: tex.particleSoft,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const plumeGeo = trackGeo(new THREE.PlaneGeometry(6.2, 6.2));
  for (let i = 0; i < Math.min(4, sector.boostPads.length); i++) {
    const bp = sector.boostPads[i];
    const [px, pz] = sectorGridToWorld(sector, bp.col, bp.row);
    const plume = new THREE.Mesh(plumeGeo, steamMat);
    plume.position.set(px, 1.2, pz);
    group.add(plume);
    steamPlumes.push({ mesh: plume, phase: i * 0.25, baseX: px, baseY: 0.5, baseZ: pz });
  }

  // ================== BUILD HOVER GHOST PREVIEW ==================
  const buildGhost = new THREE.Group();
  buildGhost.visible = false;
  const buildGhostMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x4effb8,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const buildGhostTile = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(T * 0.94, 0.28, T * 0.94)),
    buildGhostMat
  );
  buildGhostTile.position.y = 0.14;
  buildGhost.add(buildGhostTile);
  const buildGhostWire = new THREE.LineSegments(
    trackGeo(new THREE.EdgesGeometry(new THREE.BoxGeometry(T * 0.96, 1.6, T * 0.96))),
    trackMat(new THREE.LineBasicMaterial({ color: 0x6bffd2 }))
  );
  buildGhostWire.position.y = 0.8;
  buildGhost.add(buildGhostWire);
  const buildRangeRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.0, 48)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x48e0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    )
  );
  buildRangeRing.rotation.x = -Math.PI * 0.5;
  buildRangeRing.position.y = 0.08;
  buildGhost.add(buildRangeRing);
  group.add(buildGhost);

  // ================== BUILD SURFACE MODE & STUBS ==================
  let activeSurfaceMode: 'none' | 'wall' | 'ceiling' | 'floor' = 'none';
  function setBuildSurfaceMode(mode: 'none' | 'wall' | 'ceiling' | 'floor'): void {
    activeSurfaceMode = mode;
    if (mode !== 'wall') {
      wallMat.emissive.setHex(0x000000);
      wallMat.emissiveIntensity = 0;
    }
    if (mode !== 'ceiling') {
      ceilingPanelMat.emissive.setHex(0x162230);
      ceilingPanelMat.emissiveIntensity = IS_ATRIUM ? 0.55 : 0.42;
      ribMat.emissive.setHex(0x0c1420);
      ribMat.emissiveIntensity = 0.3;
    }
  }

  const healthyColorScratch = new THREE.Color(IS_ATRIUM ? 0xffd27a : 0x45d8ff);
  const dangerColorScratch = new THREE.Color(0xff3b5c);

  function update(t: number, dt: number, shieldRatio: number, coreHpRatio: number): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    spaceExterior.update(t, safeDt);

    for (const pm of portalShaderMats) pm.uniforms.uTime.value = t;
    for (const sm of shaftMats) sm.uniforms.uTime.value = t;
    for (const bu of boostUniformsList) bu.uTime.value = t;
    for (const fn of animatedSignatures) fn(t);

    chandelierPivots.forEach((ch, i) => {
      ch.rotation.y = t * (0.06 + i * 0.015) * (i % 2 === 0 ? 1 : -1);
    });

    coreRings[0].rotation.y = t * 1.1;
    coreRings[0].position.y = (IS_ATRIUM ? 4.8 : 3.6) + Math.sin(t * 2.2) * 0.28;
    coreRings[1].rotation.x = t * 0.65;
    coreRings[1].rotation.y = t * 0.88;
    coreRings[2].rotation.z = -t * 0.82;
    coreRings[3].rotation.y = -t * 0.62;

    coreLight.color.lerpColors(dangerColorScratch, healthyColorScratch, coreHpRatio);
    coreCrystalMat.emissive.lerpColors(dangerColorScratch, healthyColorScratch, coreHpRatio);

    const sm = coreShieldMesh.material as THREE.MeshBasicMaterial;
    sm.opacity = shieldRatio > 0.01 ? 0.14 + 0.1 * Math.sin(t * 3.0) : 0;
    coreShieldMesh.rotation.y = t * 0.25;

    sporeUniforms.uTime.value = t;

    for (const sp of steamPlumes) {
      const u = (t * 0.2 + sp.phase) % 1;
      sp.mesh.position.y = sp.baseY + u * 5.2;
      sp.mesh.scale.setScalar(0.6 + u * 0.95);
    }

    for (const h of droneHatches) {
      const target = h.openTarget ? 1 : 0;
      if (Math.abs(h.openProgress - target) > 0.002) {
        const rate = h.openTarget ? 3.2 : 1.75;
        h.openProgress = THREE.MathUtils.clamp(
          h.openProgress + (target > h.openProgress ? safeDt * rate : -safeDt * rate),
          0,
          1
        );
      }
      const ease = h.openProgress * h.openProgress * (3 - 2 * h.openProgress);
      const baseHalf = hatchW * 0.25;
      h.leftLeaf.position.x = -baseHalf - ease * h.innerHalfSlide;
      h.rightLeaf.position.x = baseHalf + ease * h.innerHalfSlide;
      h.leftLeaf.visible = ease < 0.99;
      h.rightLeaf.visible = ease < 0.99;
    }

    if (activeSurfaceMode === 'wall') {
      wallMat.emissive.setHex(0xff8f28);
      wallMat.emissiveIntensity = 0.16 + 0.08 * Math.sin(t * 4.5);
    } else if (activeSurfaceMode === 'ceiling') {
      const pulse = 0.56 + 0.18 * Math.sin(t * 4.5);
      ceilingPanelMat.emissive.setHex(0x1f6c8a);
      ceilingPanelMat.emissiveIntensity = pulse;
      ribMat.emissive.setHex(0x1a5a75);
      ribMat.emissiveIntensity = pulse * 0.85;
    }
  }

  function dispose(): void {
    spaceExterior.dispose();
    for (const g of disposablesGeo) g.dispose();
    for (const m of disposablesMat) m.dispose();
    for (const t of disposablesTex) t.dispose();
  }

  return {
    sector,
    spaceExterior,
    boostPads,
    group,
    raftersGroup,
    wallSurfaces,
    conduitSurfaces,
    propColliders,
    ceilingSurfaces,
    droneHatches,
    ceilingY: GANTRY_CEIL_Y,
    atriumCeilingY: CEIL_Y,
    skylights,
    portals,
    portalMeshes,
    cryoPortalMeshes: [],
    coreRings,
    coreShieldMesh,
    coreLight,
    spores,
    sconceLights,
    buildGhost,
    buildGhostTile,
    buildGhostWire,
    buildGhostMat,
    buildRangeRing,
    steamPlumes,
    isInsideSkylight,
    setBuildSurfaceMode,
    setCryoWingUnlocked: () => {},
    setShutterClosed: () => {},
    update,
    dispose,
  };
}
