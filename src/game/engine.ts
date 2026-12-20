import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  AlienAnimState,
  AlienSpeciesId,
  ComputedModifiers,
  GameMode,
  HardpointDef,
  HudSnapshot,
  TowerType,
  WeaponId,
} from '../types';
import {
  ALIEN_SPECIES,
  ARENA_DEPTH,
  ARENA_WIDTH,
  CITADEL_MAP,
  CORE_TILES,
  HARDPOINTS,
  SHOWCASE_LAYOUT,
  SHOWCASE_WAVES,
  SPAWN_TILES,
  TILE_SIZE,
  TOWER_MAP,
  WEAPON_MAP,
  WEAPONS,
  getZoneDisplayName,
  gridToWorld,
  worldToGrid,
} from './data';
import { UpgradeState } from './upgrades';
import { createTextureLibrary, type TextureLibrary } from '../graphics/textures';
import { createDungeonEnvironment } from '../graphics/env';
import { SoundEngine } from '../audio/sound';
import { DungeonPathfinder, type RoutePreference } from '../world/pathfinding';
import { buildDungeon, type DungeonVisuals } from '../world/dungeon';
import { SpecimenLab } from '../world/specimenLab';
import { createAlienRig, updateAlienRigAnimation, type AlienVisualRig } from '../entities/aliens';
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
  hardpoint?: HardpointDef;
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

interface ShockwaveFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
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
  life: number;
  maxLife: number;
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
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dungeonFog = new THREE.FogExp2(0x050a12, 0.0085);
  private tex: TextureLibrary;
  private sound = new SoundEngine();
  private pathfinder = new DungeonPathfinder();
  private dungeon: DungeonVisuals;
  private lab: SpecimenLab;
  private playerRig: PlayerVisualRig;
  public upgrades = new UpgradeState();
  public mods: ComputedModifiers;

  private mode: GameMode = 'title';
  private onHudUpdate: (snap: HudSnapshot) => void;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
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
  private particles: ParticleFX[] = [];
  private decals: DecalFX[] = [];
  private floatingTexts: FloatingText[] = [];

  private geoParticle = new THREE.SphereGeometry(0.11, 5, 5);
  private geoRing = new THREE.RingGeometry(0.75, 1.0, 28);
  private geoDecal = new THREE.PlaneGeometry(2.2, 2.2);
  private geoSaw = new THREE.CylinderGeometry(0.55, 0.55, 0.09, 14);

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
  private hoverTile: [number, number] | null = null;
  private hoveredHardpoint: HardpointDef | null = null;
  private buildWarning: string | null = null;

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
    const hemi = new THREE.HemisphereLight(0x70a8cc, 0x1a1420, 0.88);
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

    this.lab = new SpecimenLab(this.tex);
    this.lab.group.visible = false;
    this.scene.add(this.lab.group);

    this.playerRig = createPlayerRig();
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.setWeapon(this.activeWeapon);
    this.scene.add(this.playerRig.root);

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

    this.setupComposer();
    this.handleResize();
    this.resetShowcaseLayout();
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
      toggleTacticalCam: () => this.toggleTacticalCam(),
      unlockAllUpgrades: () => this.unlockAllUpgrades(),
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
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, size.x), Math.max(1, size.y)),
        0.22,
        0.38,
        1.14
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
    } catch {
      this.composer = null;
    }
  }

  private resetShowcaseLayout(): void {
    for (const tw of this.towers) this.scene.remove(tw.rig.root);
    this.towers = [];
    this.pathfinder.reset();

    for (const item of SHOWCASE_LAYOUT) {
      const hp = item.hardpointId ? HARDPOINTS.find((h) => h.id === item.hardpointId) : undefined;
      this.placeTowerInternal(item.col, item.row, item.type, item.tier, hp);
    }
    this.syncPathfinder();
    this.updateHardpointVisuals();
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
    hardpoint?: HardpointDef
  ): TowerEntity {
    const rig = createTowerRig(type, tier, this.tex);
    const pos = new THREE.Vector3();

    if (hardpoint) {
      pos.set(hardpoint.worldPos[0], hardpoint.worldPos[1], hardpoint.worldPos[2]);
      rig.root.position.copy(pos);
      if (hardpoint.kind === 'wall') {
        rig.root.lookAt(
          pos.x + hardpoint.normal[0],
          pos.y + hardpoint.normal[1],
          pos.z + hardpoint.normal[2]
        );
      }
    } else {
      const [wx, wz] = gridToWorld(col, row);
      pos.set(wx, 0, wz);
      rig.root.position.copy(pos);
    }

    this.scene.add(rig.root);

    const maxHp = this.getTowerMaxHp(type, tier);
    const entity: TowerEntity = {
      id: this.nextEntityId++,
      type,
      tier,
      col,
      row,
      hardpoint,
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
    this.pathfinder.syncTowers(
      this.towers
        .filter((t) => TOWER_MAP[t.type].blocksGround && !t.hardpoint)
        .map((t) => ({
          col: t.col,
          row: t.row,
          isBarricade: t.type === 'barricade',
          hpRatio: t.hp / Math.max(1, t.maxHp),
        }))
    );
  }

  private getOccupiedHardpointIds(): Set<string> {
    const s = new Set<string>();
    for (const t of this.towers) {
      if (t.hardpoint) s.add(t.hardpoint.id);
    }
    return s;
  }

  private updateHardpointVisuals(): void {
    const mountMode = this.selectedBuild ? TOWER_MAP[this.selectedBuild].mount : 'floor';
    const mode = mountMode === 'wall' ? 'wall' : mountMode === 'ceiling' ? 'ceiling' : 'none';
    this.dungeon.setHardpointHighlight(mode, this.getOccupiedHardpointIds(), this.hoveredHardpoint?.id ?? null);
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
    const spawnPair = SPAWN_TILES[Math.floor(Math.random() * SPAWN_TILES.length)];
    const [sx, sz] = gridToWorld(spawnPair[0], spawnPair[1]);
    const x = customX ?? sx - 0.6 + (Math.random() - 0.5) * 1.1;
    const z = customZ ?? sz + (Math.random() - 0.5) * 1.6;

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
    for (const a of this.aliens) this.scene.remove(a.rig.root);
    this.aliens = [];
  }

  public setMode(newMode: GameMode): void {
    this.sound.unlock();
    this.mode = newMode;
    if (newMode !== 'play' && document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
    this.scene.fog = newMode === 'lab' ? null : this.dungeonFog;
    this.lab.group.visible = newMode === 'lab';
    this.dungeon.group.visible = newMode !== 'lab';
    this.playerRig.root.visible = newMode !== 'lab';
    if (newMode === 'play') {
      this.leftMouseDown = false;
      this.rightMouseDown = false;
      this.hasLastPointer = false;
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
    this.gameOver = false;
    this.victory = false;
    this.selectedBuild = null;
    this.selectedTowerId = null;
    this.updateHardpointVisuals();
    this.setMode('play');
    this.startWave(1);
  }

  public startWave(waveNum?: number): void {
    this.sound.unlock();
    if (waveNum !== undefined) this.wave = Math.max(1, Math.min(SHOWCASE_WAVES.length, waveNum));
    const def = SHOWCASE_WAVES[this.wave - 1] ?? SHOWCASE_WAVES[SHOWCASE_WAVES.length - 1];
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
    this.emitHud();
  }

  public selectWeapon(id: WeaponId): void {
    this.activeWeapon = id;
    this.playerRig.setWeapon(id);
    if (this.selectedBuild) {
      this.selectedBuild = null;
      this.hoveredHardpoint = null;
      this.hoverTile = null;
      this.buildWarning = null;
      this.updateHardpointVisuals();
    }
    this.emitHud();
  }

  public selectBuild(type: TowerType | null): void {
    this.selectedBuild = this.selectedBuild === type ? null : type;
    if (this.selectedBuild) {
      this.selectedTowerId = null;
    }
    this.hoveredHardpoint = null;
    this.hoverTile = null;
    this.buildWarning = null;
    this.updateHardpointVisuals();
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
    if (tw.hardpoint && tw.hardpoint.kind === 'wall') {
      newRig.root.lookAt(
        tw.pos.x + tw.hardpoint.normal[0],
        tw.pos.y + tw.hardpoint.normal[1],
        tw.pos.z + tw.hardpoint.normal[2]
      );
    }
    this.scene.add(newRig.root);
    tw.rig = newRig;
    this.syncPathfinder();
    this.spawnShockwave(tw.pos.x, tw.hardpoint ? Math.max(0.25, tw.pos.y - 1) : 0.25, tw.pos.z, 3.2, spec.accentColor, 0.4);
    this.sound.playUpgrade();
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
    if (TOWER_MAP[tw.type].blocksGround && !tw.hardpoint) {
      this.syncPathfinder();
    }
    this.selectedTowerId = null;
    this.updateHardpointVisuals();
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
    if (this.composer) this.composer.setSize(w, h);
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

    if (e.code === 'KeyT') this.toggleTacticalCam();
    if (e.code === 'KeyL') this.requestPointerLock();
    if (e.code === 'KeyE') {
      if (!this.selectedTowerId) this.selectNearestTower();
      this.upgradeSelectedTower();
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
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0028, -0.65, 0.72);
      } else if (!this.hasLastPointer) {
        this.hasLastPointer = true;
      } else {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        const shouldSteer = !this.tacticalCam || this.rightMouseDown;
        if (shouldSteer && Math.abs(dx) < 180 && Math.abs(dy) < 180) {
          this.camYaw -= dx * 0.0052;
          this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, -0.65, 0.72);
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
    const hit = this.getFloorHitPoint();
    if (!hit) return;
    const [col, row] = worldToGrid(hit.x, hit.z);
    const tw = this.towers.find((t) => !t.hardpoint && t.col === col && t.row === row);
    this.selectedTowerId = tw ? tw.id : null;
    this.emitHud();
  }

  private getFloorHitPoint(): THREE.Vector3 | null {
    const ndc = !this.tacticalCam ? new THREE.Vector2(0, 0) : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.floorPlane, out);
  }

  private validateBuildTile(
    col: number,
    row: number,
    type: TowerType
  ): { ok: boolean; reason: string | null; sealsPaths?: boolean } {
    if (!this.pathfinder.inBounds(col, row)) return { ok: false, reason: 'OUT OF BOUNDS' };
    if (this.pathfinder.isVoid(col, row)) return { ok: false, reason: 'CHASM ABYSS' };
    if (this.pathfinder.pillarMask[row][col]) return { ok: false, reason: 'STRUCTURAL PILLAR' };
    if (this.pathfinder.isReserved(col, row)) return { ok: false, reason: 'BREACH / CORE ZONE' };
    const existing = this.towers.find((t) => !t.hardpoint && t.col === col && t.row === row);
    if (existing) return { ok: false, reason: 'TILE OCCUPIED' };

    const spec = TOWER_MAP[type];
    const cost = Math.round(spec.cost * (1 - this.mods.buildDiscount));
    if (this.scrap < cost) return { ok: false, reason: `NEED ${cost} SCRAP` };

    const sealsPaths = spec.blocksGround && this.pathfinder.wouldSealAllPaths(col, row);
    return { ok: true, reason: sealsPaths ? 'PATHS SEALED — ALIENS WILL BREACH' : null, sealsPaths };
  }

  private tryPlaceSelectedTower(): void {
    if (!this.selectedBuild) return;
    const spec = TOWER_MAP[this.selectedBuild];
    const cost = Math.round(spec.cost * (1 - this.mods.buildDiscount));

    if (spec.mount === 'wall' || spec.mount === 'ceiling') {
      if (!this.hoveredHardpoint) {
        this.buildWarning = `AIM CROSSHAIR AT ${spec.mount.toUpperCase()} MOUNT`;
        this.sound.playError();
        this.emitHud();
        return;
      }
      if (this.scrap < cost) {
        this.buildWarning = `NEED ${cost} SCRAP`;
        this.sound.playError();
        this.emitHud();
        return;
      }
      this.scrap -= cost;
      const hp = this.hoveredHardpoint;
      const tw = this.placeTowerInternal(hp.col, hp.row, this.selectedBuild, 1, hp);
      this.spawnShockwave(tw.pos.x, Math.max(0.25, tw.pos.y - 1.2), tw.pos.z, 2.8, spec.accentColor, 0.35);
      this.sound.playBuild();
      this.selectedTowerId = tw.id;
      this.hoveredHardpoint = null;
      this.updateHardpointVisuals();
      this.emitHud();
      return;
    }

    if (!this.hoverTile) return;
    const [col, row] = this.hoverTile;
    const v = this.validateBuildTile(col, row, this.selectedBuild);
    if (!v.ok) {
      this.buildWarning = v.reason;
      this.sound.playError();
      this.emitHud();
      return;
    }
    this.scrap -= cost;
    const tw = this.placeTowerInternal(col, row, this.selectedBuild, 1);
    if (spec.blocksGround) this.syncPathfinder();
    this.spawnShockwave(tw.pos.x, 0.2, tw.pos.z, 2.4, spec.accentColor, 0.35);
    this.sound.playBuild();
    if (v.sealsPaths) {
      this.showBanner('ALL PATHS SEALED — ALIENS BREACHING BARRICADES', '#ffb84d');
    }
    this.selectedTowerId = tw.id;
    this.emitHud();
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.mode === 'lab') {
      this.lab.update(this.elapsed, dt, this.camera, !this.labDrag);
      this.clearOverlayCanvas();
      this.renderFrame();
      this.tickHudEmit(dt);
      return;
    }

    const simScale = this.mode === 'upgrades' ? 0.08 : 1.0;
    const sdt = dt * simScale;

    this.updateDungeon(sdt);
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

    this.renderFrame();
    this.drawOverlay2D();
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
    this.dungeon.buildGhost.visible = false;
  }

  private updateGameplayCamera(dt: number): void {
    this.recoilShake = Math.max(0, this.recoilShake - dt * 5.5);
    const sx = (Math.random() - 0.5) * this.recoilShake * 0.28;
    const sy = (Math.random() - 0.5) * this.recoilShake * 0.22;

    this.dungeon.raftersGroup.visible = !(this.mode === 'play' && this.tacticalCam) && this.camera.position.y < 9.6;
    if (this.tacticalCam) {
      const targetPos = new THREE.Vector3(0, 84, 42);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 6));
      this.camera.lookAt(0, 0, 1.0);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, dt * 6);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Over-the-right-shoulder 3rd-person camera kept cleanly beneath vaulted ceiling gantries
    const dist = 7.6;
    const pivotHeight = 2.15;
    const baseLift = 0.95;
    const shoulder = 1.2;
    const ceilingClearY = 9.25;

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);

    const backX = sinY * cosP * dist;
    const backZ = cosY * cosP * dist;
    const backY = sinP * dist + baseLift;

    const rightX = cosY * shoulder;
    const rightZ = -sinY * shoulder;

    const desiredX = this.playerPos.x + backX + rightX;
    const desiredZ = this.playerPos.z + backZ + rightZ;
    const desiredY = THREE.MathUtils.clamp(this.playerPos.y + pivotHeight + backY, 1.15, ceilingClearY);

    this.camera.position.lerp(this.tmpV1.set(desiredX + sx, desiredY + sy, desiredZ), Math.min(1, dt * 16));

    const lookDist = 30;
    const lx = desiredX - sinY * cosP * lookDist;
    const lz = desiredZ - cosY * cosP * lookDist;
    const ly = desiredY - sinP * lookDist;
    this.camera.lookAt(lx, ly, lz);

    const targetFov = this.dashTimer > 0 ? 70 : 60;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 9));
    this.camera.updateProjectionMatrix();
  }

  private updatePlayer(dt: number): void {
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    const move = new THREE.Vector3();
    if (this.tacticalCam) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.z -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.z += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.x += 1;
    } else {
      const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(fwd);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(fwd);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);
    }

    const moving = move.lengthSq() > 0.001 ? 1 : 0;
    const speed = 12.2 * this.mods.playerMoveSpeedMult;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const nx = this.playerPos.x + this.dashDir.x * 30 * dt;
      const nz = this.playerPos.z + this.dashDir.z * 30 * dt;
      if (!this.collidesWithSolid(nx, this.playerPos.z)) this.playerPos.x = nx;
      if (!this.collidesWithSolid(this.playerPos.x, nz)) this.playerPos.z = nz;
    } else if (moving) {
      move.normalize();
      const nx = this.playerPos.x + move.x * speed * dt;
      const nz = this.playerPos.z + move.z * speed * dt;
      if (!this.collidesWithSolid(nx, this.playerPos.z)) this.playerPos.x = nx;
      if (!this.collidesWithSolid(this.playerPos.x, nz)) this.playerPos.z = nz;
    }

    if (this.playerPos.y > 0 || this.playerVelY > 0) {
      this.playerVelY -= 24 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVelY = 0;
      }
    }

    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -ARENA_WIDTH / 2 + 1.2, ARENA_WIDTH / 2 - 1.2);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -ARENA_DEPTH / 2 + 1.2, ARENA_DEPTH / 2 - 1.2);
    this.playerRig.root.position.copy(this.playerPos);

    // Character ALWAYS turns strictly with the mouse / camera forward direction!
    if (!this.tacticalCam) {
      this.playerYaw = this.camYaw + Math.PI;
    } else if (moving) {
      this.playerYaw = Math.atan2(move.x, move.z);
    }
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.rightArm.rotation.x = THREE.MathUtils.clamp(this.camPitch * 0.55, -0.55, 0.55);

    const aimPoint = this.computeAimPoint();
    const muzzle = this.playerRig.muzzleWorldPos();
    this.laserSightLine.visible = !this.selectedBuild;
    if (this.laserSightLine.visible) {
      const attr = this.laserSightLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.setXYZ(0, muzzle.x, muzzle.y, muzzle.z);
      const dir = this.tmpV2.copy(aimPoint).sub(muzzle).normalize();
      const end = this.tmpV3.copy(muzzle).addScaledVector(dir, Math.min(28, muzzle.distanceTo(aimPoint)));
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

    this.playerRig.updateAnim(this.elapsed, dt, moving, this.dashTimer > 0);
  }

  private collidesWithSolid(x: number, z: number): boolean {
    const [col, row] = worldToGrid(x, z);
    if (!this.pathfinder.inBounds(col, row)) return true;
    // Never fall into abyss void or clip structural pillars!
    if (this.pathfinder.isVoid(col, row) || this.pathfinder.pillarMask[row][col]) return true;
    if (this.playerPos.y > 1.7) return false; // Jumping over barricades is allowed
    const [tx, tz] = gridToWorld(col, row);
    if (this.pathfinder.isBlocked(col, row) && Math.abs(x - tx) < TILE_SIZE * 0.46 && Math.abs(z - tz) < TILE_SIZE * 0.46) {
      return true;
    }
    return false;
  }

  private computeAimPoint(): THREE.Vector3 {
    const ndc = !this.tacticalCam ? new THREE.Vector2(0, 0) : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);

    let bestT = Infinity;
    const ro = this.raycaster.ray.origin;
    const rd = this.raycaster.ray.direction;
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
    if (bestT < 110) return ro.clone().addScaledVector(rd, bestT);

    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, hit)) {
      hit.y = 1.25;
      return hit;
    }
    return ro.clone().addScaledVector(rd, 36);
  }

  private fireContinuousLaser(dt: number, muzzle: THREE.Vector3, aimPoint: THREE.Vector3): void {
    const spec = WEAPON_MAP.laser;
    const dir = aimPoint.clone().sub(muzzle).normalize();
    const maxLen = spec.range;
    const end = muzzle.clone().addScaledVector(dir, maxLen);

    const mid = muzzle.clone().add(end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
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
        if (Math.random() < 0.35) this.spawnBurst(closest.x, closest.y, closest.z, 1, '#ff5c8a', 5);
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
          ? new THREE.SphereGeometry(0.46, 12, 12)
          : spec.id === 'cryo'
          ? new THREE.SphereGeometry(0.28, 10, 10)
          : spec.id === 'plasma'
          ? new THREE.SphereGeometry(0.16, 8, 8)
          : new THREE.BoxGeometry(0.09, 0.09, 0.72);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
      mesh.position.copy(muzzle);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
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
      this.dungeon.buildGhost.visible = false;
      this.hoveredHardpoint = null;
      this.hoverTile = null;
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
      const ro = this.raycaster.ray.origin;
      const rd = this.raycaster.ray.direction;
      const occupied = this.getOccupiedHardpointIds();
      let best: HardpointDef | null = null;
      let bestScore = Infinity;
      for (const hp of HARDPOINTS) {
        if (hp.kind !== spec.mount || occupied.has(hp.id)) continue;
        const p = this.tmpV1.set(hp.worldPos[0], hp.worldPos[1], hp.worldPos[2]);
        const proj = p.clone().sub(ro).dot(rd);
        if (proj < 1.5) continue;
        const closest = this.tmpV2.copy(ro).addScaledVector(rd, proj);
        const dist = closest.distanceTo(p);
        const maxPerp = Math.min(4.6, 1.8 + proj * 0.14);
        if (dist > maxPerp) continue;
        const score = dist + proj * 0.04;
        if (score < bestScore) {
          bestScore = score;
          best = hp;
        }
      }
      this.hoveredHardpoint = best;
      this.hoverTile = null;
      this.buildWarning = best ? null : `AIM CROSSHAIR AT ${spec.mount.toUpperCase()} MOUNT`;

      if (best && spec.mount === 'ceiling') {
        const range = spec.range * this.mods.towerRangeMult;
        this.dungeon.buildGhost.visible = true;
        this.dungeon.buildGhostTile.visible = false;
        this.dungeon.buildGhostWire.visible = false;
        this.dungeon.buildGhost.position.set(best.worldPos[0], 0, best.worldPos[2]);
        this.dungeon.buildRangeRing.scale.set(range, range, 1);
        (this.dungeon.buildRangeRing.material as THREE.MeshBasicMaterial).color.setHex(0x4effb8);
      } else {
        this.dungeon.buildGhost.visible = false;
      }

      if (best) {
        updateBuildLaser(this.tmpV3.set(best.worldPos[0], best.worldPos[1], best.worldPos[2]), 0x4effb8);
      } else {
        updateBuildLaser(this.tmpV3.copy(ro).addScaledVector(rd, 22), spec.mount === 'wall' ? 0xffa638 : 0x48e0ff);
      }
      this.updateHardpointVisuals();
      return;
    }

    const hit = this.getFloorHitPoint();
    if (!hit) {
      this.hoverTile = null;
      this.buildWarning = 'AIM AT FLOOR TILE';
      this.dungeon.buildGhost.visible = false;
      this.laserSightLine.visible = false;
      return;
    }
    const [col, row] = worldToGrid(hit.x, hit.z);
    if (!this.pathfinder.inBounds(col, row)) {
      this.hoverTile = null;
      this.buildWarning = 'AIM AT FLOOR TILE';
      this.dungeon.buildGhost.visible = false;
      this.laserSightLine.visible = false;
      return;
    }
    this.hoverTile = [col, row];
    const [wx, wz] = gridToWorld(col, row);
    const v = this.validateBuildTile(col, row, this.selectedBuild);
    const ghostColor = !v.ok ? 0xff3b5c : v.sealsPaths ? 0xffb84d : 0x4effb8;
    this.buildWarning = v.reason;
    this.dungeon.buildGhost.visible = true;
    this.dungeon.buildGhostTile.visible = true;
    this.dungeon.buildGhostWire.visible = true;
    this.dungeon.buildGhost.position.set(wx, 0, wz);
    this.dungeon.buildGhostMat.color.setHex(ghostColor);

    const range = spec.range * this.mods.towerRangeMult;
    this.dungeon.buildRangeRing.scale.set(range, range, 1);
    (this.dungeon.buildRangeRing.material as THREE.MeshBasicMaterial).color.setHex(
      !v.ok ? 0xff3b5c : v.sealsPaths ? 0xffb84d : 0x48e0ff
    );
    updateBuildLaser(this.tmpV3.set(wx, 0.25, wz), ghostColor);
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
        this.wave++;
      } else {
        this.victory = true;
        this.showBanner('SHOWCASE VICTORY — CITADEL SECURED!', '#ffd166');
      }
      this.emitHud();
    }
  }

  private updateTowers(dt: number): void {
    for (const tw of this.towers) {
      const spec = TOWER_MAP[tw.type];
      const tierMult = tw.tier === 1 ? 1 : tw.tier === 2 ? 1.55 : 2.35;
      const range = spec.range * this.mods.towerRangeMult * (tw.tier === 3 ? 1.15 : 1);
      const fireRate =
        spec.fireRate *
        this.mods.towerFireRateMult *
        (tw.type === 'spikes' || tw.type === 'ceil_crusher' ? 1 / this.mods.spikeCooldownMult : 1);
      const damage = spec.damage * tierMult * this.mods.towerDamageMult;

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
        const targets = this.aliens.filter(
          (a) => !a.dead && !a.flying && Math.abs(a.pos.x - tw.pos.x) < TILE_SIZE * 0.56 && Math.abs(a.pos.z - tw.pos.z) < TILE_SIZE * 0.56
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
          this.spawnBurst(tw.pos.x, 0.9, tw.pos.z, 16, '#ffd27a', 9);
          for (const t of targets) {
            t.stunTimer = Math.max(t.stunTimer, 0.75);
            this.damageAlien(t, damage, true, false, 'tower', tw);
          }
        }
        continue;
      }

      if (tw.type === 'wall_blades' && tw.hardpoint) {
        const dir = new THREE.Vector3(...tw.hardpoint.normal).normalize();
        const hasTarget = this.aliens.some((a) => {
          if (a.dead) return false;
          const rel = this.tmpV1.set(a.pos.x - tw.pos.x, 0, a.pos.z - tw.pos.z);
          const along = rel.dot(dir);
          if (along < 0 || along > range) return false;
          const perp = rel.addScaledVector(dir, -along).length();
          return perp < 3.0;
        });
        if (hasTarget) {
          tw.cooldown = 1 / fireRate;
          this.sound.playSpikes();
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

      if (tw.type === 'wall_flame' && tw.hardpoint) {
        const dir = new THREE.Vector3(...tw.hardpoint.normal).normalize();
        const victims = this.aliens.filter((a) => {
          if (a.dead) return false;
          const rel = this.tmpV1.set(a.pos.x - tw.pos.x, 0, a.pos.z - tw.pos.z);
          const along = rel.dot(dir);
          if (along < 0 || along > range) return false;
          const perp = rel.addScaledVector(dir, -along).length();
          return perp < 1.8 + along * 0.34;
        });
        if (victims.length > 0) {
          tw.cooldown = 1 / fireRate;
          this.sound.playWeapon('cryo');
          for (let f = 0; f < 4; f++) {
            const sp = new THREE.Mesh(new THREE.SphereGeometry(0.45 + f * 0.14, 8, 8), new THREE.MeshBasicMaterial({ color: f % 2 === 0 ? 0xff7824 : 0xffd058, transparent: true, opacity: 0.72 }));
            const start = tw.pos.clone().addScaledVector(dir, 0.8);
            sp.position.copy(start);
            this.scene.add(sp);
            const fDir = dir.clone();
            fDir.x += (Math.random() - 0.5) * 0.36;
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
        this.spawnBeamLine(muzzlePos, aimVec, tw.tier === 3 ? '#d462ff' : '#ff3674', 0.16 + tw.tier * 0.04, 0.22);
        this.spawnBurst(aimVec.x, aimVec.y, aimVec.z, 5, '#ff5c8a', 6);
        this.damageAlien(target, damage, true, false, 'tower', tw);
      } else if (tw.type === 'sentry') {
        tw.rig.spinSpeed = 18;
        this.spawnBeamLine(muzzlePos, aimVec, tw.tier === 3 ? '#4effc6' : '#ffcf6b', 0.08, 0.08);
        this.spawnBurst(aimVec.x, aimVec.y, aimVec.z, 3, '#ffd27a', 5);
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
        this.spawnBeamLine(muzzlePos, aimVec, tw.tier === 3 ? '#d06bff' : '#ff4d7e', 0.22 + tw.tier * 0.06, 0.24);
        this.spawnShockwave(aimVec.x, aimVec.y, aimVec.z, 2.8 + tw.tier * 0.5, '#ff4d7e', 0.34);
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
      let dx = 0;
      let dz = 0;
      let breachingBlock: TowerEntity | null = null;

      if (a.flying) {
        const d = Math.hypot(coreX - a.pos.x, coreZ - a.pos.z) || 1;
        dx = (coreX - a.pos.x) / d;
        dz = (coreZ - a.pos.z) / d;
      } else {
        const st = this.pathfinder.getSteering(a.pos.x, a.pos.z, a.routePref, a.lateralBias);
        dx = st.dx;
        dz = st.dz;
        if (st.targetBlock) {
          const [bc, br] = st.targetBlock;
          breachingBlock =
            this.towers.find((t) => !t.hardpoint && t.col === bc && t.row === br && TOWER_MAP[t.type].blocksGround) ??
            null;
        }
      }

      a.meleeCooldown = Math.max(0, a.meleeCooldown - dt);
      let attackingBarrier = false;
      if (breachingBlock && !a.flying) {
        const distToBlock = Math.hypot(breachingBlock.pos.x - a.pos.x, breachingBlock.pos.z - a.pos.z);
        if (distToBlock < TILE_SIZE * 0.62 + a.radius * 0.65) {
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
          const [nc, nr] = worldToGrid(nx, nz);
          if (!this.pathfinder.isVoid(nc, nr)) {
            a.pos.x = nx;
            a.pos.z = nz;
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
      new THREE.SphereGeometry(a.species === 'matriarch' ? 0.36 : 0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color })
    );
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

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.isSawBlade) p.mesh.rotation.y += dt * 22;
      if (p.isFlame) {
        p.mesh.scale.setScalar(1 + p.life * 2.2);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.72 * (1 - p.life / p.maxLife));
      }

      let remove = p.life >= p.maxLife;
      if (p.isEnemyAcid) {
        if (p.pos.distanceTo(this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0))) < 1.05) {
          this.playerHp = Math.max(20, this.playerHp - p.damage);
          this.damageFlash = 0.48;
          this.spawnBurst(p.pos.x, p.pos.y, p.pos.z, 8, '#' + p.color.getHexString(), 6);
          remove = true;
        }
      } else {
        for (const a of this.aliens) {
          if (a.dead || p.hitIds.has(a.id)) continue;
          const ay = a.flying ? 2.4 : ALIEN_SPECIES[a.species].height * 0.52;
          const hitRad = p.isFlame ? 1.35 : p.isSawBlade ? 0.95 : p.weaponId === 'singularity' ? 0.9 : 0.5;
          const dist = Math.hypot(p.pos.x - a.pos.x, p.pos.y - ay, p.pos.z - a.pos.z);
          if (dist < a.radius + hitRad) {
            p.hitIds.add(a.id);

            if (p.isFlame) {
              a.burnTimer = Math.max(a.burnTimer, 2.8);
              this.damageAlien(a, p.damage, false, false, 'tower', p.sourceTower);
              continue;
            }
            if (p.isSawBlade) {
              this.damageAlien(a, p.damage, true, false, 'tower', p.sourceTower);
              this.spawnBurst(p.pos.x, p.pos.y, p.pos.z, 6, '#dcefff', 7);
              p.pierceLeft--;
              if (p.pierceLeft <= 0) {
                remove = true;
                break;
              }
              continue;
            }
            if (p.weaponId === 'singularity' && p.aoeRadius) {
              this.spawnVortex(p.pos, p.aoeRadius, p.pullStrength ?? 12, p.damage);
              remove = true;
              break;
            }
            if (p.aoeRadius) {
              this.spawnShockwave(p.pos.x, Math.max(0.25, p.pos.y * 0.4), p.pos.z, p.aoeRadius, '#' + p.color.getHexString(), 0.45);
              this.spawnBurst(p.pos.x, p.pos.y, p.pos.z, 12, '#' + p.color.getHexString(), 8);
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
            this.spawnBurst(p.pos.x, p.pos.y, p.pos.z, 5, '#' + p.color.getHexString(), 6);

            p.pierceLeft--;
            if (p.pierceLeft <= 0) {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        if (p.weaponId === 'singularity' && p.life >= p.maxLife && p.aoeRadius) {
          this.spawnVortex(p.pos, p.aoeRadius, p.pullStrength ?? 12, p.damage);
        }
        this.scene.remove(p.mesh);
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
    this.shockwaves.push({ mesh, life: 0, maxLife, maxRadius });
  }

  private spawnBurst(x: number, y: number, z: number, count: number, hex: string, speed: number): void {
    if (this.particles.length > 280) return;
    const mat = new THREE.MeshBasicMaterial({ color: hex });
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

  private spawnDecal(x: number, z: number, hex: string, scale: number): void {
    if (this.decals.length > 32) {
      const oldest = this.decals.shift()!;
      this.scene.remove(oldest.mesh);
    }
    const m = new THREE.Mesh(
      this.geoDecal,
      new THREE.MeshBasicMaterial({ color: hex, map: this.tex.splatDecal, transparent: true, opacity: 0.55, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.set(x, 0.032, z);
    m.scale.setScalar(scale);
    this.scene.add(m);
    this.decals.push({ mesh: m, life: 0, maxLife: 14 });
  }

  private updateFX(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life += dt;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - b.life / b.maxLife);
      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        this.beams.splice(i, 1);
      }
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      const l = this.lightnings[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.scene.remove(l.line);
        l.line.geometry.dispose();
        this.lightnings.splice(i, 1);
      }
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life += dt;
      const p = s.life / s.maxLife;
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(0.4, s.maxRadius, p));
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.8;
      if (s.life >= s.maxLife) {
        this.scene.remove(s.mesh);
        this.shockwaves.splice(i, 1);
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
      if (d.life > d.maxLife - 3) {
        (d.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 * (d.maxLife - d.life) / 3);
      }
      if (d.life >= d.maxLife) {
        this.scene.remove(d.mesh);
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

    const proj = new THREE.Vector3();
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
      if (tw.hp >= tw.maxHp || tw.hardpoint) continue;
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
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.buildHudSnapshot());
  }
}
