import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  AlienAnimState,
  AlienSpeciesId,
  BuildPlacementPreview,
  ComputedModifiers,
  GameMode,
  HudSnapshot,
  MountKind,
  PatchMood,
  TowerType,
  WeaponId,
  WingId,
} from '../types';
import {
  ALIEN_SPECIES,
  ARENA_DEPTH,
  ARENA_WIDTH,
  CITADEL_MAP,
  CONDUIT_HEIGHT,
  CORE_TILES,
  CRYO_SPAWN_TILES,
  SHOWCASE_LAYOUT,
  SHOWCASE_MOUNT_ANCHORS,
  SHOWCASE_WAVES,
  SPAWN_TILES,
  TILE_SIZE,
  TOWER_MAP,
  WEAPON_MAP,
  WEAPONS,
  getWingForTile,
  getZoneDisplayName,
  gridToWorld,
  worldToGrid,
  type ShowcaseMountAnchor,
} from './data';
import { UpgradeState } from './upgrades';
import { RadioQueueController, getStoryActForWave } from './story';
import { createTextureLibrary, type TextureLibrary } from '../graphics/textures';
import { createDungeonEnvironment } from '../graphics/env';
import { DynamicPointLightPool } from '../graphics/lightPool';
import { SoundEngine } from '../audio/sound';
import {
  DungeonPathfinder,
  footprintsOverlap,
  getAlienPhysicalRadius,
  getTowerFootprintSpec,
  sampleFootprintPoints,
  signedDistToFootprint,
  signedDistToOBB,
  type RoutePreference,
} from '../world/pathfinding';
import { buildDungeon, type DungeonVisuals } from '../world/dungeon';
import { createShipProps, type ShipPropsSystem } from '../world/props';
import { SpecimenLab } from '../world/specimenLab';
import { createAlienRig, disposeAlienRig, updateAlienRigAnimation, type AlienVisualRig } from '../entities/aliens';
import { createTowerRig, type TowerVisualRig } from '../entities/towers';
import { createPlayerRig, type PlayerVisualRig } from '../entities/player';

interface AlienEntity {
  id: number;
  species: AlienSpeciesId;
  rig: AlienVisualRig;
  hp: number;
  maxHp: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  radius: number;
  speed: number;
  armor: number;
  flying: boolean;
  ranged: boolean;
  slowAmount: number;
  slowTimer: number;
  stunTimer: number;
  burnTimer: number;
  attackCooldown: number;
  spawnTimer: number;
  dead: boolean;
  deathTimer: number;
  flashTimer: number;
  animState: AlienAnimState;
  routePref: RoutePreference;
  lateralBias: number;
  meleeCooldown: number;
}

interface TowerEntity {
  id: number;
  type: TowerType;
  tier: 1 | 2 | 3;
  col: number;
  row: number;
  mountKind: MountKind;
  mountNormal: [number, number, number];
  yaw: number;
  pos: THREE.Vector3;
  rig: TowerVisualRig;
  hp: number;
  maxHp: number;
  hitFlash: number;
  cooldown: number;
  activeAnimTimer: number;
  kills: number;
  damageDealt: number;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  damage: number;
  fromPlayer: boolean;
  isEnemyAcid?: boolean;
  isSawBlade?: boolean;
  isFlame?: boolean;
  weaponId?: WeaponId;
  pierceLeft: number;
  hitIds: Set<number>;
  aoeRadius?: number;
  slowAmount?: number;
  slowDuration?: number;
  knockback?: number;
  pullStrength?: number;
  color: THREE.Color;
  sourceTower?: TowerEntity;
}

interface VortexEntity {
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
  radius: number;
  pullStrength: number;
  detonateDamage: number;
}

interface BeamFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface LightningFX {
  line: THREE.Line;
  life: number;
}

interface SurfaceHit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
  kind: 'wall' | 'ceiling' | 'floor';
}

type ImpactKind =
  | 'bullet'
  | 'shotgun'
  | 'plasma'
  | 'laser'
  | 'cryo'
  | 'singularity'
  | 'flame'
  | 'saw'
  | 'rail'
  | 'arc'
  | 'acid'
  | 'crush';

interface ShockwaveFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
  baseOpacity: number;
}

interface PuffFX {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  rise: number;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface DecalFX {
  mesh: THREE.Mesh;
  glowMesh?: THREE.Mesh;
  life: number;
  maxLife: number;
  baseOpacity: number;
  glowBaseOpacity: number;
  glowCoolTime: number;
  flicker: boolean;
  phase: number;
  hotColor?: THREE.Color;
  coolColor?: THREE.Color;
}

interface FloatingText {
  worldPos: THREE.Vector3;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  crit: boolean;
}

interface SpawnQueueItem {
  species: AlienSpeciesId;
  spawnAt: number;
}

export class XenocryptEngine {
  private canvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dungeonFog = new THREE.FogExp2(0x050a12, 0.0085);
  private tex: TextureLibrary;
  private sound = new SoundEngine();
  private pathfinder = new DungeonPathfinder();
  private dungeon: DungeonVisuals;
  private shipProps: ShipPropsSystem;
  private lab: SpecimenLab;
  private playerRig: PlayerVisualRig;
  private lightPool: DynamicPointLightPool;
  private radio = new RadioQueueController();
  public upgrades = new UpgradeState();
  public mods: ComputedModifiers;

  // 3-Wing expanding ship & interactive prop state
  private unlockedWings = new Set<WingId>(['airlock', 'atrium']);
  private cryoWingUnlocked = false;
  private shutterActiveTimer = 0;
  private airlockVentTimer = 0;
  private airlockVentCenter = new THREE.Vector3();
  private airlockVentRadius = 16.5;
  private cryoValveTimer = 0;
  private cryoValveCenter = new THREE.Vector3();
  private cryoValveRadius = 12.5;
  private holoDecoyTimer = 0;
  private holoDecoyCenter = new THREE.Vector3();
  private holoDecoyRadius = 15.0;
  private turretOverchargeTimer = 0;
  private turretOverchargeCenter = new THREE.Vector3();
  private turretOverchargeRadius = 22.0;
  private patchMood: PatchMood = 'idle';
  private patchHappyTimer = 0;
  private lastRadioId: string | null = null;

  private mode: GameMode = 'title';
  private onHudUpdate: (snap: HudSnapshot) => void;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private perfSimMs = 0;
  private perfRenderMs = 0;
  private perfOverlayMs = 0;
  private fps = 60;

  // Entities
  private nextEntityId = 1;
  private aliens: AlienEntity[] = [];
  private towers: TowerEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private vortices: VortexEntity[] = [];
  private beams: BeamFX[] = [];
  private lightnings: LightningFX[] = [];
  private shockwaves: ShockwaveFX[] = [];
  private puffs: PuffFX[] = [];
  private particles: ParticleFX[] = [];
  private decals: DecalFX[] = [];
  private floatingTexts: FloatingText[] = [];

  private geoParticle = new THREE.SphereGeometry(0.11, 5, 5);
  private geoRing = new THREE.RingGeometry(0.75, 1.0, 28);
  private geoImpactPlane = new THREE.PlaneGeometry(2.0, 2.0);
  private geoDecal = new THREE.PlaneGeometry(1.0, 1.0);
  private geoSaw = new THREE.CylinderGeometry(0.55, 0.55, 0.09, 14);
  private geoFlame = new THREE.SphereGeometry(0.55, 8, 8);
  private geoAcid = new THREE.SphereGeometry(0.24, 8, 8);
  private geoProjSingularity = new THREE.SphereGeometry(0.46, 12, 12);
  private geoProjCryo = new THREE.SphereGeometry(0.28, 10, 10);
  private geoProjPlasma = new THREE.SphereGeometry(0.16, 8, 8);
  private geoProjBolt = new THREE.BoxGeometry(0.09, 0.09, 0.72);
  private particleMatCache = new Map<string, THREE.MeshBasicMaterial>();
  private tmpOverlayProj = new THREE.Vector3();
  private tmpMove = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpCenterNdc = new THREE.Vector2(0, 0);
  private decalSeq = 0;
  private lastLaserMarkPos = new THREE.Vector3(9999, 9999, 9999);
  private lastLaserMarkTime = -10;
  private lastLaserFlareTime = -10;
  private zAxis = new THREE.Vector3(0, 0, 1);
  private yAxis = new THREE.Vector3(0, 1, 0);
  private downVec = new THREE.Vector3(0, -1, 0);

  private laserBeamMesh: THREE.Mesh;
  private laserBeamCore: THREE.Mesh;
  private laserSightLine: THREE.Line;

  // Player state — spawns in East Sanctum overlooking the Gatehouse Bridge!
  private playerPos = new THREE.Vector3(...(() => {
    const [x, z] = gridToWorld(27, 8.5);
    return [x, 0, z] as [number, number, number];
  })());
  private playerVelY = 0;
  private camYaw = Math.PI / 2; // look WEST down the bridges & themed rooms!
  private camPitch = 0.19;
  private playerYaw = -Math.PI / 2; // matches camera forward direction (-sin, -cos)
  private playerHp = 150;
  private playerMaxHp = 150;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDir = new THREE.Vector3();
  private activeWeapon: WeaponId = 'plasma';
  private fireCooldown = 0;
  private recoilShake = 0;
  private tacticalCam = false;
  private camBoomDist = 7.6;
  private snapCameraNextFrame = true;
  private camTmpA = new THREE.Vector3();
  private camTmpB = new THREE.Vector3();
  private camDir = new THREE.Vector3();
  private pointerLocked = false;
  private rightMouseDown = false;
  private leftMouseDown = false;
  private labDrag = false;
  private hasLastPointer = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mouseNdc = new THREE.Vector2(0, 0);
  private keys = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private conduitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CONDUIT_HEIGHT);

  // Economy & Wave state
  private wave = 1;
  private waveActive = false;
  private waveClock = 0;
  private spawnQueue: SpawnQueueItem[] = [];
  private coreHp = 250;
  private coreMaxHp = 250;
  private coreShield = 0;
  private scrap = 1800; // Showcase bank covering floor, wall & ceiling defenses + upgrades
  private kills = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private demoSkirmishTimer = 0;
  private passiveScrapAccum = 0;

  // Build & Selection
  private selectedBuild: TowerType | null = null;
  private selectedTowerId: number | null = null;
  private currentBuildPreview: BuildPlacementPreview | null = null;
  private buildWarning: string | null = null;
  private buildValid = false;
  private buildYaw = 0;
  private buildWallAngle = 0;
  private sealCacheKey = '';
  private sealCacheResult: { sealsAll: boolean; sealsLarge: boolean } = { sealsAll: false, sealsLarge: false };
  private buildPreviewRoot = new THREE.Group();
  private buildPreviewCache = new Map<TowerType, { root: THREE.Group; mats: THREE.MeshBasicMaterial[] }>();
  private buildPreviewDropLine: THREE.Line;
  private buildPreviewRangeRing: THREE.Mesh;
  private buildPreviewLaneMesh: THREE.Mesh;
  private buildPreviewConeMesh: THREE.Mesh;
  private ceilingPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10.65);

  // Feedback
  private bannerText: string | null = null;
  private bannerColor = '#4effc6';
  private bannerTimer = 0;
  private hitMarker = 0;
  private hitMarkerCrit = false;
  private damageFlash = 0;
  private gameOver = false;
  private victory = false;

  private tmpV1 = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpV3 = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;

    this.mods = this.upgrades.computeModifiers();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040810);
    this.scene.fog = this.dungeonFog;
    this.scene.environment = createDungeonEnvironment(this.renderer);

    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 340);
    this.tex = createTextureLibrary();

    // Rich directional lighting spanning the 115m multi-room citadel
    // Cool slate ground bounce lifts downward-facing sci-fi ceiling coffers and ribs
    const hemi = new THREE.HemisphereLight(0x88b8dc, 0x485a70, 1.05);
    this.scene.add(hemi);

    const keyDir = new THREE.DirectionalLight(0xd4eeff, 2.1);
    keyDir.position.set(20, 38, 28);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(2048, 2048);
    keyDir.shadow.camera.near = 2;
    keyDir.shadow.camera.far = 140;
    keyDir.shadow.camera.left = -64;
    keyDir.shadow.camera.right = 64;
    keyDir.shadow.camera.top = 36;
    keyDir.shadow.camera.bottom = -36;
    keyDir.shadow.bias = -0.0006;
    this.scene.add(keyDir);

    const rimDir = new THREE.DirectionalLight(0xff9c4a, 0.88);
    rimDir.position.set(-34, 18, -24);
    this.scene.add(rimDir);

    this.dungeon = buildDungeon(this.tex);
    this.scene.add(this.dungeon.group);

    this.shipProps = createShipProps(this.tex);
    this.dungeon.group.add(this.shipProps.group);

    this.lab = new SpecimenLab(this.tex);
    this.lab.setActive(false);
    this.scene.add(this.lab.group);

    this.playerRig = createPlayerRig();
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.setWeapon(this.activeWeapon);
    this.scene.add(this.playerRig.root);

    // Replace ~40 static/prop/muzzle PointLights with a fixed pool of 8 dynamic PointLights
    this.lightPool = new DynamicPointLightPool(this.scene, 8);
    this.lightPool.captureLights(this.scene, {
      excludeRoot: this.lab.group,
      muzzleLight: this.playerRig.muzzleLight,
    });

    this.laserBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 1, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff2f66,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.laserBeamMesh.visible = false;
    this.scene.add(this.laserBeamMesh);

    this.laserBeamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1, 6, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.laserBeamCore.visible = false;
    this.scene.add(this.laserBeamCore);

    const lsGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -5)]);
    this.laserSightLine = new THREE.Line(
      lsGeo,
      new THREE.LineBasicMaterial({ color: 0x4effc6, transparent: true, opacity: 0.35 })
    );
    this.scene.add(this.laserSightLine);

    // Free-placement hologram preview helpers
    this.buildPreviewRoot.visible = false;
    this.scene.add(this.buildPreviewRoot);

    this.ceilingPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), this.dungeon.ceilingY);

    const dropGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -10, 0)]);
    this.buildPreviewDropLine = new THREE.Line(
      dropGeo,
      new THREE.LineBasicMaterial({ color: 0x4effb8, transparent: true, opacity: 0.72 })
    );
    this.buildPreviewDropLine.visible = false;
    this.scene.add(this.buildPreviewDropLine);

    this.buildPreviewRangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x4effb8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    this.buildPreviewRangeRing.rotation.x = -Math.PI / 2;
    this.buildPreviewRangeRing.visible = false;
    this.scene.add(this.buildPreviewRangeRing);

    const laneGeo = new THREE.PlaneGeometry(3.2, 1.0);
    laneGeo.rotateX(-Math.PI / 2);
    laneGeo.translate(0, 0, 0.5);
    this.buildPreviewLaneMesh = new THREE.Mesh(
      laneGeo,
      new THREE.MeshBasicMaterial({
        color: 0x4effb8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    this.buildPreviewLaneMesh.visible = false;
    this.scene.add(this.buildPreviewLaneMesh);

    const coneShape = new THREE.Shape();
    coneShape.moveTo(-0.08, 0);
    coneShape.lineTo(0.08, 0);
    coneShape.lineTo(0.42, 1.0);
    coneShape.lineTo(-0.42, 1.0);
    coneShape.closePath();
    const coneGeo = new THREE.ShapeGeometry(coneShape);
    coneGeo.rotateX(Math.PI / 2);
    this.buildPreviewConeMesh = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffa638,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    this.buildPreviewConeMesh.visible = false;
    this.scene.add(this.buildPreviewConeMesh);

    this.setupComposer();
    this.handleResize();
    this.resetShowcaseLayout();
    this.applyCryoWingState(false, true, true);
    this.spawnDemoSkirmish();
    this.bindEvents();

    (window as unknown as Record<string, unknown>).__XENOCRYPT = {
      setMode: (m: GameMode) => this.setMode(m),
      setLabSpecies: (s: AlienSpeciesId) => this.setLabSpecies(s),
      setLabAnim: (a: AlienAnimState) => this.setLabAnim(a),
      setLabLighting: (l: 'biolab' | 'dungeon' | 'noir') => this.setLabLighting(l),
      orbitLab: (dx: number, dy: number) => this.lab.orbit(dx, dy),
      zoomLab: (d: number) => this.lab.zoom(d),
      sendWave: (n?: number) => this.startWave(n),
      spawnAllSpecies: () => this.spawnAllSpeciesShowcase(),
      selectWeapon: (w: WeaponId) => this.selectWeapon(w),
      selectBuild: (t: TowerType | null) => this.selectBuild(t),
      rotateBuild: (deg: number) => this.rotateBuild((deg * Math.PI) / 180),
      toggleTacticalCam: () => this.toggleTacticalCam(),
      unlockAllUpgrades: () => this.unlockAllUpgrades(),
      toggleCryoWing: () => this.toggleCryoWing(),
      setCryoWingUnlocked: (u: boolean, instant?: boolean) => this.applyCryoWingState(u, !!instant, false),
      triggerProp: (id: string) => this.triggerPropById(id),
      getProps: () => this.shipProps.props.map((p) => ({ id: p.id, kind: p.kind, wing: p.wing, col: p.col, row: p.row })),
      setPatchMood: (m: PatchMood) => {
        this.patchMood = m;
        this.patchHappyTimer = m === 'happy' ? 3.5 : 0;
        this.playerRig.setMood?.(m);
      },
      enqueueRadio: (beatId: string) => this.radio.enqueue(beatId, { replace: true }),
      dismissRadio: () => this.dismissRadio(),
      setCameraDebug: (cx: number, cy: number, cz: number, lx: number, ly: number, lz: number) => {
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(lx, ly, lz);
      },
      getState: () => this.buildHudSnapshot(),
      arePathsSealed: () => this.pathfinder.areAllPathsSealed(),
      getOpenDist: () => this.pathfinder.getOpenDistanceFromSpawn(0),
      towerCount: () => this.towers.length,
      wallCeilCount: () => this.towers.filter((t) => TOWER_MAP[t.type].mount !== 'floor').length,
      alienCount: () => this.aliens.filter((a) => !a.dead).length,
      teleportPlayer: (col: number, row: number) => {
        const [x, z] = gridToWorld(col, row);
        this.playerPos.set(x, 0, z);
      },
      lookYaw: () => this.camYaw,
      simulateMouseTurn: (dx: number, dy: number) => {
        this.camYaw -= dx * 0.0042;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0032, -0.22, 0.92);
      },
      getPlayerYaw: () => this.playerYaw,
      getPerfStats: () => {
        let visibleMeshes = 0;
        let visiblePointLights = 0;
        let totalPointLights = 0;
        let shadowCasters = 0;
        let shadowLights = 0;
        this.scene.traverse((obj) => {
          if ((obj as THREE.PointLight).isPointLight) {
            totalPointLights++;
            let v = obj.visible;
            let p = obj.parent;
            while (v && p) {
              v = p.visible;
              p = p.parent;
            }
            if (v && (obj as THREE.PointLight).intensity > 0) visiblePointLights++;
          }
          if ((obj as THREE.Light).isLight && (obj as THREE.Light).castShadow) {
            let v = obj.visible;
            let p = obj.parent;
            while (v && p) {
              v = p.visible;
              p = p.parent;
            }
            if (v) shadowLights++;
          }
          if ((obj as THREE.Mesh).isMesh) {
            let v = obj.visible;
            let p = obj.parent;
            while (v && p) {
              v = p.visible;
              p = p.parent;
            }
            if (v) {
              visibleMeshes++;
              if (obj.castShadow) shadowCasters++;
            }
          }
        });
        return {
          calls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
          geometries: this.renderer.info.memory.geometries,
          textures: this.renderer.info.memory.textures,
          programs: this.renderer.info.programs?.length ?? 0,
          visibleMeshes,
          visiblePointLights,
          totalPointLights,
          shadowCasters,
          shadowLights,
          simMs: +this.perfSimMs.toFixed(2),
          renderMs: +this.perfRenderMs.toFixed(2),
          overlayMs: +this.perfOverlayMs.toFixed(2),
        };
      },
    };

    this.lastTime = performance.now();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private setupComposer(): void {
    try {
      const size = new THREE.Vector2();
      this.renderer.getSize(size);
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      // Bloom is a wide Gaussian blur; half-resolution cuts all 11 blur passes by 4x pixels with identical look
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(size.x * 0.5)), Math.max(1, Math.floor(size.y * 0.5))),
        0.22,
        0.38,
        1.14
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  private snapAnchorToSurface(anchor: ShowcaseMountAnchor): {
    worldPos: [number, number, number];
    normal: [number, number, number];
  } {
    if (anchor.kind === 'wall') {
      const n = new THREE.Vector3(...anchor.normal).normalize();
      const origin = new THREE.Vector3(...anchor.worldPos).addScaledVector(n, 2.2);
      const dir = n.clone().negate();
      this.raycaster.set(origin, dir);
      const hits = this.raycaster.intersectObjects(this.dungeon.wallSurfaces, false);
      for (const h of hits) {
        if (!h.face || h.distance > 4.6) continue;
        const hn = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
        if (Math.abs(hn.y) < 0.25 && hn.dot(n) > 0.5) {
          return {
            worldPos: [h.point.x + hn.x * 0.02, h.point.y, h.point.z + hn.z * 0.02],
            normal: [hn.x, 0, hn.z],
          };
        }
      }
      return { worldPos: anchor.worldPos, normal: anchor.normal };
    }

    const origin = new THREE.Vector3(anchor.worldPos[0], 3.0, anchor.worldPos[2]);
    this.raycaster.set(origin, new THREE.Vector3(0, 1, 0));
    const hits = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false);
    for (const h of hits) {
      if (!h.face) continue;
      const hn = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
      if (hn.y < -0.8) {
        return {
          worldPos: [h.point.x, h.point.y - 0.01, h.point.z],
          normal: [0, -1, 0],
        };
      }
    }
    return {
      worldPos: [anchor.worldPos[0], this.dungeon.ceilingY - 0.01, anchor.worldPos[2]],
      normal: [0, -1, 0],
    };
  }

  private resetShowcaseLayout(): void {
    for (const tw of this.towers) this.scene.remove(tw.rig.root);
    this.towers = [];
    this.pathfinder.reset();
    this.dungeon.group.updateMatrixWorld(true);

    for (const item of SHOWCASE_LAYOUT) {
      const anchor = item.hardpointId
        ? SHOWCASE_MOUNT_ANCHORS.find((h) => h.id === item.hardpointId)
        : undefined;
      if (anchor) {
        const snapped = this.snapAnchorToSurface(anchor);
        this.placeTowerInternal(item.col, item.row, item.type, item.tier, anchor.kind, snapped.worldPos, snapped.normal);
      } else {
        this.placeTowerInternal(item.col, item.row, item.type, item.tier, 'floor');
      }
    }
    this.syncPathfinder();
    this.updateBuildSurfaceVisuals();
  }

  private getTowerMaxHp(type: TowerType, tier: 1 | 2 | 3): number {
    const spec = TOWER_MAP[type];
    const mult = (tier === 1 ? 1 : tier === 2 ? 1.55 : 2.25) * (type === 'barricade' ? this.mods.barricadeHpMult : 1);
    return Math.round(spec.maxHp * mult);
  }

  private placeTowerInternal(
    col: number,
    row: number,
    type: TowerType,
    tier: 1 | 2 | 3,
    mountKind: MountKind = 'floor',
    worldPos?: [number, number, number],
    mountNormal: [number, number, number] = mountKind === 'ceiling' ? [0, -1, 0] : [0, 1, 0],
    yaw = 0
  ): TowerEntity {
    const rig = createTowerRig(type, tier, this.tex);
    const pos = new THREE.Vector3();

    if (worldPos) {
      pos.set(worldPos[0], worldPos[1], worldPos[2]);
    } else {
      const [wx, wz] = gridToWorld(col, row);
      const floorY = mountKind === 'floor' && CITADEL_MAP[row]?.[col] === 'conduit' ? CONDUIT_HEIGHT : 0;
      pos.set(wx, floorY, wz);
    }
    rig.root.position.copy(pos);

    if (mountKind === 'wall') {
      rig.root.lookAt(
        pos.x + mountNormal[0],
        pos.y + mountNormal[1],
        pos.z + mountNormal[2]
      );
    } else {
      rig.root.rotation.y = yaw;
    }

    this.scene.add(rig.root);

    const maxHp = this.getTowerMaxHp(type, tier);
    const entity: TowerEntity = {
      id: this.nextEntityId++,
      type,
      tier,
      col,
      row,
      mountKind,
      mountNormal,
      yaw,
      pos,
      rig,
      hp: maxHp,
      maxHp,
      hitFlash: 0,
      cooldown: Math.random() * 0.4,
      activeAnimTimer: 0,
      kills: 0,
      damageDealt: 0,
    };
    this.towers.push(entity);
    return entity;
  }

  private syncPathfinder(): void {
    this.sealCacheKey = '';
    this.pathfinder.syncTowers(
      this.towers
        .filter((t) => TOWER_MAP[t.type].blocksGround && t.mountKind === 'floor')
        .map((t) => ({
          id: t.id,
          type: t.type,
          x: t.pos.x,
          z: t.pos.z,
          yaw: t.yaw,
          isBarricade: t.type === 'barricade',
          hpRatio: t.hp / Math.max(1, t.maxHp),
        }))
    );
  }

  public rotateBuild(deltaRad: number): void {
    if (!this.selectedBuild) return;
    const mount = TOWER_MAP[this.selectedBuild].mount;
    if (mount === 'wall') {
      this.buildWallAngle = THREE.MathUtils.clamp(this.buildWallAngle + deltaRad, -Math.PI / 4, Math.PI / 4);
    } else {
      const twoPi = Math.PI * 2;
      this.buildYaw = ((this.buildYaw + deltaRad) % twoPi + twoPi) % twoPi;
    }
    this.emitHud();
  }

  private getCurrentBuildRotationDeg(): number {
    if (!this.selectedBuild) return 0;
    const rad = TOWER_MAP[this.selectedBuild].mount === 'wall' ? this.buildWallAngle : this.buildYaw;
    return Math.round((rad * 180) / Math.PI);
  }

  private updateBuildSurfaceVisuals(): void {
    if (!this.selectedBuild) {
      this.dungeon.setBuildSurfaceMode('none');
      return;
    }
    const mount = TOWER_MAP[this.selectedBuild].mount;
    this.dungeon.setBuildSurfaceMode(mount);
  }

  private hideBuildPreviews(): void {
    this.dungeon.buildGhost.visible = false;
    this.buildPreviewRoot.visible = false;
    this.buildPreviewDropLine.visible = false;
    this.buildPreviewRangeRing.visible = false;
    this.buildPreviewLaneMesh.visible = false;
    this.buildPreviewConeMesh.visible = false;
  }

  private getOrCreatePreviewRig(type: TowerType): { root: THREE.Group; mats: THREE.MeshBasicMaterial[] } {
    const existing = this.buildPreviewCache.get(type);
    if (existing) return existing;

    const rig = createTowerRig(type, 1, this.tex);
    const mats: THREE.MeshBasicMaterial[] = [];
    const seen = new Set<THREE.MeshBasicMaterial>();
    rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = false;
        m.receiveShadow = false;
        const holoMat = new THREE.MeshBasicMaterial({
          color: 0x4effb8,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        });
        m.material = holoMat;
        if (!seen.has(holoMat)) {
          seen.add(holoMat);
          mats.push(holoMat);
        }
      }
    });
    const entry = { root: rig.root, mats };
    this.buildPreviewCache.set(type, entry);
    this.buildPreviewRoot.add(entry.root);
    return entry;
  }

  private setActivePreviewRig(type: TowerType, colorHex: number, opacity = 0.48): void {
    for (const [k, entry] of this.buildPreviewCache) {
      entry.root.visible = k === type;
    }
    const active = this.getOrCreatePreviewRig(type);
    active.root.visible = true;
    for (const mat of active.mats) {
      mat.color.setHex(colorHex);
      mat.opacity = opacity;
    }
  }

  private spawnDemoSkirmish(): void {
    const demoLineup: Array<{ sp: AlienSpeciesId; col: number; row: number }> = [
      { sp: 'drone', col: 5, row: 5 },
      { sp: 'drone', col: 6, row: 12 },
      { sp: 'stalker', col: 10, row: 5 },
      { sp: 'stalker', col: 15, row: 12 },
      { sp: 'squid', col: 11, row: 7 },
      { sp: 'squid', col: 23, row: 6 },
      { sp: 'spitter', col: 14, row: 5 },
      { sp: 'juggernaut', col: 17, row: 12 },
      { sp: 'drone', col: 24, row: 8 },
    ];
    for (const d of demoLineup) {
      const [x, z] = gridToWorld(d.col, d.row);
      this.spawnAlien(d.sp, x, z);
    }
  }

  public spawnAlien(species: AlienSpeciesId, customX?: number, customZ?: number): AlienEntity {
    const spec = ALIEN_SPECIES[species];
    const rig = createAlienRig(species, this.tex);
    const useCryoSpawn = customX === undefined && this.cryoWingUnlocked && Math.random() < 0.32;
    const pool = useCryoSpawn ? CRYO_SPAWN_TILES : SPAWN_TILES;
    const spawnPair = pool[Math.floor(Math.random() * pool.length)];
    const [sx, sz] = gridToWorld(spawnPair[0], spawnPair[1]);
    const x = customX ?? (useCryoSpawn ? sx + (Math.random() - 0.5) * 1.4 : sx - 0.6 + (Math.random() - 0.5) * 1.1);
    const z = customZ ?? (useCryoSpawn ? sz + 0.55 + Math.random() * 0.8 : sz + (Math.random() - 0.5) * 1.6);

    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const waveHpScale = 1 + Math.max(0, this.wave - 1) * 0.14;
    const maxHp = Math.round(spec.hp * waveHpScale);

    const entity: AlienEntity = {
      id: this.nextEntityId++,
      species,
      rig,
      hp: maxHp,
      maxHp,
      pos: new THREE.Vector3(x, 0, z),
      vel: new THREE.Vector3(),
      yaw: Math.PI / 2,
      radius: spec.radius,
      speed: spec.speed,
      armor: spec.armor,
      flying: spec.flying,
      ranged: spec.ranged,
      slowAmount: 0,
      slowTimer: 0,
      stunTimer: 0,
      burnTimer: 0,
      attackCooldown: 1.5,
      spawnTimer: 6.5,
      dead: false,
      deathTimer: 0,
      flashTimer: 0,
      animState: 'walk',
      routePref: (['shortest', 'north', 'south'] as RoutePreference[])[Math.floor(Math.random() * 3)],
      lateralBias: (Math.random() - 0.5) * TILE_SIZE * 0.42,
      meleeCooldown: 0.4,
    };
    this.aliens.push(entity);
    return entity;
  }

  public clearAliens(): void {
    for (const a of this.aliens) {
      this.scene.remove(a.rig.root);
      disposeAlienRig(a.rig);
    }
    this.aliens = [];
  }

  public setMode(newMode: GameMode): void {
    this.sound.unlock();
    const prevMode = this.mode;
    this.mode = newMode;
    if (newMode !== 'play' && document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
    this.scene.fog = newMode === 'lab' ? null : this.dungeonFog;
    this.lab.setActive(newMode === 'lab');
    this.dungeon.group.visible = newMode !== 'lab';
    this.playerRig.root.visible = newMode !== 'lab';
    if (newMode === 'play') {
      this.leftMouseDown = false;
      this.rightMouseDown = false;
      this.hasLastPointer = false;
      if (prevMode !== 'play') this.snapCameraNextFrame = true;
      this.updateBuildSurfaceVisuals();
    } else {
      this.hideBuildPreviews();
      this.dungeon.setBuildSurfaceMode('none');
    }
    this.emitHud();
  }

  public startFreshGame(): void {
    this.sound.unlock();
    this.clearAliens();
    this.resetShowcaseLayout();
    this.wave = 1;
    this.waveActive = false;
    this.spawnQueue = [];
    this.coreHp = 250;
    this.coreMaxHp = 250;
    this.mods = this.upgrades.computeModifiers();
    this.coreShield = this.mods.coreMaxShield;
    this.scrap = 1800;
    this.kills = 0;
    this.score = 0;
    this.combo = 0;
    this.playerHp = this.playerMaxHp;
    const [px, pz] = gridToWorld(27, 8.5);
    this.playerPos.set(px, 0, pz);
    this.camYaw = Math.PI / 2;
    this.camPitch = 0.2;
    this.playerYaw = -Math.PI / 2;
    this.camBoomDist = 7.6;
    this.snapCameraNextFrame = true;
    this.gameOver = false;
    this.victory = false;
    this.selectedBuild = null;
    this.selectedTowerId = null;
    this.currentBuildPreview = null;
    this.buildValid = false;
    this.hideBuildPreviews();
    this.updateBuildSurfaceVisuals();
    this.shipProps.reset();
    this.radio.reset();
    this.lastRadioId = null;
    this.shutterActiveTimer = 0;
    this.airlockVentTimer = 0;
    this.cryoValveTimer = 0;
    this.holoDecoyTimer = 0;
    this.turretOverchargeTimer = 0;
    this.dungeon.setShutterClosed(false);
    this.pathfinder.setShutterClosed(false);
    this.applyCryoWingState(false, true, true);
    this.setMode('play');
    this.radio.enqueue('intro', { replace: true });
    this.sound.playPatchChirp('curious');
    this.startWave(1);
  }

  public startWave(waveNum?: number): void {
    this.sound.unlock();
    if (waveNum !== undefined) this.wave = Math.max(1, Math.min(SHOWCASE_WAVES.length, waveNum));
    const def = SHOWCASE_WAVES[this.wave - 1] ?? SHOWCASE_WAVES[SHOWCASE_WAVES.length - 1];
    // Automatically unlock Wing 2 (Cryo Foundry & Med-Bay) live when advancing into Wave 2+
    if (this.wave >= 2 && !this.cryoWingUnlocked) {
      this.applyCryoWingState(true, false, false);
    }
    this.spawnQueue = [];
    this.waveClock = 0;
    for (const e of def.entries) {
      for (let i = 0; i < e.count; i++) {
        this.spawnQueue.push({
          species: e.species,
          spawnAt: e.delay + i * e.interval,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.spawnAt - b.spawnAt);
    this.waveActive = true;
    this.sound.playWaveHorn();
    this.showBanner(`WAVE ${def.number}: ${def.title.toUpperCase()}`, def.number === 5 ? '#d05bff' : '#ffb85c');
    if (def.number === 1) this.radio.enqueueOnce('wave_1_start');
    else if (def.number === 2) this.radio.enqueueOnce('wave_2_start');
    else if (def.number === 3) this.radio.enqueueOnce('wave_3_start');
    else if (def.number === 5) this.radio.enqueueOnce('boss_spawn', { replace: true });
    this.emitHud();
  }

  public spawnAllSpeciesShowcase(): void {
    this.sound.unlock();
    const order: AlienSpeciesId[] = ['drone', 'drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch'];
    order.forEach((sp, i) => {
      const [sx, sz] = gridToWorld(1 + (i % 2), i % 2 === 0 ? 5.2 : 11.6);
      this.spawnAlien(sp, sx + (i * 0.4), sz + (i - 3) * 0.45);
    });
    this.waveActive = true;
    this.sound.playWaveHorn();
    this.showBanner('ALL-SPECIES SURGE — TWIN BREACHES', '#c850ff');
    this.emitHud();
  }

  public spawnBossNow(): void {
    this.sound.unlock();
    const [sx, sz] = gridToWorld(1.5, 5.5);
    this.spawnAlien('matriarch', sx, sz);
    this.spawnAlien('squid', sx - 1, sz - 2);
    this.spawnAlien('squid', sx - 1, sz + 2);
    this.waveActive = true;
    this.sound.playWaveHorn();
    this.showBanner('APEX DETECTED: BROOD MATRIARCH', '#d65aff');
    this.radio.enqueueOnce('boss_spawn', { replace: true });
    this.sound.playPatchChirp('alert');
    this.emitHud();
  }

  public toggleCryoWing(): void {
    this.sound.unlock();
    this.applyCryoWingState(!this.cryoWingUnlocked, false, false);
    this.emitHud();
  }

  public dismissRadio(): void {
    this.radio.skip();
    this.emitHud();
  }

  private applyCryoWingState(unlocked: boolean, instant: boolean, silent: boolean): void {
    this.cryoWingUnlocked = unlocked;
    if (unlocked) {
      this.unlockedWings.add('cryo');
    } else {
      this.unlockedWings.delete('cryo');
    }
    this.dungeon.setCryoWingUnlocked(unlocked, instant);
    this.pathfinder.setUnlockedWings(this.unlockedWings);
    this.pathfinder.setActiveSpawnTiles(
      unlocked ? [...SPAWN_TILES, ...CRYO_SPAWN_TILES] : SPAWN_TILES
    );
    if (!silent) {
      if (unlocked) {
        this.sound.playBulkheadUnlock();
        this.sound.playPatchChirp('alert');
        this.playerRig.triggerHappyBounce?.();
        this.patchHappyTimer = 1.6;
        this.showBanner('WING 2 UNLOCKED: CRYO FOUNDRY & MED-BAY', '#66f0ff');
        this.radio.enqueueOnce('cryo_unlock', { replace: true });
        this.recoilShake = Math.max(this.recoilShake, 0.35);
      } else {
        this.sound.playShutterSlam();
        this.showBanner('CRYO BULKHEADS SEALED', '#ffaa3b');
      }
    }
  }

  private triggerPropById(propId: string): boolean {
    const res = this.shipProps.tryActivateProp(propId, this.unlockedWings);
    if (!res.ok) return false;
    const { prop, targetWorldPos } = res;
    const tx = targetWorldPos.x;
    const tz = targetWorldPos.z;

    if (prop.kind === 'airlock_vent') {
      this.airlockVentTimer = prop.activeDuration;
      this.airlockVentCenter.set(tx, 0, tz);
      this.airlockVentRadius = prop.effectRadius;
      this.sound.playAirlockVent();
      this.sound.playPatchChirp('curious');
      this.spawnShockwave(tx, 0.35, tz, 8.5, '#ff6b4a', 0.55);
      this.showBanner('AIRLOCK DECOMPRESSION — SUCTION ACTIVE!', '#ff6b4a');
      this.radio.enqueue('prop_airlock_vent', { replace: true });
    } else if (prop.kind === 'cargo_drop') {
      this.sound.playCargoDrop();
      this.sound.playPatchChirp('happy');
      this.spawnShockwave(tx, 0.25, tz, prop.effectRadius, '#ffaa3b', 0.55);
      this.spawnBurst(tx, 0.8, tz, 22, '#ffaa3b', 11);
      this.recoilShake = Math.max(this.recoilShake, 0.55);
      for (const a of this.aliens) {
        if (a.dead || a.flying) continue;
        if (Math.hypot(a.pos.x - tx, a.pos.z - tz) <= prop.effectRadius) {
          a.stunTimer = Math.max(a.stunTimer, 1.8);
          this.damageAlien(a, 240, false, true, 'tower');
        }
      }
      this.showBanner('CARGO DROP IMPACT!', '#ffaa3b');
      this.radio.enqueue('prop_cargo_drop', { replace: true });
    } else if (prop.kind === 'cryo_valve') {
      this.cryoValveTimer = prop.activeDuration;
      this.cryoValveCenter.set(tx, 0, tz);
      this.cryoValveRadius = prop.effectRadius;
      this.sound.playCryoBurst();
      this.sound.playPatchChirp('curious');
      this.spawnShockwave(tx, 0.35, tz, prop.effectRadius * 0.8, '#66f0ff', 0.65);
      this.spawnBurst(tx, 1.2, tz, 20, '#88f4ff', 9);
      this.showBanner('LIQUID-N2 LINE RUPTURED — FLASH FREEZE!', '#66f0ff');
      this.radio.enqueue('prop_cryo_valve', { replace: true });
    } else if (prop.kind === 'holo_decoy') {
      this.holoDecoyTimer = prop.activeDuration;
      this.holoDecoyCenter.set(tx, 0, tz);
      this.holoDecoyRadius = prop.effectRadius;
      this.sound.playHoloDecoy();
      this.sound.playPatchChirp('happy');
      this.spawnShockwave(tx, 0.35, tz, 6.2, '#56e8ff', 0.5);
      this.showBanner('DECOY ACTIVE: FREE COFFEE IN SECTOR B!', '#56e8ff');
      this.radio.enqueue('prop_holo_decoy', { replace: true });
    } else if (prop.kind === 'blast_shutter') {
      this.shutterActiveTimer = prop.activeDuration;
      this.dungeon.setShutterClosed(true);
      this.pathfinder.setShutterClosed(true);
      this.sound.playShutterSlam();
      this.sound.playPatchChirp('alert');
      this.recoilShake = Math.max(this.recoilShake, 0.4);
      this.showBanner('SOUTH GATE SHUTTER SEALED (14s)', '#ff4f5e');
      this.radio.enqueue('prop_blast_shutter', { replace: true });
    } else if (prop.kind === 'repair_terminal') {
      this.turretOverchargeTimer = prop.activeDuration;
      this.turretOverchargeCenter.set(tx, 0, tz);
      this.turretOverchargeRadius = prop.effectRadius;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 60);
      for (const tw of this.towers) {
        if (Math.hypot(tw.pos.x - tx, tw.pos.z - tz) <= prop.effectRadius) {
          tw.hp = Math.min(tw.maxHp, tw.hp + 220);
        }
      }
      this.sound.playOvercharge();
      this.sound.playPatchChirp('happy');
      this.playerRig.triggerHappyBounce?.();
      this.patchHappyTimer = 1.6;
      this.spawnShockwave(tx, 0.35, tz, 11.5, '#ffd166', 0.65);
      this.spawnBurst(tx, 1.3, tz, 18, '#ffd166', 8);
      this.showBanner('AEGIS OVERCHARGE — REPAIRED & +35% ROF!', '#ffd166');
      this.radio.enqueue('prop_repair_terminal', { replace: true });
    }

    this.emitHud();
    return true;
  }

  private tryInteractNearestProp(): void {
    const nearest = this.shipProps.getNearestProp(this.playerPos.x, this.playerPos.z, 5.2, this.unlockedWings);
    if (!nearest) return;
    if (!nearest.ready) {
      this.sound.playError();
      return;
    }
    this.triggerPropById(nearest.id);
  }

  public selectWeapon(id: WeaponId): void {
    this.activeWeapon = id;
    this.playerRig.setWeapon(id);
    if (this.selectedBuild) {
      this.selectedBuild = null;
      this.currentBuildPreview = null;
      this.buildWarning = null;
      this.buildValid = false;
      this.hideBuildPreviews();
      this.updateBuildSurfaceVisuals();
    }
    this.emitHud();
  }

  public selectBuild(type: TowerType | null): void {
    this.selectedBuild = this.selectedBuild === type ? null : type;
    if (this.selectedBuild) {
      this.selectedTowerId = null;
    } else {
      this.hideBuildPreviews();
    }
    this.currentBuildPreview = null;
    this.buildWarning = null;
    this.buildValid = false;
    this.updateBuildSurfaceVisuals();
    this.emitHud();
  }

  public toggleTacticalCam(): void {
    this.tacticalCam = !this.tacticalCam;
    if (this.tacticalCam && document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.emitHud();
  }

  public requestPointerLock(): void {
    this.sound.unlock();
    if (this.mode !== 'play') return;
    try {
      this.canvas.requestPointerLock?.();
    } catch {
      // embedded browsers may block pointer lock — continuous mouse steering still works!
    }
  }

  public setLabSpecies(sp: AlienSpeciesId): void {
    this.lab.setSpecies(sp);
    this.emitHud();
  }

  public setLabAnim(anim: AlienAnimState): void {
    this.lab.setAnimState(anim);
    this.emitHud();
  }

  public setLabLighting(mode: 'biolab' | 'dungeon' | 'noir'): void {
    this.lab.applyLighting(mode);
    this.emitHud();
  }

  public purchaseUpgrade(id: string): boolean {
    this.sound.unlock();
    const res = this.upgrades.purchase(id, this.scrap);
    if (!res.ok) {
      this.sound.playError();
      return false;
    }
    this.scrap -= res.cost;
    this.recomputeModifiers();
    this.sound.playUpgrade();
    this.showBanner('UPGRADE INSTALLED', '#4effc6');
    this.emitHud();
    return true;
  }

  public unlockAllUpgrades(): void {
    this.sound.unlock();
    this.upgrades.unlockAll();
    this.recomputeModifiers();
    this.scrap = Math.max(this.scrap, 3000);
    this.sound.playUpgrade();
    this.showBanner('ALL SHOWCASE UPGRADES UNLOCKED', '#ffd166');
    this.emitHud();
  }

  public resetUpgrades(): void {
    this.upgrades.reset();
    this.recomputeModifiers();
    this.emitHud();
  }

  private recomputeModifiers(): void {
    const prevShieldMax = this.mods.coreMaxShield;
    this.mods = this.upgrades.computeModifiers();
    if (this.mods.coreMaxShield > prevShieldMax) {
      this.coreShield += this.mods.coreMaxShield - prevShieldMax;
    }
    this.coreShield = Math.min(this.coreShield, this.mods.coreMaxShield);
  }

  public upgradeSelectedTower(): boolean {
    const tw = this.getSelectedTower();
    if (!tw || tw.tier >= 3) return false;
    const nextTier = (tw.tier + 1) as 2 | 3;
    if (nextTier > this.mods.maxTowerTier) {
      this.showBanner(`UNLOCK TIER ${nextTier} IN FORTRESS TREE`, '#ff6b7a');
      this.sound.playError();
      return false;
    }
    const spec = TOWER_MAP[tw.type];
    const baseCost = spec.upgradeCosts[tw.tier - 1];
    const cost = Math.round(baseCost * (1 - this.mods.buildDiscount));
    if (this.scrap < cost) {
      this.showBanner('INSUFFICIENT SCRAP', '#ff6b7a');
      this.sound.playError();
      return false;
    }
    this.scrap -= cost;
    tw.tier = nextTier;
    tw.maxHp = this.getTowerMaxHp(tw.type, tw.tier);
    tw.hp = tw.maxHp;
    this.scene.remove(tw.rig.root);
    const newRig = createTowerRig(tw.type, tw.tier, this.tex);
    newRig.root.position.copy(tw.pos);
    if (tw.mountKind === 'wall') {
      newRig.root.lookAt(
        tw.pos.x + tw.mountNormal[0],
        tw.pos.y + tw.mountNormal[1],
        tw.pos.z + tw.mountNormal[2]
      );
    } else {
      newRig.root.rotation.y = tw.yaw;
    }
    this.scene.add(newRig.root);
    tw.rig = newRig;
    this.syncPathfinder();
    this.spawnShockwave(tw.pos.x, tw.mountKind !== 'floor' ? Math.max(0.25, tw.pos.y - 1) : 0.25, tw.pos.z, 3.2, spec.accentColor, 0.4);
    this.sound.playUpgrade();
    this.sound.playPatchChirp('happy');
    this.playerRig.triggerHappyBounce?.();
    this.patchHappyTimer = 1.2;
    this.emitHud();
    return true;
  }

  public sellSelectedTower(): void {
    const idx = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    if (idx === -1) return;
    const tw = this.towers[idx];
    const val = this.getTowerSellValue(tw);
    this.scrap += val;
    this.scene.remove(tw.rig.root);
    this.towers.splice(idx, 1);
    if (TOWER_MAP[tw.type].blocksGround && tw.mountKind === 'floor') {
      this.syncPathfinder();
    }
    this.selectedTowerId = null;
    this.updateBuildSurfaceVisuals();
    this.sound.playBuild();
    this.showBanner(`SALVAGED +${val} SCRAP`, '#7dffb3');
    this.emitHud();
  }

  private getTowerSellValue(tw: TowerEntity): number {
    const spec = TOWER_MAP[tw.type];
    let spent = spec.cost;
    if (tw.tier >= 2) spent += spec.upgradeCosts[0];
    if (tw.tier >= 3) spent += spec.upgradeCosts[1];
    return Math.round(spent * 0.72);
  }

  private getSelectedTower(): TowerEntity | null {
    return this.towers.find((t) => t.id === this.selectedTowerId) ?? null;
  }

  private showBanner(text: string, color: string): void {
    this.bannerText = text;
    this.bannerColor = color;
    this.bannerTimer = 2.8;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mouseleave', () => {
      this.hasLastPointer = false;
    });
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.renderer.dispose();
  }

  private handleResize = (): void => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setSize(w, h);
      if (this.bloomPass) {
        this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      }
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlayCanvas.width = Math.floor(w * dpr);
    this.overlayCanvas.height = Math.floor(h * dpr);
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    this.hasLastPointer = false;
    this.emitHud();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat && ['Tab', 'KeyU', 'KeyT', 'KeyL'].includes(e.code)) return;
    this.keys.add(e.code);

    if (e.code === 'Tab' || e.code === 'KeyU') {
      e.preventDefault();
      this.setMode(this.mode === 'upgrades' ? 'play' : 'upgrades');
      return;
    }
    if (e.code === 'Escape') {
      if (this.selectedBuild) {
        this.selectBuild(null);
      } else if (this.mode === 'upgrades' || this.mode === 'lab') {
        this.setMode('play');
      }
      return;
    }
    if (this.mode !== 'play') return;

    const digitMap: Record<string, WeaponId> = {
      Digit1: 'pistol',
      Digit2: 'shotgun',
      Digit3: 'plasma',
      Digit4: 'laser',
      Digit5: 'cryo',
      Digit6: 'singularity',
    };
    if (digitMap[e.code]) {
      this.selectWeapon(digitMap[e.code]);
      return;
    }

    const buildMap: Record<string, TowerType> = {
      KeyZ: 'barricade',
      KeyX: 'sentry',
      KeyC: 'arc',
      KeyV: 'cryo',
      KeyB: 'rail',
      KeyN: 'spikes',
      Digit7: 'wall_blades',
      Digit8: 'wall_flame',
      Digit9: 'ceil_laser',
      Digit0: 'ceil_crusher',
    };
    if (buildMap[e.code]) {
      this.selectBuild(buildMap[e.code]);
      return;
    }

    if (e.code === 'KeyR' && this.selectedBuild) {
      this.rotateBuild((e.shiftKey ? -1 : 1) * (Math.PI / 12));
      return;
    }
    if (e.code === 'KeyT') this.toggleTacticalCam();
    if (e.code === 'KeyL') this.requestPointerLock();
    if (e.code === 'KeyE') {
      if (!this.selectedTowerId) this.selectNearestTower();
      this.upgradeSelectedTower();
    }
    if (e.code === 'KeyF') {
      this.tryInteractNearestProp();
    }
    if (e.code === 'KeyQ') this.sellSelectedTower();
    if (e.code === 'Space' && this.playerPos.y <= 0.05) {
      this.playerVelY = 9.4;
    }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.dashCooldown <= 0) {
      this.triggerDash();
    }
    if (e.code === 'KeyG' && !this.waveActive && !this.gameOver) {
      this.startWave(this.wave);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.sound.unlock();
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.hasLastPointer = true;
    this.updateMouseNdc(e);

    if (this.mode === 'lab') {
      this.labDrag = true;
      return;
    }
    if (this.mode !== 'play') return;

    if (e.button === 2) {
      if (this.selectedBuild && !this.tacticalCam) {
        this.selectBuild(null); // right-click cancels build mode cleanly
      } else if (this.selectedBuild) {
        this.rightMouseDown = true;
      } else {
        this.rightMouseDown = true;
        this.trySelectTowerUnderCursor();
      }
      return;
    }

    if (e.button === 0) {
      if (this.selectedBuild) {
        this.tryPlaceSelectedTower();
        if (!this.pointerLocked && !this.tacticalCam) {
          this.requestPointerLock();
        }
        return;
      }
      // Lock pointer smoothly for infinite shooter rotation while firing immediately
      if (!this.pointerLocked && !this.tacticalCam) {
        this.requestPointerLock();
      }
      this.leftMouseDown = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.leftMouseDown = false;
      this.labDrag = false;
    }
    if (e.button === 2) {
      this.rightMouseDown = false;
    }
  };

  /**
   * Fluid mouse-turn camera & character control:
   * - In 3rd-person (`!tacticalCam`), moving the mouse ALWAYS turns BOTH camera and
   *   character directly — for both combat aiming and trap placement!
   * - In Tactical Overview (`tacticalCam`), the mouse points freely at the arena map.
   */
  private handleMouseMove = (e: MouseEvent): void => {
    this.updateMouseNdc(e);

    if (this.mode === 'lab' && this.labDrag) {
      this.lab.orbit(e.clientX - this.lastPointerX, e.clientY - this.lastPointerY);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }

    if (this.mode === 'play') {
      if (this.pointerLocked) {
        this.camYaw -= e.movementX * 0.0034;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0028, -0.65, 1.0);
      } else if (!this.hasLastPointer) {
        this.hasLastPointer = true;
      } else {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        const shouldSteer = !this.tacticalCam || this.rightMouseDown;
        if (shouldSteer && Math.abs(dx) < 180 && Math.abs(dy) < 180) {
          this.camYaw -= dx * 0.0052;
          this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, -0.65, 1.0);
        }
      }
    }

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.mode === 'lab') {
      e.preventDefault();
      this.lab.zoom(e.deltaY);
      return;
    }
    if (this.mode === 'play') {
      e.preventDefault();
      if (this.selectedBuild) {
        this.rotateBuild((e.deltaY > 0 ? 1 : -1) * (Math.PI / 12));
        return;
      }
      const idx = WEAPONS.findIndex((w) => w.id === this.activeWeapon);
      const next = (idx + (e.deltaY > 0 ? 1 : -1) + WEAPONS.length) % WEAPONS.length;
      this.selectWeapon(WEAPONS[next].id);
    }
  };

  private updateMouseNdc(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private triggerDash(): void {
    this.dashTimer = 0.22;
    this.dashCooldown = 2.6 * this.mods.playerDashCooldownMult;
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    this.dashDir.set(0, 0, 0);
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.dashDir.add(fwd);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.dashDir.sub(fwd);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.dashDir.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.dashDir.sub(right);
    if (this.dashDir.lengthSq() < 0.01) this.dashDir.copy(fwd);
    this.dashDir.normalize();
    this.sound.playDash();
    this.spawnBurst(this.playerPos.x, 1.1, this.playerPos.z, 12, '#4effe6', 7);
  }

  private selectNearestTower(): void {
    let best: TowerEntity | null = null;
    let bestD = 11.0;
    for (const tw of this.towers) {
      const d = tw.pos.distanceTo(this.playerPos);
      if (d < bestD) {
        bestD = d;
        best = tw;
      }
    }
    this.selectedTowerId = best ? best.id : null;
  }

  private trySelectTowerUnderCursor(): void {
    const ndc = !this.tacticalCam ? new THREE.Vector2(0, 0) : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);
    const ro = this.raycaster.ray.origin;
    const rd = this.raycaster.ray.direction;

    let best: TowerEntity | null = null;
    let bestScore = Infinity;
    for (const tw of this.towers) {
      const centerY = tw.mountKind === 'floor' ? (TOWER_MAP[tw.type].isFloorTrap ? 0.35 : 1.2) : tw.pos.y;
      const p = this.tmpV1.set(tw.pos.x, centerY, tw.pos.z);
      const proj = p.clone().sub(ro).dot(rd);
      if (proj < 0.5) continue;
      const closest = this.tmpV2.copy(ro).addScaledVector(rd, proj);
      const dist = closest.distanceTo(p);
      const hitRadius = tw.mountKind === 'ceiling' ? 2.1 : tw.mountKind === 'wall' ? 1.85 : 1.95;
      if (dist <= hitRadius) {
        const score = proj * 0.08 + dist;
        if (score < bestScore) {
          bestScore = score;
          best = tw;
        }
      }
    }

    if (!best) {
      const hit = this.getFloorHitPoint();
      if (hit) {
        const [col, row] = worldToGrid(hit.x, hit.z);
        best =
          this.towers.find(
            (t) => t.mountKind === 'floor' && (t.col === col && t.row === row || Math.hypot(t.pos.x - hit.x, t.pos.z - hit.z) < 1.65)
          ) ?? null;
      }
    }
    this.selectedTowerId = best ? best.id : null;
    this.emitHud();
  }

  private getFloorHitPoint(): THREE.Vector3 | null {
    const ndc = !this.tacticalCam ? new THREE.Vector2(0, 0) : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);
    if (this.raycaster.ray.direction.y < -0.001 && this.raycaster.ray.origin.y >= CONDUIT_HEIGHT) {
      const cHit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.conduitPlane, cHit)) {
        const [cc, cr] = worldToGrid(cHit.x, cHit.z);
        if (this.pathfinder.inBounds(cc, cr) && this.pathfinder.conduitMask[cr][cc]) {
          return cHit;
        }
      }
    }
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.floorPlane, out);
  }

  private computeWallPlacement(
    type: TowerType,
    ro: THREE.Vector3,
    rd: THREE.Vector3
  ): BuildPlacementPreview | null {
    this.raycaster.set(ro, rd);
    const hits = this.raycaster.intersectObjects(this.dungeon.wallSurfaces, false);
    let chosen: { point: THREE.Vector3; normal: THREE.Vector3 } | null = null;
    for (const h of hits) {
      if (!h.face || h.distance < 0.8 || h.distance > 74) continue;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
      if (Math.abs(n.y) > 0.25) continue;
      chosen = { point: h.point.clone(), normal: new THREE.Vector3(n.x, 0, n.z).normalize() };
      break;
    }
    if (!chosen) return null;

    const wallAngle = this.buildWallAngle;
    const ca = Math.cos(wallAngle);
    const sa = Math.sin(wallAngle);
    // Rotate surface normal horizontally by wallAngle (Three.js +Y rotation)
    const fx = chosen.normal.x * ca + chosen.normal.z * sa;
    const fz = -chosen.normal.x * sa + chosen.normal.z * ca;
    const forwardOut = 0.03 + Math.sin(Math.abs(wallAngle)) * 0.92;

    const clampedY = THREE.MathUtils.clamp(chosen.point.y, 1.25, 7.6);
    const px = chosen.point.x + chosen.normal.x * forwardOut;
    const pz = chosen.point.z + chosen.normal.z * forwardOut;
    const [col, row] = worldToGrid(px, pz);

    const spec = TOWER_MAP[type];
    const cost = Math.round(spec.cost * (1 - this.mods.buildDiscount));
    const deg = Math.round((wallAngle * 180) / Math.PI);
    let valid = true;
    let message: string | null = `FREE WALL PLACEMENT • ${deg}° • [R/WHEEL] ROTATE`;

    for (const portal of this.dungeon.portals) {
      const dist = Math.hypot(px - portal.x, clampedY - portal.y, pz - portal.z);
      if (chosen.normal.x > 0.5 && dist < portal.radius) {
        valid = false;
        message = 'RIFT PORTAL OBSTRUCTION';
        break;
      }
    }

    if (valid) {
      const overlap = this.towers.some((tw) => {
        if (tw.mountKind !== 'wall') return false;
        const dot =
          tw.mountNormal[0] * fx +
          tw.mountNormal[2] * fz;
        if (dot < 0.35) return false;
        return Math.hypot(tw.pos.x - px, tw.pos.y - clampedY, tw.pos.z - pz) < 2.25;
      });
      if (overlap) {
        valid = false;
        message = 'OVERLAPS EXISTING WALL TRAP';
      }
    }

    if (valid && this.scrap < cost) {
      valid = false;
      message = `NEED ${cost} SCRAP`;
    }

    return {
      valid,
      mount: 'wall',
      worldPos: [px, clampedY, pz],
      normal: [fx, 0, fz],
      yaw: wallAngle,
      col,
      row,
      message,
    };
  }

  private computeCeilingPlacement(
    type: TowerType,
    ro: THREE.Vector3,
    rd: THREE.Vector3
  ): BuildPlacementPreview | null {
    this.raycaster.set(ro, rd);
    let hitPos: THREE.Vector3 | null = null;

    if (this.tacticalCam) {
      const out = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.ceilingPlane, out)) {
        hitPos = out;
      }
    } else {
      let nearestWallDist = Infinity;
      const wallHits = this.raycaster.intersectObjects(this.dungeon.wallSurfaces, false);
      if (wallHits.length > 0) nearestWallDist = wallHits[0].distance;

      const ceilHits = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false);
      for (const h of ceilHits) {
        if (!h.face || h.distance < 0.8 || h.distance > 82) continue;
        if (h.distance > nearestWallDist + 0.08) break;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
        if (n.y < -0.8) {
          hitPos = new THREE.Vector3(h.point.x, h.point.y - 0.01, h.point.z);
          break;
        }
      }
    }

    if (!hitPos) return null;

    const [col, row] = worldToGrid(hitPos.x, hitPos.z);
    const spec = TOWER_MAP[type];
    const cost = Math.round(spec.cost * (1 - this.mods.buildDiscount));
    const deg = Math.round((this.buildYaw * 180) / Math.PI);
    let valid = true;
    let message: string | null = `FREE CEILING PLACEMENT • ${deg}° • [R/WHEEL] ROTATE`;

    if (this.dungeon.isInsideSkylight(hitPos.x, hitPos.z, 0.72)) {
      valid = false;
      message = 'SKYLIGHT OPENING — AIM AT CEILING PANEL';
    } else if (!this.pathfinder.inBounds(col, row) || this.pathfinder.isVoid(col, row) || this.pathfinder.pillarMask[row][col]) {
      valid = false;
      message = 'OUTSIDE CEILING CORRIDOR';
    } else if (this.towers.some((tw) => tw.mountKind === 'ceiling' && Math.hypot(tw.pos.x - hitPos!.x, tw.pos.z - hitPos!.z) < 2.45)) {
      valid = false;
      message = 'OVERLAPS EXISTING CEILING TRAP';
    } else if (this.scrap < cost) {
      valid = false;
      message = `NEED ${cost} SCRAP`;
    }

    return {
      valid,
      mount: 'ceiling',
      worldPos: [hitPos.x, hitPos.y, hitPos.z],
      normal: [0, -1, 0],
      yaw: this.buildYaw,
      col,
      row,
      message,
    };
  }

  private computeFreeFloorPlacement(type: TowerType, hit: THREE.Vector3): BuildPlacementPreview {
    const yaw = this.buildYaw;
    const spec = TOWER_MAP[type];
    const cost = Math.round(spec.cost * (1 - this.mods.buildDiscount));
    const fp = getTowerFootprintSpec(type);
    const [col, row] = worldToGrid(hit.x, hit.z);
    const isConduitCenter = this.pathfinder.inBounds(col, row) && this.pathfinder.conduitMask[row][col];
    const floorY = isConduitCenter ? CONDUIT_HEIGHT : 0;
    const deg = Math.round((yaw * 180) / Math.PI);

    let valid = true;
    let sealsPaths = false;
    let sealsLarge = false;
    let message: string | null = `FREE PLACEMENT • ${deg}° • [R/WHEEL] ROTATE`;

    if (!this.pathfinder.inBounds(col, row)) {
      valid = false;
      message = 'OUT OF BOUNDS';
    } else if (this.pathfinder.isVoid(col, row)) {
      valid = false;
      message = 'OUTSIDE FACILITY';
    } else if (this.pathfinder.pillarMask[row][col]) {
      valid = false;
      message = 'STRUCTURAL PILLAR';
    } else if (isConduitCenter && (type === 'barricade' || spec.isFloorTrap)) {
      valid = false;
      message = 'TURRET HARD-DECK ONLY';
    } else if (this.pathfinder.isPointReserved(hit.x, hit.z, fp.shape === 'circle' ? fp.radius * 0.4 : 0.6)) {
      valid = false;
      message = 'BREACH / CORE ZONE';
    } else {
      const pts = sampleFootprintPoints(hit.x, hit.z, yaw, fp);
      const ptsOk = pts.every(([px, pz]) => {
        const [tc, tr] = worldToGrid(px, pz);
        if (!this.pathfinder.inBounds(tc, tr)) return false;
        if (this.pathfinder.isVoid(tc, tr) || this.pathfinder.pillarMask[tr][tc]) return false;
        if (isConduitCenter) return this.pathfinder.conduitMask[tr][tc];
        return !this.pathfinder.conduitMask[tr][tc];
      });
      if (!ptsOk) {
        valid = false;
        message = 'TOO CLOSE TO WALL, EDGE OR PILLAR';
      }
    }

    if (valid) {
      const overlaps = this.towers.some((tw) => {
        if (tw.mountKind !== 'floor') return false;
        const otherFp = getTowerFootprintSpec(tw.type);
        const pad = spec.isFloorTrap && TOWER_MAP[tw.type].isFloorTrap ? 0.04 : 0.06;
        return footprintsOverlap(hit.x, hit.z, yaw, fp, tw.pos.x, tw.pos.z, tw.yaw, otherFp, pad);
      });
      if (overlaps) {
        valid = false;
        message = 'OVERLAPS EXISTING DEFENSE';
      }
    }

    if (valid && this.scrap < cost) {
      valid = false;
      message = `NEED ${cost} SCRAP`;
    }

    if (valid && spec.blocksGround && !isConduitCenter) {
      const cacheKey = `${type}:${Math.round(hit.x * 3)}:${Math.round(hit.z * 3)}:${Math.round(yaw * 12)}:${this.towers.length}`;
      if (cacheKey !== this.sealCacheKey) {
        this.sealCacheKey = cacheKey;
        this.sealCacheResult = this.pathfinder.testPlacementSealsPaths({
          id: -999,
          type,
          x: hit.x,
          z: hit.z,
          yaw,
          isBarricade: type === 'barricade',
          hpRatio: 1,
        });
      }
      sealsPaths = this.sealCacheResult.sealsAll;
      sealsLarge = this.sealCacheResult.sealsLarge;
      if (sealsPaths) {
        message = 'PATHS SEALED — ALIENS WILL BREACH';
      } else if (sealsLarge) {
        message = 'NARROW GAP — LARGE ALIENS WILL BREACH';
      }
    }

    return {
      valid,
      mount: 'floor',
      worldPos: [hit.x, floorY, hit.z],
      normal: [0, 1, 0],
      yaw,
      col,
      row,
      sealsPaths,
      sealsLarge,
      message,
    };
  }

  private tryPlaceSelectedTower(): void {
    if (!this.selectedBuild) return;
    const spec = TOWER_MAP[this.selectedBuild];
    const cost = Math.round(spec.cost * (1 - this.mods.buildDiscount));
    const preview = this.currentBuildPreview;

    if (!preview || !preview.valid) {
      this.buildWarning =
        preview?.message ??
        (spec.mount === 'wall'
          ? 'AIM AT ANY WALL OR PILLAR'
          : spec.mount === 'ceiling'
          ? 'AIM AT ANY CEILING PANEL OR BEAM'
          : 'AIM AT FLOOR SURFACE');
      this.buildValid = false;
      this.sound.playError();
      this.emitHud();
      return;
    }

    this.scrap -= cost;
    const tw = this.placeTowerInternal(
      preview.col,
      preview.row,
      this.selectedBuild,
      1,
      preview.mount,
      preview.worldPos,
      preview.normal,
      preview.yaw
    );
    if (spec.blocksGround && preview.mount === 'floor') {
      this.syncPathfinder();
    }
    this.spawnShockwave(
      tw.pos.x,
      preview.mount === 'floor' ? tw.pos.y + 0.2 : Math.max(0.25, tw.pos.y - 1.2),
      tw.pos.z,
      2.8,
      spec.accentColor,
      0.35
    );
    this.sound.playBuild();
    if (preview.sealsPaths) {
      this.showBanner('ALL PATHS SEALED — ALIENS BREACHING BARRICADES', '#ffb84d');
    } else if (preview.sealsLarge) {
      this.showBanner('NARROW GAP — LARGE ALIENS REROUTING / BREACHING', '#ffd166');
    }
    this.selectedTowerId = tw.id;
    this.currentBuildPreview = null;
    this.emitHud();
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const frameStart = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    this.lastTime = now;
    this.elapsed += dt;

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.mode === 'lab') {
      this.lightPool.silenceAll();
      this.lab.update(this.elapsed, dt, this.camera, !this.labDrag);
      this.clearOverlayCanvas();
      this.renderFrame();
      this.tickHudEmit(dt);
      return;
    }

    const simScale = this.mode === 'upgrades' ? 0.08 : 1.0;
    const sdt = dt * simScale;

    this.updateDungeon(sdt);
    this.shipProps.update(sdt, this.elapsed, this.unlockedWings);
    const activeRadio = this.radio.update(dt);
    if (activeRadio && activeRadio.id !== this.lastRadioId) {
      this.lastRadioId = activeRadio.id;
      this.sound.playRadioPing(activeRadio.speaker);
    } else if (!activeRadio) {
      this.lastRadioId = null;
    }
    if (this.airlockVentTimer > 0) this.airlockVentTimer = Math.max(0, this.airlockVentTimer - sdt);
    if (this.cryoValveTimer > 0) this.cryoValveTimer = Math.max(0, this.cryoValveTimer - sdt);
    if (this.holoDecoyTimer > 0) this.holoDecoyTimer = Math.max(0, this.holoDecoyTimer - sdt);
    if (this.turretOverchargeTimer > 0) this.turretOverchargeTimer = Math.max(0, this.turretOverchargeTimer - sdt);
    if (this.shutterActiveTimer > 0) {
      this.shutterActiveTimer = Math.max(0, this.shutterActiveTimer - sdt);
      if (this.shutterActiveTimer <= 0) {
        this.dungeon.setShutterClosed(false);
        this.pathfinder.setShutterClosed(false);
        this.showBanner('SOUTH GATE SHUTTER REOPENED', '#56e8ff');
      }
    }
    if (this.patchHappyTimer > 0) this.patchHappyTimer = Math.max(0, this.patchHappyTimer - dt);
    this.updateWaveSpawner(sdt);

    if (this.mode === 'title') {
      this.demoSkirmishTimer += dt;
      if (this.demoSkirmishTimer > 2.6 && this.aliens.filter((a) => !a.dead).length < 12) {
        this.demoSkirmishTimer = 0;
        const pool: AlienSpeciesId[] = ['drone', 'stalker', 'squid', 'spitter', 'juggernaut'];
        this.spawnAlien(pool[Math.floor(Math.random() * pool.length)]);
      }
      this.updateTitleCamera();
    } else if (this.mode === 'play') {
      this.updatePlayer(dt);
      this.updateBuildGhost();
      this.updateGameplayCamera(dt);
    }

    this.updateTowers(sdt);
    this.updateAliens(sdt);
    this.updateProjectiles(sdt);
    this.updateVortices(sdt);
    this.updateFX(sdt);

    this.hitMarker = Math.max(0, this.hitMarker - dt * 4.5);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.mode === 'play' && this.waveActive) {
      this.passiveScrapAccum += this.mods.passiveScrapPerSec * dt;
      if (this.passiveScrapAccum >= 1) {
        const gain = Math.floor(this.passiveScrapAccum);
        this.scrap += gain;
        this.passiveScrapAccum -= gain;
      }
      if (this.coreShield < this.mods.coreMaxShield && this.mods.coreRegenPerSec > 0) {
        this.coreShield = Math.min(this.mods.coreMaxShield, this.coreShield + this.mods.coreRegenPerSec * dt);
      }
    }

    this.lightPool.update(
      this.camera,
      this.mode === 'play' ? this.playerPos : null,
      this.mode === 'title' || this.tacticalCam,
      dt
    );

    const tBeforeRender = performance.now();
    this.perfSimMs = tBeforeRender - frameStart;
    this.renderFrame();
    const tAfterRender = performance.now();
    this.perfRenderMs = tAfterRender - tBeforeRender;
    this.drawOverlay2D();
    this.perfOverlayMs = performance.now() - tAfterRender;
    this.tickHudEmit(dt);
  };

  private renderFrame(): void {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private tickHudEmit(dt: number): void {
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateDungeon(dt: number): void {
    const shieldRatio = this.mods.coreMaxShield > 0 ? this.coreShield / this.mods.coreMaxShield : 0;
    this.dungeon.update(this.elapsed, dt, shieldRatio, this.coreHp / Math.max(1, this.coreMaxHp));
  }

  private updateTitleCamera(): void {
    // Cinematic high sweeping overview showcasing all 4 themed rooms & suspended bridges!
    this.dungeon.raftersGroup.visible = false;
    const u = Math.sin(this.elapsed * 0.14);
    const cx = u * 24;
    const cz = 38 + Math.cos(this.elapsed * 0.12) * 8;
    this.camera.position.set(cx, 28 + Math.sin(this.elapsed * 0.2) * 3, cz);
    this.camera.lookAt(u * 6, 0.5, 0);
    this.laserBeamMesh.visible = false;
    this.laserBeamCore.visible = false;
    this.laserSightLine.visible = false;
    this.hideBuildPreviews();
  }

  /**
   * Returns true if a camera position violates the solid interior bounds of the dungeon
   * (void-bordering perimeter walls, structural pillars, low-angle conduit bastions, or ceiling/floor).
   * Uses exact wall inner-face distances matching `dungeon.ts` so diagonal corner seams can never leak.
   */
  private isCameraPointBlocked(x: number, y: number, z: number, pad = 0.45): boolean {
    if (y > 9.35 || y < 0.7) return true;
    // Perimeter bulkhead inner face sits 1.897m from any void tile center (3.2 - (0.54*3.2 - 0.85/2))
    const voidHalf = TILE_SIZE - (TILE_SIZE * 0.54 - 0.425) + pad;
    const pillarHalf = TILE_SIZE * 0.36 + pad;
    const conduitHalf = TILE_SIZE * 0.5 + pad;
    const checkConduits = y < CONDUIT_HEIGHT + pad;
    const [tc, tr] = worldToGrid(x, z);

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        const [wx, wz] = gridToWorld(c, r);
        const dx = Math.abs(x - wx);
        const dz = Math.abs(z - wz);
        if (!this.pathfinder.inBounds(c, r) || this.pathfinder.voidMask[r][c]) {
          if (dx < voidHalf && dz < voidHalf) return true;
        } else if (this.pathfinder.pillarMask[r][c]) {
          if (dx < pillarHalf && dz < pillarHalf) return true;
        } else if (checkConduits && this.pathfinder.conduitMask[r][c]) {
          if (dx < conduitHalf && dz < conduitHalf) return true;
        }
      }
    }
    return false;
  }

  /**
   * Clips a camera boom segment (`from` -> `to`) against wall, pillar, conduit, and ceiling
   * meshes AND runs a watertight static grid sweep so the camera can never escape outside the map.
   */
  private clampCameraSegment(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3, pad = 0.45): number {
    this.camDir.subVectors(to, from);
    const fullDist = this.camDir.length();
    if (fullDist < 1e-4) {
      out.copy(from);
      return 0;
    }
    this.camDir.multiplyScalar(1 / fullDist);

    let safeDist = fullDist;

    // 1. Mesh raycast against walls, pillars, conduits, and ceilings/gantries
    this.raycaster.set(from, this.camDir);
    this.raycaster.near = 0.05;
    this.raycaster.far = fullDist + pad;
    const wallHits = this.raycaster.intersectObjects(this.dungeon.wallSurfaces, false);
    if (wallHits.length > 0) {
      safeDist = Math.min(safeDist, Math.max(0, wallHits[0].distance - pad));
    }
    const conduitHits = this.raycaster.intersectObjects(this.dungeon.conduitSurfaces, false);
    if (conduitHits.length > 0) {
      safeDist = Math.min(safeDist, Math.max(0, conduitHits[0].distance - pad));
    }
    const ceilHits = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false);
    if (ceilHits.length > 0) {
      safeDist = Math.min(safeDist, Math.max(0, ceilHits[0].distance - pad));
    }
    this.raycaster.near = 0;
    this.raycaster.far = Infinity;

    // 2. Watertight static grid sweep (catches diagonal wall-corner seams & grazing angles)
    const steps = Math.max(1, Math.ceil(safeDist / 0.25));
    let lastValidDist = 0;
    for (let i = 1; i <= steps; i++) {
      const d = (safeDist * i) / steps;
      const sx = from.x + this.camDir.x * d;
      const sy = from.y + this.camDir.y * d;
      const sz = from.z + this.camDir.z * d;
      if (this.isCameraPointBlocked(sx, sy, sz, pad)) {
        // Binary refine between lastValidDist and d for smooth sliding along corners
        let lo = lastValidDist;
        let hi = d;
        for (let iter = 0; iter < 5; iter++) {
          const mid = (lo + hi) * 0.5;
          if (
            this.isCameraPointBlocked(
              from.x + this.camDir.x * mid,
              from.y + this.camDir.y * mid,
              from.z + this.camDir.z * mid,
              pad
            )
          ) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        safeDist = lo;
        break;
      }
      lastValidDist = d;
    }

    out.copy(from).addScaledVector(this.camDir, safeDist);
    return safeDist;
  }

  private updateGameplayCamera(dt: number): void {
    this.recoilShake = Math.max(0, this.recoilShake - dt * 5.5);
    const sx = (Math.random() - 0.5) * this.recoilShake * 0.28;
    const sy = (Math.random() - 0.5) * this.recoilShake * 0.22;

    if (this.tacticalCam) {
      this.dungeon.raftersGroup.visible = false;
      const targetPos = new THREE.Vector3(0, 84, 42);
      if (this.snapCameraNextFrame) {
        this.camera.position.copy(targetPos);
        this.snapCameraNextFrame = false;
      } else {
        this.camera.position.lerp(targetPos, Math.min(1, dt * 6));
      }
      this.camera.lookAt(0, 0, 1.0);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, dt * 6);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Over-the-right-shoulder 3rd-person spring-arm camera kept strictly inside the dungeon
    const maxDist = 7.6;
    const pivotHeight = 2.15;
    const baseLift = 0.95;
    const shoulder = 1.2;
    const ceilingClearY = 9.25;

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);

    const rightX = cosY * shoulder;
    const rightZ = -sinY * shoulder;

    // 1. Safe player pivot inside room bounds
    const pivot = this.camTmpA.set(
      this.playerPos.x,
      THREE.MathUtils.clamp(this.playerPos.y + pivotHeight, 1.15, ceilingClearY),
      this.playerPos.z
    );

    // 2. Clamp right-shoulder offset against adjacent walls/pillars/conduits
    const rawShoulder = this.camTmpB.set(pivot.x + rightX, pivot.y, pivot.z + rightZ);
    const shoulderPivot = this.tmpV2;
    this.clampCameraSegment(pivot, rawShoulder, shoulderPivot, 0.45);

    // 3. Clamp boom arm from shoulder pivot back toward desired camera location
    const rawBackX = sinY * cosP * maxDist;
    const rawBackZ = cosY * cosP * maxDist;
    const rawBackY = sinP * maxDist + baseLift;
    const desiredBack = this.camTmpB.set(
      shoulderPivot.x + rawBackX,
      THREE.MathUtils.clamp(pivot.y + rawBackY, 1.15, ceilingClearY),
      shoulderPivot.z + rawBackZ
    );
    const clampedBack = this.tmpV1;
    const fullBoomVecLen = shoulderPivot.distanceTo(desiredBack);
    const safeBoomLen = this.clampCameraSegment(shoulderPivot, desiredBack, clampedBack, 0.45);

    // Pull in instantly on wall hit; smoothly extend back out when clear
    if (this.snapCameraNextFrame || safeBoomLen <= this.camBoomDist) {
      this.camBoomDist = safeBoomLen;
    } else {
      this.camBoomDist = THREE.MathUtils.lerp(this.camBoomDist, safeBoomLen, Math.min(1, dt * 10));
    }
    this.snapCameraNextFrame = false;

    // Reconstruct final camera position at smoothed boom length
    const frac = fullBoomVecLen > 1e-4 ? THREE.MathUtils.clamp(this.camBoomDist / fullBoomVecLen, 0, 1) : 0;
    const targetX = shoulderPivot.x + (desiredBack.x - shoulderPivot.x) * frac;
    const targetZ = shoulderPivot.z + (desiredBack.z - shoulderPivot.z) * frac;
    let targetY = shoulderPivot.y + (desiredBack.y - shoulderPivot.y) * frac;

    // When backed tightly into a wall/corner, lift cleanly above the trooper's helmet and re-center slightly
    if (this.camBoomDist < 1.8) {
      const tightT = 1 - this.camBoomDist / 1.8;
      const pullTowardPivot = tightT * 0.75;
      const cx = THREE.MathUtils.lerp(targetX, pivot.x, pullTowardPivot);
      const cz = THREE.MathUtils.lerp(targetZ, pivot.z, pullTowardPivot);
      targetY = Math.max(targetY, this.playerPos.y + 2.55 + tightT * 0.45);
      targetY = THREE.MathUtils.clamp(targetY, 1.15, ceilingClearY);
      this.camTmpB.set(cx + sx, targetY + sy, cz);
    } else {
      targetY = THREE.MathUtils.clamp(targetY, 1.15, ceilingClearY);
      this.camTmpB.set(targetX + sx, targetY + sy, targetZ);
    }

    // Final safety clamp guarantees camera never exits the dungeon even during fast mouse flicks or shake
    this.clampCameraSegment(pivot, this.camTmpB, this.tmpV3, 0.45);
    this.camera.position.copy(this.tmpV3);

    this.dungeon.raftersGroup.visible = this.camera.position.y < 9.6;

    const lookDist = 30;
    const lx = this.camera.position.x - sinY * cosP * lookDist;
    const lz = this.camera.position.z - cosY * cosP * lookDist;
    const ly = this.camera.position.y - sinP * lookDist;
    this.camera.lookAt(lx, ly, lz);

    const targetFov = this.dashTimer > 0 ? 70 : 60;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 9));
    this.camera.updateProjectionMatrix();
  }

  private updatePlayer(dt: number): void {
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    const move = this.tmpMove.set(0, 0, 0);
    if (this.tacticalCam) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.z -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.z += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.x += 1;
    } else {
      const fwd = this.tmpFwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const right = this.tmpRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(fwd);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(fwd);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);
    }

    const moving = move.lengthSq() > 0.001 ? 1 : 0;
    const speed = 12.2 * this.mods.playerMoveSpeedMult;
    let nextX = this.playerPos.x;
    let nextZ = this.playerPos.z;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      nextX += this.dashDir.x * 30 * dt;
      nextZ += this.dashDir.z * 30 * dt;
    } else if (moving) {
      move.normalize();
      nextX += move.x * speed * dt;
      nextZ += move.z * speed * dt;
    }

    // Clamp first, then push out smoothly against ALL solid geometry regardless of jump height
    nextX = THREE.MathUtils.clamp(nextX, -ARENA_WIDTH / 2 + 1.2, ARENA_WIDTH / 2 - 1.2);
    nextZ = THREE.MathUtils.clamp(nextZ, -ARENA_DEPTH / 2 + 1.2, ARENA_DEPTH / 2 - 1.2);
    const resolved = this.pathfinder.resolvePlayerCollisions(nextX, nextZ, 0.72, this.dungeon.propColliders);
    this.playerPos.x = THREE.MathUtils.clamp(resolved.x, -ARENA_WIDTH / 2 + 1.2, ARENA_WIDTH / 2 - 1.2);
    this.playerPos.z = THREE.MathUtils.clamp(resolved.z, -ARENA_DEPTH / 2 + 1.2, ARENA_DEPTH / 2 - 1.2);

    if (this.playerPos.y > 0 || this.playerVelY > 0) {
      this.playerVelY -= 24 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVelY = 0;
      }
    }

    this.playerRig.root.position.copy(this.playerPos);

    // Character ALWAYS turns strictly with the mouse / camera forward direction!
    if (!this.tacticalCam) {
      this.playerYaw = this.camYaw + Math.PI;
    } else if (moving) {
      this.playerYaw = Math.atan2(move.x, move.z);
    }
    this.playerRig.root.rotation.y = this.playerYaw;
    const armPitch = this.tacticalCam ? 0 : THREE.MathUtils.clamp(this.camPitch * 0.85, -0.75, 0.88);
    this.playerRig.rightArm.rotation.x = armPitch;

    const aimPoint = this.computeAimPoint();
    const muzzle = this.playerRig.muzzleWorldPos();
    this.laserSightLine.visible = !this.selectedBuild;
    if (this.laserSightLine.visible) {
      const attr = this.laserSightLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.setXYZ(0, muzzle.x, muzzle.y, muzzle.z);
      const aimDist = muzzle.distanceTo(aimPoint);
      const dir = this.tmpV2.copy(aimPoint).sub(muzzle).normalize();
      const end = this.tmpV3.copy(muzzle).addScaledVector(dir, Math.min(48, aimDist));
      attr.setXYZ(1, end.x, end.y, end.z);
      attr.needsUpdate = true;
      (this.laserSightLine.material as THREE.LineBasicMaterial).color.set(WEAPON_MAP[this.activeWeapon].color);
    }

    const spec = WEAPON_MAP[this.activeWeapon];
    if (this.leftMouseDown && !this.selectedBuild && !this.gameOver) {
      if (spec.isContinuous) {
        this.fireContinuousLaser(dt, muzzle, aimPoint);
      } else {
        this.laserBeamMesh.visible = false;
        this.laserBeamCore.visible = false;
        if (this.fireCooldown <= 0) {
          this.fireWeaponProjectile(muzzle, aimPoint);
          this.fireCooldown = 1 / (spec.fireRate * this.mods.weaponFireRateMult);
        }
      }
    } else {
      this.laserBeamMesh.visible = false;
      this.laserBeamCore.visible = false;
    }

    const desiredMood: PatchMood =
      this.patchHappyTimer > 0
        ? 'happy'
        : this.damageFlash > 0.25
        ? 'hit'
        : this.dashTimer > 0
        ? 'dash'
        : this.selectedBuild !== null
        ? 'build'
        : this.leftMouseDown || this.aliens.some((a) => !a.dead && a.pos.distanceTo(this.playerPos) < 22)
        ? 'combat'
        : 'idle';
    if (desiredMood !== this.patchMood) {
      this.patchMood = desiredMood;
      this.playerRig.setMood?.(desiredMood);
    }
    const grounded = this.playerPos.y <= 0.001 && this.playerVelY <= 0;
    this.playerRig.updateAnim(
      this.elapsed,
      dt,
      moving,
      this.dashTimer > 0,
      armPitch,
      grounded,
      this.playerVelY
    );
  }

  private raycastWorldSurface(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): SurfaceHit | null {
    const prevNear = this.raycaster.near;
    const prevFar = this.raycaster.far;
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.01;
    this.raycaster.far = maxDist;

    let best: SurfaceHit | null = null;

    const considerHit = (h: THREE.Intersection, kind: 'wall' | 'ceiling' | 'floor') => {
      if (!h.face || h.distance > maxDist) return;
      if (best && h.distance >= best.distance) return;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
      if (n.dot(dir) > 0) n.negate();
      best = {
        point: h.point.clone(),
        normal: n,
        distance: h.distance,
        kind,
      };
    };

    const wallHits = this.raycaster.intersectObjects(this.dungeon.wallSurfaces, false);
    if (wallHits.length > 0) considerHit(wallHits[0], 'wall');

    const conduitHits = this.raycaster.intersectObjects(this.dungeon.conduitSurfaces, false);
    if (conduitHits.length > 0) {
      const ch = conduitHits[0];
      const n = ch.face
        ? ch.face.normal.clone().transformDirection(ch.object.matrixWorld).normalize()
        : this.yAxis;
      considerHit(ch, Math.abs(n.y) > 0.7 ? 'floor' : 'wall');
    }

    if (this.dungeon.raftersGroup.visible && dir.y > 0.001) {
      const ceilHits = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false);
      if (ceilHits.length > 0) considerHit(ceilHits[0], 'ceiling');
    }

    this.raycaster.near = prevNear;
    this.raycaster.far = prevFar;

    // Analytic floor plane (y = 0)
    if (dir.y < -0.001) {
      if (origin.y >= 0) {
        const ft = -origin.y / dir.y;
        if (ft >= 0 && ft <= maxDist && (!best || ft < (best as SurfaceHit).distance)) {
          const fx = origin.x + dir.x * ft;
          const fz = origin.z + dir.z * ft;
          const [col, row] = worldToGrid(fx, fz);
          if (this.pathfinder.inBounds(col, row) && !this.pathfinder.isVoid(col, row)) {
            best = {
              point: new THREE.Vector3(fx, 0, fz),
              normal: new THREE.Vector3(0, 1, 0),
              distance: ft,
              kind: 'floor',
            };
          }
        }
      }
    }

    return best;
  }

  private computeAimPoint(): THREE.Vector3 {
    const ndc = !this.tacticalCam ? this.tmpCenterNdc : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);

    const ro = this.raycaster.ray.origin.clone();
    const rd = this.raycaster.ray.direction.clone();
    let bestT = Infinity;
    for (const a of this.aliens) {
      if (a.dead) continue;
      const spec = ALIEN_SPECIES[a.species];
      const cy = a.flying ? 2.4 : spec.height * 0.52;
      const ocX = a.pos.x - ro.x;
      const ocY = cy - ro.y;
      const ocZ = a.pos.z - ro.z;
      const proj = ocX * rd.x + ocY * rd.y + ocZ * rd.z;
      if (proj < 0) continue;
      const distSq = ocX * ocX + ocY * ocY + ocZ * ocZ - proj * proj;
      const r = a.radius + 0.65;
      if (distSq < r * r && proj < bestT) bestT = proj;
    }

    const surfHit = this.raycastWorldSurface(ro, rd, 110);
    if (bestT < 110 && (!surfHit || bestT <= surfHit.distance)) {
      return ro.clone().addScaledVector(rd, bestT);
    }
    if (surfHit) {
      if (this.tacticalCam && surfHit.kind === 'floor') {
        const pt = surfHit.point.clone();
        pt.y += 1.25;
        return pt;
      }
      return surfHit.point;
    }

    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, hit)) {
      if (this.tacticalCam) hit.y = 1.25;
      return hit;
    }
    return ro.clone().addScaledVector(rd, 36);
  }

  private fireContinuousLaser(dt: number, muzzle: THREE.Vector3, aimPoint: THREE.Vector3): void {
    const spec = WEAPON_MAP.laser;
    const dir = aimPoint.clone().sub(muzzle).normalize();
    let maxLen = spec.range;
    const surfaceHit = this.raycastWorldSurface(muzzle, dir, spec.range);
    if (surfaceHit) {
      maxLen = surfaceHit.distance;
    }
    const end = muzzle.clone().addScaledVector(dir, maxLen);

    if (surfaceHit) {
      const distSinceLast = surfaceHit.point.distanceTo(this.lastLaserMarkPos);
      const timeSinceLast = this.elapsed - this.lastLaserMarkTime;
      if (distSinceLast >= 0.34 || timeSinceLast >= 0.14) {
        this.spawnSurfaceImpact('laser', surfaceHit.point, surfaceHit.normal, spec.color, {
          scale: 0.72 + Math.random() * 0.24,
          skipRing: timeSinceLast < 0.18,
          lightSparks: true,
        });
        this.lastLaserMarkPos.copy(surfaceHit.point);
        this.lastLaserMarkTime = this.elapsed;
      } else if (this.elapsed - this.lastLaserFlareTime >= 0.045) {
        this.spawnDirectionalBurst(surfaceHit.point, surfaceHit.normal, 2, '#ff8f3a', 6.5, 0.9, 12, 0.2);
        this.spawnDirectionalBurst(surfaceHit.point, surfaceHit.normal, 1, '#fff0c2', 5.0, 0.5, 8, 0.14);
        this.lastLaserFlareTime = this.elapsed;
      }
    }

    const mid = muzzle.clone().add(end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(this.yAxis, dir);
    const w = this.mods.laserWidthMult;

    this.laserBeamMesh.visible = true;
    this.laserBeamMesh.position.copy(mid);
    this.laserBeamMesh.quaternion.copy(quat);
    this.laserBeamMesh.scale.set(w * (0.9 + Math.random() * 0.25), maxLen, w * (0.9 + Math.random() * 0.25));

    this.laserBeamCore.visible = true;
    this.laserBeamCore.position.copy(mid);
    this.laserBeamCore.quaternion.copy(quat);
    this.laserBeamCore.scale.set(w, maxLen, w);

    this.playerRig.triggerRecoil();
    this.recoilShake = Math.max(this.recoilShake, 0.22);
    this.sound.playWeapon('laser');

    const dps = spec.damage * this.mods.weaponDamageMult;
    const beamRadius = 0.85 * w;
    for (const a of this.aliens) {
      if (a.dead) continue;
      const ay = a.flying ? 2.45 : ALIEN_SPECIES[a.species].height * 0.5;
      const ap = this.tmpV1.set(a.pos.x, ay, a.pos.z);
      const t = THREE.MathUtils.clamp(ap.clone().sub(muzzle).dot(dir), 0, maxLen);
      const closest = this.tmpV2.copy(muzzle).addScaledVector(dir, t);
      if (closest.distanceTo(ap) <= a.radius + beamRadius) {
        this.damageAlien(a, dps * dt, true, false, 'player');
        if (Math.random() < 0.45) {
          this.spawnDirectHitFX('laser', closest, dir, '#ff5c8a');
        }
      }
    }
  }

  private fireWeaponProjectile(muzzle: THREE.Vector3, aimPoint: THREE.Vector3): void {
    const spec = WEAPON_MAP[this.activeWeapon];
    const baseDir = aimPoint.clone().sub(muzzle).normalize();
    const color = new THREE.Color(spec.color);

    this.playerRig.triggerRecoil();
    this.recoilShake = Math.max(this.recoilShake, spec.id === 'singularity' ? 1.1 : spec.id === 'shotgun' ? 0.65 : 0.22);
    this.sound.playWeapon(spec.id);

    for (let p = 0; p < spec.pellets; p++) {
      const dir = baseDir.clone();
      if (spec.spread > 0) {
        dir.x += (Math.random() - 0.5) * spec.spread * 2;
        dir.y += (Math.random() - 0.5) * spec.spread * 1.1;
        dir.z += (Math.random() - 0.5) * spec.spread * 2;
        dir.normalize();
      }
      const geo =
        spec.id === 'singularity'
          ? this.geoProjSingularity
          : spec.id === 'cryo'
          ? this.geoProjCryo
          : spec.id === 'plasma'
          ? this.geoProjPlasma
          : this.geoProjBolt;
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
      mesh.position.copy(muzzle);
      mesh.quaternion.setFromUnitVectors(this.zAxis, dir);
      this.scene.add(mesh);

      this.projectiles.push({
        mesh,
        pos: muzzle.clone(),
        vel: dir.multiplyScalar(spec.projectileSpeed),
        life: 0,
        maxLife: spec.range / spec.projectileSpeed,
        damage: spec.damage * this.mods.weaponDamageMult,
        fromPlayer: true,
        weaponId: spec.id,
        pierceLeft: (spec.pierce ?? 1) + this.mods.pierceBonus,
        hitIds: new Set(),
        aoeRadius: spec.aoeRadius ? spec.aoeRadius * this.mods.aoeMult : undefined,
        slowAmount: spec.slowAmount,
        slowDuration: spec.slowDuration,
        knockback: spec.knockback,
        pullStrength: spec.pullStrength ? spec.pullStrength * this.mods.singularityPullMult : undefined,
        color,
      });
    }
    this.spawnBurst(muzzle.x, muzzle.y, muzzle.z, 4, spec.color, 5);
  }

  private updateBuildGhost(): void {
    if (!this.selectedBuild) {
      this.hideBuildPreviews();
      this.currentBuildPreview = null;
      this.buildValid = false;
      return;
    }

    const spec = TOWER_MAP[this.selectedBuild];
    const ndc = !this.tacticalCam ? new THREE.Vector2(0, 0) : this.mouseNdc;
    const muzzle = this.playerRig.muzzleWorldPos();
    const updateBuildLaser = (target: THREE.Vector3, hexColor: number) => {
      this.laserSightLine.visible = !this.tacticalCam;
      if (!this.laserSightLine.visible) return;
      const attr = this.laserSightLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.setXYZ(0, muzzle.x, muzzle.y, muzzle.z);
      attr.setXYZ(1, target.x, target.y, target.z);
      attr.needsUpdate = true;
      (this.laserSightLine.material as THREE.LineBasicMaterial).color.setHex(hexColor);
    };

    if (spec.mount === 'wall' || spec.mount === 'ceiling') {
      this.raycaster.setFromCamera(ndc, this.camera);
      const ro = this.raycaster.ray.origin.clone();
      const rd = this.raycaster.ray.direction.clone();
      const preview =
        spec.mount === 'wall'
          ? this.computeWallPlacement(this.selectedBuild, ro, rd)
          : this.computeCeilingPlacement(this.selectedBuild, ro, rd);

      this.currentBuildPreview = preview;
      this.dungeon.buildGhost.visible = false;

      if (!preview) {
        this.buildPreviewRoot.visible = false;
        this.buildPreviewDropLine.visible = false;
        this.buildPreviewRangeRing.visible = false;
        this.buildPreviewLaneMesh.visible = false;
        this.buildPreviewConeMesh.visible = false;
        this.buildValid = false;
        this.buildWarning =
          spec.mount === 'wall'
            ? 'AIM AT ANY WALL OR PILLAR — FREE PLACEMENT'
            : 'AIM AT ANY CEILING PANEL OR BEAM — FREE PLACEMENT';
        updateBuildLaser(
          this.tmpV3.copy(ro).addScaledVector(rd, 24),
          spec.mount === 'wall' ? 0xffa638 : 0x48e0ff
        );
        return;
      }

      const ghostColor = preview.valid ? 0x4effb8 : 0xff3b5c;
      this.buildValid = preview.valid;
      this.buildWarning = preview.message;

      this.setActivePreviewRig(this.selectedBuild, ghostColor, preview.valid ? 0.54 : 0.42);
      this.buildPreviewRoot.visible = true;
      this.buildPreviewRoot.position.set(preview.worldPos[0], preview.worldPos[1], preview.worldPos[2]);
      if (spec.mount === 'wall') {
        this.buildPreviewRoot.rotation.set(0, 0, 0);
        this.buildPreviewRoot.lookAt(
          preview.worldPos[0] + preview.normal[0],
          preview.worldPos[1] + preview.normal[1],
          preview.worldPos[2] + preview.normal[2]
        );
      } else {
        this.buildPreviewRoot.rotation.set(0, preview.yaw, 0);
      }

      const range = spec.range * this.mods.towerRangeMult;
      if (spec.mount === 'ceiling') {
        const dropAttr = this.buildPreviewDropLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        dropAttr.setXYZ(0, preview.worldPos[0], preview.worldPos[1] - 0.6, preview.worldPos[2]);
        dropAttr.setXYZ(1, preview.worldPos[0], 0.12, preview.worldPos[2]);
        dropAttr.needsUpdate = true;
        (this.buildPreviewDropLine.material as THREE.LineBasicMaterial).color.setHex(ghostColor);
        this.buildPreviewDropLine.visible = true;

        const groundRadius = this.selectedBuild === 'ceil_crusher' ? range * 0.62 : range;
        this.buildPreviewRangeRing.position.set(preview.worldPos[0], 0.12, preview.worldPos[2]);
        this.buildPreviewRangeRing.scale.set(groundRadius, groundRadius, 1);
        (this.buildPreviewRangeRing.material as THREE.MeshBasicMaterial).color.setHex(ghostColor);
        this.buildPreviewRangeRing.visible = true;
        this.buildPreviewLaneMesh.visible = false;
        this.buildPreviewConeMesh.visible = false;
      } else {
        this.buildPreviewDropLine.visible = false;
        this.buildPreviewRangeRing.visible = false;

        const yaw = Math.atan2(preview.normal[0], preview.normal[2]);
        const guideLen = Math.min(range, 16);
        if (this.selectedBuild === 'wall_blades') {
          this.buildPreviewLaneMesh.position.set(preview.worldPos[0], preview.worldPos[1], preview.worldPos[2]);
          this.buildPreviewLaneMesh.rotation.set(0, yaw, 0);
          this.buildPreviewLaneMesh.scale.set(1, 1, guideLen);
          (this.buildPreviewLaneMesh.material as THREE.MeshBasicMaterial).color.setHex(ghostColor);
          this.buildPreviewLaneMesh.visible = true;
          this.buildPreviewConeMesh.visible = false;
        } else {
          this.buildPreviewConeMesh.position.set(preview.worldPos[0], preview.worldPos[1], preview.worldPos[2]);
          this.buildPreviewConeMesh.rotation.set(0, yaw, 0);
          this.buildPreviewConeMesh.scale.set(guideLen, 1, guideLen);
          (this.buildPreviewConeMesh.material as THREE.MeshBasicMaterial).color.setHex(ghostColor);
          this.buildPreviewConeMesh.visible = true;
          this.buildPreviewLaneMesh.visible = false;
        }
      }

      updateBuildLaser(
        this.tmpV3.set(preview.worldPos[0], preview.worldPos[1], preview.worldPos[2]),
        ghostColor
      );
      return;
    }

    // ALL floor defenses (barricades, towers, and spike traps) are FREE-placed & rotatable!
    const hit = this.getFloorHitPoint();
    if (!hit) {
      this.currentBuildPreview = null;
      this.buildValid = false;
      this.buildWarning = 'AIM AT FLOOR SURFACE';
      this.hideBuildPreviews();
      this.laserSightLine.visible = false;
      return;
    }

    this.buildPreviewDropLine.visible = false;
    this.buildPreviewLaneMesh.visible = false;
    this.buildPreviewConeMesh.visible = false;
    this.dungeon.buildGhost.visible = false;

    const preview = this.computeFreeFloorPlacement(this.selectedBuild, hit);
    this.currentBuildPreview = preview;
    const ghostColor = !preview.valid ? 0xff3b5c : preview.sealsPaths || preview.sealsLarge ? 0xffb84d : 0x4effb8;
    this.buildValid = preview.valid;
    this.buildWarning = preview.message;

    this.setActivePreviewRig(this.selectedBuild, ghostColor, preview.valid ? 0.52 : 0.36);
    this.buildPreviewRoot.visible = true;
    this.buildPreviewRoot.rotation.set(0, preview.yaw, 0);
    this.buildPreviewRoot.position.set(preview.worldPos[0], preview.worldPos[1] + (spec.isFloorTrap ? 0.04 : 0), preview.worldPos[2]);

    const ringRadius = spec.isFloorTrap ? TILE_SIZE * 0.56 : spec.range * this.mods.towerRangeMult;
    this.buildPreviewRangeRing.position.set(preview.worldPos[0], preview.worldPos[1] + 0.08, preview.worldPos[2]);
    this.buildPreviewRangeRing.scale.set(ringRadius, ringRadius, 1);
    (this.buildPreviewRangeRing.material as THREE.MeshBasicMaterial).color.setHex(
      !preview.valid ? 0xff3b5c : preview.sealsPaths || preview.sealsLarge ? 0xffb84d : spec.isFloorTrap ? 0x4effb8 : 0x48e0ff
    );
    this.buildPreviewRangeRing.visible = true;

    updateBuildLaser(this.tmpV3.set(preview.worldPos[0], preview.worldPos[1] + 0.25, preview.worldPos[2]), ghostColor);
  }

  private updateWaveSpawner(dt: number): void {
    if (!this.waveActive || this.mode !== 'play') return;
    this.waveClock += dt;
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].spawnAt <= this.waveClock) {
      const next = this.spawnQueue.shift()!;
      this.spawnAlien(next.species);
    }
    if (this.spawnQueue.length === 0 && this.aliens.filter((a) => !a.dead).length === 0) {
      this.waveActive = false;
      const bonus = 180 + this.wave * 75;
      this.scrap += bonus;
      if (this.wave < SHOWCASE_WAVES.length) {
        this.showBanner(`WAVE ${this.wave} CLEARED! +${bonus} SCRAP`, '#7dffb3');
        this.sound.playPatchChirp('happy');
        this.playerRig.triggerHappyBounce?.();
        this.patchHappyTimer = 1.8;
        if (this.wave === 1) this.radio.enqueueOnce('wave_1_clear');
        this.wave++;
      } else {
        this.victory = true;
        this.showBanner('AEGIS-IX SECURED — CLEAN SWEEP!', '#ffd166');
        this.sound.playPatchChirp('happy');
        this.playerRig.triggerHappyBounce?.();
        this.patchHappyTimer = 4.0;
        this.radio.enqueueOnce('victory', { replace: true });
      }
      this.emitHud();
    }
  }

  private updateTowers(dt: number): void {
    for (const tw of this.towers) {
      const twWing = getWingForTile(tw.col, tw.row);
      const wingLocked = twWing !== null && !this.unlockedWings.has(twWing);
      const spec = TOWER_MAP[tw.type];
      const tierMult = tw.tier === 1 ? 1 : tw.tier === 2 ? 1.55 : 2.35;
      const range = spec.range * this.mods.towerRangeMult * (tw.tier === 3 ? 1.15 : 1);
      const overcharged =
        this.turretOverchargeTimer > 0 &&
        Math.hypot(tw.pos.x - this.turretOverchargeCenter.x, tw.pos.z - this.turretOverchargeCenter.z) <=
          this.turretOverchargeRadius;
      const fireRate =
        spec.fireRate *
        this.mods.towerFireRateMult *
        (overcharged ? 1.35 : 1) *
        (tw.type === 'spikes' || tw.type === 'ceil_crusher' ? 1 / this.mods.spikeCooldownMult : 1);
      const damage = spec.damage * tierMult * this.mods.towerDamageMult;
      if (wingLocked) continue;

      tw.rig.haloRings.forEach((h, i) => {
        h.rotation.y += dt * (1.2 + i * 0.6);
        h.rotation.z += dt * (tw.type === 'arc' ? 0.8 : 0);
      });
      if (tw.rig.barrelGroup) {
        tw.rig.spinSpeed = Math.max(0, tw.rig.spinSpeed - dt * 10);
        tw.rig.barrelGroup.rotation.z += tw.rig.spinSpeed * dt;
      }
      if (tw.rig.sawBlade) {
        tw.rig.sawBlade.rotation.z += dt * 12;
      }
      if (tw.hitFlash > 0) {
        tw.hitFlash = Math.max(0, tw.hitFlash - dt * 4);
        tw.rig.root.position.x = tw.pos.x + (Math.random() - 0.5) * tw.hitFlash * 0.14;
        tw.rig.root.position.z = tw.pos.z + (Math.random() - 0.5) * tw.hitFlash * 0.14;
      } else {
        tw.rig.root.position.x = tw.pos.x;
        tw.rig.root.position.z = tw.pos.z;
      }

      if (tw.type === 'spikes' && tw.rig.spikeBed) {
        if (tw.activeAnimTimer > 0) {
          tw.activeAnimTimer -= dt;
          tw.rig.spikeBed.position.y = THREE.MathUtils.lerp(tw.rig.spikeBed.position.y, 0.05, Math.min(1, dt * 28));
        } else {
          tw.rig.spikeBed.position.y = THREE.MathUtils.lerp(tw.rig.spikeBed.position.y, -1.35, Math.min(1, dt * 8));
        }
      }

      if (tw.type === 'ceil_crusher' && tw.rig.crusherSlab) {
        if (tw.activeAnimTimer > 0) {
          tw.activeAnimTimer -= dt;
          tw.rig.crusherSlab.position.y = THREE.MathUtils.lerp(
            tw.rig.crusherSlab.position.y,
            -tw.pos.y + 0.6,
            Math.min(1, dt * 26)
          );
        } else {
          tw.rig.crusherSlab.position.y = THREE.MathUtils.lerp(tw.rig.crusherSlab.position.y, -1.1, Math.min(1, dt * 6));
        }
        if (tw.rig.crusherPistons) {
          tw.rig.crusherPistons.scale.y = Math.max(0.8, -0.22 - tw.rig.crusherSlab.position.y);
        }
      }

      tw.cooldown -= dt;
      if (tw.type === 'barricade') {
        const thornsDmg = (tw.tier >= 2 ? 22 * tw.tier : 0) + this.mods.barricadeThorns;
        if (thornsDmg > 0 && tw.cooldown <= 0) {
          const hit = this.aliens.find((a) => !a.dead && !a.flying && a.pos.distanceTo(tw.pos) < 3.2);
          if (hit) {
            tw.cooldown = 1.05;
            this.spawnLightningBolt(
              tw.pos.clone().add(new THREE.Vector3(0, 2.2, 0)),
              hit.pos.clone().add(new THREE.Vector3(0, 1.2, 0)),
              '#4ae8ff'
            );
            this.damageAlien(hit, thornsDmg, false, false, 'tower', tw);
          }
        }
        continue;
      }

      if (tw.cooldown > 0) continue;

      if (tw.type === 'spikes') {
        const fp = getTowerFootprintSpec('spikes');
        const targets = this.aliens.filter(
          (a) =>
            !a.dead &&
            !a.flying &&
            signedDistToOBB(a.pos.x, a.pos.z, tw.pos.x, tw.pos.z, fp.halfW + 0.16, fp.halfD + 0.16, tw.yaw) <= a.radius * 0.45
        );
        if (targets.length > 0) {
          tw.cooldown = 1 / fireRate;
          tw.activeAnimTimer = 0.42;
          this.sound.playSpikes();
          for (const target of targets) {
            this.damageAlien(target, damage, false, false, 'tower', tw);
            if (tw.tier === 3) {
              target.slowAmount = Math.max(target.slowAmount, 0.35);
              target.slowTimer = Math.max(target.slowTimer, 2.0);
            }
            this.spawnBurst(target.pos.x, 0.8, target.pos.z, 5, '#b6ff4a', 5);
          }
        }
        continue;
      }

      if (tw.type === 'ceil_crusher') {
        const targets = this.aliens.filter(
          (a) => !a.dead && Math.hypot(a.pos.x - tw.pos.x, a.pos.z - tw.pos.z) <= range * 0.62
        );
        if (targets.length > 0) {
          tw.cooldown = 1 / fireRate;
          tw.activeAnimTimer = 0.48;
          this.sound.playRail();
          this.spawnShockwave(tw.pos.x, 0.25, tw.pos.z, range * 0.72, '#ffd166', 0.42);
          this.spawnSurfaceImpact('crush', new THREE.Vector3(tw.pos.x, 0, tw.pos.z), this.yAxis, '#ffd166', {
            scale: 2.3,
          });
          for (const t of targets) {
            t.stunTimer = Math.max(t.stunTimer, 0.75);
            this.damageAlien(t, damage, true, false, 'tower', tw);
          }
        }
        continue;
      }

      if (tw.type === 'wall_blades' && tw.mountKind === 'wall') {
        const horizDir = new THREE.Vector3(tw.mountNormal[0], 0, tw.mountNormal[2]).normalize();
        const trigger = this.aliens.find((a) => {
          if (a.dead) return false;
          const rel = this.tmpV1.set(a.pos.x - tw.pos.x, 0, a.pos.z - tw.pos.z);
          const along = rel.dot(horizDir);
          if (along < 0 || along > range) return false;
          const perp = rel.addScaledVector(horizDir, -along).length();
          return perp < 3.0;
        });
        if (trigger) {
          tw.cooldown = 1 / fireRate;
          this.sound.playSpikes();
          const targetY = trigger.flying ? 2.4 : ALIEN_SPECIES[trigger.species].height * 0.52;
          const alongDist = Math.max(2.0, Math.hypot(trigger.pos.x - tw.pos.x, trigger.pos.z - tw.pos.z));
          const slopeY = THREE.MathUtils.clamp((targetY - tw.pos.y) / alongDist, -0.58, 0.35);
          const dir = horizDir.clone().setY(slopeY).normalize();

          const disc = new THREE.Mesh(this.geoSaw, new THREE.MeshBasicMaterial({ color: tw.tier === 3 ? 0x80f2ff : 0xddeeff }));
          disc.position.copy(tw.pos);
          this.scene.add(disc);
          this.projectiles.push({
            mesh: disc,
            pos: tw.pos.clone(),
            vel: dir.multiplyScalar(28),
            life: 0,
            maxLife: range / 28,
            damage,
            fromPlayer: false,
            isSawBlade: true,
            pierceLeft: 6 + tw.tier * 2,
            hitIds: new Set(),
            color: new THREE.Color(0xcceeff),
            sourceTower: tw,
          });
        }
        continue;
      }

      if (tw.type === 'wall_flame' && tw.mountKind === 'wall') {
        const horizDir = new THREE.Vector3(tw.mountNormal[0], 0, tw.mountNormal[2]).normalize();
        const victims = this.aliens.filter((a) => {
          if (a.dead) return false;
          const rel = this.tmpV1.set(a.pos.x - tw.pos.x, 0, a.pos.z - tw.pos.z);
          const along = rel.dot(horizDir);
          if (along < 0 || along > range) return false;
          const perp = rel.addScaledVector(horizDir, -along).length();
          return perp < 1.8 + along * 0.34;
        });
        if (victims.length > 0) {
          tw.cooldown = 1 / fireRate;
          this.sound.playWeapon('cryo');
          const primary = victims[0];
          const targetY = primary.flying ? 2.4 : ALIEN_SPECIES[primary.species].height * 0.52;
          const alongDist = Math.max(2.0, Math.hypot(primary.pos.x - tw.pos.x, primary.pos.z - tw.pos.z));
          const slopeY = THREE.MathUtils.clamp((targetY - tw.pos.y) / alongDist, -0.58, 0.35);

          for (let f = 0; f < 4; f++) {
            const sp = new THREE.Mesh(this.geoFlame, new THREE.MeshBasicMaterial({ color: f % 2 === 0 ? 0xff7824 : 0xffd058, transparent: true, opacity: 0.72 }));
            sp.scale.setScalar((0.45 + f * 0.14) / 0.55);
            const start = tw.pos.clone().addScaledVector(horizDir, 0.8);
            sp.position.copy(start);
            this.scene.add(sp);
            const fDir = horizDir.clone();
            fDir.x += (Math.random() - 0.5) * 0.36;
            fDir.y = slopeY + (Math.random() - 0.5) * 0.14;
            fDir.z += (Math.random() - 0.5) * 0.36;
            fDir.normalize();
            this.projectiles.push({
              mesh: sp,
              pos: start,
              vel: fDir.multiplyScalar(19 + Math.random() * 5),
              life: 0,
              maxLife: range / 21,
              damage: damage * 0.45,
              fromPlayer: false,
              isFlame: true,
              pierceLeft: 6,
              hitIds: new Set(),
              color: new THREE.Color(0xff7b29),
              sourceTower: tw,
            });
          }
        }
        continue;
      }

      if (tw.type === 'cryo') {
        const targets = this.aliens.filter((a) => !a.dead && a.pos.distanceTo(tw.pos) <= range);
        if (targets.length > 0) {
          tw.cooldown = 1 / fireRate;
          this.spawnShockwave(tw.pos.x, 0.35, tw.pos.z, range, '#72f6ff', 0.58);
          for (const t of targets) {
            t.slowAmount = Math.max(t.slowAmount, 0.46 + this.mods.cryoSlowBonus + (tw.tier - 1) * 0.08);
            t.slowTimer = Math.max(t.slowTimer, 3.2 + this.mods.cryoDurationBonus);
            this.damageAlien(t, damage, false, false, 'tower', tw);
          }
          this.spawnBurst(tw.pos.x, 1.8, tw.pos.z, 10, '#9bf5ff', 6);
        }
        continue;
      }

      const target = this.findBestTarget(tw.pos, range);
      if (!target) continue;

      const aimY = target.flying ? 2.4 : ALIEN_SPECIES[target.species].height * 0.55;
      const aimVec = this.tmpV1.set(target.pos.x, aimY, target.pos.z);
      const muzzlePos = new THREE.Vector3();
      tw.rig.muzzlePoint.getWorldPosition(muzzlePos);

      if (tw.type === 'sentry' || tw.type === 'rail') {
        tw.rig.head.rotation.y = Math.atan2(aimVec.x - tw.pos.x, aimVec.z - tw.pos.z);
      }

      tw.cooldown = 1 / fireRate;

      if (tw.type === 'ceil_laser') {
        this.sound.playWeapon('laser');
        const beamHex = tw.tier === 3 ? '#d462ff' : '#ff3674';
        this.spawnBeamLine(muzzlePos, aimVec, beamHex, 0.16 + tw.tier * 0.04, 0.22);
        const beamDir = aimVec.clone().sub(muzzlePos).normalize();
        this.spawnDirectHitFX('laser', aimVec, beamDir, beamHex);
        const floorMark = this.raycastWorldSurface(muzzlePos, beamDir, range + 14);
        if (floorMark) {
          this.spawnSurfaceImpact('laser', floorMark.point, floorMark.normal, beamHex, {
            scale: 0.9 + tw.tier * 0.14,
            lightSparks: true,
          });
        }
        this.damageAlien(target, damage, true, false, 'tower', tw);
      } else if (tw.type === 'sentry') {
        tw.rig.spinSpeed = 18;
        const tracerHex = tw.tier === 3 ? '#4effc6' : '#ffcf6b';
        this.spawnBeamLine(muzzlePos, aimVec, tracerHex, 0.08, 0.08);
        const shotDir = aimVec.clone().sub(muzzlePos).normalize();
        this.spawnDirectHitFX(tw.tier === 3 ? 'plasma' : 'bullet', aimVec, shotDir, tracerHex);
        this.damageAlien(target, damage, false, false, 'tower', tw);
      } else if (tw.type === 'arc') {
        this.sound.playArc();
        const maxChains = 2 + tw.tier + this.mods.arcChainBonus;
        const hitList: AlienEntity[] = [target];
        let prevPos = muzzlePos.clone();
        const visited = new Set<number>([target.id]);

        for (let c = 0; c < maxChains; c++) {
          const cur = hitList[c];
          const curPos = new THREE.Vector3(cur.pos.x, cur.flying ? 2.4 : 1.3, cur.pos.z);
          this.spawnLightningBolt(prevPos, curPos, '#5ae2ff');
          this.spawnDirectHitFX('arc', curPos, this.downVec, '#5ae2ff');
          if (!cur.flying && c === 0) {
            this.spawnSurfaceImpact('arc', new THREE.Vector3(cur.pos.x, 0, cur.pos.z), this.yAxis, '#5ae2ff', {
              scale: 0.95,
              lightSparks: true,
            });
          }
          cur.stunTimer = Math.max(cur.stunTimer, 0.65 + (tw.tier - 1) * 0.25 + this.mods.arcStunBonus);
          this.damageAlien(cur, damage * Math.pow(0.84, c), false, false, 'tower', tw);
          prevPos = curPos;

          let nextTarget: AlienEntity | null = null;
          let bestD = 8.4;
          for (const other of this.aliens) {
            if (other.dead || visited.has(other.id)) continue;
            const d = other.pos.distanceTo(cur.pos);
            if (d < bestD) {
              bestD = d;
              nextTarget = other;
            }
          }
          if (!nextTarget) break;
          visited.add(nextTarget.id);
          hitList.push(nextTarget);
        }
      } else if (tw.type === 'rail') {
        this.sound.playRail();
        const railHex = tw.tier === 3 ? '#d06bff' : '#ff4d7e';
        const railDir = aimVec.clone().sub(muzzlePos).normalize();
        this.spawnBeamLine(muzzlePos, aimVec, railHex, 0.22 + tw.tier * 0.06, 0.24);
        this.spawnShockwave(aimVec.x, aimVec.y, aimVec.z, 2.8 + tw.tier * 0.5, railHex, 0.34);
        this.spawnDirectHitFX('rail', aimVec, railDir, railHex);
        const bgMark = this.raycastWorldSurface(muzzlePos, railDir, range + 16);
        if (bgMark) {
          this.spawnSurfaceImpact('rail', bgMark.point, bgMark.normal, railHex, { scale: 1.25 + tw.tier * 0.2 });
        }
        this.damageAlien(target, damage, true, false, 'tower', tw);
        for (const other of this.aliens) {
          if (other.dead || other.id === target.id) continue;
          if (other.pos.distanceTo(target.pos) < 3.4) {
            this.damageAlien(other, damage * 0.45, true, false, 'tower', tw);
          }
        }
      }
    }
  }

  private findBestTarget(origin: THREE.Vector3, range: number): AlienEntity | null {
    let best: AlienEntity | null = null;
    let bestProgress = -Infinity;
    for (const a of this.aliens) {
      if (a.dead) continue;
      if (a.pos.distanceTo(origin) > range) continue;
      if (a.pos.x > bestProgress) {
        bestProgress = a.pos.x;
        best = a;
      }
    }
    return best;
  }

  private updateAliens(dt: number): void {
    const [coreX, coreZ] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);

    for (let i = this.aliens.length - 1; i >= 0; i--) {
      const a = this.aliens[i];
      if (a.dead) {
        a.deathTimer += dt;
        updateAlienRigAnimation(a.rig, this.elapsed, 'die', 0, false);
        if (a.deathTimer > 0.9) {
          this.scene.remove(a.rig.root);
          disposeAlienRig(a.rig);
          this.aliens.splice(i, 1);
        }
        continue;
      }

      if (a.slowTimer > 0) {
        a.slowTimer -= dt;
        if (a.slowTimer <= 0) a.slowAmount = 0;
      }
      if (a.stunTimer > 0) a.stunTimer -= dt;
      if (a.flashTimer > 0) a.flashTimer -= dt;
      if (a.burnTimer > 0) {
        a.burnTimer -= dt;
        a.hp -= 18 * dt;
        if (a.hp <= 0) {
          this.damageAlien(a, 1, true, false, 'tower');
          continue;
        }
      }

      const speedMult = a.stunTimer > 0 ? 0.0 : Math.max(0.24, 1 - a.slowAmount);
      // Active tactical prop environmental effects
      if (this.airlockVentTimer > 0 && !a.flying && (a.species === 'drone' || a.species === 'stalker' || a.species === 'spitter')) {
        const vx = this.airlockVentCenter.x - a.pos.x;
        const vz = this.airlockVentCenter.z - a.pos.z;
        const vd = Math.hypot(vx, vz);
        if (vd > 1.2 && vd < this.airlockVentRadius) {
          const pull = (a.species === 'drone' ? 10.5 : 6.8) * (1 - vd / (this.airlockVentRadius + 4));
          a.vel.x += (vx / vd) * pull * dt * 3.0;
          a.vel.z += (vz / vd) * pull * dt * 3.0;
          a.hp -= 12 * dt;
        }
      }
      if (this.cryoValveTimer > 0) {
        const cd = Math.hypot(a.pos.x - this.cryoValveCenter.x, a.pos.z - this.cryoValveCenter.z);
        if (cd < this.cryoValveRadius) {
          a.slowAmount = Math.max(a.slowAmount, 0.68);
          a.slowTimer = Math.max(a.slowTimer, 2.2);
          a.hp -= 10 * dt;
        }
      }
      let dx = 0;
      let dz = 0;
      let breachingBlock: TowerEntity | null = null;

      const physR = getAlienPhysicalRadius(a.radius);
      let isBreachingRoute = false;

      if (
        this.holoDecoyTimer > 0 &&
        !a.flying &&
        (a.species === 'drone' || a.species === 'stalker') &&
        Math.hypot(a.pos.x - this.holoDecoyCenter.x, a.pos.z - this.holoDecoyCenter.z) < this.holoDecoyRadius
      ) {
        const lx = this.holoDecoyCenter.x - a.pos.x;
        const lz = this.holoDecoyCenter.z - a.pos.z;
        const ld = Math.hypot(lx, lz) || 1;
        dx = ld > 1.6 ? lx / ld : 0;
        dz = ld > 1.6 ? lz / ld : 0;
      } else if (a.flying) {
        const d = Math.hypot(coreX - a.pos.x, coreZ - a.pos.z) || 1;
        dx = (coreX - a.pos.x) / d;
        dz = (coreZ - a.pos.z) / d;
      } else {
        const st = this.pathfinder.getSteering(a.pos.x, a.pos.z, a.routePref, a.lateralBias, a.radius);
        dx = st.dx;
        dz = st.dz;
        isBreachingRoute = st.breaching;
        if (st.targetTowerId !== null) {
          breachingBlock =
            this.towers.find((t) => t.id === st.targetTowerId && TOWER_MAP[t.type].blocksGround) ?? null;
        }
      }

      a.meleeCooldown = Math.max(0, a.meleeCooldown - dt);
      let attackingBarrier = false;
      if (breachingBlock && !a.flying) {
        const fp = getTowerFootprintSpec(breachingBlock.type);
        const surfDist = signedDistToFootprint(
          a.pos.x,
          a.pos.z,
          breachingBlock.pos.x,
          breachingBlock.pos.z,
          breachingBlock.yaw,
          fp
        );
        if (surfDist < physR + 0.65) {
          attackingBarrier = true;
          if (a.stunTimer <= 0 && a.meleeCooldown <= 0) {
            a.meleeCooldown = a.species === 'drone' ? 0.72 : a.species === 'juggernaut' ? 1.15 : 0.95;
            const bDmg =
              a.species === 'matriarch'
                ? 110
                : a.species === 'juggernaut'
                ? 68
                : a.species === 'spitter'
                ? 32
                : a.species === 'stalker'
                ? 28
                : 15;
            this.damageTower(breachingBlock, bDmg, a);
          }
        }
      }

      if (!attackingBarrier) {
        for (let j = 0; j < this.aliens.length; j++) {
          if (i === j || this.aliens[j].dead) continue;
          const o = this.aliens[j];
          const sx = a.pos.x - o.pos.x;
          const sz = a.pos.z - o.pos.z;
          const minSep = a.radius + o.radius;
          const d2 = sx * sx + sz * sz;
          if (d2 > 0.001 && d2 < minSep * minSep) {
            const d = Math.sqrt(d2);
            const push = ((minSep - d) / minSep) * 0.85;
            dx += (sx / d) * push;
            dz += (sz / d) * push;
          }
        }
        const dLen = Math.hypot(dx, dz) || 1;
        dx /= dLen;
        dz /= dLen;

        const nx = a.pos.x + dx * a.speed * speedMult * dt + a.vel.x * dt;
        const nz = a.pos.z + dz * a.speed * speedMult * dt + a.vel.z * dt;
        if (a.flying) {
          a.pos.x = nx;
          a.pos.z = nz;
        } else {
          const resolved = this.pathfinder.resolveAllCollisions(nx, nz, physR);
          const [nc, nr] = worldToGrid(resolved.x, resolved.z);
          if (!this.pathfinder.isVoid(nc, nr) && !this.pathfinder.conduitMask[nr][nc]) {
            a.pos.x = resolved.x;
            a.pos.z = resolved.z;
          }
          // If physically blocked against a barricade/tower while no open route exists for this alien's size, breach it!
          if (isBreachingRoute && resolved.hitTowerId !== null && a.stunTimer <= 0 && a.meleeCooldown <= 0) {
            const hitTw = this.towers.find((t) => t.id === resolved.hitTowerId && TOWER_MAP[t.type].blocksGround);
            if (hitTw) {
              attackingBarrier = true;
              a.meleeCooldown = a.species === 'drone' ? 0.72 : a.species === 'juggernaut' ? 1.15 : 0.95;
              const bDmg =
                a.species === 'matriarch'
                  ? 110
                  : a.species === 'juggernaut'
                  ? 68
                  : a.species === 'spitter'
                  ? 32
                  : a.species === 'stalker'
                  ? 28
                  : 15;
              this.damageTower(hitTw, bDmg, a);
            }
          }
        }
      }
      a.vel.multiplyScalar(Math.pow(0.05, dt));
      a.pos.z = THREE.MathUtils.clamp(a.pos.z, -ARENA_DEPTH / 2 + 1.0, ARENA_DEPTH / 2 - 1.0);

      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 8);

      a.rig.root.position.set(a.pos.x, 0, a.pos.z);
      a.rig.root.rotation.y = a.yaw;

      a.attackCooldown -= dt;
      if (attackingBarrier) a.animState = 'attack';
      else if (a.ranged && a.stunTimer <= 0 && a.attackCooldown <= 0 && this.mode === 'play') {
        if (a.pos.distanceTo(this.playerPos) < 22) {
          a.attackCooldown = a.species === 'matriarch' ? 2.6 : 3.4;
          a.animState = 'attack';
          this.fireEnemyProjectile(a);
        }
      } else if (a.stunTimer > 0) a.animState = 'stun';
      else if (a.flashTimer > 0) a.animState = 'hit';
      else a.animState = 'walk';

      if (a.species === 'matriarch' && this.mode === 'play' && this.aliens.length < 44) {
        a.spawnTimer -= dt;
        if (a.spawnTimer <= 0) {
          a.spawnTimer = 8.0;
          this.spawnAlien('drone', a.pos.x - 1.0, a.pos.z + (Math.random() - 0.5) * 1.4);
          this.spawnShockwave(a.pos.x, 0.3, a.pos.z, 4.5, '#c850ff', 0.45);
        }
      }

      updateAlienRigAnimation(a.rig, this.elapsed + a.id * 0.4, a.animState, a.slowAmount, a.stunTimer > 0);

      if (Math.hypot(a.pos.x - coreX, a.pos.z - coreZ) < 3.2) {
        if (this.mode === 'play') this.applyCoreDamage(ALIEN_SPECIES[a.species].coreDamage);
        this.scene.remove(a.rig.root);
        disposeAlienRig(a.rig);
        this.aliens.splice(i, 1);
      }
    }
  }

  private fireEnemyProjectile(a: AlienEntity): void {
    const start = new THREE.Vector3(a.pos.x, a.flying ? 2.2 : 1.8, a.pos.z);
    const target = this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const dir = target.sub(start).normalize();
    const color = new THREE.Color(ALIEN_SPECIES[a.species].acidColor);
    const mesh = new THREE.Mesh(
      this.geoAcid,
      new THREE.MeshBasicMaterial({ color })
    );
    if (a.species === 'matriarch') mesh.scale.setScalar(1.5);
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      pos: start,
      vel: dir.multiplyScalar(17),
      life: 0,
      maxLife: 2.2,
      damage: a.species === 'matriarch' ? 18 : 10,
      fromPlayer: false,
      isEnemyAcid: true,
      pierceLeft: 1,
      hitIds: new Set(),
      color,
    });
  }

  private damageTower(tw: TowerEntity, amount: number, attacker: AlienEntity): void {
    tw.hp -= amount;
    tw.hitFlash = 1.0;
    this.spawnBurst(tw.pos.x + (Math.random() - 0.5) * 1.1, 1.25, tw.pos.z + (Math.random() - 0.5) * 1.1, 6, '#ffb84d', 6.5);
    this.sound.playAlienHit(false);
    if (tw.hp <= 0) {
      const idx = this.towers.indexOf(tw);
      if (idx >= 0) this.towers.splice(idx, 1);
      if (this.selectedTowerId === tw.id) this.selectedTowerId = null;
      this.scene.remove(tw.rig.root);
      this.spawnShockwave(tw.pos.x, 0.35, tw.pos.z, 4.4, '#ff7b38', 0.45);
      this.spawnBurst(tw.pos.x, 1.3, tw.pos.z, 22, '#ff9d42', 11);
      this.sound.playAlienDie(true);
      this.recoilShake = Math.max(this.recoilShake, 0.65);
      this.showBanner(`${TOWER_MAP[tw.type].name.toUpperCase()} BREACHED!`, '#ff5c72');
      this.syncPathfinder();
      this.emitHud();
    } else if (tw.type === 'barricade' && tw.tier >= 2 && this.mods.barricadeThorns > 0) {
      this.damageAlien(attacker, this.mods.barricadeThorns * 0.4, false, false, 'tower', tw);
    }
  }

  private applyCoreDamage(dmg: number): void {
    let rem = dmg;
    if (this.coreShield > 0) {
      const absorbed = Math.min(this.coreShield, rem);
      this.coreShield -= absorbed;
      rem -= absorbed;
    }
    this.coreHp = Math.max(0, this.coreHp - rem);
    this.damageFlash = 0.6;
    this.recoilShake = 0.85;
    if (this.coreHp <= 0 && !this.gameOver) {
      this.gameOver = true;
      this.showBanner('AEGIS CORE BREACHED — RETRY?', '#ff3b5c');
      this.radio.enqueueOnce('defeat', { replace: true });
      this.sound.playPatchChirp('hurt');
    }
    this.emitHud();
  }

  private damageAlien(
    a: AlienEntity,
    rawAmount: number,
    ignoreArmor: boolean,
    isCrit: boolean,
    source: 'player' | 'tower',
    sourceTower?: TowerEntity
  ): void {
    if (a.dead) return;
    let dmg = ignoreArmor ? rawAmount : rawAmount * (1 - a.armor);
    const ccActive = a.slowTimer > 0 || a.stunTimer > 0;
    if (ccActive && source === 'player') dmg *= this.mods.weakpointStunBonus;
    else if (a.slowTimer > 0 && a.stunTimer > 0) dmg *= this.mods.thermalShockMult;

    let crit = isCrit;
    if (source === 'player' && !crit && Math.random() < this.mods.critChance) {
      crit = true;
      dmg *= this.mods.critMult;
    }

    dmg = Math.max(1, dmg);
    a.hp -= dmg;
    a.flashTimer = 0.14;
    a.rig.hitFlash = 1.0;

    if (sourceTower) sourceTower.damageDealt += dmg;
    if (source === 'player') {
      this.hitMarker = 1.0;
      this.hitMarkerCrit = crit;
      this.sound.playAlienHit(crit);
      this.floatingTexts.push({
        worldPos: new THREE.Vector3(a.pos.x + (Math.random() - 0.5) * 0.6, a.flying ? 3.2 : ALIEN_SPECIES[a.species].height * 0.9, a.pos.z),
        text: `${Math.round(dmg)}${crit ? '!' : ''}`,
        color: crit ? '#ffd166' : ccActive ? '#7ef2ff' : '#ffffff',
        life: 0,
        maxLife: 0.68,
        crit,
      });
    }

    if (a.hp <= 0) {
      a.dead = true;
      a.deathTimer = 0;
      a.rig.deathTime = 0;
      const spec = ALIEN_SPECIES[a.species];
      const bounty = Math.round(spec.bounty * this.mods.scrapMult);
      this.scrap += bounty;
      this.kills++;
      this.combo++;
      this.comboTimer = 4.2;
      this.score += bounty * (10 + Math.min(20, this.combo));
      if (sourceTower) sourceTower.kills++;

      this.sound.playAlienDie(a.species === 'juggernaut' || a.species === 'matriarch');
      this.spawnBurst(a.pos.x, a.flying ? 2.2 : 1.1, a.pos.z, a.species === 'matriarch' ? 28 : 14, spec.acidColor, 9);
      this.spawnDecal(a.pos.x, a.pos.z, spec.acidColor, a.species === 'matriarch' ? 2.4 : 1.15);
      if (a.species === 'matriarch' || a.species === 'juggernaut') {
        this.spawnShockwave(a.pos.x, 0.3, a.pos.z, 6.2, spec.bioColor, 0.55);
        this.recoilShake = 1.0;
      }
    }
  }

  private getProjectileImpactKind(p: ProjectileEntity): ImpactKind {
    if (p.isEnemyAcid) return 'acid';
    if (p.isFlame) return 'flame';
    if (p.isSawBlade) return 'saw';
    switch (p.weaponId) {
      case 'shotgun':
        return 'shotgun';
      case 'plasma':
        return 'plasma';
      case 'laser':
        return 'laser';
      case 'cryo':
        return 'cryo';
      case 'singularity':
        return 'singularity';
      default:
        return 'bullet';
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      const prevPos = this.tmpV1.copy(p.pos);
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.isSawBlade) p.mesh.rotation.y += dt * 22;
      if (p.isFlame) {
        p.mesh.scale.setScalar(1 + p.life * 2.2);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.72 * (1 - p.life / p.maxLife));
      }

      const stepVec = this.tmpV2.copy(p.pos).sub(prevPos);
      const stepDist = stepVec.length();
      const stepDir = stepDist > 0.0001 ? this.tmpV3.copy(stepVec).divideScalar(stepDist) : this.tmpV3.copy(p.vel).normalize();
      const skipOwnWall = p.sourceTower?.mountKind === 'wall' && p.life < 0.08;
      const surfaceHit = stepDist > 0.0001 && !skipOwnWall ? this.raycastWorldSurface(prevPos, stepDir, stepDist + 0.14) : null;
      const impactKind = this.getProjectileImpactKind(p);
      const hex = '#' + p.color.getHexString();

      let remove = p.life >= p.maxLife;
      let hitSurface = false;

      if (p.isEnemyAcid) {
        const playerCenter = new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.1, this.playerPos.z);
        if (p.pos.distanceTo(playerCenter) < 1.05) {
          this.playerHp = Math.max(20, this.playerHp - p.damage);
          this.damageFlash = 0.48;
          this.sound.playPatchChirp('hurt');
          this.spawnDirectHitFX('acid', p.pos, stepDir, hex);
          remove = true;
        }
      } else {
        for (const a of this.aliens) {
          if (a.dead || p.hitIds.has(a.id)) continue;
          const ay = a.flying ? 2.4 : ALIEN_SPECIES[a.species].height * 0.52;
          const hitRad = p.isFlame ? 1.35 : p.isSawBlade ? 0.95 : p.weaponId === 'singularity' ? 0.9 : 0.5;
          const dist = Math.hypot(p.pos.x - a.pos.x, p.pos.y - ay, p.pos.z - a.pos.z);
          if (dist < a.radius + hitRad) {
            if (surfaceHit && prevPos.distanceTo(a.pos) > surfaceHit.distance + a.radius) continue;
            p.hitIds.add(a.id);

            if (p.isFlame) {
              a.burnTimer = Math.max(a.burnTimer, 2.8);
              this.damageAlien(a, p.damage, false, false, 'tower', p.sourceTower);
              this.spawnDirectHitFX('flame', p.pos, stepDir, hex);
              continue;
            }
            if (p.isSawBlade) {
              this.damageAlien(a, p.damage, true, false, 'tower', p.sourceTower);
              this.spawnDirectHitFX('saw', p.pos, stepDir, '#dcefff');
              p.pierceLeft--;
              if (p.pierceLeft <= 0) {
                remove = true;
                break;
              }
              continue;
            }
            if (p.weaponId === 'singularity' && p.aoeRadius) {
              this.spawnVortex(p.pos, p.aoeRadius, p.pullStrength ?? 12, p.damage);
              this.spawnDirectHitFX('singularity', p.pos, stepDir, hex);
              remove = true;
              break;
            }
            if (p.aoeRadius) {
              this.spawnShockwave(p.pos.x, Math.max(0.25, p.pos.y * 0.4), p.pos.z, p.aoeRadius, hex, 0.45);
              this.spawnDirectHitFX(impactKind, p.pos, stepDir, hex);
              if (p.pos.y < 3.6) {
                const floorCheck = this.raycastWorldSurface(p.pos, this.downVec, 4.0);
                if (floorCheck) {
                  this.spawnSurfaceImpact(impactKind, floorCheck.point, floorCheck.normal, hex, {
                    scale: p.weaponId === 'cryo' ? 2.2 : 1.5,
                    skipRing: true,
                    lightSparks: true,
                  });
                }
              }
              for (const other of this.aliens) {
                if (other.dead) continue;
                if (other.pos.distanceTo(p.pos) <= p.aoeRadius) {
                  this.damageAlien(other, p.damage, false, false, 'player');
                  if (p.slowAmount) {
                    other.slowAmount = Math.max(other.slowAmount, p.slowAmount);
                    other.slowTimer = Math.max(other.slowTimer, p.slowDuration ?? 3.5);
                  }
                }
              }
              remove = true;
              break;
            }

            const spec = ALIEN_SPECIES[a.species];
            const crit = Math.abs(p.pos.y - spec.weakSpotOffset[1]) < spec.weakSpotRadius + 0.35;
            this.damageAlien(a, p.damage * (crit ? 1.35 : 1), p.weaponId === 'plasma', crit, 'player');
            if (p.knockback && !a.flying && a.species !== 'juggernaut' && a.species !== 'matriarch') {
              const kd = p.vel.clone().setY(0).normalize();
              a.vel.addScaledVector(kd, p.knockback * 2.2);
            }
            this.spawnDirectHitFX(impactKind, p.pos, stepDir, hex);

            p.pierceLeft--;
            if (p.pierceLeft <= 0) {
              remove = true;
              break;
            }
          }
        }
      }

      // Check world surface impacts (walls, pillars, ceilings, floors, conduit decks) for ALL projectiles!
      if (!remove && surfaceHit) {
        hitSurface = true;
        remove = true;
        p.pos.copy(surfaceHit.point);
        p.mesh.position.copy(surfaceHit.point);

        if (p.weaponId === 'singularity' && p.aoeRadius) {
          const vortexPos = surfaceHit.point.clone().addScaledVector(surfaceHit.normal, 0.95);
          this.spawnVortex(vortexPos, p.aoeRadius, p.pullStrength ?? 12, p.damage);
          this.spawnSurfaceImpact('singularity', surfaceHit.point, surfaceHit.normal, hex, { scale: 1.9 });
        } else if (p.aoeRadius) {
          this.spawnSurfaceImpact(impactKind, surfaceHit.point, surfaceHit.normal, hex, {
            scale: p.weaponId === 'cryo' ? 2.4 : 1.5,
          });
          this.spawnOrientedRing(surfaceHit.point, surfaceHit.normal, p.aoeRadius, hex, 0.45, 0.78);
          for (const other of this.aliens) {
            if (other.dead) continue;
            if (other.pos.distanceTo(surfaceHit.point) <= p.aoeRadius) {
              this.damageAlien(other, p.damage, false, false, 'player');
              if (p.slowAmount) {
                other.slowAmount = Math.max(other.slowAmount, p.slowAmount);
                other.slowTimer = Math.max(other.slowTimer, p.slowDuration ?? 3.5);
              }
            }
          }
        } else {
          this.spawnSurfaceImpact(impactKind, surfaceHit.point, surfaceHit.normal, hex, {
            tangentDir: stepDir,
            scale: p.isFlame ? 1.15 : p.isSawBlade ? 1.35 : p.isEnemyAcid ? 1.25 : 1.0,
          });
        }
      }

      if (remove) {
        if (!hitSurface && p.weaponId === 'singularity' && p.life >= p.maxLife && p.aoeRadius) {
          this.spawnVortex(p.pos, p.aoeRadius, p.pullStrength ?? 12, p.damage);
        }
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnVortex(pos: THREE.Vector3, radius: number, pullStrength: number, detonateDamage: number): void {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 16), new THREE.MeshBasicMaterial({ color: 0x160524 }));
    mesh.position.set(pos.x, Math.max(1.2, pos.y), pos.z);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.42, 0.14, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xc864ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = Math.PI / 2;
    mesh.add(ring);
    this.scene.add(mesh);
    this.vortices.push({ mesh, ring, pos: mesh.position.clone(), life: 0, maxLife: 1.25, radius, pullStrength, detonateDamage });
    this.sound.playWeapon('singularity');
  }

  private updateVortices(dt: number): void {
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      v.life += dt;
      v.ring.rotation.z += dt * 7.5;
      v.mesh.scale.setScalar(1 + Math.sin(v.life * 16) * 0.15);

      for (const a of this.aliens) {
        if (a.dead) continue;
        const d = a.pos.distanceTo(v.pos);
        if (d < v.radius) {
          const pull = (1 - d / v.radius) * v.pullStrength * dt * (a.species === 'matriarch' ? 0.25 : 1);
          const dir = this.tmpV1.copy(v.pos).sub(a.pos).setY(0).normalize();
          a.pos.addScaledVector(dir, pull);
        }
      }

      if (v.life >= v.maxLife) {
        this.spawnShockwave(v.pos.x, 0.45, v.pos.z, v.radius * 1.15, '#c975ff', 0.55);
        this.spawnBurst(v.pos.x, v.pos.y, v.pos.z, 26, '#c975ff', 13);
        const floorMark = this.raycastWorldSurface(v.pos, this.downVec, 6.0);
        if (floorMark) {
          this.spawnSurfaceImpact('singularity', floorMark.point, floorMark.normal, '#c975ff', {
            scale: 2.8,
            skipRing: true,
          });
        }
        this.recoilShake = 0.95;
        for (const a of this.aliens) {
          if (!a.dead && a.pos.distanceTo(v.pos) <= v.radius * 1.05) {
            this.damageAlien(a, v.detonateDamage, true, true, 'player');
          }
        }
        this.scene.remove(v.mesh);
        this.vortices.splice(i, 1);
      }
    }
  }

  private spawnBeamLine(from: THREE.Vector3, to: THREE.Vector3, hex: string, radius: number, life: number): void {
    const len = from.distanceTo(to);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, len, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    this.scene.add(mesh);
    this.beams.push({ mesh, life: 0, maxLife: life });
  }

  private spawnLightningBolt(from: THREE.Vector3, to: THREE.Vector3, hex: string): void {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 7; i++) {
      const p = new THREE.Vector3().lerpVectors(from, to, i / 7);
      if (i > 0 && i < 7) {
        p.x += (Math.random() - 0.5) * 0.9;
        p.y += (Math.random() - 0.5) * 0.9;
        p.z += (Math.random() - 0.5) * 0.9;
      }
      pts.push(p);
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 1 })
    );
    this.scene.add(line);
    this.lightnings.push({ line, life: 0.14 });
  }

  private spawnShockwave(x: number, y: number, z: number, maxRadius: number, hex: string, maxLife: number): void {
    const mesh = new THREE.Mesh(
      this.geoRing,
      new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.2);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, life: 0, maxLife, maxRadius, baseOpacity: 0.8 });
  }

  private spawnOrientedRing(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    maxRadius: number,
    hex: string,
    maxLife: number,
    baseOpacity = 0.9
  ): void {
    const mesh = new THREE.Mesh(
      this.geoImpactPlane,
      new THREE.MeshBasicMaterial({
        color: hex,
        map: this.tex.impactRing,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: baseOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.position.copy(pos).addScaledVector(normal, 0.045);
    mesh.quaternion.setFromUnitVectors(this.zAxis, normal);
    mesh.scale.setScalar(0.15);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, life: 0, maxLife, maxRadius, baseOpacity });
  }

  private spawnPuff(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    hex: string,
    startScale: number,
    endScale: number,
    speed: number,
    maxLifeBase: number,
    baseOpacity = 0.55,
    rise = 1.4,
    additive = false
  ): void {
    if (this.puffs.length > 96) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        color: hex,
        map: this.tex.flamePuff,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos).addScaledVector(normal, 0.08 + Math.random() * 0.14);
      sprite.scale.setScalar(startScale);
      const vel = normal
        .clone()
        .multiplyScalar(speed * (0.45 + Math.random() * 0.7))
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * speed * 1.1,
            (Math.random() - 0.15) * speed * 0.65,
            (Math.random() - 0.5) * speed * 1.1
          )
        );
      this.scene.add(sprite);
      this.puffs.push({
        sprite,
        vel,
        life: 0,
        maxLife: maxLifeBase * (0.75 + Math.random() * 0.55),
        startScale,
        endScale: endScale * (0.85 + Math.random() * 0.35),
        baseOpacity,
        rise,
      });
    }
  }

  private getParticleMat(hex: string): THREE.MeshBasicMaterial {
    let mat = this.particleMatCache.get(hex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: hex });
      this.particleMatCache.set(hex, mat);
    }
    return mat;
  }

  private spawnDirectionalBurst(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    hex: string,
    speed: number,
    spread = 0.85,
    gravity = 14,
    maxLifeBase = 0.28
  ): void {
    if (this.particles.length > 320) return;
    const mat = this.getParticleMat(hex);
    const n = normal.clone().normalize();
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.geoParticle, mat);
      m.position.copy(pos).addScaledVector(n, 0.06);
      const randVec = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const dir = n.clone().addScaledVector(randVec, spread).normalize();
      const sp = (0.35 + Math.random() * 0.8) * speed;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: dir.multiplyScalar(sp),
        life: 0,
        maxLife: maxLifeBase + Math.random() * 0.26,
        gravity,
      });
    }
  }

  private spawnBurst(x: number, y: number, z: number, count: number, hex: string, speed: number): void {
    if (this.particles.length > 320) return;
    const mat = this.getParticleMat(hex);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.geoParticle, mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const up = 0.2 + Math.random() * 0.85;
      const sp = (0.35 + Math.random() * 0.75) * speed;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * sp, up * sp, Math.sin(a) * sp),
        life: 0,
        maxLife: 0.28 + Math.random() * 0.36,
        gravity: 14,
      });
    }
  }

  private spawnSurfaceMark(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    map: THREE.CanvasTexture,
    hex: string,
    scale: number,
    maxLife: number,
    opts?: {
      opacity?: number;
      glowMap?: THREE.CanvasTexture;
      glowHex?: string;
      glowCoolHex?: string;
      glowOpacity?: number;
      glowCoolTime?: number;
      glowScale?: number;
      flicker?: boolean;
      additiveBase?: boolean;
      tangentDir?: THREE.Vector3;
      stretchX?: number;
    }
  ): void {
    if (this.decals.length >= 96) {
      const oldest = this.decals.shift()!;
      this.disposeDecal(oldest);
    }
    const n = normal.clone().normalize();
    const depthOff = 0.022 + (this.decalSeq++ % 28) * 0.0014;
    const quat = new THREE.Quaternion().setFromUnitVectors(this.zAxis, n);

    let spinAngle = Math.random() * Math.PI * 2;
    if (opts?.tangentDir) {
      const proj = opts.tangentDir.clone().addScaledVector(n, -opts.tangentDir.dot(n));
      if (proj.lengthSq() > 0.001) {
        proj.normalize();
        const localX = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);
        const localY = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
        spinAngle = Math.atan2(proj.dot(localY), proj.dot(localX));
      }
    }
    const spinQuat = new THREE.Quaternion().setFromAxisAngle(this.zAxis, spinAngle);
    quat.multiply(spinQuat);

    const baseOpacity = opts?.opacity ?? 0.82;
    const m = new THREE.Mesh(
      this.geoDecal,
      new THREE.MeshBasicMaterial({
        color: hex,
        map,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        blending: opts?.additiveBase ? THREE.AdditiveBlending : THREE.NormalBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    m.quaternion.copy(quat);
    m.position.copy(pos).addScaledVector(n, depthOff);
    m.scale.set(scale * (opts?.stretchX ?? 1), scale, 1);
    this.scene.add(m);

    let glowMesh: THREE.Mesh | undefined;
    const glowBaseOpacity = opts?.glowOpacity ?? 0;
    if (opts?.glowMap && glowBaseOpacity > 0) {
      glowMesh = new THREE.Mesh(
        this.geoDecal,
        new THREE.MeshBasicMaterial({
          color: opts.glowHex ?? hex,
          map: opts.glowMap,
          transparent: true,
          opacity: glowBaseOpacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      glowMesh.quaternion.copy(quat);
      glowMesh.position.copy(pos).addScaledVector(n, depthOff + 0.006);
      const gs = scale * (opts.glowScale ?? 1.0);
      glowMesh.scale.set(gs * (opts?.stretchX ?? 1), gs, 1);
      this.scene.add(glowMesh);
    }

    this.decals.push({
      mesh: m,
      glowMesh,
      life: 0,
      maxLife,
      baseOpacity,
      glowBaseOpacity,
      glowCoolTime: opts?.glowCoolTime ?? maxLife * 0.45,
      flicker: !!opts?.flicker,
      phase: Math.random() * Math.PI * 2,
      hotColor: opts?.glowHex ? new THREE.Color(opts.glowHex) : undefined,
      coolColor: opts?.glowCoolHex ? new THREE.Color(opts.glowCoolHex) : undefined,
    });
  }

  private disposeDecal(d: DecalFX): void {
    this.scene.remove(d.mesh);
    (d.mesh.material as THREE.Material).dispose();
    if (d.glowMesh) {
      this.scene.remove(d.glowMesh);
      (d.glowMesh.material as THREE.Material).dispose();
    }
  }

  private spawnSurfaceImpact(
    kind: ImpactKind,
    point: THREE.Vector3,
    normal: THREE.Vector3,
    colorHex: string,
    opts?: { scale?: number; tangentDir?: THREE.Vector3; skipRing?: boolean; lightSparks?: boolean }
  ): void {
    const s = opts?.scale ?? 1.0;
    const sparkMult = opts?.lightSparks ? 0.55 : 1.0;

    switch (kind) {
      case 'bullet': {
        this.spawnDirectionalBurst(point, normal, Math.ceil(6 * sparkMult), colorHex, 8.5, 0.85, 16, 0.18);
        this.spawnDirectionalBurst(point, normal, 2, '#fff4cc', 6.0, 0.5, 10, 0.12);
        this.spawnPuff(point, normal, 1, '#98a6b5', 0.25, 0.85, 1.4, 0.36, 0.35, 0.8);
        this.spawnSurfaceMark(point, normal, this.tex.bulletMark, '#ffffff', 0.52 * s, 18, {
          opacity: 0.9,
          glowMap: this.tex.emberGlow,
          glowHex: colorHex,
          glowCoolHex: '#ff6a22',
          glowOpacity: 0.72,
          glowCoolTime: 0.85,
          glowScale: 0.65,
        });
        break;
      }
      case 'shotgun': {
        this.spawnDirectionalBurst(point, normal, Math.ceil(5 * sparkMult), '#ffb85c', 9.5, 1.0, 17, 0.2);
        this.spawnPuff(point, normal, 1, '#b8a088', 0.22, 0.72, 1.6, 0.34, 0.36, 0.6);
        this.spawnSurfaceMark(point, normal, this.tex.bulletMark, '#dcd2c8', 0.44 * s, 18, {
          opacity: 0.88,
          glowMap: this.tex.emberGlow,
          glowHex: '#ffae42',
          glowCoolHex: '#b83214',
          glowOpacity: 0.78,
          glowCoolTime: 1.4,
          glowScale: 0.7,
        });
        break;
      }
      case 'plasma': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 0.85 * s, colorHex, 0.28, 0.92);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(9 * sparkMult), colorHex, 8.2, 0.95, 11, 0.28);
        this.spawnPuff(point, normal, 1, colorHex, 0.3, 1.05, 1.6, 0.36, 0.44, 0.9, true);
        this.spawnSurfaceMark(point, normal, this.tex.scorchBurn, '#ffffff', 1.05 * s, 20, {
          opacity: 0.82,
          glowMap: this.tex.plasmaSplash,
          glowHex: colorHex,
          glowCoolHex: '#188868',
          glowOpacity: 0.95,
          glowCoolTime: 4.2,
          glowScale: 1.15,
          flicker: true,
        });
        break;
      }
      case 'laser': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 0.75 * s, '#ff6a38', 0.24, 0.85);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(6 * sparkMult), '#ff923a', 7.8, 0.95, 13, 0.26);
        this.spawnDirectionalBurst(point, normal, Math.ceil(3 * sparkMult), '#fff0b8', 5.8, 0.55, 8, 0.16);
        this.spawnPuff(point, normal, 1, '#ff6438', 0.26, 0.92, 1.5, 0.42, 0.46, 2.2, true);
        this.spawnPuff(point, normal, 1, '#261e1a', 0.3, 1.25, 0.9, 0.68, 0.42, 2.0, false);
        this.spawnSurfaceMark(point, normal, this.tex.scorchBurn, '#ffffff', 0.98 * s, 24, {
          opacity: 0.92,
          glowMap: this.tex.emberGlow,
          glowHex: '#ffcf66',
          glowCoolHex: '#ff3418',
          glowOpacity: 1.0,
          glowCoolTime: 7.5,
          glowScale: 0.95,
          flicker: true,
        });
        break;
      }
      case 'cryo': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 1.5 * s, '#8ef4ff', 0.38, 0.9);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(12 * sparkMult), '#b8f8ff', 8.0, 1.05, 12, 0.38);
        this.spawnPuff(point, normal, 3, '#c8f5ff', 0.45, 2.1, 2.4, 0.72, 0.42, 0.45);
        this.spawnSurfaceMark(point, normal, this.tex.frostRime, '#d6f8ff', 1.45 * s, 20, {
          opacity: 0.88,
          glowMap: this.tex.frostRime,
          glowHex: '#7ef0ff',
          glowCoolHex: '#3aa8d8',
          glowOpacity: 0.52,
          glowCoolTime: 6.5,
          glowScale: 1.02,
        });
        break;
      }
      case 'singularity': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 1.65 * s, '#d07cff', 0.44, 0.95);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(14 * sparkMult), '#c975ff', 9.0, 1.15, 6, 0.42);
        this.spawnPuff(point, normal, 2, '#9a46e8', 0.42, 1.85, 2.0, 0.58, 0.5, 0.7, true);
        this.spawnSurfaceMark(point, normal, this.tex.voidCrater, '#ffffff', 1.55 * s, 26, {
          opacity: 0.92,
          glowMap: this.tex.plasmaSplash,
          glowHex: '#df9eff',
          glowCoolHex: '#5c1aa8',
          glowOpacity: 0.78,
          glowCoolTime: 7.0,
          glowScale: 1.05,
          flicker: true,
        });
        break;
      }
      case 'flame': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 0.95 * s, '#ff8a2b', 0.3, 0.78);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(6 * sparkMult), '#ff9c38', 6.8, 1.1, 6, 0.32);
        this.spawnPuff(point, normal, 2, '#ff7824', 0.42, 1.45, 2.1, 0.52, 0.62, 2.6, true);
        this.spawnPuff(point, normal, 1, '#261a14', 0.4, 1.75, 1.2, 0.85, 0.46, 2.4, false);
        this.spawnSurfaceMark(point, normal, this.tex.scorchBurn, '#ffffff', 1.35 * s, 22, {
          opacity: 0.86,
          glowMap: this.tex.emberGlow,
          glowHex: '#ffbe44',
          glowCoolHex: '#ff3c14',
          glowOpacity: 0.96,
          glowCoolTime: 6.5,
          glowScale: 0.9,
          flicker: true,
        });
        break;
      }
      case 'saw': {
        this.spawnDirectionalBurst(point, normal, Math.ceil(14 * sparkMult), '#fff0c8', 11.5, 0.95, 18, 0.24);
        this.spawnDirectionalBurst(point, normal, 5, '#9ed8ff', 9.0, 0.8, 14, 0.2);
        this.spawnPuff(point, normal, 1, '#b8c4d0', 0.28, 0.95, 1.8, 0.38, 0.34, 0.5);
        this.spawnSurfaceMark(point, normal, this.tex.slashMark, '#ffffff', 1.35 * s, 22, {
          opacity: 0.94,
          tangentDir: opts?.tangentDir,
          stretchX: 1.55,
          glowMap: this.tex.emberGlow,
          glowHex: '#ffd28a',
          glowCoolHex: '#d84e18',
          glowOpacity: 0.65,
          glowCoolTime: 2.2,
          glowScale: 0.72,
        });
        break;
      }
      case 'rail': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 1.85 * s, colorHex, 0.38, 0.96);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(16 * sparkMult), colorHex, 12.0, 0.9, 14, 0.32);
        this.spawnPuff(point, normal, 2, colorHex, 0.38, 1.5, 2.2, 0.44, 0.46, 1.2, true);
        this.spawnSurfaceMark(point, normal, this.tex.scorchBurn, '#ffffff', 1.65 * s, 26, {
          opacity: 0.95,
          glowMap: this.tex.emberGlow,
          glowHex: '#ffdaf0',
          glowCoolHex: colorHex,
          glowOpacity: 1.0,
          glowCoolTime: 8.0,
          glowScale: 1.1,
          flicker: true,
        });
        break;
      }
      case 'arc': {
        this.spawnDirectionalBurst(point, normal, Math.ceil(8 * sparkMult), '#8ef2ff', 8.8, 1.1, 8, 0.22);
        this.spawnSurfaceMark(point, normal, this.tex.voidCrater, '#78e6ff', 0.9 * s, 14, {
          opacity: 0.52,
          glowMap: this.tex.plasmaSplash,
          glowHex: '#8ef6ff',
          glowCoolHex: '#2090d8',
          glowOpacity: 0.85,
          glowCoolTime: 1.8,
          glowScale: 0.95,
          flicker: true,
        });
        break;
      }
      case 'acid': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 0.95 * s, colorHex, 0.32, 0.86);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(11 * sparkMult), colorHex, 7.2, 1.05, 16, 0.36);
        this.spawnPuff(point, normal, 1, colorHex, 0.32, 1.15, 1.3, 0.55, 0.38, 1.5, true);
        this.spawnSurfaceMark(point, normal, this.tex.acidSplash, colorHex, 1.45 * s, 20, {
          opacity: 0.88,
          glowMap: this.tex.acidSplash,
          glowHex: '#e6ffaa',
          glowCoolHex: colorHex,
          glowOpacity: 0.42,
          glowCoolTime: 4.5,
          glowScale: 0.92,
        });
        break;
      }
      case 'crush': {
        this.spawnDirectionalBurst(point, normal, 18, '#ffd27a', 10.5, 1.15, 18, 0.42);
        this.spawnPuff(point, normal, 4, '#9a8e7a', 0.65, 2.5, 3.0, 0.65, 0.48, 0.9);
        this.spawnSurfaceMark(point, normal, this.tex.scorchBurn, '#dcd0bc', 2.1 * s, 24, {
          opacity: 0.86,
          glowMap: this.tex.bulletMark,
          glowHex: '#ffb84d',
          glowCoolHex: '#6a4020',
          glowOpacity: 0.58,
          glowCoolTime: 3.0,
          glowScale: 1.0,
        });
        break;
      }
    }
  }

  private spawnDirectHitFX(kind: ImpactKind, point: THREE.Vector3, incomingDir: THREE.Vector3, colorHex: string): void {
    const back = incomingDir.clone().negate();
    if (back.lengthSq() < 0.001) back.set(0, 1, 0);
    else back.normalize();

    switch (kind) {
      case 'laser':
      case 'rail':
        this.spawnDirectionalBurst(point, back, kind === 'rail' ? 12 : 3, '#ff9c3a', 8.0, 1.0, 10, 0.22);
        this.spawnPuff(point, back, 1, colorHex, 0.24, 0.85, 1.2, 0.28, 0.52, 1.4, true);
        break;
      case 'plasma':
        this.spawnOrientedRing(point, back, 0.68, colorHex, 0.22, 0.85);
        this.spawnDirectionalBurst(point, back, 6, colorHex, 7.2, 1.1, 10, 0.26);
        break;
      case 'cryo':
        this.spawnOrientedRing(point, back, 0.95, '#9af6ff', 0.3, 0.85);
        this.spawnDirectionalBurst(point, back, 9, '#c8fbff', 7.5, 1.2, 12, 0.34);
        this.spawnPuff(point, back, 2, '#c8f6ff', 0.38, 1.65, 1.8, 0.52, 0.4, 0.4);
        break;
      case 'flame':
        this.spawnPuff(point, back, 1, '#ff7d24', 0.34, 1.2, 1.5, 0.38, 0.56, 2.2, true);
        this.spawnDirectionalBurst(point, back, 3, '#ffd268', 5.5, 1.1, 5, 0.26);
        break;
      case 'saw':
        this.spawnDirectionalBurst(point, back, 8, '#fff0cc', 10.0, 1.0, 16, 0.22);
        break;
      case 'arc':
        this.spawnDirectionalBurst(point, back, 5, '#8ef2ff', 7.8, 1.2, 6, 0.18);
        break;
      case 'acid':
        this.spawnOrientedRing(point, back, 0.85, colorHex, 0.28, 0.82);
        this.spawnDirectionalBurst(point, back, 8, colorHex, 6.8, 1.1, 15, 0.32);
        break;
      case 'singularity':
        this.spawnOrientedRing(point, back, 1.35, '#d682ff', 0.36, 0.9);
        this.spawnDirectionalBurst(point, back, 10, '#c975ff', 8.5, 1.2, 4, 0.36);
        break;
      case 'shotgun':
        this.spawnDirectionalBurst(point, back, 4, '#ffb85c', 8.5, 1.0, 14, 0.18);
        break;
      default:
        this.spawnDirectionalBurst(point, back, 5, colorHex, 7.2, 0.9, 14, 0.2);
        break;
    }
  }

  private spawnDecal(x: number, z: number, hex: string, scale: number): void {
    this.spawnSurfaceMark(
      new THREE.Vector3(x, 0, z),
      this.yAxis,
      this.tex.splatDecal,
      hex,
      scale * 2.1,
      16,
      { opacity: 0.62 }
    );
  }

  private updateFX(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life += dt;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - b.life / b.maxLife);
      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      }
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      const l = this.lightnings[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.scene.remove(l.line);
        l.line.geometry.dispose();
        (l.line.material as THREE.Material).dispose();
        this.lightnings.splice(i, 1);
      }
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life += dt;
      const p = s.life / s.maxLife;
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(0.28, s.maxRadius, p));
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * s.baseOpacity;
      if (s.life >= s.maxLife) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const pf = this.puffs[i];
      pf.life += dt;
      const p = Math.min(1, pf.life / pf.maxLife);
      pf.vel.y += pf.rise * dt;
      pf.vel.multiplyScalar(Math.pow(0.28, dt));
      pf.sprite.position.addScaledVector(pf.vel, dt);
      pf.sprite.scale.setScalar(THREE.MathUtils.lerp(pf.startScale, pf.endScale, p));
      (pf.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, (1 - p) * pf.baseOpacity);
      if (pf.life >= pf.maxLife) {
        this.scene.remove(pf.sprite);
        (pf.sprite.material as THREE.Material).dispose();
        this.puffs.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.05, 1 - p.life / p.maxLife));
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life += dt;
      const fadeStart = d.maxLife - 3.5;
      const baseFade = d.life > fadeStart ? Math.max(0, (d.maxLife - d.life) / 3.5) : 1;
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = d.baseOpacity * baseFade;
      if (d.glowMesh) {
        const coolFrac = Math.min(1, d.life / Math.max(0.1, d.glowCoolTime));
        const gMat = d.glowMesh.material as THREE.MeshBasicMaterial;
        const flicker = d.flicker
          ? 0.72 + 0.28 * Math.sin(this.elapsed * 22 + d.phase) * Math.sin(this.elapsed * 9.3 + d.phase * 1.7)
          : 1;
        gMat.opacity = Math.max(0, d.glowBaseOpacity * Math.pow(1 - coolFrac, 1.35) * flicker * baseFade);
        if (d.hotColor && d.coolColor) {
          gMat.color.copy(d.hotColor).lerp(d.coolColor, Math.min(1, coolFrac * 1.15));
        }
      }
      if (d.life >= d.maxLife) {
        this.disposeDecal(d);
        this.decals.splice(i, 1);
      }
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      ft.worldPos.y += dt * 1.9;
      if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
    }
  }

  private clearOverlayCanvas(): void {
    const w = this.overlayCanvas.clientWidth || window.innerWidth;
    const h = this.overlayCanvas.clientHeight || window.innerHeight;
    this.overlayCtx.clearRect(0, 0, w, h);
  }

  private drawOverlay2D(): void {
    const w = this.overlayCanvas.clientWidth || window.innerWidth;
    const h = this.overlayCanvas.clientHeight || window.innerHeight;
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, w, h);
    if (this.mode !== 'play') return;

    const proj = this.tmpOverlayProj;
    for (const a of this.aliens) {
      if (a.dead) continue;
      if (a.hp >= a.maxHp && a.slowTimer <= 0 && a.stunTimer <= 0 && a.species !== 'matriarch') continue;
      const spec = ALIEN_SPECIES[a.species];
      proj.set(a.pos.x, a.flying ? 4.3 : spec.height + 0.55, a.pos.z).project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      const bw = a.species === 'matriarch' ? 92 : a.species === 'juggernaut' ? 58 : 38;
      const bh = a.species === 'matriarch' ? 7 : 4.5;
      ctx.fillStyle = 'rgba(5,8,14,0.78)';
      ctx.fillRect(sx - bw / 2 - 1, sy - bh / 2 - 1, bw + 2, bh + 2);
      ctx.fillStyle = a.stunTimer > 0 ? '#48d4ff' : a.slowTimer > 0 ? '#80f4ff' : spec.bioColor;
      ctx.fillRect(sx - bw / 2, sy - bh / 2, bw * Math.max(0, a.hp / a.maxHp), bh);
    }

    for (const tw of this.towers) {
      if (tw.hp >= tw.maxHp || tw.mountKind !== 'floor' || TOWER_MAP[tw.type].isFloorTrap) continue;
      proj.set(tw.pos.x, 2.55, tw.pos.z).project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      const pct = Math.max(0, tw.hp / tw.maxHp);
      ctx.fillStyle = 'rgba(5,8,14,0.84)';
      ctx.fillRect(sx - 24, sy - 3, 48, 6);
      ctx.fillStyle = pct < 0.35 ? '#ff3b5c' : '#ffb84d';
      ctx.fillRect(sx - 23, sy - 2, 46 * pct, 4);
    }

    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      proj.copy(ft.worldPos).project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      ctx.globalAlpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.font = ft.crit ? '800 16px "JetBrains Mono", monospace' : '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    }
    ctx.globalAlpha = 1;
  }

  private getCurrentPlayerZone(): string {
    const [col, row] = worldToGrid(this.playerPos.x, this.playerPos.z);
    if (!this.pathfinder.inBounds(col, row)) return 'CITADEL SECTOR 09';
    return getZoneDisplayName(CITADEL_MAP[row][col]);
  }

  private buildHudSnapshot(): HudSnapshot {
    const sel = this.getSelectedTower();
    let selectedTowerInfo: HudSnapshot['selectedTowerInfo'] = null;
    if (sel) {
      const spec = TOWER_MAP[sel.type];
      const nextTier = sel.tier < 3 ? ((sel.tier + 1) as 2 | 3) : null;
      const rawUpgrade = sel.tier < 3 ? spec.upgradeCosts[sel.tier - 1] : null;
      selectedTowerInfo = {
        id: sel.id,
        type: sel.type,
        mount: spec.mount,
        name: spec.tierNames[sel.tier - 1],
        tier: sel.tier,
        nextTierName: nextTier ? spec.tierNames[nextTier - 1] : null,
        upgradeCost: rawUpgrade !== null ? Math.round(rawUpgrade * (1 - this.mods.buildDiscount)) : null,
        sellValue: this.getTowerSellValue(sel),
        kills: sel.kills,
        damageDealt: Math.round(sel.damageDealt),
        lockedByTree: nextTier !== null && nextTier > this.mods.maxTowerTier,
      };
    }

    const boss = this.aliens.find((a) => !a.dead && a.species === 'matriarch');
    const storyActInfo = getStoryActForWave(this.wave, this.cryoWingUnlocked);
    const nearbyProp =
      this.mode === 'play'
        ? this.shipProps.getNearestProp(this.playerPos.x, this.playerPos.z, 5.2, this.unlockedWings)
        : null;
    return {
      mode: this.mode,
      wave: this.wave,
      maxWaves: SHOWCASE_WAVES.length,
      waveActive: this.waveActive,
      enemiesAlive: this.aliens.filter((a) => !a.dead).length,
      enemiesRemainingToSpawn: this.spawnQueue.length,
      coreHp: Math.round(this.coreHp),
      coreMaxHp: this.coreMaxHp,
      coreShield: Math.round(this.coreShield),
      coreMaxShield: this.mods.coreMaxShield,
      scrap: Math.floor(this.scrap),
      kills: this.kills,
      score: Math.round(this.score),
      combo: this.combo,
      playerHp: Math.round(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      playerZone: this.getCurrentPlayerZone(),
      dashReady: 1 - Math.min(1, this.dashCooldown / Math.max(0.1, 2.6 * this.mods.playerDashCooldownMult)),
      activeWeapon: this.activeWeapon,
      selectedBuild: this.selectedBuild,
      selectedTowerInfo,
      tacticalCam: this.tacticalCam,
      pointerLocked: this.pointerLocked,
      muted: this.sound.muted,
      bossInfo: boss
        ? { name: 'BROOD MATRIARCH', hp: Math.max(0, Math.round(boss.hp)), maxHp: boss.maxHp }
        : null,
      bannerText: this.bannerText,
      bannerColor: this.bannerColor,
      buildWarning: this.buildWarning,
      buildValid: this.buildValid,
      buildRotationDeg: this.getCurrentBuildRotationDeg(),
      hitMarker: this.hitMarker,
      hitMarkerCrit: this.hitMarkerCrit,
      damageFlash: this.damageFlash,
      labSpecies: this.lab.activeSpecies,
      labAnim: this.lab.animState,
      labLighting: this.lab.lightingMode,
      totalUpgradePointsSpent: this.upgrades.getTotalSpent(),
      totalUpgradeRanks: this.upgrades.getTotalRanks(),
      maxUpgradeRanks: this.upgrades.getMaxRanks(),
      allUpgradesUnlocked: this.upgrades.isAllMaxed(),
      gameOver: this.gameOver,
      victory: this.victory,
      fps: this.fps,
      storyAct: storyActInfo.act,
      storyTitle: storyActInfo.title,
      unlockedWings: Array.from(this.unlockedWings),
      cryoWingUnlocked: this.cryoWingUnlocked,
      activeRadio: this.radio.getCurrent(),
      nearbyProp,
      patchMood: this.patchMood,
      shutterClosed: this.shutterActiveTimer > 0,
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.buildHudSnapshot());
  }
}
