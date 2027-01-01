import * as THREE from 'three';
import { createSoftBeamMaterial, createSoftLightPoolTexture } from '../graphics/softLight';
import { clearShelves } from './stage/model';
import { applySurface, nextMapSurfaces } from '../graphics/surfaces';
import type { TextureLibrary } from '../graphics/textures';
import { type SectorDef, sectorGridToWorld } from '../game/sectors';
import type {
  DungeonVisuals,
  StaticPropCollider,
} from './dungeon';
import {
  type SpaceExteriorSystem,
  createSpaceExterior,
} from './spaceExterior';
import { buildAegisCore } from './aegisCore';
import { WALL_UV, buildSectorArchitecture } from './sectorArchitecture';
import { buildSectorDecor } from './sectorDecor';
import { GANTRY_CLEARANCE, findGantrySpans } from './gantries';
import { type Lake, createLake } from './lake';
import { getSectorTerrain } from './terrain';
import { type BayKeepOut, buildDroneBays } from './droneBays';
import { dressMap, dressingOf, moodOf } from './dressing';
import { applyWallWear, setDeckShade } from '../graphics/surfaceWear';
import { sectorGates } from '../game/spawnGates';
import { type HiveBreaches, buildHiveBreaches } from './hiveBreach';
import type { LifeSet } from './stage/lifeSet';
import { DrawnSurfaces } from './drawnSurfaces';
import type { Balloon } from './balloons';
import type { Bell } from './bells';
import type { AcidPod } from './acidPods';
import type { LooseSet } from './stage/looseSet';
import { buildSectorDressing } from './sectorDressing';
import { buildSectorLamps } from './sectorLamps';
import type { ReelPlace, StageHum } from './stage/stage';
import type { FittedRoom } from './stage/wallRuns';
import { type Steps, atOnce } from './steps';
import { type NoteSpot, noteSpots } from './noteSpots';

export interface SectorDungeonVisuals extends DungeonVisuals {
  sector: SectorDef;
  spaceExterior: SpaceExteriorSystem;
  /** Wall points that leak steam */
  steamVents: Array<{ x: number; y: number; z: number; nx: number; nz: number }>;
  /** Cups, balls and tins that can be knocked about */
  loose: LooseSet | null;
  /** The scenery as it is drawn, for whatever hits it. Null on a map without a stage */
  surfaces: DrawnSurfaces | null;
  /** Birds, mice and moths */
  life: LifeSet | null;
  /** Full of air, and nods when it is shot */
  balloons: Balloon[];
  /** Rings when it is shot */
  bells: Bell[];
  /** Shootable hanging acid pods that burst into floor acid pools */
  acidPods: AcidPod[];
  /** Where the crew's notes lie; the texts are in game/notes */
  notes: NoteSpot[];
  /** Where the work order of the big repair stands */
  job: { x: number; y: number; z: number } | null;
  /** Where an old recording can be played */
  reel: ReelPlace | null;
  /** Where whoever is not on shift stands when there is a party */
  guests: Array<{ x: number; y: number; z: number; yaw: number }>;
  /** Alert level (0 calm .. 1 red alert) and whether aliens are still on their way through the breaches (0..1) */
  setAlert: (alert: number, activity: number) => void;
  /** The gates the aliens come through: their state, and everything solid about them */
  breaches: HiveBreaches;
  /** The lake of a map that has one */
  lake: Lake | null;
  /** Things the game moves about, by name */
  puppets: Map<string, THREE.Group>;
  /** Puts the core somewhere else: its foot, how it is turned, its size, the radius nobody walks through, and whether its beam goes up */
  moveCore: (at: THREE.Vector3, turn: THREE.Quaternion, size: number, round: number, beam: boolean) => void;
  /** The core flares as an alien is drawn into it. Returns how many pieces of it broke loose. */
  absorbAlien: (weight: number) => number;
  /** From the next frame on the core is simply as its health says, without a piece breaking off for it */
  forgetHarm: () => void;
  /** The core's colour at its present health */
  coreTint: THREE.Color;
  /** Makes this sector's baked lamps the ones every material samples */
  bindLighting: () => void;
  /** Air something runs through, so that the drones keep out of it */
  keepOut: Array<{ x: number; z: number; r: number; y0: number; y1: number }>;
  /** Things that hum, drip or play */
  hums: StageHum[];
  /** How far the dressing stands proud of the wall where a trap would go; Infinity on a room's doorway or window */
  wallStandoff: (x: number, y: number, z: number, nx?: number, nz?: number) => number;
  /** The rooms that found a place behind the walls */
  rooms: FittedRoom[];
  /** Size and cost of the dressing, for the console */
  report: string;
  dispose: () => void;
}

/** Nothing outside: for places without a window */
const NO_SPACE = (): SpaceExteriorSystem => ({ group: new THREE.Group(), setPalette: () => {}, setHullAliensVisible: () => {}, update: () => {}, dispose: () => {} });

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

export const buildSectorDungeon = (tex: TextureLibrary, sector: SectorDef): SectorDungeonVisuals => atOnce(raiseSectorDungeon(tex, sector));

/**
 * The same in steps. Until it is taken into use it changes nothing that the map which still stands could notice, so
 * keep it that way: light, fog and sound are bound by the engine afterwards.
 */
export function* raiseSectorDungeon(tex: TextureLibrary, sector: SectorDef): Steps<SectorDungeonVisuals> {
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
  /** The first atrium, with its vault, its galleries and its chandeliers */
  const IS_ROTUNDA = sector.mapId === 'atrium';
  const IS_TALL = CEIL_Y >= 24;
  const tileKeepOut = (col: number, row: number, r: number): BayKeepOut => {
    const [x, z] = sectorGridToWorld(sector, col, row);
    return { x, z, r };
  };

  nextMapSurfaces();
  const wallSurfaces: THREE.Object3D[] = [];
  const conduitSurfaces: THREE.Object3D[] = [];
  const propColliders: StaticPropCollider[] = [];
  const ceilingSurfaces: THREE.Object3D[] = [];
  const portals: Array<{ x: number; y: number; z: number; radius: number }> = [];
  const sconceLights: THREE.PointLight[] = [];

  // ================== BREATHING DEEP-SPACE EXTERIOR BACKDROP ==================
  const own = dressingOf(sector);
  const without = new Set(own?.without ?? []);
  const spaceExterior = own?.exterior?.(tex, sector) ?? (without.has('space') ? NO_SPACE() : createSpaceExterior(tex, sector));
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
      color: 0x6f6a62,
      roughness: 0.7,
      metalness: 0.34,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.hullPanel.map,
      normalMap: tex.hullPanel.normalMap,
      roughnessMap: tex.hullPanel.roughnessMap,
      color: new THREE.Color(pal.wallTint).multiplyScalar(2.7),
      roughness: 0.95,
      metalness: 0.2,
    })
  );
  const ceilingPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sciFiCeilingPanel.map,
      normalMap: tex.sciFiCeilingPanel.normalMap,
      roughnessMap: tex.sciFiCeilingPanel.roughnessMap,
      color: pal.ceilingTint,
      emissive: new THREE.Color(0x0c131b),
      emissiveIntensity: IS_ATRIUM ? 0.4 : 0.25,
      roughness: 1.3,
      metalness: 0.35,
      normalScale: new THREE.Vector2(0.6, 0.6),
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
  // Deck plating by zone. Tints stay muted; the lamps and grade bring the colour.
  const deckMat = (set: TextureLibrary['deckPlate'], tint: number, roughness: number, metalness: number) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: set.map,
        normalMap: set.normalMap,
        roughnessMap: set.roughnessMap,
        color: tint,
        roughness,
        metalness,
      })
    );
  const smooth = sector.id === 'atrium' || sector.id === 'cryo' || sector.id === 'commons' || sector.id === 'bridge';
  const zoneMats: Record<string, THREE.MeshStandardMaterial> = {
    hive: deckMat(tex.deckPlate, 0xb0b8b4, 1.05, 0.35),
    cryo: deckMat(tex.deckClean, 0xb4ccd8, 0.95, 0.15),
    smelter: deckMat(tex.deckPlate, 0xa08c80, 1.15, 0.45),
    plaza: deckMat(smooth ? tex.deckClean : tex.deckPlate, new THREE.Color(pal.floorPrimary).lerp(new THREE.Color(0xb0b4b8), 0.6).getHex(), 1, smooth ? 0.12 : 0.4),
    sanctum: deckMat(smooth ? tex.deckClean : tex.deckPlate, IS_ATRIUM ? 0xe4dccb : new THREE.Color(pal.floorSecondary).lerp(new THREE.Color(0xc0c4c8), 0.6).getHex(), 0.9, 0.2),
    bridge: deckMat(tex.deckGrate, 0xc4ccd2, 1, 0.6),
  };

  const track = { geo: trackGeo, mat: trackMat, tex: (t: THREE.Texture) => disposablesTex.push(t) };
  for (const [zone, look] of Object.entries(own?.decks ?? {})) yield applySurface(zoneMats[zone], look, T, track.tex);
  if (own?.wall) yield applySurface(wallMat, own.wall, WALL_UV, track.tex);
  if (own?.ceiling) yield applySurface(ceilingPanelMat, own.ceiling, T, track.tex);

  const laneGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: pal.lightSecondary }));
  const windowGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      // Nearly black: pale glass is lit by the lamps of the hall and lies before the stars like fog
      color: 0x1a2a34,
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
  const gantrySpans = findGantrySpans(sector, terrain, IS_ATRIUM ? 14 : 10);
  // Drone doorways stay clear of the core, the breaches, gantry ends, tall set pieces and the atrium's vault ribs
  const bayKeepOut: BayKeepOut[] = [
    ...sector.coreTiles.map(([c, r]) => tileKeepOut(c, r, 22)),
    ...sector.spawnTiles.map(([c, r]) => tileKeepOut(c, r, 16)),
    ...sector.props.map((p) => tileKeepOut(p.col, p.row, 6)),
    ...sector.decor.map((d) => tileKeepOut(d.col, d.row, 6)),
    ...gantrySpans.flatMap((g) => [{ x: g.x0, z: g.z0, r: 5.6 }, { x: g.x1, z: g.z1, r: 5.6 }]),
  ];
  if (IS_ROTUNDA) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + Math.PI / 12;
      for (const rad of [28, 25]) bayKeepOut.push({ x: Math.cos(a) * rad * T, z: Math.sin(a) * rad * T, r: 7 });
    }
  }
  yield;
  const architecture = yield* buildSectorArchitecture(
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
    bayKeepOut,
    { rooms: own?.rooms ?? [], without, dust: own?.dust ?? 0.6, edges: own?.edges, pits: own?.pits },
    track
  );
  group.add(architecture.group);
  raftersGroup.add(architecture.overhead);
  wallSurfaces.push(...architecture.wallSurfaces);
  ceilingSurfaces.push(...architecture.roofSurfaces);

  // Furniture, wall modules and everything that tells a story; from here on the terrain knows what stands where
  const stage = yield* dressMap(sector, terrain, architecture.runs, architecture.rooms);

  const decor = buildSectorDecor(
    tex,
    sector,
    terrain,
    { steel: steelFrameMat, darkIron: darkIronMat, brass: brassMat, accentGlow: accentStripMat },
    track
  );
  group.add(decor.group);
  for (const c of decor.colliders) propColliders.push({ shape: 'circle', x: c.x, z: c.z, halfW: c.radius, halfD: c.radius, radius: c.radius });

  applyWallWear(hazardMat, tex.noise, 1);
  applyWallWear(steelFrameMat, tex.noise, 0.9);
  applyWallWear(ceilingPanelMat, tex.noise, 0.8);
  applyWallWear(ribMat, tex.noise, 0.8);

  // Keel plate under the whole sector, seen from outside through the windows
  // (under a lake it is the bottom, and polished iron would shine through the water)
  const mud = own?.pits?.lake ? trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(own.pits.lake.deep).multiplyScalar(0.6) })) : null;
  const keel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ARENA_W, 0.9, ARENA_D)), mud ?? darkIronMat);
  keel.position.y = terrain.minY - 1.6;
  if (!without.has('keel')) group.add(keel);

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
  /** One ceiling panel, or its four quarters where the rim of a skylight cuts through it */
  const layPanel = (x: number, z: number, k: number): void => {
    const half = (ceilTileSpan * T * k) / 2;
    const cut = skylights.find((sk) => Math.hypot(Math.max(0, Math.abs(x - sk.x) - half), Math.max(0, Math.abs(z - sk.z) - half)) < sk.radius);
    if (!cut) return void ceilMats.push(composeMat(x, CEIL_Y + 0.35, z, k, 1, k));
    if (Math.hypot(Math.abs(x - cut.x) + half, Math.abs(z - cut.z) + half) < cut.radius) return;
    if (k < 0.05) return;
    for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) layPanel(x + a * half, z + b * half, k / 2);
  };
  for (let r = 0; r < ROWS && !without.has('ceiling'); r += ceilTileSpan) {
    for (let c = 0; c < COLS; c += ceilTileSpan) {
      const [wx, wz] = sectorGridToWorld(sector, c + ceilTileSpan * 0.5 - 0.5, r + ceilTileSpan * 0.5 - 0.5);
      let overDeck = false;
      for (let dr = 0; dr < ceilTileSpan && !overDeck; dr++) {
        for (let dc = 0; dc < ceilTileSpan && !overDeck; dc++) {
          const [tx, tz] = sectorGridToWorld(sector, c + dc, r + dr);
          overDeck = terrain.layerIndexAt(tx, tz) >= 0;
        }
      }
      if (!overDeck) continue;
      layPanel(wx, wz, 1);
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
  for (let c = 4; c < COLS && !without.has('ceiling ribs'); c += ribStep) {
    const [wx] = sectorGridToWorld(sector, c, 0);
    ribMats.push(composeMat(wx, CEIL_Y - 0.65, 0, 1.4, 1.5, ARENA_D));
  }
  for (let r = 6; r < ROWS && !without.has('ceiling ribs'); r += ribStep) {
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
    for (const g of gantrySpans) {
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
      // Not drawn, but still what a trap is aimed at
      beamMesh.visible = !without.has('gantries');
      if (legs.length > 0 && beamMesh.visible) raftersGroup.add(makeInstanced(trackGeo(new THREE.BoxGeometry(1, 1, 1)), darkIronMat, legs));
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
  if (IS_ROTUNDA) {
    // Rose vault: ribs springing from the bulkheads and crossing at the great oculus
    const span = 29 * T;
    const ribGeo = trackGeo(new THREE.TorusGeometry(span, 1.05, 10, 64, Math.PI));
    for (let i = 0; i < 6 && !without.has('ceiling ribs'); i++) {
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
  if (sector.mapId === 'bridge' && !without.has('centrepiece')) {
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
  } else if (sector.mapId === 'xenocrypt' && !without.has('centrepiece')) {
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

  // ================== HIVE BREACHES ==================
  const mood = moodOf(sector);
  const breachSites = sectorGates(sector).map((g) => ({ ...g, glow: 0xff6a24 }));
  for (const g of breachSites) portals.push({ x: g.x, y: g.y + 3.6, z: g.z, radius: 4.2 });
  yield;
  const breaches = buildHiveBreaches(
    tex,
    terrain,
    breachSites,
    sector.index,
    steelFrameMat,
    track
  );
  group.add(breaches.group);

  yield;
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
  const core = buildAegisCore({
    scale: IS_ATRIUM ? 1.4 : 1,
    color: IS_ATRIUM ? 0xffb545 : 0x36c4ff,
    deck: zoneMats.sanctum,
    steel: steelFrameMat,
    brass: brassMat,
    particle: tex.particleSoft,
    geo: trackGeo,
    mat: trackMat,
  });
  coreGroup.add(core.group);
  const hasCore = !without.has('core');
  coreGroup.visible = hasCore;
  const coreBody: StaticPropCollider = { shape: 'circle', x: coreX, z: coreZ, halfW: daisRad * 0.92, halfD: daisRad * 0.92, radius: daisRad * 0.92 };
  if (hasCore) propColliders.push(coreBody);

  const coreBeamMat = trackMat(
    createSoftBeamMaterial({
      color: IS_ATRIUM ? 0xffdf88 : 0x48dcff,
      opacity: 0.1,
      source: 'bottom',
      sourceFade: 0.25,
      tailFade: 0.3,
      tailLevel: 0.1,
    })
  );
  shaftMats.push(coreBeamMat);
  const crownY = IS_ATRIUM ? 9.4 : 6.7;
  const beamLen = Math.max(1.5, CEIL_Y - coreY - crownY);
  const coreBeam = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.5, 0.5, beamLen, 24, 1, true)),
    coreBeamMat
  );
  coreBeam.position.y = crownY + beamLen * 0.5;
  coreGroup.add(coreBeam);

  const coreLight = core.light;
  coreLight.position.set(coreX, coreY + 8.5, coreZ);
  group.add(coreLight);
  /** A core on wheels: its foot, which way it is turned, how it tilts, and its size against the one it was built at */
  const moveCore = (at: THREE.Vector3, turn: THREE.Quaternion, size: number, round: number, beam: boolean): void => {
    coreGroup.position.copy(at);
    coreGroup.quaternion.copy(turn);
    coreGroup.scale.setScalar(size);
    coreBeam.visible = beam;
    coreLight.position.set(0, 6.1 * size * (IS_ATRIUM ? 1.4 : 1), 0).applyQuaternion(turn).add(at);
    [coreBody.x, coreBody.z] = [at.x, at.z];
    coreBody.radius = coreBody.halfW = coreBody.halfD = round;
  };

  // ================== LAMPS & EVERYDAY SHIP CLUTTER ==================
  const props = stage ? yield* stage.finish(tex.noise, own?.dust ?? 0.6, track) : null;
  clearShelves();
  const surfaces = props ? new DrawnSurfaces(props.still, own?.decks ?? {}) : null;
  const ribDepth = without.has('ribs') ? 0 : 0.24;
  const probeOrigin = new THREE.Vector3();
  const probeDir = new THREE.Vector3();
  const wallDepth = (x: number, y: number, z: number, nx: number, nz: number): number => {
    if (!surfaces) return ribDepth;
    const reach = 0.62;
    probeOrigin.set(x + nx * reach, y, z + nz * reach);
    probeDir.set(-nx, 0, -nz);
    const hit = surfaces.touch(probeOrigin, probeDir, reach + 0.05);
    const drawn = hit && hit.stuff !== 'leaf' && hit.stuff !== 'glass' ? Math.max(0, Math.min(0.55, reach - hit.distance)) : 0;
    return Math.max(ribDepth, drawn);
  };
  const lamps = yield* buildSectorLamps(sector, terrain, mood, architecture.wallAnchors, tex.particleSoft, steelFrameMat, { lights: stage?.lights ?? [], rooms: architecture.rooms, without, goo: own?.pits?.goo?.bright, lanterns: own?.lanterns, wallDepth }, track);
  group.add(lamps.group);
  raftersGroup.add(lamps.overhead);
  const clutter = stage ? null : buildSectorDressing(tex, sector, terrain, architecture.wallBays, breachSites, track);
  if (clutter) {
    group.add(clutter.group);
    raftersGroup.add(clutter.overhead);
  }
  if (stage && props) {
    group.add(stage.group);
    if (props.loose) group.add(props.loose.group);
    if (props.life) group.add(props.life.group);
    raftersGroup.add(stage.overhead);
  }
  setDeckShade(Object.values(zoneMats), props?.deckShade ?? null);

  const lakeAt = terrain.layers.find((l) => l.fill === 'water')?.y0 ?? 0;
  const lake = own?.pits?.lake ? createLake(terrain.halfW, terrain.halfD, lakeAt, own.pits.lake, (p) => sectorGridToWorld(sector, ...p), track) : null;
  if (lake) group.add(lake.mesh);

  yield;
  // ================== DRONE HANGAR BAYS ==================
  const droneBays = buildDroneBays(architecture.droneBays, tex.noise, track);
  group.add(droneBays.group);
  raftersGroup.add(droneBays.overhead);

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
  sporeMat.customProgramCacheKey = () => `xenocrypt-sector-spores-${maxSporeH.toFixed(1)}`;
  sporeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sporeUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aSpeed;\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\ntransformed.y = mod(transformed.y + uTime * aSpeed, ${maxSporeH.toFixed(1)});`
      )
      // A mote right in front of the lens would be a lantern
      .replace('#include <logdepthbuf_vertex>', `gl_PointSize = min(gl_PointSize, 20.0);\n#include <logdepthbuf_vertex>`);
  };
  const spores = new THREE.Points(sporeGeo, sporeMat);
  spores.frustumCulled = false;
  group.add(spores);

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
      ceilingPanelMat.emissive.setHex(0x0c131b);
      ceilingPanelMat.emissiveIntensity = IS_ATRIUM ? 0.4 : 0.25;
      ribMat.emissive.setHex(0x0c1420);
      ribMat.emissiveIntensity = 0.3;
      gantryMat.emissiveIntensity = 0;
    }
  }


  let alertLevel = 0;
  let breachActivity = 0;

  function update(t: number, dt: number, shieldRatio: number, coreHpRatio: number, patch: THREE.Vector3 | null = null, eye?: THREE.Vector3): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    spaceExterior.update(t, safeDt, eye);

    lamps.update(t, safeDt, alertLevel);
    breaches.update(t, safeDt, breachActivity);
    for (const sm of shaftMats) sm.uniforms.uTime.value = t;
    for (const fn of animatedSignatures) fn(t);
    architecture.update(t);
    lake?.update(t, safeDt);

    chandelierPivots.forEach((ch, i) => {
      ch.rotation.y = t * (0.06 + i * 0.015) * (i % 2 === 0 ? 1 : -1);
    });

    core.update(t, shieldRatio, coreHpRatio);
    (coreBeamMat.uniforms.uColor.value as THREE.Color).copy(core.tint);
    if (!hasCore) coreLight.intensity = 0;

    sporeUniforms.uTime.value = t;

    droneBays.update(t, safeDt);
    props?.update(t, safeDt, alertLevel, 1 - alertLevel * 0.42, patch);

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
    lake?.dispose();
    for (const g of disposablesGeo) g.dispose();
    for (const m of disposablesMat) m.dispose();
    for (const t of disposablesTex) t.dispose();
  }

  return {
    sector,
    spaceExterior,
    steamVents: clutter?.vents ?? stage?.vents ?? [],
    notes: [...(stage?.notes ?? []), ...noteSpots(sector, terrain)],
    job: stage?.job ?? null,
    reel: stage?.reel ?? null,
    guests: stage?.guests ?? [],
    keepOut: stage?.keepOut ?? [],
    hums: stage?.hums ?? [],
    loose: props?.loose ?? null,
    surfaces,
    life: props?.life ?? null,
    balloons: props?.balloons ?? [],
    bells: props?.bells ?? [],
    acidPods: props?.acidPods ?? [],
    wallStandoff: (x, y, z, nx, nz) => {
      const onRoom = architecture.rooms.some((r) => {
        if (nx !== undefined && nz !== undefined && r.nx * nx + r.nz * nz < 0.35) return false;
        const side = Math.abs((x - r.x) * r.nz - (z - r.z) * r.nx);
        const out = Math.abs((x - r.x) * r.nx + (z - r.z) * r.nz);
        return out < 2 && side < r.openW / 2 + 0.3 && y > r.sillY - 0.3 && y < r.sillY + r.openH + 0.3;
      });
      return onRoom ? Infinity : (stage?.standoff(x, y, z, undefined, nx, nz) ?? 0);
    },
    rooms: architecture.rooms,
    report: `${sector.mapId}: ${props?.report ?? 'no dressing'}`,
    setAlert: (alert, activity) => {
      alertLevel = alert;
      breachActivity = activity;
    },
    breaches,
    lake,
    puppets: stage?.puppets ?? new Map(),
    moveCore,
    absorbAlien: core.absorb,
    forgetHarm: core.forget,
    coreTint: core.tint,
    bindLighting: lamps.bind,
    ceilingMountable: !IS_TALL && !without.has('ceiling'),
    group,
    raftersGroup,
    wallSurfaces,
    conduitSurfaces,
    propColliders,
    ceilingSurfaces,
    droneHatches: droneBays.hatches,
    atriumCeilingY: CEIL_Y,
    skylights,
    portals,
    portalMeshes: [],
    cryoPortalMeshes: [],
    coreRings: core.rings,
    coreShieldMesh: core.shield,
    coreLight,
    spores,
    sconceLights,
    buildGhost,
    buildGhostTile,
    buildGhostWire,
    buildGhostMat,
    buildRangeRing,
    steamPlumes: [],
    isInsideSkylight,
    setBuildSurfaceMode,
    setCryoWingUnlocked: () => {},
    setShutterClosed: () => {},
    update,
    dispose,
  };
}
