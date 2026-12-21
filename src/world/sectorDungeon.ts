import * as THREE from 'three';
import { createSoftBeamMaterial, createSoftLightPoolTexture } from '../graphics/softLight';
import type { TextureLibrary } from '../graphics/textures';
import { type SectorDef, sectorGridToWorld } from '../game/sectors';
import type {
  DroneHatchHandle,
  DungeonVisuals,
  StaticPropCollider,
} from './dungeon';
import {
  type SpaceExteriorSystem,
  createSpaceExterior,
} from './spaceExterior';
import { buildSectorArchitecture, type WallAnchor } from './sectorArchitecture';
import { buildSectorDecor } from './sectorDecor';
import { GANTRY_CLEARANCE, findGantrySpans } from './gantries';
import { getSectorTerrain } from './terrain';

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
  const terrain = getSectorTerrain(sector);
  /** Deck height, or 0 over pits and bulkheads */
  const deckY = (x: number, z: number) => (terrain.isWalkable(x, z) ? terrain.heightAt(x, z) : 0);
  const IS_ATRIUM = sector.id === 'atrium';
  const IS_TALL = CEIL_Y >= 24;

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
      map: tex.hullPanel.map,
      normalMap: tex.hullPanel.normalMap,
      roughnessMap: tex.hullPanel.roughnessMap,
      color: new THREE.Color(pal.wallTint).multiplyScalar(1.7),
      roughness: 0.86,
      metalness: 0.3,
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

  const laneGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: pal.lightSecondary }));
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
  const accentStripMat = trackMat(
    new THREE.MeshBasicMaterial({ color: accentColor })
  );

  // ================== DECKS, CURVED WALLS, STAIRS, TUNNELS & PITS ==================
  const track = { geo: trackGeo, mat: trackMat, tex: (t: THREE.Texture) => disposablesTex.push(t) };
  const architecture = buildSectorArchitecture(
    tex,
    sector,
    terrain,
    {
      zones: zoneMats,
      wall: wallMat,
      steel: steelFrameMat,
      darkIron: darkIronMat,
      trim: IS_ATRIUM ? brassMat : hazardMat,
      roofPanel: ceilingPanelMat,
      accentGlow: accentStripMat,
      laneGlow: laneGlowMat,
      glass: windowGlassMat,
    },
    track
  );
  group.add(architecture.group);
  raftersGroup.add(architecture.overhead);
  wallSurfaces.push(...architecture.wallSurfaces);
  ceilingSurfaces.push(...architecture.roofSurfaces);

  const decor = buildSectorDecor(
    tex,
    sector,
    terrain,
    { steel: steelFrameMat, darkIron: darkIronMat, brass: brassMat, accentGlow: accentStripMat },
    track
  );
  group.add(decor.group);
  for (const c of decor.colliders) propColliders.push({ shape: 'circle', x: c.x, z: c.z, halfW: c.radius, halfD: c.radius, radius: c.radius });

  // Keel plate under the whole sector, seen from outside through the windows
  const keel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ARENA_W, 0.9, ARENA_D)), darkIronMat);
  keel.position.y = terrain.minY - 1.6;
  group.add(keel);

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
      let overDeck = false;
      for (let dr = 0; dr < ceilTileSpan && !overDeck; dr++) {
        for (let dc = 0; dc < ceilTileSpan && !overDeck; dc++) {
          const [tx, tz] = sectorGridToWorld(sector, c + dc, r + dr);
          overDeck = terrain.layerIndexAt(tx, tz) >= 0;
        }
      }
      if (!overDeck) continue;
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

  const gantryMat = trackMat(steelFrameMat.clone());
  gantryMat.emissive.setHex(0x1f6c8a);
  gantryMat.emissiveIntensity = 0;
  // Weapon gantries span the narrows of every hall, so ceiling traps can hang close above the lanes
  {
    const beams: THREE.Matrix4[] = [];
    const legs: THREE.Matrix4[] = [];
    for (const g of findGantrySpans(sector, terrain, IS_ATRIUM ? 14 : 10)) {
      const y = g.deckY + GANTRY_CLEARANCE;
      const len = Math.hypot(g.x1 - g.x0, g.z1 - g.z0);
      const m = composeMat((g.x0 + g.x1) / 2, y + 0.45, (g.z0 + g.z1) / 2, len + 1.6, 0.9, 3.6, Math.atan2(g.z0 - g.z1, g.x1 - g.x0));
      beams.push(m);
      for (const [x, z] of [[g.x0, g.z0], [g.x1, g.z1]]) {
        const top = Math.min(terrain.heightAt(x, z), CEIL_Y);
        // Stands on the bulkhead when that ends below the beam; otherwise the beam runs into the wall
        if (top < y) legs.push(composeMat(x, (top + y) / 2, z, 1.1, y - top + 0.2, 1.1));
      }
    }
    if (beams.length > 0) {
      const beamMesh = makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), gantryMat, beams);
      raftersGroup.add(beamMesh);
      ceilingSurfaces.push(beamMesh);
      if (legs.length > 0) raftersGroup.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), darkIronMat, legs));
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
    const floorY = deckY(sk.x, sk.z);
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(sk.radius * 0.78, sk.radius * 1.48, CEIL_Y - floorY, 32, 1, true)),
      sMat
    );
    shaft.position.set(sk.x, (CEIL_Y + floorY) * 0.5, sk.z);
    raftersGroup.add(shaft);

    // Pool of light where the shaft lands, skipped where it would float over a ledge or pit
    const poolRadius = sk.radius * 1.95;
    const reach = poolRadius * 0.8;
    const level = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].every(
      ([dx, dz]) => {
        const x = sk.x + dx * reach;
        const z = sk.z + dz * reach;
        return terrain.isWalkable(x, z) ? Math.abs(terrain.heightAt(x, z) - floorY) < 0.05 : terrain.kindAt(x, z) === 'solid';
      }
    );
    if (!level) return;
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
    pool.position.set(sk.x, floorY + 0.045, sk.z);
    raftersGroup.add(pool);
  });

  // ================== GRAND STARLIGHT ATRIUM 50m CATHEDRAL EXTRAS ==================
  const chandelierPivots: THREE.Object3D[] = [];
  if (IS_ATRIUM) {
    // Rose vault: ribs springing from the bulkheads and crossing at the great oculus
    const span = 29 * T;
    const ribGeo = trackGeo(new THREE.TorusGeometry(span, 1.05, 10, 64, Math.PI));
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(ribGeo, brassMat);
      rib.rotation.y = (i * Math.PI) / 6 + Math.PI / 12;
      rib.position.y = 9.4;
      rib.scale.y = (CEIL_Y - 10.4) / span;
      raftersGroup.add(rib);
    }

    // Two round observation galleries, one above the other
    for (const [gy, rad] of [[18, 27.6], [31, 23.6]]) {
      const outer = rad * T;
      const gallery = new THREE.Mesh(
        trackGeo(
          new THREE.LatheGeometry(
            [[outer - 5, 0], [outer, 0], [outer, 0.8], [outer - 5, 0.8], [outer - 5, 0]].map(([x, y]) => new THREE.Vector2(x, y)),
            96
          )
        ),
        steelFrameMat
      );
      gallery.position.y = gy;
      raftersGroup.add(gallery);
      for (const [edge, y] of [[outer - 5, 0.4], [outer - 4.8, 1.8]]) {
        const rail = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(edge, 0.12, 6, 96)), oculusMat);
        rail.rotation.x = Math.PI * 0.5;
        rail.position.y = gy + y;
        raftersGroup.add(rail);
      }
    }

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

  // ================== THEMED ARCHITECTURAL SIGNATURES ==================
  const animatedSignatures: Array<(t: number) => void> = [];
  if (sector.id === 'bridge') {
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
    const [hx, hz] = sectorGridToWorld(sector, 61, 26.5);
    const starMap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(5.2, 20, 14)), holoMat);
    starMap.position.set(hx, 13.5, hz);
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
    const outerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(9.4, 0.62, 12, 64)), ringMat);
    outerRing.position.set(wx, 19.4, wz);
    group.add(outerRing);
    const innerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(6.8, 0.36, 10, 56)), brassMat);
    innerRing.position.set(wx, 19.4, wz);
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
    // The chevrons run towards +V, which this plane lays down along -Z
    const yaw = Math.atan2(-bp.dirX, -bp.dirZ);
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
    padPlane.position.set(bx, deckY(bx, bz) + 0.045, bz);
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
    const [sx, sz] = sectorGridToWorld(sector, cl.col, cl.row);
    // Stands against the wall behind its spawn tiles, facing into the room
    const [ax, az] = terrain.awayFromWall(sx, sz);
    const back = Math.max(0, Math.min(3.2, terrain.wallDistance(sx, sz) - 1.4));
    const px = sx - ax * back;
    const pz = sz - az * back;
    const portalY = deckY(sx, sz) + 4.1;
    const nearNorth = cl.row < ROWS * 0.18;
    const nearSouth = cl.row > ROWS * 0.82;
    const nearEast = cl.col > COLS * 0.82;
    const ry = Math.atan2(ax, az);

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
    frame.position.set(px, portalY, pz);
    frame.rotation.y = ry;
    group.add(frame);

    const pMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.1, 32)), pMat);
    pMesh.position.set(px, portalY, pz);
    pMesh.rotation.y = ry;
    group.add(pMesh);
    portalMeshes.push(pMesh);
    portals.push({ x: px, y: portalY, z: pz, radius: 4.2 });

    if (idx < 4) {
      const pLight = new THREE.PointLight(colA, 48, 38, 1.3);
      pLight.position.set(px + ax * 2, portalY + 2.1, pz + az * 2);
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
  const coreY = deckY(coreX, coreZ);
  coreGroup.position.set(coreX, coreY, coreZ);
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
    trackGeo(new THREE.CylinderGeometry(0.85, 1.75, (CEIL_Y - coreY) * 0.9, 24, 1, true)),
    coreBeamMat
  );
  coreBeam.position.y = (CEIL_Y - coreY) * 0.45;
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
  coreLight.position.set(coreX, coreY + 8.5, coreZ);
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
  const hatchSpots: WallAnchor[] = [];
  const tallWalls = architecture.wallAnchors.filter((a) => a.topY - a.baseY > 9 && Math.hypot(a.x - coreX, a.z - coreZ) > 24);
  for (const minGap of [60, 40, 24]) {
    for (const a of tallWalls) {
      if (hatchSpots.length < 4 && hatchSpots.every((p) => Math.hypot(p.x - a.x, p.z - a.z) > minGap)) hatchSpots.push(a);
    }
  }
  const leafGeo = trackGeo(new THREE.BoxGeometry(hatchW * 0.5 + 0.04, hatchH, 0.16));
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sciFiCeilingPanel.map,
      normalMap: tex.sciFiCeilingPanel.normalMap,
      color: 0x9fb0c2,
      roughness: 0.58,
      metalness: 0.55,
    })
  );
  hatchSpots.forEach((spot, idx) => {
    const hGroup = new THREE.Group();
    const nVec = new THREE.Vector3(spot.nx, 0, spot.nz);
    hGroup.position.set(spot.x + nVec.x * 0.5, spot.baseY + 6.2, spot.z + nVec.z * 0.5);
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
    const plumeY = deckY(px, pz);
    plume.position.set(px, plumeY + 1.2, pz);
    group.add(plume);
    steamPlumes.push({ mesh: plume, phase: i * 0.25, baseX: px, baseY: plumeY + 0.5, baseZ: pz });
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
      gantryMat.emissiveIntensity = 0;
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
    architecture.update(t);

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
      gantryMat.emissiveIntensity = pulse * 1.6;
      if (!IS_TALL) {
        ceilingPanelMat.emissive.setHex(0x1f6c8a);
        ceilingPanelMat.emissiveIntensity = pulse;
        ribMat.emissive.setHex(0x1a5a75);
        ribMat.emissiveIntensity = pulse * 0.85;
      }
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
    ceilingMountable: !IS_TALL,
    group,
    raftersGroup,
    wallSurfaces,
    conduitSurfaces,
    propColliders,
    ceilingSurfaces,
    droneHatches,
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
