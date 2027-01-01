import * as THREE from 'three';
import { type By, type LooseMover, LooseThings } from '../world/looseThings';
import { SmallLife } from '../world/smallLife';
import type { LooseGame } from '../world/stage/looseSet';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import type {
  AlienAnimState,
  AlienSpeciesId,
  AlienStrain,
  DifficultyId,
  BuildPlacementPreview,
  ComputedModifiers,
  GameMode,
  HudSnapshot,
  InteractPrompt,
  MinimapMovers,
  MinimapSnapshot,
  DefenseMark,
  MountKind,
  PatchMood,
  RadioMessage,
  SectorClearReport,
  MapId,
  SectorId,
  SectorSummaryHud,
  TowerType,
  WalkingId,
  WeaponId,
  WeaponLoadout,
  WingId,
  PropPromptInfo,
} from '../types';
import { defenseGroup, drawDefenseOverlay, isBarricadeDamaged } from '../ui/defenseMarks';
import { drawAlienMark, drawCoreMark, drawGateMark, drawJobMark, drawPatchMark, gatesInOrder, drawMissionMark, drawReelMark, missionInOrder } from '../ui/mapMarks';
import { coreCentre } from '../ui/sectorPlanArt';
import { OVERVIEW_FOV, fitOverview, hudZoom, type Overview } from './overview';
import {
  ACROSS_THE_MAP,
  ALIEN_SPECIES,
  ALIEN_SPECIES_ORDER,
  BARRICADE_CREST,
  CRYO_SPAWN_TILES,
  SPAWN_TILES,
  TILE_SIZE,
  TOWERS,
  TOWER_MAP,
  WEAPON_MAP,
  WEAPONS,
  loadout,
} from './data';
import {
  SECTORS,
  SECTOR_MAP,
  SECTOR_ORDER,
  TOTAL_CAMPAIGN_WAVES,
  TOTAL_PLAYABLE_WALKABLE_SQM,
  WALKABLE_AREA_MULTIPLIER,
  sectorGridToWorld,
  sectorWorldToGrid,
  type SectorDef,
} from './sectors';
import { MAPS, MAP_MAP, mainMap, mapsOf, placeName } from './maps';
import { type Find, type FoundHere, GUNS, TRAPS, gearOf, haul, nothingFound, readyIn, whereabouts } from './gear';
import { titleMap, titleShot } from './titleViews';
import { actionCap, padInHand } from './pad/caps';
import { PadControl, type PadHost, type PadTarget } from './pad/control';
import { MouseHold } from './mouseHold';
import { PhotoMode } from './photoMode';
import { SurfaceHits } from '../entities/surfaceHits';
import type { SurfaceTouch } from '../world/drawnSurfaces';
import { type CrewNote, type NoteKind, findNote, isFound, markFound, readAboard } from './notes';
import { CrewNotes } from '../entities/crewNotes';
import { Radio } from './radio';
import { paced, type Recording, RECORDINGS, REEL_NOTE } from './recordings';
import { Reel } from './recordings/reel';
import { FILMS } from '../graphics/films';
import type { StageHum } from '../world/stage/stage';
import { type MendDef, MENDS, MEND_MAP, applyMends, asMended, isMended, markMended, mendGains, mendedMaps, mendsLeft, setMended } from './mending';
import type { NoteSpot } from '../world/noteSpots';
import { ALL_UPGRADES, UpgradeState } from './upgrades';
import {
  STORY_BEATS,
  SECTOR_DEBRIEF,
  STARTING_TOWERS,
  getStoryActForWave,
} from './story';
import {
  SAVE_VERSION,
  buildSaveSummary,
  clearSaveGame,
  loadSaveGame,
  writeSaveGame,
  type SavedAlien,
  type SavedGameSummary,
  type SaveGameData,
  type SavedTower,
} from './save';
import {
  DEFAULT_KEY_BINDINGS,
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  cloneSettings,
  loadSettings,
  saveSettings,
  type GameSettings,
  type GraphicsPreset,
  type KeyBindAction,
  renderPixelRatio,
} from './settings';
import { createTextureLibrary, type TextureLibrary } from '../graphics/textures';
import { createDungeonEnvironment } from '../graphics/env';
import { DynamicPointLightPool } from '../graphics/lightPool';
import {
  createGooFlowMaterial,
  createGobGeometry,
  createGooSplatterGeometry,
  getGooPalette,
  type GooEffectKind,
} from '../graphics/gooVisuals';
import { SoundEngine } from '../audio/sound';
import {
  DungeonPathfinder,
  buildCausewayRailings,
  buildHillRailings,
  footprintsOverlap,
  getAlienPhysicalRadius,
  getTowerFootprintSpec,
  sampleFootprintPoints,
  signedDistToFootprint,
  signedDistToOBB,
  type Climb,
  type CorpseMound,
  type RailSegment,
  type ThreatSource,
} from '../world/pathfinding';
import { MOUND_STEP } from '../world/mounds';
import { MAX_STEP_UP, getSectorTerrain, layGround, layOut, readyGround, type Obstacle, type SectorTerrain, type TerrainHit } from '../world/terrain';
import {
  applyAlienRallyBuff,
  createAlienAIState,
  notifyAlienAIHit,
  stepAlienAI,
  type TacticalEvent,
} from './alienAI';
import {
  ENEMY_ACID_SPECS,
  type AcidSpec,
  type AlienEntity,
  type BeamFX,
  type BilePoolEntity,
  type DecalFX,
  type FloatingText,
  type HitImpulseInfo,
  type HitReactionKind,
  type ImpactKind,
  type ProjectileEntity,
  type PuffFX,
  type ShockwaveFX,
  type SpawnQueueItem,
  type SurfaceHit,
  type TowerEntity,
  type VortexEntity,
} from './combatTypes';
import type { DungeonVisuals } from '../world/dungeon';
import { hitBy, markHit, scoreKill, streakAt, type ComboAward } from './combos';
import { ORDERS, ORDER_MAP, type OrderId, PLAIN, isOrder, isStamped, rulesOf, stamp } from './orders';
import { PATCHES, type PatchDef, type PatchId, Sewing, sewnCount } from './patchwork';
import { Rehearsal, type Act, type Mood } from '../graphics/rehearsal';
import { Relief } from '../graphics/relief';
import { ShaderKeep } from '../graphics/shaderKeep';
import { MendFilm } from './mendFilm';
import { joiningScene, type Newcomer } from './joining';
import { Director, mendedScene, recordingScene, mendingScene, type MendWork, guestEnding, nurseryEnding, shoreEnding, tourArrival, arrivalScene, crumbScene, defeatScene, finaleScene, inReel, introScene, specimenScene, type CineHost, type GuestView } from './cinematics';
import { CupboardSet } from '../world/cupboardSet';
import { ExteriorSet } from '../world/exteriorSet';
import { bakeNightSky } from '../world/nightSky';
import { DIFFICULTY_MAP, FIRST_SCRAP, PAY } from './difficulty';
import { STRAINS, strainForSpawn, styleStrain } from './strains';
import { LaunchTraps } from './launchTraps';
import { CorePortals } from '../world/corePortals';
import { LightningArcPool, type LightningBoltOptions } from '../entities/lightningFx';
import type { AcidPod } from '../world/acidPods';
import { createShot, shotOf, shotOfSentry } from '../entities/shotLooks';
import { AmmoCounter, CasingPool, LaserSights } from '../entities/sentryKit';
import { photographArsenal, photographCrew } from '../graphics/iconStudio';
import { AirPass } from '../graphics/airPass';
import { sceneTarget } from '../graphics/sceneTarget';
import { uploadLive } from '../graphics/liveTextures';
import { OutOfSight } from '../graphics/outOfSight';
import { FramePace } from '../graphics/framePace';
import { GlowPass } from '../graphics/glowPass';
import { CinematicPass } from '../graphics/cinematicPass';
import { giveShadowMap, installSectorLighting, sectorLight } from '../graphics/sectorLight';
import type { PatchGround } from '../entities/patchGait';
import { moodOf } from '../world/dressing';
import { MOBILE_AT } from './maps/nest';
import { benchRows } from '../world/dressing/bench';
import { raiseSectorDungeon, type SectorDungeonVisuals } from '../world/sectorDungeon';
import { BuildAhead, type RaisedMap } from '../world/buildAhead';
import type { Steps } from '../world/steps';
import type { BreachSite } from '../world/hiveBreach';
import { headcount, waveStream } from './waveStream';
import { gateExit, gateForSpawn, gateSpawnPoint, gateStatuses, gatesForWave, sectorGates, waveDef, type GateStatus, type SpawnGate } from './spawnGates';
import type { ShipPropsSystem } from '../world/props';
import { createSectorProps, type SectorShipPropsSystem } from '../world/sectorProps';
import { SpecimenLab } from '../world/specimenLab';
import {
  applyAlienRagdollImpulse,
  computeAlienRootMinY,
  createAlienRig,
  disposeAlienRig,
  getCrushMinScaleY,
  triggerAlienDeathPose,
  updateAlienRigAnimation,
} from '../entities/aliens';
import { setBeastEye } from '../entities/beasts';
import { trapHitsBay } from '../world/droneBays';
import { FlightSpace } from '../world/flightSpace';
import { type LiquidFill, LiquidSplash } from '../entities/liquidSplash';
import { FireFx } from '../entities/fireFx';
import { flameMouths } from '../entities/towerRigsMounted';
import { CleanupDroneSwarm, type CorpseTarget, type FlightMover } from '../entities/cleanupDrones';
import { createTowerRig, disposeTowerRig } from '../entities/towers';
import { isLaunchTrap } from '../entities/trapRigs';
import type { PlayerVisualRig } from '../entities/player';
import { createCharacterRig } from '../entities/characters';
import { Caretaker } from './characters/caretaker';
import { SHIFT_LINES } from './characters/lines';
import { Mission, type MissionOffer } from './missions/mission';
import type { MissionHost } from './missions/host';
import { Siege } from './siege/siege';
import type { SiegeHost } from './siege/host';
import { actOfWave, gateObstacles } from './siege/ground';
import type { SiegeDef, TownGate } from './siege/types';
import { MISSIONS } from './missions';
import { CHARACTERS, CHARACTER_MAP, isCharacter, type CharacterId } from './characters/roster';
import { Shift } from './characters/shift';
import { Guide } from './guide';

const SPECIES_TAGLINES: Record<AlienSpeciesId, string> = {
  drone: 'Eight legs, no brakes. One is a nuisance. Forty are a flood.',
  stalker: 'Quiet and cloaked until it spots you, then it opens wide. It goes around your killbox if you let it.',
  squid: 'It floats over barricades and spits slime that gums up your joints.',
  spitter: 'Lobs acid at your guns from across the room. Do not let it settle in.',
  juggernaut: 'A siege engine with a pulse. Small arms only annoy it.',
  matriarch: 'She laid every egg on this ship. She would like a word.',
  brood: 'This is where they come from. It never runs dry. Shut it.',
  stalk: 'A flower, if flowers threw things.',
  lash: 'It has been lying there all day, waiting for somebody to walk by.',
  auntie: 'She is not here for you. She is here for the bucket.',
  mother: 'You have her child. She has noticed.',
  heron: 'It is not with the hive. It is not with anybody.',
};

/** From higher up, aliens walk out from under the slab before it lands */
const CRUSHER_MAX_DROP = 13;
/** How close to the core's middle the vortex takes an alien: the edge of the dais, before it can walk into the machine */
const CORE_REACH = 5.2;
/** When no more than this many are left of a wave, the maps put a ring round each of them */
const LAST_ONES = 5;

/** Metres from which Patch can read a note */
const NOTE_REACH = 2.4;

type InteractTarget = { kind: 'mission'; offer: MissionOffer; at: THREE.Vector3 } | { kind: 'sentry'; tower: TowerEntity } | { kind: 'prop'; prop: PropPromptInfo } | { kind: 'note'; note: CrewNote; spot: NoteSpot } | { kind: 'job'; job: MendDef } | { kind: 'reel'; rec: Recording };
const RECORDED = Object.keys(RECORDINGS) as MapId[];
/** One name per thing, to tell whether the target changed */
const interactId = (t: InteractTarget | null): string => (!t ? '' : t.kind === 'sentry' ? `s${t.tower.id}` : t.kind === 'prop' ? `p${t.prop.id}` : t.kind === 'note' ? `n${t.spot.id}` : t.kind === 'job' ? 'j' : t.kind === 'reel' ? 'r' : 'm');

const OVERLAY_FONT = "'DIN Condensed', 'Bahnschrift Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif";

/** Wall fittings deeper than this leave no room for a trap (metres) */
const MAX_WALL_RELIEF = 1.05;

/** The grounds of a map of several acts: the one it is built on, then one for each act */
const groundsOf = (s: SiegeDef): SectorDef[] => [s.built, ...s.acts.map((a) => a.sector)];

/** Maps with a film that looks at the ship from outside */
/** Saves remember that it was shown */
const CRUMB_FILM = 'film:crumb';

const seenFromOutside = (map: SectorDef): boolean => Boolean(map.isFinale || (map.mission && map.id !== 'shore'));

/** The ground a map is built on */
const groundOf = (map: SectorDef): SectorTerrain => (map.siege ? layGround(groundsOf(map.siege), map.siege.built) : getSectorTerrain(map));

export class XenocryptEngine {
  private canvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  /** Leaves out of the picture what stands behind something */
  private readonly outOfSight: OutOfSight;
  private bloomPass: GlowPass | null = null;
  private airPass: AirPass | null = null;
  private cinePass: CinematicPass | null = null;
  private keyDirLight!: THREE.DirectionalLight;
  private keyFrom: [number, number, number] = [22, 46, 30];
  private rimDirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private studioEnv: THREE.WebGLRenderTarget | null = null;
  private sectorEnv: THREE.WebGLRenderTarget | null = null;
  private sectorEnvId: MapId | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dungeonFog = new THREE.FogExp2(0x050a12, 0.0085);
  private tex: TextureLibrary;
  private sound = new SoundEngine();
  private pathfinder = new DungeonPathfinder();
  private dungeon!: DungeonVisuals;
  private sectorDungeon: SectorDungeonVisuals | null = null;
  private shipProps!: ShipPropsSystem;
  private sectorProps: SectorShipPropsSystem | null = null;
  private lab: SpecimenLab;
  /** The body of whoever is on shift; bodies that have been on shift are kept */
  private playerRig: PlayerVisualRig;
  private readonly bodies = new Map<CharacterId, PlayerVisualRig>();
  private shift!: Shift;
  /** Patch with his mop, while somebody else has the shift */
  private caretaker!: Caretaker;
  private cleanupSwarm!: CleanupDroneSwarm;
  private flightSpace!: FlightSpace;
  private readonly flightMovers: FlightMover[] = [];
  /** Camera pinned by the debug API until cleared */
  private debugCam: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;
  private corpseTargetsScratch: CorpseTarget[] = [];
  private corpseMoundsScratch: CorpseMound[] = [];
  private hillRailings: RailSegment[] | null = null;
  private lightPool: DynamicPointLightPool;
  private liquidSplash!: LiquidSplash;
  private fire!: FireFx;
  private radio = new Radio({
    seconds: (line) => (this.sound.voiceSeconds(line) > 0 ? this.sound.voiceSeconds(line) + 0.4 : line.duration),
    prepare: (lines) => this.sound.prepareVoices(lines),
    ready: (line) => this.sound.voiceReady(line),
  });
  public upgrades = new UpgradeState();
  public mods!: ComputedModifiers;

  // 8-Sector colossal campaign state & persistent per-sector fortresses
  private activeSector: SectorDef = titleMap();
  private terrain: SectorTerrain = groundOf(this.activeSector);
  /** Off the ship: the bucket, the nests and what there is to do. Null on every map of chapter one. */
  private mission: Mission | null = null;
  /** What Patch's boots stand on: the deck, or the crate he has climbed */
  private readonly patchGround: PatchGround = {
    // The body rides on whatever carries it, just as `settlePlayerHeight` has it, or he sinks into a low thing up to his hips
    heightAt: (x, z) => Math.max(this.terrain.heightAt(x, z), this.pathfinder.propCarry(x, z, XenocryptEngine.PLAYER_FOOT_RADIUS, this.playerPos.y, this.climb)),
    treadHeightAt: (x, z) => Math.max(this.terrain.treadHeightAt(x, z), this.crateUnder(x, z), this.moundUnder(x, z), this.corpseUnder(x, z)),
    treadNormalAt: (x, z) => {
      const flat = Math.max(this.terrain.treadHeightAt(x, z), this.crateUnder(x, z));
      const moundY = this.moundUnder(x, z);
      const corpseY = this.corpseUnder(x, z);
      if (corpseY > Math.max(flat, moundY)) return this.pathfinder.corpseNormalAt(x, z, this.playerPos.y + MOUND_STEP);
      if (moundY > flat) return this.terrain.mounds!.normalAt(x, z);
      return flat > this.terrain.treadHeightAt(x, z) ? [0, 1, 0] : this.terrain.treadNormalAt(x, z);
    },
  };
  private activeSectorWave = 1;
  private unlockedSectors = new Set<SectorId>(['airlock']);
  private clearedSectors = new Set<SectorId>();
  private bestGrade = new Map<MapId, 'S' | 'A' | 'B' | 'C'>();
  private bestWaves = new Map<MapId, number>();
  private savedTowers = new Map<MapId, SavedTower[]>();
  /** Which map Deploy goes to, for sectors where that is not the first one */
  private chosenMaps = new Map<SectorId, MapId>();
  private hasActiveRun = false;
  private autoSaveTimer = 0;
  private static readonly AUTO_SAVE_INTERVAL_SEC = 5;
  private savedGameSummary: SavedGameSummary | null = null;
  /** Saved run whose progress is showing in the menus while its sector is still not loaded */
  private pendingRun: SaveGameData | null = null;
  /** The map stands as the title built it and nobody has played on it: going back there costs nothing, and a run takes it over */
  private titleWorldReady = false;
  /** Until when the 3D scene is still drawn while the game is paused */
  private backdropRedrawUntil = 0;
  /** Pixel ratio of the scene behind the deck plan, upgrades and settings, where a panel all but hides it */
  private static readonly MENU_PIXEL_RATIO = 0.5;
  private showcaseAllSectorsUnlocked = false;
  private lastClearReport: SectorClearReport | null = null;
  private sectorStartElapsed = 0;
  private sectorScrapEarned = 0;
  private sectorKills = 0;
  /** What has been sewn on the quilt since this map was started */
  private sectorSewn: PatchId[] = [];
  /** What the player has done in this wave that a patch asks not to do. A wave out of a save counts as spoilt */
  private waveBook = { shots: 1, built: true };
  private readonly sewing = new Sewing({ who: () => this.shift.who, where: () => this.activeSector.mapId, done: (p) => this.sewnOn(p) });
  private activeWaveHpScale = 1;
  private activeWaveSpeedScale = 1;
  private activeWaveBountyScale = 1;
  private coreDamageFlash = 0;
  /** Seconds left on the minimap's portal-breach warning */
  private coreBreachTimer = 0;

  // 3-Wing expanding ship & interactive prop state
  private unlockedWings = new Set<WingId>(['airlock', 'atrium']);
  private cryoWingUnlocked = false;
  private shutterActiveTimer = 0;
  private airlockVentTimer = 0;
  private airlockVentCenter = new THREE.Vector3();
  private airlockVentRadius = 16.5;
  private cargoDropActive = false;
  private cargoDropImpactDone = false;
  private cargoDropPrevBottomY = 0;
  private cargoDropHitIds = new Set<number>();
  private cryoValveTimer = 0;
  private cryoValveCenter = new THREE.Vector3();
  private cryoValveRadius = 12.5;
  private turretOverchargeTimer = 0;
  private turretOverchargeCenter = new THREE.Vector3();
  private turretOverchargeRadius = 22.0;
  private patchMood: PatchMood = 'idle';
  private patchHappyTimer = 0;

  private mode: GameMode = 'title';
  private soundscapeTimer = 0;
  private hullNoiseTimer = 6;
  private klaxonTimer = 0;
  private paused = false;
  /** The souvenir camera is out: the game is paused behind it, but still drawn */
  private photo: PhotoMode | null = null;
  private keyCaptureActive = false;
  private intentionalPointerUnlock = false;
  private lastPauseToggleTime = 0;
  private readonly crewNotes = new CrewNotes();
  /** What the interact key would act on, worked out every frame */
  private interactTarget: InteractTarget | null = null;
  /** The note in Patch's hand, and where it was picked up */
  private openNote: { note: CrewNote; spot: NoteSpot } | null = null;
  /** The work order of this map is in the hand of whoever is on shift */
  private openJob = false;
  /** The old recording that is running */
  private reel: Reel | null = null;
  private reelTune: StageHum | null = null;
  private reelRolls: () => boolean = () => false;
  /** What everybody has of the big repairs */
  private gains = mendGains();
  private escapeSpentAt = -Infinity;
  public settings: GameSettings = loadSettings();
  private lastBuild: TowerType | null = null;
  /** How hard the picture shook when the controller last felt it */
  private shakeFelt = 0;
  /** What to press, until everybody has pressed it once */
  public readonly guide = new Guide();
  private onHudUpdate: (snap: HudSnapshot) => void;
  /** Gets what moves on the minimap in every frame that brings no new HUD state */
  public onMinimapFrame: ((movers: MinimapMovers) => void) | null = null;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  /** Runs on while the game is paused, for whatever is only looked at */
  private wall = 0;
  private hudEmitTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private perfSimMs = 0;
  private perfRenderMs = 0;
  private perfOverlayMs = 0;
  private fps = 60;

  // Entities
  private static readonly MAX_PARTICLES = 320;
  private gameplayGroup = new THREE.Group();
  private nextEntityId = 1;
  private aliens: AlienEntity[] = [];
  private towers: TowerEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private vortices: VortexEntity[] = [];
  /** Aliens that reached the core, on their way into it */
  private corePortals!: CorePortals;
  private beams: BeamFX[] = [];
  private readonly lightningPool = new LightningArcPool();
  private shockwaves: ShockwaveFX[] = [];
  private puffs: PuffFX[] = [];
  private decals: DecalFX[] = [];
  private surfaceTimer = 0;
  /** Bullet holes, and what flies out of them */
  private readonly hits = new SurfaceHits({
    floor: (x, z) => (this.terrain.kindAt(x, z) === 'pit' ? -Infinity : this.terrain.treadHeightAt(x, z)),
    sparks: (at, normal, n, hex, speed) => this.spawnDirectionalBurst(at, normal, n, hex, speed, 0.9, 16, 0.16),
    puff: (at, normal, hex, size) => this.spawnPuff(at, normal, 1, hex, 0.14 + size * 0.08, 0.4 + size * 0.45, 1.3, 0.42, 0.4, 0.5),
    sound: (stuff, at) => this.sound.playHit(stuff, at),
    fits: (t, r) => this.sectorDungeon?.surfaces?.fits(t, r) ?? true,
  });
  private bilePools: BilePoolEntity[] = [];
  private bilePoolSeq = 0;
  private static readonly DAMAGE_TEXT_FAN = [-1, 1, -0.5, 0.5, -1.35, 1.35, -0.2, 0.2];
  private static readonly DAMAGE_TEXT_LIFT = [0, 0.28, 0.56, 0.14, 0.42, 0.7, 0.84, 0.22];
  private floatingTexts: Array<FloatingText & { vx?: number; vy?: number; vz?: number }> = [];
  private floatingTextSeq = 0;
  private floatingLayout: Array<{ ft: FloatingText | null; sx: number; sy: number; cy: number; w: number; h: number; alpha: number }> = [];

  // Instanced GPU particle pool (up to 320 particles rendered in 1 draw call, zero scene churn)
  private particleMesh: THREE.InstancedMesh;
  private particleCount = 0;
  private particleDirty = false;
  private pPx = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pPy = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pPz = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pVx = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pVy = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pVz = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pLife = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pMaxLife = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pGravity = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pColR = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pColG = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private pColB = new Float32Array(XenocryptEngine.MAX_PARTICLES);
  private tmpParticleColor = new THREE.Color();

  private geoParticle = new THREE.SphereGeometry(0.11, 5, 5);
  private geoBeamUnit = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  private geoVortexCore = new THREE.SphereGeometry(0.95, 18, 16);
  private geoVortexRing = new THREE.TorusGeometry(1.0, 0.04, 8, 32);
  private matVortexCore = new THREE.MeshBasicMaterial({ color: 0x160524 });
  private matVortexRing = new THREE.MeshBasicMaterial({
    color: 0xc864ff,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.9,
  });
  private geoRing = new THREE.PlaneGeometry(2.14, 2.14);
  private geoImpactPlane = new THREE.PlaneGeometry(2.0, 2.0);
  private geoDecal = new THREE.PlaneGeometry(1.0, 1.0);
  private geoSaw = new THREE.CylinderGeometry(0.55, 0.55, 0.09, 14);
  /** Stands in for the model of whatever is drawn elsewhere, such as the flames of the incinerator */
  private readonly unseen = new THREE.Mesh();
  private geoAcid = createGobGeometry(0.24);
  private projectileMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private acidProjMatCache = new Map<GooEffectKind, THREE.MeshPhysicalMaterial>();
  private tmpOverlayProj = new THREE.Vector3();
  private readonly tmpGlide = new THREE.Vector3();
  private tmpMove = new THREE.Vector3();
  private tmpInteract = new THREE.Vector3();
  private tmpInteractDir = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpCenterNdc = new THREE.Vector2(0, 0);
  private tmpBeamDir = new THREE.Vector3();
  private tmpMuzzlePos = new THREE.Vector3();
  private tmpPivotPos = new THREE.Vector3();
  private tmpHorizDir = new THREE.Vector3();
  private decalSeq = 0;
  private lastLaserMarkPos = new THREE.Vector3(9999, 9999, 9999);
  private lastLaserMarkTime = -10;
  private lastLaserFlareTime = -10;
  private zAxis = new THREE.Vector3(0, 0, 1);
  private yAxis = new THREE.Vector3(0, 1, 0);
  private downVec = new THREE.Vector3(0, -1, 0);

  private laserBeamMesh: THREE.Mesh;
  private laserBeamCore: THREE.Mesh;

  /** How far away a defense can be upgraded from, in metres */
  private static readonly UPGRADE_REACH = 18;
  private static readonly SINGLE_JUMP_VEL = 9.4;
  private static readonly DOUBLE_JUMP_VEL = 9.6;
  private static readonly PLAYER_GRAVITY = 24;
  /** So long an alien may try to get past something before it is let through */
  private static readonly STUCK_SECONDS = 7;
  private static readonly PLAYER_RADIUS = 0.72;
  private static readonly COYOTE_TIME = 0.11;
  private static readonly PLAYER_FOOT_RADIUS = 0.44;
  /** So far over the top of a barricade the boots must get to come down on it. One jump falls just short, the second is plenty */
  private static readonly VAULT_CLEARANCE = 0.15;
  /** Room PATCH needs under a tunnel roof */
  private static readonly PLAYER_HEADROOM = 2.5;

  private playerPos = new THREE.Vector3(...((): [number, number, number] => {
    const [x, z] = sectorGridToWorld(this.activeSector, ...this.activeSector.playerSpawnTile);
    return [x, this.terrain.heightAt(x, z), z];
  })());
  private playerVelY = 0;
  private playerGrounded = true;
  /** Which barricades can be stood on and which are in the way */
  private readonly climb: Climb = { reach: 0, lift: MAX_STEP_UP };
  /** Last solid footing, in case something throws PATCH into a pit */
  private readonly lastSafePos = new THREE.Vector3();
  private airJumpAvailable = false;
  private coyoteTimer = 0;
  private camYaw = this.activeSector.playerStartYaw;
  private camPitch = THREE.MathUtils.degToRad(this.settings.gameplay.cameraDefaultPitch);
  private playerYaw = -this.activeSector.playerStartYaw; // matches camera forward direction (-sin, -cos)
  private playerHp = 150;
  /** Seconds until PATCH reboots at the core; 0 while standing */
  private playerDownTimer = 0;
  private playerDowns = 0;
  private playerKnock = new THREE.Vector3();
  /** On a waxed floor: where his feet are going, whatever he wants */
  private readonly glide = new THREE.Vector3();
  private launchTraps!: LaunchTraps;
  private readonly laserSights = new LaserSights();
  private readonly casings = new CasingPool((x, y, z) => this.sound.playCasing({ x, y, z }));
  private comboFeed: Array<{ id: number; award: ComboAward; until: number; patch?: PatchId }> = [];
  private comboFeedId = 0;
  private difficulty: DifficultyId = 'custodian';
  private endless = false;
  /** The odd order this map is played under, the rules that come with it, and what has been built for it */
  private order: OrderId | null = null;
  private rules = PLAIN;
  private orderTowers: SavedTower[] = [];
  private toldLocker = false;
  /** The run as it stood when the current wave was called */
  private waveCheckpoint: SaveGameData | null = null;
  private lastSave: SaveGameData | null = null;
  private director!: Director;
  private cineHost!: CineHost;
  private exterior: ExteriorSet | null = null;
  /** Only there while the film in it is still to come */
  private cupboard: CupboardSet | null = null;
  private renderPass: RenderPass | null = null;
  private cinePower = 1;
  private cineAlarm = false;
  private seenIntros = new Set<string>();
  private introCooldown = 0;
  /** Real seconds of slow motion left after a decisive kill */
  private slowMo = 0;
  /** Seconds left before a held sector hands over to the deck plan */
  private sectorHeldTimer = 0;
  /** Has joined with this victory, and is introduced before the report comes up */
  private newcomer: Newcomer | null = null;
  /** Puts everybody back where they were before the film of a newcomer */
  private strike: (() => void) | null = null;
  /** True after the active map's final wave is cleared, until a new map load begins */
  private mapCompleted = false;
  private endlessBest = new Map<MapId, number>();
  private playerMaxHp = 150;
  private playerSlowAmount = 0;
  private playerSlowTimer = 0;
  private playerSlowColor = '#40f6ff';
  private playerCorrodeTimer = 0;
  private playerTimeSinceDamage = 10;
  private playerPoolTickTimer = 0;
  private playerGooDripTimer = 0;
  private playerInPool: 'none' | 'damage' | 'slow' | 'both' = 'none';
  private slowFlash = 0;
  private corrodeFlash = 0;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3();
  private activeWeapon: WeaponId = 'pistol';
  private preferredLoadout: WeaponLoadout = ['pistol', null];
  private lockedLoadout: WeaponLoadout = ['pistol', null];
  private unlockedWeapons = new Set<WeaponId>(['pistol']);
  private newlyUnlockedWeapon: WeaponId | null = null;
  private newlyUnlockedTimer = 0;
  private unlockedTowers = new Set<TowerType>(STARTING_TOWERS);
  private newlyUnlockedTowers = new Set<TowerType>();
  private newlyUnlockedTowersTimer = 0;
  /** Since the last deployment. The guns among it are carried on this map on top of the loadout */
  private found: FoundHere = nothingFound();
  private fireCooldown = 0;
  private recoilShake = 0;
  /** What the breaches last showed; empty makes the next `refreshGates` set them afresh */
  private gateKey = '';
  /** The intro shows the hull of breach 1 before it was torn */
  private cineSealed = false;
  /** Groan, burst and a breath before the first alien of a newly opened gate */
  private static readonly GATE_OPENING_SECONDS = 1.3;
  private tacticalCam = false;
  /** Camera of the large map, worked out again when the map or the window changes */
  private overview: Overview | null = null;
  private camBoomDist = 7.6;
  /** How far back the drawn scenery lets the camera go, see `seenBoom` */
  private camSeen = 99;
  private snapCameraNextFrame = true;
  private camTmpA = new THREE.Vector3();
  private camTmpB = new THREE.Vector3();
  private camDir = new THREE.Vector3();
  private pointerLocked = false;
  private readonly mouse: MouseHold;
  /** When the window came back to the front */
  private focusedAt = -Infinity;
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
  private static readonly INITIAL_WAVE_PREP_SECONDS = 0;
  private static readonly BETWEEN_WAVE_PREP_SECONDS = 28;
  private static readonly MAX_LINGERING_CORPSES = 80;
  private wave = 1;
  private waveActive = false;
  private wavePrepRemaining = 0;
  private wavePrepDuration = 0;
  private lastPrepBeepSec = 0;
  private waveClock = 0;
  private spawnQueue: SpawnQueueItem[] = [];
  private coreHp = 250;
  private coreMaxHp = 250;
  private coreShield = 0;
  private scrap = FIRST_SCRAP;
  private kills = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private demoSkirmishTimer = 0;
  private passiveScrapAccum = 0;

  // Build & Selection
  private selectedBuild: TowerType | null = null;
  /** The defense under the crosshair, marked on screen. `E` acts on this and nothing else */
  private aimedTowerId: number | null = null;
  private aimMarkerRing!: THREE.Mesh;
  private aimMarkerEdges!: THREE.LineSegments;
  private removeMode = false;
  private hoveredRemoveTowerId: number | null = null;
  private removeHighlightGroup = new THREE.Group();
  private removeHighlightBoxMesh!: THREE.Mesh;
  private removeHighlightEdges!: THREE.LineSegments;
  private removeHighlightRing!: THREE.Mesh;
  private removeHighlightBoxScratch = new THREE.Box3();
  private removeHighlightSizeScratch = new THREE.Vector3();
  private removeHighlightCenterScratch = new THREE.Vector3();
  private removeHighlightTowerRef: TowerEntity | null = null;
  /** The hovered tower's own materials, put back when the highlight moves on */
  private removeHighlightSavedMats = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private removeHighlightTints: THREE.MeshStandardMaterial[] = [];
  private currentBuildPreview: BuildPlacementPreview | null = null;
  private buildWarning: string | null = null;
  private buildValid = false;
  private buildYaw = 0;
  private buildWallAngle = 0;
  private sealCacheKey = '';
  private sealCacheResult: { sealsAll: boolean; sealsLarge: boolean } = { sealsAll: false, sealsLarge: false };
  private buildPreviewRoot = new THREE.Group();
  private buildPreviewCache = new Map<TowerType, { root: THREE.Group; mat: THREE.ShaderMaterial }>();
  private buildPreviewDropLine: THREE.Line;
  private buildPreviewRangeRing: THREE.Mesh;
  private buildPreviewLaneMesh: THREE.Mesh;
  private buildPreviewConeMesh: THREE.Mesh;

  // Feedback
  private bannerText: string | null = null;
  private bannerColor = '#4effc6';
  private bannerTimer = 0;
  private hitMarker = 0;
  private hitMarkerCrit = false;
  private damageFlash = 0;
  private gameOver = false;
  private readonly shaderKeep: ShaderKeep;
  private readonly pace: FramePace;
  private readonly relief = new Relief();
  private lastFrameStart = 0;
  /** Dots of the picture for each of the page, before it is enlarged to the size of the screen */
  private pictureRatio = 1;
  private victory = false;

  private tmpV1 = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpV3 = new THREE.Vector3();
  private tmpV4 = new THREE.Vector3();
  private tmpV5 = new THREE.Vector3();
  private readonly tmpRay = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas;
    this.mouse = new MouseHold(canvas);
    this.overlayCtx = overlayCanvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;

    installSectorLighting();
    this.refreshMods();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      // EffectComposer renders into its own offscreen HalfFloat target and blits via OutputPass,
      // so enabling MSAA on the default backbuffer wastes a full-res 4x MSAA buffer + resolve pass.
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.shaderKeep = new ShaderKeep(this.renderer);
    this.pace = new FramePace(this.renderer.getContext() as WebGL2RenderingContext);
    this.renderer.info.autoReset = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.outOfSight = new OutOfSight(this.renderer);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040810);
    this.scene.fog = this.dungeonFog;
    this.studioEnv = createDungeonEnvironment(this.renderer);
    bakeNightSky(this.renderer);
    this.scene.environment = this.studioEnv.texture;

    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 1600);
    this.tex = createTextureLibrary();

    // Rich directional lighting spanning the colossal multi-sector ark
    // Cool slate ground bounce lifts downward-facing sci-fi ceiling coffers and ribs
    const hemi = new THREE.HemisphereLight(0x8cbce0, 0x485a70, 0.4);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const keyDir = new THREE.DirectionalLight(0xd8f0ff, 2.15);
    keyDir.position.set(22, 46, 30);
    keyDir.castShadow = true;
    keyDir.shadow.camera.near = 2;
    keyDir.shadow.camera.far = 190;
    keyDir.shadow.camera.left = -64;
    keyDir.shadow.camera.right = 64;
    keyDir.shadow.camera.top = 64;
    keyDir.shadow.camera.bottom = -64;
    keyDir.shadow.bias = -0.0005;
    giveShadowMap(keyDir, 2048);
    this.keyDirLight = keyDir;
    this.scene.add(keyDir);
    this.scene.add(keyDir.target);

    const rimDir = new THREE.DirectionalLight(0xff9c4a, 0.88);
    rimDir.position.set(-48, 24, -36);
    this.rimDirLight = rimDir;
    this.scene.add(rimDir);

    this.sound.setSceneMix(this.mode);
    // Behind the title is the place where somebody left off, as they left it
    setMended(loadSaveGame()?.mended ?? []);
    this.refreshMods();
    this.raiseMap(this.activeSector);
    this.pathfinder.configureForSector(this.activeSector);

    this.lab = new SpecimenLab(this.tex);
    this.lab.setActive(false);
    this.scene.add(this.lab.group);

    this.playerRig = this.bodyOf('patch');
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.setWeapon(this.activeWeapon);

    this.gameplayGroup.name = 'GameplayEntities';
    this.gameplayGroup.add(this.crewNotes.group);
    this.crewNotes.place(this.activeSector.mapId, this.sectorDungeon!.notes);
    this.scene.add(this.gameplayGroup);
    this.scene.add(this.laserSights.group, this.casings.mesh);
    this.launchTraps = this.createLaunchTraps();
    this.shift = this.createShift();
    this.caretaker = new Caretaker({
      parent: this.gameplayGroup,
      terrain: () => this.terrain,
      ground: () => this.patchGround,
      core: () => this.getActiveCoreWorldCenter(),
      lead: () => (this.mission && !this.mission.bucket.arrived ? this.mission.bucket.pos : null),
      room: () => (this.mission ? 2.5 : 4.6),
      keepOff: () => new THREE.Vector3(...((p) => [p[0], 0, p[1]] as const)(this.sGridToWorld(...this.activeSector.playerSpawnTile))),
    });
    this.corePortals = new CorePortals(
      this.gameplayGroup,
      (weight) => {
        const broke = this.sectorDungeon?.absorbAlien(weight) ?? 0;
        const [x, z] = this.getActiveCoreWorldCenter();
        if (broke > 0) this.sound.playCoreBreak({ x, z }, broke);
      },
      (at, weight) => this.sound.playCoreGulp(at, weight > 1.3)
    );
    this.gameplayGroup.add(this.lightningPool.mesh);
    this.cineHost = this.createCineHost();
    this.director = new Director(this.cineHost);

    this.cleanupSwarm = new CleanupDroneSwarm(this.dungeon.droneHatches, {
      onCorpseLifted: (corpse) => {
        this.recomputeCorpsePileHeights(corpse.id);
      },
      onCorpseDeposited: (corpse) => {
        corpse.corpseDeposited = true;
        const idx = this.aliens.findIndex((a) => a.id === corpse.id);
        if (idx >= 0) {
          const [removed] = this.aliens.splice(idx, 1);
          this.gameplayGroup.remove(removed.rig.root);
          disposeAlienRig(removed.rig);
        }
      },
      onEvent: (kind, pos, force = 0) => {
        if (kind === 'bump') {
          this.sound.playCarcassBump(pos, force);
          if (force > 0.3) this.spawnBurst(pos.x, pos.y, pos.z, 2 + Math.round(force * 4), '#ffb45a', 3.2);
        } else if (kind === 'hatch_open') this.sound.playDroneHatch(pos);
        else if (kind === 'grab') this.sound.playDronePickup(pos);
        else if (kind === 'deposit') this.sound.playDroneDeposit(pos);
      },
      movers: () => this.listFlightMovers(),
    });
    this.gameplayGroup.add(this.cleanupSwarm.group);

    // Pre-allocated InstancedMesh for all combat burst/spark particles (1 draw call max)
    const particleInstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(this.geoParticle, particleInstMat, XenocryptEngine.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.setColorAt(0, this.tmpParticleColor.setHex(0xffffff));
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.particleMesh.count = 0;
    this.gameplayGroup.add(this.particleMesh);
    this.gameplayGroup.add(this.hits.group);

    // Its fire lights have to be in the scene before the pool captures them
    this.liquidSplash = new LiquidSplash({ terrain: () => this.terrain, lake: () => this.sectorDungeon?.lake ?? null, sound: this.sound });
    this.gameplayGroup.add(this.liquidSplash.group);
    this.fire = new FireFx({
      ray: (from, dir, reach) => this.raycastWorldSurface(from, dir, reach),
      blocks: () =>
        this.towers
          .filter((t) => t.mountKind === 'floor' && TOWER_MAP[t.type].blocksGround)
          .map((t) => {
            const { shape, halfW, halfD } = getTowerFootprintSpec(t.type);
            const wall = t.type === 'barricade';
            const round = shape === 'circle' ? 0.72 : 1;
            return { x: t.pos.x, y: t.pos.y, z: t.pos.z, yaw: t.yaw, halfW: halfW * round, halfD: halfD * round, height: wall ? BARRICADE_CREST[t.tier] : 1.9 };
          }),
      deck: (x, z) => (this.terrain.isWalkable(x, z) ? this.terrain.heightAt(x, z) : null),
      eye: () => this.camera.position,
    });
    this.gameplayGroup.add(this.fire.group);

    // Replace ~40 static/prop/muzzle/drone-beam PointLights with 8 pooled environment lights + 1 dedicated muzzle light
    this.lightPool = new DynamicPointLightPool();
    this.lightPool.captureLights(this.scene, {
      excludeRoot: this.lab.group,
      muzzleLight: this.playerRig.muzzleLight,
    });
    this.mendFilm = this.createMendFilm(canvas);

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

    // Free-placement hologram preview helpers
    this.buildPreviewRoot.visible = false;
    this.scene.add(this.buildPreviewRoot);


    const dropGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -10, 0)]);
    this.buildPreviewDropLine = new THREE.Line(
      dropGeo,
      new THREE.LineBasicMaterial({ color: 0x4effb8, transparent: true, opacity: 0.72, depthTest: false, depthWrite: false })
    );
    this.buildPreviewDropLine.renderOrder = 49;
    this.buildPreviewDropLine.visible = false;
    this.scene.add(this.buildPreviewDropLine);

    this.buildPreviewRangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x4effb8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.48,
        depthTest: false,
        depthWrite: false,
      })
    );
    this.buildPreviewRangeRing.renderOrder = 48;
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
        depthTest: false,
        depthWrite: false,
      })
    );
    this.buildPreviewLaneMesh.renderOrder = 48;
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
        depthTest: false,
        depthWrite: false,
      })
    );
    this.buildPreviewConeMesh.renderOrder = 48;
    this.buildPreviewConeMesh.visible = false;
    this.scene.add(this.buildPreviewConeMesh);

    // Remove / salvage mode highlight overlay (world-space crimson box + edges + floor ring)
    this.removeHighlightGroup.visible = false;
    this.removeHighlightBoxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    this.removeHighlightGroup.add(this.removeHighlightBoxMesh);
    this.removeHighlightEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({
        color: 0xff708a,
        transparent: true,
        opacity: 0.95,
      })
    );
    this.removeHighlightGroup.add(this.removeHighlightEdges);
    this.removeHighlightRing = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1.0, 44),
      new THREE.MeshBasicMaterial({
        color: 0xff4c6a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    this.removeHighlightRing.rotation.x = -Math.PI / 2;
    this.removeHighlightGroup.add(this.removeHighlightRing);
    this.scene.add(this.removeHighlightGroup);

    // Marks the defense that `E` would upgrade: a deck ring, or an outline on walls and ceilings
    this.aimMarkerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.62, 56),
      new THREE.MeshBasicMaterial({ color: 0xffb02e, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    this.aimMarkerRing.rotation.x = -Math.PI / 2;
    this.aimMarkerEdges = new THREE.LineSegments(
      this.removeHighlightEdges.geometry,
      new THREE.LineBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.85 })
    );
    this.scene.add(this.aimMarkerRing, this.aimMarkerEdges);
    this.markAimedTower(null);

    this.setupComposer();
    this.applySettingsToEngine(undefined, false);
    this.handleResize();
    this.lightPool.captureLights(this.dungeon.group, { excludeRoot: this.lab.group });
    this.chartFlightSpace();
    const existingSave = loadSaveGame();
    this.layOutSiege(existingSave?.activeSectorWave ?? 1);
    // Always open on the title: audio needs a click anyway, and "Continue" is one press away
    if (existingSave) this.savedGameSummary = buildSaveSummary(existingSave);
    this.resetShowcaseLayout();
    this.spawnDemoSkirmish();
    this.titleWorldReady = true;
    this.compileBackdrop();
    this.bindEvents();
    photographArsenal(this.tex);
    void this.rehearseFight()
      .then(() => this.warmCrew())
      .then(() => {
        // Their pictures on the deck plan, taken now so that opening it does not stop for them
        if (this.mode === 'title') photographCrew();
        this.warmLab();
      });

    (window as unknown as Record<string, unknown>).__XENOCRYPT = {
      engine: this,
      setMode: (m: GameMode) => this.setMode(m),
      pauseGame: () => this.pauseGame(),
      resumeGame: () => this.resumeGame(),
      exitToMainMenu: () => this.exitToMainMenu(),
      setLabSpecies: (s: AlienSpeciesId) => this.setLabSpecies(s),
      setLabAnim: (a: AlienAnimState) => this.setLabAnim(a),
      setLabLighting: (l: 'biolab' | 'dungeon' | 'noir') => this.setLabLighting(l),
      orbitLab: (dx: number, dy: number) => this.lab.orbit(dx, dy),
      zoomLab: (d: number) => this.lab.zoom(d),
      sendWave: (n?: number) => this.startWave(n),
      spawnAllSpecies: () => this.spawnAllSpeciesShowcase(),
      selectWeapon: (w: WeaponId) => this.selectWeapon(w, true),
      setLoadout: (primary: WeaponId, secondary: WeaponId | null = null) => this.setLoadoutDebug(primary, secondary),
      getLoadout: () => ({ preferred: [...this.preferredLoadout] as WeaponLoadout, locked: [...this.lockedLoadout] as WeaponLoadout }),
      /** 'patch', 'mags', 'oona' or 'hunter', whether they have joined or not */
      setCharacter: (id: CharacterId) => {
        this.putOnShift(id);
        this.emitHud();
      },
      unlockAllWeapons: () => this.unlockAllWeapons(),
      isWeaponUnlocked: (w: WeaponId) => this.isWeaponUnlocked(w),
      unlockAllTowers: () => this.unlockAllTowers(),
      isTowerUnlocked: (t: TowerType) => this.isTowerUnlocked(t),
      selectBuild: (t: TowerType | null) => this.selectBuild(t),
      toggleRemoveMode: (force?: boolean) => this.toggleRemoveMode(force),
      rotateBuild: (deg: number) => this.rotateBuild((deg * Math.PI) / 180),
      toggleTacticalCam: () => this.toggleTacticalCam(),
      unlockAllUpgrades: () => this.unlockAllUpgrades(),
      toggleCryoWing: () => this.toggleCryoWing(),
      setCryoWingUnlocked: (u: boolean, instant?: boolean) => this.applyCryoWingState(u, !!instant, false),
      deployToSector: (id: SectorId) => this.deployToSector(id),
      /** Straight to one map, retired or not; it also becomes the chosen map of its sector */
      deployToMap: (id: MapId) => this.deployToMap(id),
      /** The film in which 'mags', 'oona' or 'hunter' joins, on the map that stands */
      introduce: (who: Newcomer) => this.playJoining(who),
      /** Clears saved defenses and resets state for a map so it can be played from the start */
      resetMap: (id?: MapId) => this.resetMap(id ?? this.activeSector.mapId),
      /** Resets the currently played map back to wave 1 on a clean deck */
      resetCurrentMap: () => this.resetCurrentMap(),
      /** Which big repairs are done; the map one stands on is built again when one goes back to it */
      /** Shows what the camera of this map saw */
      playRecording: () => {
        const rec = RECORDINGS[this.activeSector.mapId];
        if (rec) this.playReel(rec);
      },
      setMended: (ids: MapId[] | 'all') => {
        setMended(ids === 'all' ? MENDS.map((m) => m.map) : ids);
        this.gains = mendGains();
        this.refreshMods();
      },
      /** The work orders of the big repairs, with the film shots */
      mends: () => MENDS,
      /** Price of the next rank, or 0 if it cannot be bought yet */
      upgradeCost: (id: string) => {
        const node = ALL_UPGRADES.find((n) => n.id === id);
        return node && this.upgrades.canPurchase(node, Infinity) ? this.upgrades.getNodeCost(node) : 0;
      },
      /** Standing defenses a save of this map would refund: must be empty on a fresh map */
      misfitTowers: () => this.serializeActiveTowers().filter((t) => !this.savedTowerFits(t)).map((t) => [t.type, t.col, t.row]),
      /** What the prop workbench shows (`?bench=freight`, then `deployToMap('bench')`) */
      benchRows: () => benchRows,
      /** Size and cost of this map's furniture */
      stageReport: () => this.sectorDungeon?.report,
      listMaps: () => MAPS.map((m) => `${m.mapId} (${m.id}): ${m.mapName}, ${m.cols} x ${m.rows}, ${m.waves.length} waves${m.retired ? ', retired' : ''}`),
      /** Every note of this map: where it lies, and whether Patch can stand near enough to read it */
      notes: () =>
        this.crewNotes.spots.map((n) => {
          const [col, row] = this.sWorldToGrid(n.x, n.z);
          return { id: n.id, title: findNote(this.activeSector.mapId, n.id)?.title, tile: [col, row], y: +n.y.toFixed(2), reachable: this.noteStand(n) !== null, found: isFound(this.activeSector.mapId, n.id) };
        }),
      /** Puts Patch in front of a note, facing it; `open` also reads it */
      gotoNote: (id: string, open = false) => {
        const spot = this.crewNotes.spots.find((n) => n.id === id);
        const at = spot && this.noteStand(spot);
        const note = findNote(this.activeSector.mapId, id);
        if (!spot || !at || !note) return false;
        this.camYaw = Math.atan2(at.x - spot.x, at.z - spot.z);
        this.playerYaw = this.camYaw + Math.PI;
        this.camPitch = spot.nx === undefined ? 0.3 : 0.1;
        // The camera looks past Patch's shoulder, so one step to the left puts the note under the crosshair
        const left = at.clone().add(new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw)).multiplyScalar(0.8));
        const free = this.terrain.isWalkable(left.x, left.z) && this.terrain.hasLineOfSight(left.x, at.y + 1.2, left.z, spot.x + (spot.nx ?? 0) * 0.4, spot.y + 0.3, spot.z + (spot.nz ?? 0) * 0.4);
        this.playerPos.copy(free ? left.setY(this.terrain.heightAt(left.x, left.z)) : at);
        this.snapCameraNextFrame = true;
        if (open) this.readNote(note, spot);
        return true;
      },
      openStagingMenu: () => this.openStagingMenu(),
      setShowcaseUnlockAllSectors: (u: boolean) => this.setShowcaseUnlockAllSectors(u),
      saveGame: () => this.saveGame(),
      clearSaveGame: () => {
        clearSaveGame();
        this.savedGameSummary = null;
        this.emitHud();
      },
      hasSavedGame: () => this.savedGameSummary !== null,
      continueSavedGame: () => this.continueSavedGame(),
      applyGraphicsPreset: (preset: 'low' | 'medium' | 'high' | 'ultra') => this.applyGraphicsPreset(preset),
      placeTowerDebug: (
        col: number,
        row: number,
        type: TowerType,
        tier: 1 | 2 | 3 = 2,
        mountKind: MountKind = 'floor',
        worldPos?: [number, number, number],
        mountNormal?: [number, number, number]
      ) => {
        const tw = this.placeTowerInternal(col, row, type, tier, mountKind, worldPos, mountNormal);
        if (TOWER_MAP[type].blocksGround && mountKind === 'floor') this.syncPathfinder();
        else this.syncThreatField();
        return tw.id;
      },
      spawnBurstDebug: (count = 240) => {
        for (let i = 0; i < count; i += 20) {
          this.spawnBurst((Math.random() - 0.5) * 26, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 14, 20, i % 40 === 0 ? '#ffaa3b' : '#72f6ff', 10);
        }
      },
      triggerProp: (id: string) => this.triggerPropById(id),
      getProps: () => this.shipProps.props.map((p) => ({ id: p.id, kind: p.kind, wing: p.wing, col: p.col, row: p.row })),
      setPatchMood: (m: PatchMood) => {
        this.patchMood = m;
        this.patchHappyTimer = m === 'happy' ? 3.5 : 0;
        this.playerRig.setMood?.(m);
      },
      enqueueRadio: (beatId: string) => this.radio.force(beatId),
      dismissRadio: () => this.dismissRadio(),
      /** The film in the broom cupboard, whether it has been seen or not */
      playCrumbFilm: () => {
        this.seenIntros.delete(CRUMB_FILM);
        this.playCrumbFilm(() => this.endCinematic());
      },
      setCameraDebug: (cx: number, cy: number, cz: number, lx: number, ly: number, lz: number) => {
        this.debugCam = { pos: new THREE.Vector3(cx, cy, cz), look: new THREE.Vector3(lx, ly, lz) };
      },
      clearCameraDebug: () => {
        this.debugCam = null;
      },
      getState: () => this.buildHudSnapshot(),
      arePathsSealed: () => this.pathfinder.areAllPathsSealed(),
      getOpenDist: () => this.pathfinder.getOpenDistanceFromSpawn(0),
      towerCount: () => this.towers.length,
      wallCeilCount: () => this.towers.filter((t) => TOWER_MAP[t.type].mount !== 'floor').length,
      alienCount: () => this.aliens.filter((a) => !a.dead).length,
      corpseCount: () => this.aliens.filter((a) => a.dead && !a.corpseDeposited).length,
      activeCleanupDrones: () => this.cleanupSwarm.getActiveDroneCount(),
      deployCleanupDrones: () => this.cleanupSwarm.deploy(),
      droneBays: () => this.dungeon.droneHatches.map((h) => ({ pos: h.position.toArray(), normal: h.normal.toArray(), open: h.openProgress })),
      setDroneBaysOpenDebug: (open: boolean) => {
        for (const h of this.dungeon.droneHatches) h.openTarget = open;
      },
      killAllAliensDebug: () => {
        for (const a of this.aliens) {
          if (!a.dead) this.damageAlien(a, 999999, true, false, 'player');
        }
      },
      getAlienAIStats: () =>
        this.aliens
          .filter((a) => !a.dead)
          .map((a) => ({
            id: a.id,
            species: a.species,
            intent: a.ai.intent,
            routePref: a.routePref,
            x: +a.pos.x.toFixed(2),
            y: +(a.pos.y + a.hoverY + a.ai.airOffsetY).toFixed(2),
            z: +a.pos.z.toFixed(2),
            crouch: +a.ai.crouch.toFixed(2),
            lean: +a.ai.lean.toFixed(2),
            brace: a.ai.braceActive,
            rallied: a.ai.rallyBuffTimer > 0,
            barricadeVaults: a.ai.barricadeVaultsUsed,
            urgency: +a.ai.urgency.toFixed(2),
          })),
      /** Every route from a gate to the core: its length, how well it is covered, and what aliens make of that */
      getRoutes: (gateNumber = 1, radius = 0.8, flying = false) => {
        const { x, z } = sectorGates(this.activeSector)[gateNumber - 1];
        return this.pathfinder.surveyRoutes(x, z, radius, flying);
      },
      getCorpseStats: () =>
        this.aliens
          .filter((a) => a.dead)
          .map((a) => ({
            id: a.id,
            species: a.species,
            x: +a.pos.x.toFixed(2),
            y: +a.corpseY.toFixed(2),
            restY: +a.corpseRestY.toFixed(2),
            z: +a.pos.z.toFixed(2),
            variant: a.rig.deathVariant,
            carriedBy: a.corpseCarriedBy,
            settled: a.rig.deathSettled,
          })),
      teleportPlayer: (col: number, row: number) => {
        const [x, z] = this.sGridToWorld(col, row);
        this.playerPos.set(x, this.groundY(x, z), z);
        this.playerVelY = 0;
        this.playerGrounded = true;
      },
      lookYaw: () => this.camYaw,
      simulateMouseTurn: (dx: number, dy: number) => {
        this.camYaw -= dx * 0.0042;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0032, -0.65, 1.0);
      },
      getPlayerYaw: () => this.playerYaw,
      getPlayerPos: () => this.playerPos.toArray().map((v) => +v.toFixed(2)),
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

  /** Lights, haze, reflections and colour grade for the current sector */
  private applySectorMood(): void {
    const mood = moodOf(this.activeSector);
    const inLab = this.mode === 'lab';
    this.dungeonFog = new THREE.FogExp2(mood.fogColor, mood.fogDensity);
    this.scene.fog = inLab || !this.settings.graphics.fog ? null : this.dungeonFog;
    (this.scene.background as THREE.Color).set(inLab ? 0x040810 : mood.fogColor).multiplyScalar(inLab ? 1 : 0.35);
    if (this.hemiLight) {
      this.hemiLight.color.set(inLab ? 0x8cbce0 : mood.hemiSky);
      this.hemiLight.groundColor.set(inLab ? 0x485a70 : mood.hemiGround);
      this.hemiLight.intensity = inLab ? 1.12 : mood.hemi * 1.45;
    }
    if (this.keyDirLight) {
      this.keyDirLight.color.set(inLab ? 0xd8f0ff : mood.keyColor);
      this.keyDirLight.intensity = inLab ? 2.15 : mood.key;
      this.keyFrom = mood.keyFrom ?? [22, 46, 30];
    }
    if (this.rimDirLight) {
      this.rimDirLight.color.set(inLab ? 0xff9c4a : mood.rimColor);
      this.rimDirLight.intensity = inLab ? 0.88 : mood.rim;
    }
    if (this.studioEnv) {
      if (this.sectorEnvId !== this.activeSector.mapId) {
        this.sectorEnv?.dispose();
        this.sectorEnv = createDungeonEnvironment(this.renderer, mood.env);
        this.sectorEnvId = this.activeSector.mapId;
      }
      this.scene.environment = inLab ? this.studioEnv.texture : this.sectorEnv!.texture;
      this.scene.environmentIntensity = inLab ? 1 : mood.env.intensity * 1.3;
    }
    this.cinePass?.setGrade(inLab ? null : mood.grade, true);
    if (inLab) {
      sectorLight.uSlPower.value = 0;
      sectorLight.uSlAlarm.value.setRGB(0, 0, 0);
    } else {
      this.sectorDungeon?.bindLighting();
    }
  }

  private setupComposer(): void {
    try {
      const size = new THREE.Vector2();
      this.renderer.getSize(size);
      // Multisampled HDR target: geometry edges stay clean without a separate AA pass
      const target = sceneTarget(1, new THREE.DepthTexture(1, 1));
      const composer = new EffectComposer(this.renderer, target);
      composer.setPixelRatio(1);
      composer.setSize(size.x, size.y);
      this.renderPass = new RenderPass(this.scene, this.camera);
      composer.addPass(this.renderPass);
      const air = new AirPass(this.camera);
      composer.addPass(air);
      this.airPass = air;
      // Bloom is a wide Gaussian blur; half-resolution cuts all 11 blur passes by 4x pixels with identical look
      const bloom = new GlowPass(
        new THREE.Vector2(Math.max(1, Math.floor(size.x * 0.5)), Math.max(1, Math.floor(size.y * 0.5))),
        0.22,
        0.5,
        0.92
      );
      composer.addPass(bloom);
      const cine = new CinematicPass();
      cine.setSize(size.x, size.y);
      cine.air = air;
      cine.bloom = bloom;
      composer.addPass(cine);
      this.cinePass = cine;
      this.applySectorMood();
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  private sGridToWorld(col: number, row: number): [number, number] {
    return sectorGridToWorld(this.activeSector, col, row);
  }

  private sWorldToGrid(x: number, z: number): [number, number] {
    return sectorWorldToGrid(this.activeSector, x, z);
  }

  private getActiveCoreWorldCenter(): [number, number] {
    if (this.mission) return [this.mission.bucket.pos.x, this.mission.bucket.pos.z];
    if (this.siege) return [this.siege.wagon.pos.x, this.siege.wagon.pos.z];
    const tiles = this.activeSector.coreTiles;
    let sumX = 0;
    let sumZ = 0;
    for (let i = 0; i < tiles.length; i++) {
      const [wx, wz] = sectorGridToWorld(this.activeSector, tiles[i][0], tiles[i][1]);
      sumX += wx;
      sumZ += wz;
    }
    const inv = tiles.length > 0 ? 1 / tiles.length : 1;
    return [sumX * inv, sumZ * inv];
  }

  private serializeActiveTowers(): SavedTower[] {
    return this.towers.map((t) => this.serializeTower(t));
  }

  private serializeTower(t: TowerEntity): SavedTower {
    return {
      col: t.col,
      row: t.row,
      type: t.type,
      tier: t.tier,
      mountKind: t.mountKind,
      worldPos: [t.pos.x, t.pos.y, t.pos.z] as [number, number, number],
      mountNormal: [t.mountNormal[0], t.mountNormal[1], t.mountNormal[2]] as [number, number, number],
      yaw: t.yaw,
      investedScrap: t.investedScrap,
      kills: t.kills,
      damageDealt: t.damageDealt,
    };
  }

  private saveActiveSectorTowers(): void {
    if (this.mapCompleted) return;
    if (this.order) this.orderTowers = this.serializeActiveTowers();
    else this.savedTowers.set(this.activeSector.mapId, this.serializeActiveTowers());
  }

  private giveOrder(id: OrderId | null, towers: SavedTower[] = []): void {
    this.order = id;
    this.rules = rulesOf(id);
    this.orderTowers = towers;
    this.shift.haste = this.rules.recharge;
    this.launchTraps.gravity = this.rules.gravity;
    this.launchTraps.slide = this.rules.waxed ? 1.35 : 1;
    this.glide.set(0, 0, 0);
    this.holdWeapon();
  }

  private holdWeapon(): void {
    this.playerRig.setWeapon(this.activeWeapon);
    if (this.rules.unarmed) this.playerRig.putAway();
  }

  /** Whatever was built for an order is only borrowed */
  private payOrderBack(): void {
    if (!this.pendingRun) this.saveActiveSectorTowers();
    for (const t of this.orderTowers) this.scrap += t.investedScrap;
    for (const t of [...this.towers, ...this.orderTowers]) t.investedScrap = 0;
  }

  private saveGame(): void {
    if (!this.hasActiveRun || this.gameOver) return;
    if (this.pendingRun) {
      // Only what the menus can change; the sector itself was never loaded
      this.pendingRun = {
        ...this.pendingRun,
        savedAt: Date.now(),
        unlockedSectors: Array.from(this.unlockedSectors),
        showcaseAllSectorsUnlocked: this.showcaseAllSectorsUnlocked,
        scrap: this.scrap,
        coreShield: this.coreShield,
        doubleJumpUnlocked: this.mods.doubleJump,
        character: this.shift.who,
        activeWeapon: this.activeWeapon,
        preferredLoadout: [...this.preferredLoadout],
        lockedLoadout: [...this.lockedLoadout],
        unlockedWeapons: Array.from(this.unlockedWeapons),
        unlockedTowers: Array.from(this.unlockedTowers),
        upgradeRanks: { ...this.upgrades.ranks },
      };
      this.commitSave(this.pendingRun);
      return;
    }
    // A stage of a mission begins again from its start, so nothing earned in it may be kept. The same goes for a place
    // that is being given up
    const start = this.waveCheckpoint;
    if ((this.mission || this.siege?.leaving) && this.waveActive && start?.activeMapId === this.activeSector.mapId) {
      this.commitSave({ ...start, savedAt: Date.now() });
      return;
    }
    if (this.mode === 'play') {
      this.saveActiveSectorTowers();
    }

    const savedTowers: Partial<Record<MapId, SavedTower[]>> = {};
    for (const [mapId, list] of this.savedTowers.entries()) {
      savedTowers[mapId] = list.map((t) => ({
        ...t,
        worldPos: [t.worldPos[0], t.worldPos[1], t.worldPos[2]],
        mountNormal: [t.mountNormal[0], t.mountNormal[1], t.mountNormal[2]],
      }));
    }

    const aliens: SavedAlien[] = [];
    // A stage of a mission is saved from its start: what grows there has a mind of its own
    const inWave = this.waveActive && !this.mission;
    if (this.mode === 'play' && inWave) {
      for (const a of this.aliens) {
        if (a.dead || ALIEN_SPECIES[a.species].rooted) continue;
        aliens.push({
          species: a.species,
          x: a.pos.x,
          y: a.pos.y,
          z: a.pos.z,
          hp: a.hp,
          maxHp: a.maxHp,
          yaw: a.yaw,
          routePref: a.routePref,
          lateralBias: a.lateralBias,
          slowAmount: a.slowAmount,
          slowTimer: a.slowTimer,
          stunTimer: a.stunTimer,
          burnTimer: a.burnTimer,
          strain: a.strain,
        });
      }
    }

    const resetCompleted = this.mapCompleted;
    const baseSector = MAP_MAP[this.activeSector.mapId] ?? this.activeSector;
    const [spawnX, spawnZ] = sectorGridToWorld(baseSector, baseSector.playerSpawnTile[0], baseSector.playerSpawnTile[1]);
    const saveMode: SaveGameData['mode'] = this.victory || resetCompleted
      ? 'staging'
      : this.mode === 'play' || this.mode === 'staging' || this.mode === 'upgrades'
      ? this.mode
      : 'staging';

    const data: SaveGameData = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      mode: saveMode,
      activeSectorId: this.activeSector.id,
      activeMapId: this.activeSector.mapId,
      chosenMaps: this.chosenMapsRecord(),
      activeSectorWave: resetCompleted ? 1 : this.activeSectorWave,
      unlockedSectors: Array.from(this.unlockedSectors),
      clearedSectors: Array.from(this.clearedSectors),
      bestGrade: Object.fromEntries(this.bestGrade),
      bestWaves: Object.fromEntries(this.bestWaves),
      showcaseAllSectorsUnlocked: this.showcaseAllSectorsUnlocked,
      lastClearReport: this.lastClearReport,
      difficulty: this.difficulty,
      endless: this.endless,
      order: this.order ? { id: this.order, towers: this.orderTowers } : undefined,
      seen: Array.from(this.seenIntros),
      heard: [...this.radio.log],
      endlessBest: Object.fromEntries(this.endlessBest),
      scrap: this.scrap,
      kills: this.kills,
      score: this.score,
      sectorScrapEarned: resetCompleted ? 0 : this.sectorScrapEarned,
      sectorKills: resetCompleted ? 0 : this.sectorKills,
      sectorElapsedSec: resetCompleted ? 0 : Math.max(0, this.elapsed - this.sectorStartElapsed),
      // The stage begins again, so Crumb gets his courage back with it
      coreHp: resetCompleted ? this.coreMaxHp : this.mission && this.waveActive ? this.coreMaxHp : this.coreHp,
      coreShield: resetCompleted ? this.mods.coreMaxShield : this.coreShield,
      waveActive: resetCompleted ? false : inWave,
      wavePrepRemaining: resetCompleted ? XenocryptEngine.INITIAL_WAVE_PREP_SECONDS : this.wavePrepRemaining,
      wavePrepDuration: resetCompleted ? XenocryptEngine.INITIAL_WAVE_PREP_SECONDS : this.wavePrepDuration,
      waveClock: resetCompleted ? 0 : this.waveClock,
      activeWaveHpScale: this.activeWaveHpScale,
      activeWaveSpeedScale: this.activeWaveSpeedScale,
      activeWaveBountyScale: this.activeWaveBountyScale,
      spawnQueue: !resetCompleted && inWave ? this.spawnQueue.map((item) => ({ ...item })) : [],
      aliens: resetCompleted ? [] : aliens,
      playerPos: resetCompleted
        ? [spawnX, getSectorTerrain(baseSector).heightAt(spawnX, spawnZ), spawnZ]
        : [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      playerYaw: resetCompleted ? -baseSector.playerStartYaw : this.playerYaw,
      camYaw: resetCompleted ? baseSector.playerStartYaw : this.camYaw,
      camPitch: this.camPitch,
      playerHp: resetCompleted ? this.playerMaxHp : this.playerHp,
      doubleJumpUnlocked: this.mods.doubleJump,
      character: this.shift.who,
      activeWeapon: this.activeWeapon,
      preferredLoadout: [...this.preferredLoadout],
      lockedLoadout: [...this.lockedLoadout],
      unlockedWeapons: Array.from(this.unlockedWeapons),
      unlockedTowers: Array.from(this.unlockedTowers),
      found: resetCompleted ? nothingFound() : { guns: [...this.found.guns], traps: [...this.found.traps], after: [...this.found.after] },
      upgradeRanks: { ...this.upgrades.ranks },
      mended: mendedMaps(),
      savedTowers,
    };

    this.commitSave(data);
  }

  private commitSave(data: SaveGameData): void {
    this.lastSave = data;
    writeSaveGame(data);
    this.savedGameSummary = buildSaveSummary(data);
  }

  /** Everything the menus show about a run: no sector, towers or aliens */
  private restoreProgress(data: SaveGameData): void {
    this.unlockedSectors = new Set<SectorId>(data.unlockedSectors);
    this.unlockedSectors.add('airlock');
    this.clearedSectors = new Set<SectorId>(data.clearedSectors);
    this.bestGrade = new Map(Object.entries(data.bestGrade) as Array<[MapId, 'S' | 'A' | 'B' | 'C']>);
    this.bestWaves = new Map(Object.entries(data.bestWaves) as Array<[MapId, number]>);
    this.chosenMaps = new Map(Object.entries(data.chosenMaps) as Array<[SectorId, MapId]>);
    // A run in the middle of a map stays on it, whichever map is the main one by now
    this.chosenMaps.set(data.activeSectorId, data.activeMapId);
    this.showcaseAllSectorsUnlocked = Boolean(data.showcaseAllSectorsUnlocked);
    this.lastClearReport = data.lastClearReport ?? null;
    this.savedTowers = new Map<MapId, SavedTower[]>();
    for (const [mapId, list] of Object.entries(data.savedTowers) as Array<[MapId, SavedTower[]]>) {
      if (Array.isArray(list)) {
        this.savedTowers.set(
          mapId,
          list.map((t) => ({
            ...t,
            worldPos: [t.worldPos[0], t.worldPos[1], t.worldPos[2]],
            mountNormal: [t.mountNormal[0], t.mountNormal[1], t.mountNormal[2]],
          }))
        );
      }
    }

    this.upgrades.reset();
    for (const node of ALL_UPGRADES) {
      const rank = data.upgradeRanks[node.id];
      if (typeof rank === 'number' && Number.isFinite(rank)) {
        this.upgrades.ranks[node.id] = Math.max(0, Math.min(node.maxRank, Math.floor(rank)));
      }
    }
    setMended(Array.isArray(data.mended) ? data.mended : []);
    this.refreshMods();

    this.unlockedWeapons = new Set<WeaponId>(data.unlockedWeapons.length > 0 ? data.unlockedWeapons : ['pistol']);
    this.unlockedWeapons.add('pistol');
    this.unlockedTowers = new Set<TowerType>(data.unlockedTowers.length > 0 ? data.unlockedTowers : STARTING_TOWERS);
    this.found = { ...nothingFound(), ...data.found };
    // Saves from when things lay elsewhere: whoever has held a sector, or part of it, has what is found there by then
    this.pickUp((f) => this.clearedSectors.has(f.sector) || (f.sector === data.activeSectorId && typeof f.when === 'number' && f.when < data.activeSectorWave), false);
    this.putOnShift(isCharacter(data.character) ? data.character : 'patch', data.activeWeapon);
    if (data.preferredLoadout) {
      this.preferredLoadout = this.normalizeLoadout(data.preferredLoadout, true);
    } else {
      const own = this.shift.def.weapon;
      const alt = data.activeWeapon !== own && this.isWeaponUnlocked(data.activeWeapon) ? data.activeWeapon : null;
      this.preferredLoadout = this.normalizeLoadout([own, alt], true);
    }
    if (data.lockedLoadout) {
      this.lockedLoadout = this.normalizeLoadout(data.lockedLoadout, false);
    } else {
      this.lockedLoadout = [...this.preferredLoadout];
    }
    if (!this.isWeaponEquipped(this.activeWeapon)) {
      this.activeWeapon = this.lockedLoadout[0];
      this.holdWeapon();
    }
    this.airJumpAvailable = this.mods.doubleJump;

    this.difficulty = data.difficulty && data.difficulty in DIFFICULTY_MAP ? data.difficulty : 'custodian';
    this.endless = Boolean(data.endless);
    this.giveOrder(isOrder(data.order?.id) ? data.order.id : null, Array.isArray(data.order?.towers) ? data.order.towers : []);
    this.seenIntros = new Set(data.seen ?? []);
    this.endlessBest = new Map(Object.entries(data.endlessBest ?? {}) as Array<[MapId, number]>);
    this.scrap = Math.max(0, data.scrap);
    this.kills = Math.max(0, Math.round(data.kills));
    this.score = Math.max(0, data.score);
    this.sectorScrapEarned = Math.max(0, data.sectorScrapEarned ?? 0);
    this.sectorKills = Math.max(0, Math.round(data.sectorKills ?? 0));
    this.sectorSewn = [];
    this.sectorStartElapsed = this.elapsed - Math.max(0, data.sectorElapsedSec ?? 0);
  }

  private restoreFromSave(data: SaveGameData): void {
    if (data.mode === 'play') this.headIn();
    this.pendingRun = null;
    this.gameOver = false;
    this.victory = false;
    this.paused = false;
    this.sound.setPaused(false);
    this.restoreProgress(data);
    this.loadSectorWorld(data.activeMapId, {
      savePrevious: false,
      restoreTowers: true,
      unlockGear: false,
      wave: data.activeSectorWave,
    });
    this.countHeld();
    this.countReading();

    this.coreHp = Math.max(1, Math.min(this.coreMaxHp, data.coreHp));
    this.coreShield = Math.max(0, Math.min(this.mods.coreMaxShield, data.coreShield ?? 0));

    const maxWaves = this.endless ? 9999 : this.activeSector.waves.length;
    this.activeSectorWave = Math.max(1, Math.min(maxWaves, Math.round(data.activeSectorWave)));
    this.wave = this.activeSectorWave;
    this.waveActive = Boolean(data.waveActive);
    this.wavePrepRemaining = Math.max(0, data.wavePrepRemaining ?? 0);
    this.wavePrepDuration = Math.max(0, data.wavePrepDuration ?? 0);
    this.lastPrepBeepSec = Math.ceil(this.wavePrepRemaining);
    this.waveClock = Math.max(0, data.waveClock ?? 0);
    this.activeWaveHpScale = data.activeWaveHpScale > 0 ? data.activeWaveHpScale : 1;
    this.activeWaveSpeedScale = data.activeWaveSpeedScale > 0 ? data.activeWaveSpeedScale : 1;
    this.activeWaveBountyScale = data.activeWaveBountyScale > 0 ? data.activeWaveBountyScale : 1;
    this.spawnQueue = this.waveActive
      ? data.spawnQueue.map((item, i) => {
          const gates = gatesForWave(this.activeSector, this.activeSectorWave);
          return { ...item, gate: item.gate !== undefined && gates.includes(item.gate) ? item.gate : gates[i % gates.length] };
        })
      : [];

    if (this.mission) {
      this.waveActive = false;
      this.wavePrepRemaining = 0;
      this.mission.prepare(this.activeSectorWave, true);
      this.syncPathfinder();
    }

    if (this.siege && this.waveActive) this.siege.begin();

    // A map rebuilt since then may have a pit where he stood: he starts at the entrance instead
    if (this.terrain.isWalkable(data.playerPos[0], data.playerPos[2])) this.playerPos.fromArray(data.playerPos);
    this.playerPos.y = Math.max(this.playerPos.y, this.groundY(this.playerPos.x, this.playerPos.z));
    this.playerRig.root.position.copy(this.playerPos);
    this.playerYaw = data.playerYaw;
    this.camYaw = data.camYaw;
    this.camPitch = THREE.MathUtils.clamp(data.camPitch, -0.65, 1.0);
    this.playerHp = Math.max(1, Math.min(this.playerMaxHp, data.playerHp));
    this.snapCameraNextFrame = true;

    if (this.waveActive) {
      const gates = gatesForWave(this.activeSector, this.activeSectorWave);
      data.aliens.forEach((al, i) => {
        // The deck under it is gone since the map was rebuilt: it comes in again through a gate
        if (!ALIEN_SPECIES[al.species].flying && !this.terrain.isWalkable(al.x, al.z)) {
          this.spawnQueue.unshift({ species: al.species, strain: al.strain ?? null, spawnAt: this.waveClock, gate: gates[i % gates.length] });
          return;
        }
        const entity = this.spawnAlien(al.species, al.x, al.z, al.strain ?? null);
        entity.pos.y = al.y;
        entity.maxHp = Math.max(1, al.maxHp || entity.maxHp);
        entity.hp = Math.max(1, Math.min(entity.maxHp, al.hp));
        entity.yaw = al.yaw;
        entity.routePref = al.routePref;
        entity.lateralBias = al.lateralBias;
        entity.slowAmount = al.slowAmount;
        entity.slowTimer = al.slowTimer;
        entity.stunTimer = al.stunTimer;
        entity.burnTimer = al.burnTimer;
        entity.rig.root.position.set(al.x, al.y, al.z);
        entity.rig.root.rotation.y = al.yaw;
      });
    }

    this.radio.restore(data.heard ?? []);
    this.savedGameSummary = buildSaveSummary(data);
    this.autoSaveTimer = 0;

    this.setMode(data.mode);
    this.hasActiveRun = true;
    this.fetchTalk();
    this.quietTalk();
    this.refreshGates();
    // Saves from before breaches were solid may have left Patch inside one
    this.movePlayerOnTerrain(this.playerPos.x, this.playerPos.z);
    this.playerRig.root.position.copy(this.playerPos);

    const place = this.waveActive ? `${this.whereAbouts()}, wave ${this.activeSectorWave}` : this.whereAbouts();
    this.showBanner(data.mode === 'play' ? place : 'Welcome back', '#4effc6');
  }

  /** What to call this place: a siege goes by the name of the ground it stands on now */
  private whereAbouts(): string {
    const siege = this.activeSector.siege;
    return siege && !this.endless ? siege.acts[actOfWave(siege, this.activeSectorWave)].title : this.activeSector.shortName;
  }

  public continueSavedGame(): void {
    this.sound.unlock();
    const saved = loadSaveGame();
    if (!saved) {
      this.startFreshGame();
      return;
    }
    this.restoreFromSave(saved);
    this.emitHud();
  }

  /** Shows the saved run in the menus straight away; its sector loads only once the player goes back in */
  public previewSavedRun(): void {
    const saved = loadSaveGame();
    if (!saved) return;
    this.restoreProgress(saved);
    this.coreShield = Math.max(0, Math.min(this.mods.coreMaxShield, saved.coreShield ?? 0));
    this.pendingRun = saved;
    this.hasActiveRun = true;
  }

  /** Every stain is gone at once */
  private mopUp(): void {
    this.hits.clear();
    for (const d of this.decals) {
      this.gameplayGroup.remove(d.mesh);
      if (d.glowMesh) this.gameplayGroup.remove(d.glowMesh);
    }
    this.decals = [];
  }

  private clearActiveCombatEntities(): void {
    this.coreBreachTimer = 0;
    this.clearAliens();
    for (const p of this.projectiles) this.gameplayGroup.remove(p.mesh);
    this.projectiles = [];
    for (const v of this.vortices) {
      this.gameplayGroup.remove(v.mesh);
      this.gameplayGroup.remove(v.ring);
    }
    this.vortices = [];
    for (const b of this.beams) this.gameplayGroup.remove(b.mesh);
    this.beams = [];
    this.lightningPool.clear();
    this.resetAcidPods(true);
    for (const s of this.shockwaves) this.gameplayGroup.remove(s.mesh);
    this.shockwaves = [];
    for (const pf of this.puffs) this.gameplayGroup.remove(pf.sprite);
    this.puffs = [];
    this.mopUp();
    this.floatingTexts = [];
    this.particleCount = 0;
    this.particleMesh.count = 0;
    this.particleDirty = true;
    this.laserBeamMesh.visible = false;
    this.laserBeamCore.visible = false;
    this.spawnQueue = [];
    this.waveActive = false;
    this.stageWon = false;
    this.wavePrepRemaining = 0;
    this.wavePrepDuration = 0;
    this.standUp();
  }

  /** Whoever lay broken on the deck is on their feet again */
  private standUp(): void {
    this.playerDownTimer = 0;
    this.playerUnder = null;
    this.playerRig.root.rotation.x = 0;
  }

  private loadSectorWorld(
    mapId: MapId,
    opts?: { savePrevious?: boolean; restoreTowers?: boolean; unlockGear?: boolean; wave?: number; reuse?: boolean }
  ): void {
    const savePrev = opts?.savePrevious ?? true;
    const restoreTowers = opts?.restoreTowers ?? true;
    const unlockGear = opts?.unlockGear ?? true;
    let nextSector = MAP_MAP[mapId] ?? MAP_MAP.airlock;
    this.sectorHeldTimer = 0;
    this.newcomer = null;
    this.mapCompleted = false;
    this.cineSealed = false;
    this.pendingRun = null;
    // What stands behind the title is taken over as it is: building a map takes seconds
    const standing = (this.titleWorldReady || Boolean(opts?.reuse)) && this.builtAs === this.buildKey(nextSector);
    this.titleWorldReady = false;

    if (savePrev && this.mode === 'play') {
      this.saveActiveSectorTowers();
    }

    this.clearRemoveHighlight();
    this.mission?.dispose();
    this.mission = null;
    if (!standing) {
      this.siege?.dispose();
      this.siege = null;
    }
    this.clearActiveCombatEntities();
    for (const tw of this.towers) {
      this.gameplayGroup.remove(tw.rig.root);
      tw.ammoCounter?.dispose();
      disposeTowerRig(tw.rig);
    }
    this.towers = [];
    this.aimedTowerId = null;
    this.hoveredRemoveTowerId = null;
    this.selectedBuild = null;
    this.removeMode = false;
    this.hideBuildPreviews();

    this.overview = null;
    // On a map of several acts it is the present act that stands
    if (standing) nextSector = this.activeSector;
    else {
      this.razeMap();
      this.activeSector = nextSector;
      this.raiseMap(nextSector);
    }
    this.gateKey = '';
    this.openNote = null;
    this.openJob = false;
    this.dropReel();
    this.interactTarget = null;
    this.crewNotes.place(nextSector.mapId, this.sectorDungeon!.notes);
    this.layOutLoose();
    this.settleLife();
    this.settleGuests();

    if (standing) {
      this.freshenMap();
      this.siege?.prepare(opts?.wave ?? 1, false);
    } else {
      this.lightPool.captureLights(this.dungeon.group, { excludeRoot: this.lab.group });
      this.chartFlightSpace();
      if (nextSector.siege) this.layOutSiege(opts?.wave ?? 1);
      else this.pathfinder.configureForSector(nextSector);
      // Also what is not to be seen yet, such as the cracks in a core that has been hurt
      this.compileBackdrop();
    }
    nextSector = this.activeSector;

    // Position Patch cleanly at this sector's spawn terrace
    const [px, pz] = sectorGridToWorld(nextSector, nextSector.playerSpawnTile[0], nextSector.playerSpawnTile[1]);
    this.playerPos.set(px, this.groundY(px, pz), pz);
    this.lastSafePos.copy(this.playerPos);
    this.caretaker.place(this.shift.who !== 'patch');
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.airJumpAvailable = false;
    this.coyoteTimer = 0;
    this.camYaw = nextSector.playerStartYaw;
    this.playerYaw = -nextSector.playerStartYaw;
    this.camPitch = THREE.MathUtils.clamp(
      THREE.MathUtils.degToRad(this.settings.gameplay.cameraDefaultPitch),
      -0.65,
      1.0
    );
    this.snapCameraNextFrame = true;
    this.camera.far = 1600;
    this.camera.updateProjectionMatrix();

    // Update core stats scaled cleanly for sector difficulty
    this.coreMaxHp = 250 + nextSector.index * 50;
    this.coreHp = this.coreMaxHp;
    this.refreshMods();
    this.coreShield = this.mods.coreMaxShield;
    this.playerHp = this.playerMaxHp;
    this.playerSlowAmount = 0;
    this.playerSlowTimer = 0;
    this.playerCorrodeTimer = 0;
    this.playerInPool = 'none';

    // Reset active prop timers
    this.shutterActiveTimer = 0;
    this.airlockVentTimer = 0;
    this.cargoDropActive = false;
    this.cargoDropImpactDone = false;
    this.cargoDropHitIds.clear();
    this.cryoValveTimer = 0;
    this.turretOverchargeTimer = 0;

    if (unlockGear) {
      this.found = nothingFound();
      // For the last stand, and off the ship, everything there is comes along
      if (nextSector.isFinale || nextSector.mission) this.pickUp(() => true, false);
      else this.pickUp(readyIn(nextSector.id));
    }

    if (restoreTowers) {
      const saved = this.order ? this.orderTowers : this.savedTowers.get(nextSector.mapId);
      if (saved && saved.length > 0) {
        for (const s of saved) {
          // Saves from before a map was rebuilt may have a trap where a wall, a pit or a drone door now is: refund it
          if (!this.savedTowerFits(s)) {
            this.scrap += s.investedScrap;
            continue;
          }
          const tw = this.placeTowerInternal(
            s.col,
            s.row,
            s.type,
            s.tier,
            s.mountKind,
            s.worldPos,
            s.mountNormal,
            s.yaw,
            s.investedScrap
          );
          tw.kills = s.kills;
          tw.damageDealt = s.damageDealt;
        }
      }
    }
    this.syncPathfinder();
    if (nextSector.mission) {
      this.mission = new Mission(this.createMissionHost());
      this.mission.prepare(1, true);
      this.standAtCamp();
    }
    this.updateBuildSurfaceVisuals();
  }

  /** What the map that stands was built as; another map, or the same one after a repair, has to be built anew */
  private builtAs = '';

  private buildKey(map: SectorDef, levers = this.gains.levers): string {
    return `${map.mapId} ${isMended(map.mapId)} ${levers}`;
  }

  /** The map that is chosen on the deck plan */
  private expected: SectorDef | null = null;
  private readonly ahead = new BuildAhead((map) => this.layOutAndRaise(map));

  /** The deck plan says which sector the player is about to go to */
  public expectSector(id: SectorId): void {
    this.expected = this.isSectorUnlocked(id) ? this.mapFor(id) : null;
  }

  /** Behind the deck plan the chosen map is built little by little, see `BuildAhead` */
  private buildAhead(): void {
    const { mending } = this;
    if (mending && this.director.id === 'mending') {
      // While one watches Patch at work the map is built anew behind it. The hill is not: its acts share the ground one stands on
      const map = this.activeSector;
      if (!map.siege && this.mendFilm.running) asMended(mending.map, () => this.ahead.goOn(map, this.buildKey(map, mendGains().levers)));
      return;
    }
    if (this.mode === 'play' || this.mode === 'title') return this.ahead.drop();
    const map = this.expected;
    if (this.mode !== 'staging' || !map) return;
    const key = this.buildKey(map);
    // It stands already, or it is the siege that stands: all its acts share one ground, which somebody may go back to
    if ((this.titleWorldReady && this.builtAs === key) || (map.siege && map.siege === this.activeSector.siege)) return;
    this.ahead.goOn(map, key);
  }

  /** The ground of a map and all that stands on it, without touching the map that is there now */
  private *layOutAndRaise(map: SectorDef): Steps<RaisedMap> {
    if (map.siege) {
      // Also the ground of the first act, which is laid as soon as somebody goes there
      for (const which of [map.siege.built, map.siege.acts[0].sector]) while (!readyGround(which, 4)) yield;
    } else yield* layOut(map);
    const ground = groundOf(map);
    const before = ground.listObstacles();
    try {
      const dungeon = yield* raiseSectorDungeon(this.tex, map);
      if (seenFromOutside(map)) this.exterior ??= new ExteriorSet(this.studioEnv?.texture ?? null);
      return { dungeon, furniture: ground.listObstacles() };
    } finally {
      // Perhaps it is this map that stands, with doors shut in it, and it is played on after all
      ground.setObstacles(before);
    }
  }

  /** Builds a map with everything that belongs to it for good. This is what takes seconds. */
  private raiseMap(map: SectorDef): void {
    const { dungeon, furniture } = this.ahead.take(map, this.buildKey(map));
    this.sectorDungeon = dungeon;
    this.terrain = getSectorTerrain(map);
    this.terrain.setObstacles(furniture);
    this.dungeon = this.sectorDungeon;
    this.sectorDungeon.lake?.setQuality(this.settings.graphics.water);
    this.sectorDungeon.lake?.survey(this.terrain);
    this.sound.setHums(this.sectorDungeon.hums);
    this.applySectorMood();
    this.scene.add(this.dungeon.group);
    this.sectorProps = createSectorProps(this.tex, map, this.gains.levers);
    this.shipProps = this.sectorProps;
    this.dungeon.group.add(this.shipProps.group);
    if (map.siege) {
      this.siegeFurniture = this.terrain.listObstacles();
      this.hillRailings = map.mapId === 'hill' ? buildHillRailings(this.terrain, map) : null;
      this.pathfinder.forgetFloors();
    } else {
      this.hillRailings = null;
    }
    if (seenFromOutside(map)) {
      // The end is seen from outside. Built now, while everybody is waiting anyway
      this.exterior ??= new ExteriorSet(this.studioEnv?.texture ?? null);
      if (map.mission || this.crumbToCome) {
        this.exterior.guest();
        this.exterior.hideGuest();
      }
      void this.renderer.compileAsync(this.exterior.scene, this.camera);
      if (this.crumbToCome && (map.isFinale || map.id === 'guest')) void this.renderer.compileAsync(this.openCupboard().scene, this.camera);
    }
    this.builtAs = this.buildKey(map);
  }

  /** Whether the film in which Patch finds somebody in his mop bucket is still to be shown */
  private get crumbToCome(): boolean {
    return !this.seenIntros.has(CRUMB_FILM) && !this.clearedSectors.has('guest');
  }

  private openCupboard(): CupboardSet {
    this.cupboard ??= new CupboardSet(this.tex, this.studioEnv?.texture ?? null, {
      sneeze: () => this.sound.playCrumbSneeze(this.cupboard!.heard),
      hum: () => this.sound.playCrumbHum(this.cupboard!.heard),
    });
    return this.cupboard;
  }

  /** Who lives in the broom cupboard: after the finale, or before the first landing */
  private playCrumbFilm(onEnd: () => void): void {
    if (!this.crumbToCome) return onEnd();
    this.seenIntros.add(CRUMB_FILM);
    this.radio.clear();
    this.director.play(
      crumbScene(this.cineHost, this.openCupboard().view, this.guestView(), () => {
        this.exterior?.hideGuest();
        this.cupboard?.dispose();
        this.cupboard = null;
        onEnd();
      })
    );
  }

  /** The living ship under the keel, for whoever makes a film of it */
  private guestView(): GuestView {
    this.exterior ??= new ExteriorSet(this.studioEnv?.texture ?? null);
    const set = this.exterior;
    const biscuit = set.guest();
    return {
      hold: (k) => void (biscuit.hold = k),
      named: (yes) => biscuit.named(yes),
      drift: (x, y, z) => void biscuit.group.position.copy(set.berth).add(new THREE.Vector3(x, y, z)),
      berth: set.berth,
      face: () => biscuit.face(new THREE.Vector3()),
    };
  }

  /** Hands back everything the map held on the graphics card */
  private razeMap(): void {
    this.outOfSight.forget();
    this.lightPool.releaseRoot(this.dungeon.group);
    this.scene.remove(this.dungeon.group);
    this.sectorProps?.dispose();
    this.sectorProps = null;
    this.sectorDungeon?.dispose();
    this.sectorDungeon = null;
  }

  /** The skirmish behind the title leaves nothing behind in the map it was fought in */
  private freshenMap(): void {
    this.shipProps.reset();
    this.dungeon.setShutterClosed(false);
    this.pathfinder.setShutterClosed(false);
    this.resetAcidPods(true);
    this.sectorDungeon!.forgetHarm();
    this.cleanupSwarm.setHatches(this.dungeon.droneHatches, this.flightSpace);
    this.pathfinder.forgetFights();
    this.siege?.boats.reset();
  }

  private siege: Siege | null = null;
  /** What stands about on a map of several acts, doors not counted */
  private siegeFurniture: Obstacle[] = [];

  /** On a map of several acts: the ground, the heart and the lights as they are before this wave */
  private layOutSiege(wave: number): void {
    const { siege } = this.activeSector;
    if (!siege) return;
    this.siege = new Siege(this.createSiegeHost(siege));
    this.siege.prepare(wave, true);
  }

  /** The ground of another act of a siege. What stood on ground that is gone is paid back in full. */
  private layAct(act: number, shut: TownGate[]): void {
    const siege = this.activeSector.siege!;
    const { sector } = siege.acts[act];
    this.activeSector = sector;
    layGround(groundsOf(siege), sector);
    this.sectorDungeon?.lake?.survey(this.terrain);
    this.furnish(this.terrain, siege, sector, shut);
    const rails = this.hillRailings
      ? act === 0
        ? [...this.hillRailings, ...buildCausewayRailings(sector)]
        : this.hillRailings
      : undefined;
    this.pathfinder.configureForSector(sector, rails);
    this.overview = null;
    this.gateKey = '';
    this.refreshGates();
    let back = 0;
    const gone = this.towers.filter((t) => !this.savedTowerFits(this.serializeTower(t)));
    for (const t of gone) {
      back += t.investedScrap;
      this.dropTower(t);
    }
    if (back > 0) {
      this.scrap += back;
      this.showBanner(`${gone.length} ${gone.length === 1 ? 'defense' : 'defenses'} refunded (+${back} scrap)`, '#ffd166');
    }
    this.syncPathfinder();
    this.recomputeCorpsePileHeights();
  }

  /** What stands about on the ground of an act, and its doors */
  private furnish(ground: SectorTerrain, siege: SiegeDef, sector: SectorDef, shut: TownGate[]): SectorTerrain {
    const doors = siege.gates.flatMap((g) => {
      const [x, z] = sectorGridToWorld(sector, ...g.at);
      return gateObstacles(sector, g, ground.heightAt(x, z), !shut.includes(g));
    });
    ground.setObstacles([...this.siegeFurniture, ...doors]);
    return ground;
  }

  /** The ground of the later acts, and the ways over it, are worked out while nobody needs them yet: a little in every frame */
  private layAhead(siege: SiegeDef): void {
    for (const { sector, open } of siege.acts) {
      const ground = readyGround(sector, 3);
      if (!ground || !this.pathfinder.readyFloor(sector, () => this.furnish(ground, siege, sector, siege.gates.filter((g) => !open.includes(g.id))), 3)) return;
    }
  }

  private dropTower(t: TowerEntity): void {
    this.gameplayGroup.remove(t.rig.root);
    t.ammoCounter?.dispose();
    disposeTowerRig(t.rig);
    this.towers = this.towers.filter((o) => o !== t);
    if (this.aimedTowerId === t.id) this.aimedTowerId = null;
    if (this.hoveredRemoveTowerId === t.id) this.hoveredRemoveTowerId = null;
  }

  private readonly sightDir = new THREE.Vector3();

  private createSiegeHost(def: SiegeDef): SiegeHost {
    const m = this.createMissionHost();
    return {
      ...m,
      def,
      dungeon: this.sectorDungeon!,
      film: (scene) => this.director.play(scene),
      filming: () => this.director.active,
      lay: (act, shut) => this.layAct(act, shut),
      send: (species, gate, tough) => {
        const a = this.spawnAlien(species, undefined, undefined, null, gate);
        a.maxHp *= tough;
        a.hp = a.maxHp;
        return a;
      },
      grow: (species, x, z) => this.spawnAlien(species, x, z),
      sight: () => ({ from: this.camera.position, dir: this.camera.getWorldDirection(this.sightDir) }),
      who: () => this.shift.who,
      mended: () => isMended(this.activeSector.mapId),
      ends: () => !this.endless,
      sew: (patch) => this.sewing.add(patch),
      cheapen: (share) => {
        this.activeWaveBountyScale *= share;
      },
      pay: (scrap) => {
        this.scrap += scrap;
        this.sectorScrapEarned += scrap;
      },
      makeWay: (x, z, r) => {
        for (const t of this.towers) {
          if (t.mountKind !== 'floor' || !TOWER_MAP[t.type].blocksGround || Math.hypot(t.pos.x - x, t.pos.z - z) > r + getTowerFootprintSpec(t.type).radius * 0.7) continue;
          this.scrap += t.investedScrap;
          this.showBanner(`Out of the way: ${TOWER_MAP[t.type].name}. +${t.investedScrap} scrap`, '#ffd166');
          this.sound.playSalvage();
          this.dropTower(t);
          this.syncPathfinder();
        }
      },
      rescue: (x, z) => {
        this.playerPos.set(x, this.groundY(x, z), z);
        this.lastSafePos.copy(this.playerPos);
        this.playerVelY = 0;
        this.snapCameraNextFrame = true;
      },
      splash: (x, y, z, size) => this.liquidSplash.splash('water', x, y, z, size),
      slowMotion: (seconds) => {
        this.slowMo = Math.max(this.slowMo, seconds);
      },
    };
  }

  /** Next to the bucket, looking the way the mission goes */
  private standAtCamp(): void {
    const m = this.mission!;
    const [x, z] = m.spawnSpot();
    this.playerPos.set(x, this.groundY(x, z), z);
    this.lastSafePos.copy(this.playerPos);
  }

  /** Whether a trap from a save still has its deck, wall or roof on the map as it is today */
  private savedTowerFits(s: SavedTower): boolean {
    const [x, y, z] = s.worldPos;
    const { breaches } = this.sectorDungeon!;
    if (s.mountKind === 'floor') {
      const fp = getTowerFootprintSpec(s.type);
      return (
        this.terrain.isWalkable(x, z) &&
        Math.abs(this.terrain.heightAt(x, z) - y) < 0.3 &&
        this.terrain.isLevel(sampleFootprintPoints(x, z, s.yaw, fp), 0.3) &&
        !this.dungeon.propColliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius + fp.radius * 0.8) &&
        [[x, z] as [number, number], ...sampleFootprintPoints(x, z, s.yaw, fp)].every(([px, pz]) => this.terrain.propDistance(px, pz, y + 0.05, y + 2.2, 0.5) > 0) &&
        !breaches.refuses(x, z, fp.radius * 0.8)
      );
    }
    if (s.mountKind === 'ceiling') {
      if (!this.terrain.isWalkable(x, z)) return false;
      this.raycaster.set(new THREE.Vector3(x, y - 1, z), new THREE.Vector3(0, 1, 0));
      const above = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false)[0];
      return Boolean(above) && Math.abs(above.point.y - y) < 0.4;
    }
    return (
      Math.abs(this.terrain.wallDistance(x, z)) < 1.6 &&
      y > this.groundY(x, z, y - 2) + 0.8 &&
      this.sectorDungeon!.wallStandoff(x, y, z, s.mountNormal[0], s.mountNormal[2]) <= MAX_WALL_RELIEF &&
      !breaches.blocksPoint(x, y, z, 0.3) &&
      !this.dungeon.droneHatches.some((h) => trapHitsBay(h, x, y, z))
    );
  }

  public isSectorUnlocked(id: SectorId): boolean {
    if (this.showcaseAllSectorsUnlocked) return true;
    if (this.unlockedSectors.has(id)) return true;
    const def = SECTOR_MAP[id];
    if (!def) return false;
    if (def.defaultUnlocked) return true;
    return def.requiresSectors.every((req) => this.clearedSectors.has(req));
  }

  private getRecommendedNextSector(): SectorId | null {
    for (const id of [...SECTOR_ORDER, ...MISSIONS.map((m) => m.id)]) {
      if (!this.clearedSectors.has(id) && this.isSectorUnlocked(id)) return id;
    }
    return this.clearedSectors.has('atrium') ? 'atrium' : null;
  }

  /** The map Deploy goes to in a sector */
  private mapFor(sectorId: SectorId): SectorDef {
    const id = this.chosenMaps.get(sectorId);
    const chosen = id && MAP_MAP[id];
    return chosen && !chosen.retired ? chosen : mainMap(sectorId);
  }

  private chosenMapsRecord(): Partial<Record<SectorId, MapId>> {
    return Object.fromEntries([...this.chosenMaps].filter(([sectorId, mapId]) => mapId !== mainMap(sectorId).mapId));
  }

  /** Picks the map a sector will be played on. Nothing loads until the player deploys. */
  public chooseMap(mapId: MapId): void {
    const def = MAP_MAP[mapId];
    if (!def || def.retired || this.mapFor(def.id) === def) return;
    this.chosenMaps.set(def.id, mapId);
    if (this.pendingRun) this.pendingRun = { ...this.pendingRun, chosenMaps: this.chosenMapsRecord() };
    this.sound.playUiClick();
    this.saveGame();
    this.emitHud();
  }

  private savedTowerCount(m: SectorDef): number {
    if (m.mapId === this.activeSector.mapId && this.hasActiveRun && !this.pendingRun && !this.order && !this.mapCompleted) {
      return this.towers.length;
    }
    return this.savedTowers.get(m.mapId)?.length ?? 0;
  }

  private savedTowerScrap(m: SectorDef): number {
    if (m.mapId === this.activeSector.mapId && this.hasActiveRun && !this.pendingRun && !this.order && !this.mapCompleted) {
      return this.towers.reduce((sum, t) => sum + t.investedScrap, 0);
    }
    return (this.savedTowers.get(m.mapId) ?? []).reduce((sum, t) => sum + t.investedScrap, 0);
  }

  private isMapInProgress(m: SectorDef): boolean {
    if (!this.hasActiveRun) return false;
    if (this.pendingRun) {
      return (
        this.pendingRun.activeMapId === m.mapId &&
        !this.pendingRun.order &&
        (this.pendingRun.activeSectorWave > 1 || this.pendingRun.waveActive)
      );
    }
    return (
      this.activeSector.mapId === m.mapId &&
      !this.order &&
      !this.mapCompleted &&
      (this.activeSectorWave > 1 || this.waveActive)
    );
  }

  /** Best wave count over all maps of a sector */
  private sectorBestWaves(sectorId: SectorId): number {
    return MAPS.reduce((best, m) => (m.id === sectorId ? Math.max(best, this.bestWaves.get(m.mapId) ?? 0) : best), 0);
  }

  private buildSectorSummaries(): SectorSummaryHud[] {
    const recNext = this.getRecommendedNextSector();
    return [...SECTORS, ...MISSIONS].map((first) => {
      const s = this.mapFor(first.id);
      return {
        id: s.id,
        index: s.index,
        name: s.name,
        shortName: s.shortName,
        subtitle: s.subtitle,
        accentColor: s.accentColor,
        ceilingHeight: s.ceilingHeight,
        waveCount: s.waves.length,
        bestGrade: this.bestGrade.get(s.mapId) ?? null,
        bestWavesCleared: this.bestWaves.get(s.mapId) ?? 0,
        unlocked: this.isSectorUnlocked(s.id),
        cleared: this.clearedSectors.has(s.id),
        isCurrent: s.id === (this.pendingRun?.activeSectorId ?? this.activeSector.id),
        isRecommendedNext: s.id === recNext,
        isFinale: s.isFinale,
        savedTowers: this.savedTowerCount(s),
        savedTowerScrap: this.savedTowerScrap(s),
        inProgress: this.isMapInProgress(s),
        walkableSqm: s.walkableSqm,
        bboxSqm: s.bboxSqm,
        deckX: s.deckX,
        deckY: s.deckY,
        deckW: s.deckW,
        deckH: s.deckH,
        connections: s.connections,
        enemyPreview: s.enemyPreview,
        ...gearOf(s.id),
        propLabels: s.props.map((p) => p.label),
        hasSpaceWindows: s.hasSpaceWindows,
        hasHullAliens: s.hasHullAliens,
        mapId: s.mapId,
        maps: mapsOf(s.id).map((m) => ({
          id: m.mapId,
          name: m.mapName,
          blurb: m.mapBlurb,
          waveCount: m.waves.length,
          bestGrade: this.bestGrade.get(m.mapId) ?? null,
          bestWavesCleared: this.bestWaves.get(m.mapId) ?? 0,
          endlessBest: this.endlessBest.get(m.mapId) ?? 0,
          savedTowers: this.savedTowerCount(m),
          savedTowerScrap: this.savedTowerScrap(m),
          inProgress: this.isMapInProgress(m),
          chosen: m === s,
        })),
      };
    });
  }

  public setShowcaseUnlockAllSectors(unlocked: boolean): void {
    this.showcaseAllSectorsUnlocked = unlocked;
    if (unlocked) {
      for (const id of [...SECTOR_ORDER, ...MISSIONS.map((m) => m.id)]) this.unlockedSectors.add(id);
    }
    this.sound.playUiClick();
    this.saveGame();
    this.emitHud();
  }

  public openStagingMenu(): void {
    this.sound.unlock();
    if (this.mode === 'play') {
      this.saveActiveSectorTowers();
    }
    this.paused = false;
    this.sound.setPaused(false);
    this.setMode('staging');
    this.saveGame();
    this.emitHud();
    void this.warmCrew();
  }

  /** To the map of a sector that is chosen on the deck plan */
  public deployToSector(sectorId: SectorId, endless = false, order: OrderId | null = null): void {
    if (SECTOR_MAP[sectorId]) this.deployToMap(this.mapFor(sectorId).mapId, endless, order);
  }

  /** To one particular map, which also becomes the chosen one of its sector */
  public deployToMap(mapId: MapId, endless = false, order: OrderId | null = null): void {
    this.sound.unlock();
    const def = MAP_MAP[mapId];
    if (!def) return;
    const sectorId = def.id;
    // The old decks are a back door: going in through it opens the sector
    if (def.retired) this.unlockedSectors.add(sectorId);
    if (!this.isSectorUnlocked(sectorId)) {
      this.showBanner(`Clear ${def.requiresSectors.map((r) => SECTOR_MAP[r].shortName).join(' and ')} first`, '#ff5c72');
      this.emitHud();
      return;
    }

    this.headIn();
    this.chosenMaps.set(sectorId, mapId);
    const switchingSector = this.activeSector.mapId !== mapId || this.mode !== 'play' || order !== this.order || this.mapCompleted;
    this.gameOver = false;
    this.victory = false;
    this.paused = false;
    this.sound.setPaused(false);

    if (switchingSector || this.activeSectorWave > def.waves.length) {
      // What stands there belongs to the plain shift: an order begins on a clean deck, and leaves it as it was
      const savePrevious = this.mode === 'play' && !this.order;
      if (this.order) this.payOrderBack();
      if (savePrevious) this.saveActiveSectorTowers();
      this.giveOrder(order);
      this.loadSectorWorld(mapId, { savePrevious: false, restoreTowers: true, unlockGear: true });
      this.lockLoadoutForMap();
      this.wave = 1;
      this.activeSectorWave = 1;
      this.sectorStartElapsed = this.elapsed;
      this.sectorScrapEarned = 0;
      this.sectorKills = 0;
      this.sectorSewn = [];
      if (!this.clearedSectors.has(sectorId) && def.startingScrapBonus > 0 && this.sectorBestWaves(sectorId) === 0) {
        this.scrap += Math.round(def.startingScrapBonus * this.payRate);
      }
      this.waveActive = false;
      this.wavePrepRemaining = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
      this.wavePrepDuration = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
      this.lastPrepBeepSec = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
      this.lastClearReport = null;
    }

    this.endless = endless;
    this.sound.playSectorDeploy();
    this.hasActiveRun = true;
    this.setMode('play');
    // The arrival scene plays once per map; a first map keeps the key it had when there was only one
    const seenKey = `sector:${mapId}`;
    const firstVisit = switchingSector && !this.seenIntros.has(seenKey);
    this.seenIntros.add(seenKey);
    if (switchingSector) {
      this.radio.clear();
      this.radio.visit();
    }
    if (!firstVisit) this.briefOnRadio();
    this.showBanner(
      order ? ORDER_MAP[order].title : def.name,
      def.accentColor
    );
    this.fetchTalk();
    if (order) this.radio.say(`order_${order}`, 'story');
    if (firstVisit) this.playArrival();
    this.saveGame();
    this.emitHud();
  }

  /**
   * Resets a map's saved defenses (refunding invested scrap) and, when it is the active plain-shift map,
   * returns its state to wave 1 so it can be played cleanly from the start.
   */
  public resetMap(mapId: MapId): { clearedTowers: number; refundedScrap: number } {
    this.sound.unlock();
    const def = MAP_MAP[mapId];
    if (!def) return { clearedTowers: 0, refundedScrap: 0 };

    if (this.pendingRun) {
      const saved = this.savedTowers.get(mapId) ?? [];
      const clearedTowers = saved.length;
      const refundedScrap = saved.reduce((sum, t) => sum + t.investedScrap, 0);
      this.scrap += refundedScrap;
      this.savedTowers.delete(mapId);

      const nextSavedTowers = { ...this.pendingRun.savedTowers };
      delete nextSavedTowers[mapId];
      let nextPending: SaveGameData = {
        ...this.pendingRun,
        savedTowers: nextSavedTowers,
      };
      if (nextPending.activeMapId === mapId && !nextPending.order) {
        const [px, pz] = sectorGridToWorld(def, def.playerSpawnTile[0], def.playerSpawnTile[1]);
        const coreMaxHp = 250 + def.index * 50;
        nextPending = {
          ...nextPending,
          activeSectorWave: 1,
          waveActive: false,
          wavePrepRemaining: XenocryptEngine.INITIAL_WAVE_PREP_SECONDS,
          wavePrepDuration: XenocryptEngine.INITIAL_WAVE_PREP_SECONDS,
          waveClock: 0,
          spawnQueue: [],
          aliens: [],
          coreHp: coreMaxHp,
          coreShield: this.mods.coreMaxShield,
          sectorScrapEarned: 0,
          sectorKills: 0,
          sectorElapsedSec: 0,
          playerPos: [px, getSectorTerrain(def).heightAt(px, pz), pz],
          playerYaw: -def.playerStartYaw,
          camYaw: def.playerStartYaw,
          playerHp: this.playerMaxHp,
        };
      }
      this.pendingRun = nextPending;
      this.sound.playSalvage();
      this.saveGame();
      this.emitHud();
      return { clearedTowers, refundedScrap };
    }

    const isActivePlain = this.hasActiveRun && this.activeSector.mapId === mapId && !this.order;
    if (isActivePlain) {
      const clearedTowers = this.towers.length;
      const refundedScrap = this.towers.reduce((sum, t) => sum + t.investedScrap, 0);
      this.scrap += refundedScrap;
      this.savedTowers.delete(mapId);
      this.director.abort();
      this.gameOver = false;
      this.victory = false;
      this.paused = false;
      this.sound.setPaused(false);
      this.waveCheckpoint = null;
      this.loadSectorWorld(mapId, {
        savePrevious: false,
        restoreTowers: false,
        unlockGear: false,
        wave: 1,
        reuse: !def.siege,
      });
      this.wave = 1;
      this.activeSectorWave = 1;
      this.waveActive = false;
      this.wavePrepRemaining = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
      this.wavePrepDuration = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
      this.lastPrepBeepSec = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
      this.waveClock = 0;
      this.sectorStartElapsed = this.elapsed;
      this.sectorScrapEarned = 0;
      this.sectorKills = 0;
      this.sectorSewn = [];
      this.lastClearReport = null;
      this.refreshGates(false, 'prep');
      this.sound.playSalvage();
      this.saveGame();
      this.emitHud();
      return { clearedTowers, refundedScrap };
    }

    const saved = this.savedTowers.get(mapId) ?? [];
    const clearedTowers = saved.length;
    const refundedScrap = saved.reduce((sum, t) => sum + t.investedScrap, 0);
    this.scrap += refundedScrap;
    this.savedTowers.delete(mapId);
    this.sound.playSalvage();
    this.saveGame();
    this.emitHud();
    return { clearedTowers, refundedScrap };
  }

  /**
   * Resets the currently played map back to wave 1 on a clean deck (refunding all placed defenses).
   * Preserves Endless / Odd Order mode when active; Odd Order resets leave plain-shift defenses untouched.
   */
  public resetCurrentMap(): { clearedTowers: number; refundedScrap: number } {
    this.sound.unlock();
    const mapId = this.activeSector.mapId;
    const def = MAP_MAP[mapId];
    if (!def) return { clearedTowers: 0, refundedScrap: 0 };

    const activeOrder = this.order;
    const clearedTowers = this.mapCompleted ? 0 : this.towers.length;
    const refundedScrap = this.mapCompleted ? 0 : this.towers.reduce((sum, t) => sum + t.investedScrap, 0);
    this.scrap += refundedScrap;
    if (activeOrder) {
      this.orderTowers = [];
    } else {
      this.savedTowers.delete(mapId);
    }

    this.director.abort();
    this.gameOver = false;
    this.victory = false;
    this.paused = false;
    this.sound.setPaused(false);
    this.waveCheckpoint = null;
    this.loadSectorWorld(mapId, {
      savePrevious: false,
      restoreTowers: false,
      unlockGear: false,
      wave: 1,
      reuse: !def.siege,
    });
    if (activeOrder) this.giveOrder(activeOrder, []);
    this.wave = 1;
    this.activeSectorWave = 1;
    this.waveActive = false;
    this.wavePrepRemaining = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
    this.wavePrepDuration = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
    this.lastPrepBeepSec = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
    this.waveClock = 0;
    this.sectorStartElapsed = this.elapsed;
    this.sectorScrapEarned = 0;
    this.sectorKills = 0;
    this.sectorSewn = [];
    this.lastClearReport = null;
    this.refreshGates(false, 'prep');
    this.sound.playSalvage();
    this.showBanner(
      refundedScrap > 0 ? `Map reset. +${refundedScrap.toLocaleString('en-US')} scrap` : 'Map reset',
      '#7dffb3'
    );
    this.saveGame();
    this.emitHud();
    return { clearedTowers, refundedScrap };
  }

  private resetShowcaseLayout(): void {
    this.clearRemoveHighlight();
    for (const tw of this.towers) {
      this.gameplayGroup.remove(tw.rig.root);
      tw.ammoCounter?.dispose();
      disposeTowerRig(tw.rig);
    }
    this.towers = [];
    this.syncPathfinder();
    this.updateBuildSurfaceVisuals();
  }

  private getTowerMaxHp(type: TowerType, tier: 1 | 2 | 3): number {
    const spec = TOWER_MAP[type];
    const mult = (tier === 1 ? 1 : tier === 2 ? 1.55 : 2.25) * (type === 'barricade' ? this.mods.barricadeHpMult * this.shift.stats.barricadeStrength : 1);
    return Math.round(spec.maxHp * mult * this.gains.defenseHealth);
  }

  private placeTowerInternal(
    col: number,
    row: number,
    type: TowerType,
    tier: 1 | 2 | 3,
    mountKind: MountKind = 'floor',
    worldPos?: [number, number, number],
    mountNormal: [number, number, number] = mountKind === 'ceiling' ? [0, -1, 0] : [0, 1, 0],
    yaw = 0,
    paidScrap?: number
  ): TowerEntity {
    const rig = createTowerRig(type, tier, this.tex, type === 'sentry' ? this.mods.sentryBarrelCount : 1);
    const pos = new THREE.Vector3();

    if (worldPos) {
      pos.set(worldPos[0], worldPos[1], worldPos[2]);
    } else {
      const [wx, wz] = this.sGridToWorld(col, row);
      pos.set(wx, this.groundY(wx, wz), wz);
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

    this.gameplayGroup.add(rig.root);

    const spec = TOWER_MAP[type];
    const baseInvested =
      spec.cost +
      (tier >= 2 ? spec.upgradeCosts[0] : 0) +
      (tier >= 3 ? spec.upgradeCosts[1] : 0);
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
      crusherState: 'idle',
      crusherVelY: 0,
      crusherHoldTimer: 0,
      crusherHitIds: new Set<number>(),
      aimYaw: 0,
      aimYawVel: 0,
      aimPitch: 0,
      aimPitchVel: 0,
      recoilOffset: 0,
      recoilVel: 0,
      muzzleFlashTimer: 0,
      idleScanPhase: Math.random() * Math.PI * 2,
      kills: 0,
      damageDealt: 0,
      investedScrap: paidScrap ?? baseInvested,
      ammo: 0,
      ammoMax: 0,
      reloadTimer: 0,
      ammoCounter: null,
    };
    if (type === 'sentry') {
      entity.ammoMax = this.sentryMagazine(tier);
      entity.ammo = entity.ammoMax;
      entity.ammoCounter = new AmmoCounter();
      rig.head.add(entity.ammoCounter.root);
    }
    this.towers.push(entity);
    this.waveBook.built = true;
    return entity;
  }

  private sentryMagazine(tier: 1 | 2 | 3): number {
    const base = tier === 1 ? 250 : tier === 2 ? 400 : 600;
    return Math.min(999, Math.round(base * (this.mods.sentryBarrelCount >= 6 ? 1.6 : this.mods.sentryBarrelCount >= 3 ? 1.3 : 1)));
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
          tier: t.tier,
        }))
    );
    this.syncThreatField();
  }

  private syncThreatField(): void {
    const sources: ThreatSource[] = [];
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      const spec = TOWER_MAP[t.type];
      const tierMult = 1 + (t.tier - 1) * 0.35;
      let weight = 0;
      let radius = spec.range;
      let isHazard = false;
      let isLowBarricade = false;
      switch (t.type) {
        case 'barricade':
          weight = t.tier >= 2 ? 1.15 * tierMult : 0.35;
          radius = t.tier >= 2 ? 4.2 : 2.6;
          isLowBarricade = t.tier === 1;
          break;
        case 'spikes':
          weight = 2.6 * tierMult;
          radius = 3.6;
          isHazard = true;
          break;
        case 'mag_plate':
          weight = 2.4 * tierMult;
          radius = 3.4;
          isHazard = true;
          break;
        case 'tar':
          weight = 1.5 * tierMult;
          radius = 3.0;
          isHazard = true;
          break;
        case 'mine':
          weight = 2.2 * tierMult;
          radius = 3.6;
          isHazard = true;
          break;
        case 'wall_ram':
          weight = 2.6 * tierMult;
          radius = 4.4;
          isHazard = true;
          break;
        case 'wall_blades':
          weight = 2.8 * tierMult;
          radius = spec.range * 0.85;
          isHazard = true;
          break;
        case 'wall_flame':
          weight = 2.9 * tierMult;
          radius = spec.range * 0.92;
          isHazard = true;
          break;
        case 'ceil_crusher':
          weight = 3.2 * tierMult;
          radius = Math.max(4.4, spec.range * 0.8);
          isHazard = true;
          break;
        case 'ceil_laser':
          weight = 2.1 * tierMult;
          radius = spec.range * 0.72;
          break;
        case 'sentry':
          weight = 1.65 * tierMult;
          radius = spec.range * 0.72;
          break;
        case 'arc':
          weight = 1.9 * tierMult;
          radius = spec.range * 0.78;
          break;
        case 'cryo':
          weight = 1.75 * tierMult;
          radius = spec.range * 0.85;
          break;
        case 'rail':
          weight = 2.35 * tierMult;
          radius = spec.range * 0.65;
          break;
      }
      sources.push({
        id: t.id,
        type: t.type,
        tier: t.tier,
        x: t.pos.x,
        z: t.pos.z,
        radius,
        weight,
        isHazard,
        isLowBarricade,
        mountKind: t.mountKind,
        normalX: t.mountNormal[0],
        normalZ: t.mountNormal[2],
      });
    }
    this.pathfinder.syncThreatSources(sources);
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

  private getOrCreatePreviewRig(type: TowerType): { root: THREE.Group; mat: THREE.ShaderMaterial } {
    const existing = this.buildPreviewCache.get(type);
    if (existing) return existing;

    const rig = createTowerRig(type, 1, this.tex, type === 'sentry' ? this.mods.sentryBarrelCount : 1);
    // One shared Fresnel hologram material per preview rig: always renders on top of world geometry
    // without overlapping internal parts washing out into a solid opaque silhouette.
    const holoMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x4effb8) },
        uOpacity: { value: 0.52 },
      },
      vertexShader: `
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vec3 n = normalMatrix * normal;
          vNormalV = dot(n, n) > 1e-8 ? normalize(n) : vec3(0.0, 0.0, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          float nLen = length(vNormalV);
          vec3 N = nLen > 1e-4 ? vNormalV / nLen : vec3(0.0, 0.0, 1.0);
          float vLen = length(vViewPos);
          vec3 V = vLen > 1e-4 ? vViewPos / vLen : vec3(0.0, 0.0, 1.0);
          float ndotv = abs(dot(N, V));
          float fresnel = pow(1.0 - ndotv, 2.2);
          float alpha = uOpacity * (0.32 + 0.68 * fresnel);
          vec3 col = uColor * (0.72 + 0.22 * fresnel);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = false;
        m.receiveShadow = false;
        m.renderOrder = 50;
        m.material = holoMat;
      }
    });
    const entry = { root: rig.root, mat: holoMat };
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
    active.mat.uniforms.uColor.value.setHex(colorHex);
    active.mat.uniforms.uOpacity.value = opacity;
  }

  private spawnDemoSkirmish(): void {
    // Off the ship they belong to the mission, and stay where they are
    if (this.activeSector.mission) return;
    const cx = Math.floor(this.activeSector.cols * 0.5);
    const cz = Math.floor(this.activeSector.rows * 0.5);
    const demoLineup: Array<{ sp: AlienSpeciesId; dc: number; dr: number }> = [
      { sp: 'drone', dc: -12, dr: -4 },
      { sp: 'drone', dc: -10, dr: 6 },
      { sp: 'stalker', dc: -8, dr: -2 },
      { sp: 'stalker', dc: 9, dr: 4 },
      { sp: 'squid', dc: -6, dr: -8 },
      { sp: 'squid', dc: 11, dr: -6 },
      { sp: 'spitter', dc: 7, dr: 8 },
      { sp: 'juggernaut', dc: -11, dr: 2 },
    ];
    for (const d of demoLineup) {
      const [x, z] = this.sGridToWorld(cx + d.dc, cz + d.dr);
      if (this.pathfinder.sampleGroundSafe(x, z, ALIEN_SPECIES[d.sp].radius)) this.spawnAlien(d.sp, x, z);
    }
  }

  public spawnAlien(species: AlienSpeciesId, customX?: number, customZ?: number, strain: AlienStrain | null = null, gateNumber?: number): AlienEntity {
    const spec = ALIEN_SPECIES[species];
    const rig = createAlienRig(species, this.tex);
    const strainDef = strain ? STRAINS[strain] : null;
    // The title and the specimen lab know nothing of any orders
    const rules = this.mode === 'play' && !spec.rooted ? this.rules : PLAIN;
    rig.size = rules.size;
    const fadeMats = strain ? styleStrain(rig, strain) : [];
    const gates = sectorGates(this.activeSector);
    const used = this.mode === 'title' ? gates.map((g) => g.number) : gatesForWave(this.activeSector, this.activeSectorWave);
    const gate: SpawnGate | undefined = gates[(gateNumber ?? gateForSpawn(used, 0, this.nextEntityId)) - 1] ?? gates[0];
    const [sx, sz] = gate ? gateSpawnPoint(gate, spec.radius) : [0, 0];
    const x = customX ?? sx;
    const z = customZ ?? sz;

    const y = this.groundY(x, z);
    rig.root.position.set(x, y, z);
    this.gameplayGroup.add(rig.root);

    const inPlay = this.mode === 'play';
    const maxHp = Math.round(spec.hp * this.activeWaveHpScale * (strainDef?.hp ?? 1) * rules.hp * (inPlay ? DIFFICULTY_MAP[this.difficulty].hp : 1));

    const entity: AlienEntity = {
      id: this.nextEntityId++,
      species,
      strain,
      revealTimer: strain === 'ghost' ? 0.8 : 0,
      opacity: 1,
      fadeMats: strain === 'ghost' ? fadeMats : [],
      sinceHit: 0,
      age: 0,
      rig,
      hp: maxHp,
      maxHp,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: gate ? Math.atan2(gate.nx, gate.nz) : 0,
      radius: spec.radius * Math.sqrt(rules.size * (strainDef?.scale ?? 1)),
      speed: spec.speed * this.activeWaveSpeedScale * this.gains.alienSpeed * (strainDef?.speed ?? 1) * rules.speed,
      armor: spec.armor,
      flying: spec.flying,
      ranged: spec.ranged,
      hoverY: 0,
      slowAmount: 0,
      slowTimer: 0,
      stunTimer: 0,
      numb: 0,
      ccImmuneTimer: 0,
      pinTimer: 0,
      rivets: 0,
      rivetTimer: 0,
      markTimer: 0,
      burnTimer: 0,
      attackCooldown: 1.5,
      spawnTimer: 6.5,
      dead: false,
      deathTimer: 0,
      corpseY: 0,
      corpseRestY: 0,
      corpseVelY: 0,
      corpseRadius: Math.max(0.56, getAlienPhysicalRadius(spec.radius) * 0.88),
      corpseHeight: this.getCorpseHeight(species),
      corpseCarriedBy: null,
      corpseDeposited: false,
      sinking: null,
      pileTiltX: 0,
      pileTiltZ: 0,
      flashTimer: 0,
      animState: 'walk',
      routePref: this.pathfinder.chooseRoute(x, z, spec.radius, spec.flying, species === 'matriarch' || Math.random() < 0.45),
      lateralBias: (Math.random() - 0.5) * TILE_SIZE * 0.42,
      meleeCooldown: 0.4,
      stall: { time: 0, detour: 0, side: 1, tries: 0, x, z, still: 0, way: null },
      ai: createAlienAIState(species, this.nextEntityId - 1),
      recoilPitch: 0,
      recoilPitchVel: 0,
      recoilRoll: 0,
      recoilRollVel: 0,
      recoilX: 0,
      recoilZ: 0,
      recoilVx: 0,
      recoilVz: 0,
      recoilY: 0,
      recoilYVel: 0,
      hitTintHex: 0,
      hitTint: 0,
      crushPhase: 'none',
      crushTimer: 0,
      crushAmount: 0,
      crushRecover: 0,
      crushPressBottomY: null,
      crushSourceId: null,
      launch: null,
      hitLedger: new Map(),
    };
    this.aliens.push(entity);
    return entity;
  }

  /** Scans the active sector for everything a drone could fly into, and points the swarm at its doorways */
  private chartFlightSpace(): void {
    const sector = this.activeSector;
    const dungeon = this.dungeon as SectorDungeonVisuals;
    const atrium = sector.isFinale;
    let x = 0;
    let z = 0;
    for (const [c, r] of sector.coreTiles) {
      const [wx, wz] = sectorGridToWorld(sector, c, r);
      x += wx / sector.coreTiles.length;
      z += wz / sector.coreTiles.length;
    }
    const deck = this.terrain.heightAt(x, z);
    // The core's rings and the vault's warp ring turn, so they count as solid all the way round
    const posts = sector.siege ? [] : [{ x, z, r: atrium ? 6.4 : 4.6, y0: deck, y1: deck + (atrium ? 11 : 8.2) }];
    const balls: Array<{ x: number; y: number; z: number; r: number }> = [];
    if (sector.mapId === 'xenocrypt') {
      const [bx, bz] = sectorGridToWorld(sector, 35.5, 26.5);
      balls.push({ x: bx, y: 19.4, z: bz, r: 10.2 });
    }
    // The mobile the hive has hung up over the west burrow turns, with a bicycle on it
    if (sector.mapId === 'nest') {
      const [mx, mz] = sectorGridToWorld(sector, MOBILE_AT[0], MOBILE_AT[1]);
      posts.push({ x: mx, z: mz, r: 8, y0: 4.6, y1: 12 });
    }
    posts.push(...(dungeon.keepOut ?? []));
    this.flightSpace = new FlightSpace(this.terrain, dungeon.group, dungeon.droneHatches, {
      skip: new Set<THREE.Object3D>([dungeon.spaceExterior.group, ...(dungeon.lake ? [dungeon.lake.mesh] : []), ...dungeon.puppets.values(), ...(dungeon.loose ? [dungeon.loose.group] : []), ...(dungeon.life ? [dungeon.life.group] : []), dungeon.buildGhost, dungeon.spores, ...dungeon.wallSurfaces, ...dungeon.breaches.seals]),
      balls,
      posts,
    });
    this.cleanupSwarm.setHatches(dungeon.droneHatches, this.flightSpace);
  }

  // ------------------------------------------------------------------ cups, tins and balls

  private loose: LooseThings | null = null;
  private readonly looseMovers: LooseMover[] = [];
  private readonly looseLook = new THREE.Vector3();

  /** Wakes up whatever lies about loose on the map that was just built */
  private layOutLoose(): void {
    this.loose?.dispose();
    this.loose = null;
    const set = (this.dungeon as SectorDungeonVisuals).loose;
    if (!set) return;
    this.loose = new LooseThings(set, {
      terrain: this.terrain,
      nudge: (x, z, r, y) => {
        const out = this.pathfinder.clearOfDefenses(x, z, r, y);
        return this.mission?.pushOut(out[0], out[1], r, y) ?? out;
      },
      knock: (kind, at, speed) => this.sound.playKnock(kind, at, speed),
      sank: (fill, at, size) => {
        const y = this.terrain.heightAt(at.x, at.z);
        this.liquidSplash.splash(fill, at.x, y, at.z, 0.03 + size * 0.5);
      },
      won: (game, by, at) => this.playedWell(game, by, at),
    });
    this.loose.gravity = this.rules.gravity;
  }

  /** Birds, mice and moths, and how long whoever is on shift has been standing still */
  private life: SmallLife | null = null;
  private readonly stood = { at: new THREE.Vector3(), seconds: 0 };

  private settleLife(): void {
    this.life?.dispose();
    this.life = null;
    this.stood.seconds = 0;
    const set = (this.dungeon as SectorDungeonVisuals).life;
    if (!set) return;
    this.life = new SmallLife(set, {
      terrain: this.terrain,
      space: () => this.flightSpace,
      clear: (x, z, r) => {
        const [ox, oz] = this.pathfinder.clearOfDefenses(x, z, r, this.terrain.heightAt(x, z));
        return ox === x && oz === z;
      },
      sound: (kind, at, level) => this.sound.playSmall(kind, at, level),
      visited: (look, at) => {
        if (this.mode !== 'play') return;
        this.sound.playPatchChirp('happy');
        if (look.voice === 'click') return;
        this.sewing.reach('company', 1);
        this.radio.say(`${this.shift.who}_visit`, 'aside');
        const once = `visited:${this.activeSector.mapId}`;
        if (this.seenIntros.has(once)) return;
        this.seenIntros.add(once);
        this.floatingTexts.push({ worldPos: new THREE.Vector3(at.x, at.y + 0.7, at.z), text: 'Hold still', color: '#ffd98a', life: 0, maxLife: 2, crit: false });
        this.grantAward({ title: 'Good company', detail: 'Made a friend', color: '#ffd98a', scrap: 30 });
      },
      returned: (look) => {
        if (this.mode === 'play' && look.voice === 'pigeon') this.radio.say('birds_back', 'aside');
      },
    });
  }

  // ------------------------------------------------------------------ guests

  /** When there is a party, whoever is not on shift stands by the cake between the waves. Patch is on his feet anyway (`Caretaker`) */
  private readonly guests: Array<{ who: CharacterId; at: THREE.Vector3; home: number; yaw: number; hop: number }> = [];

  private settleGuests(): void {
    for (const g of this.guests) if (g.who !== this.shift.who) this.bodyOf(g.who).root.visible = false;
    this.guests.length = 0;
    const spots = (this.dungeon as SectorDungeonVisuals).guests ?? [];
    const others = CHARACTERS.map((c) => c.id).filter((id) => id !== this.shift.who && id !== 'patch');
    spots.slice(0, others.length).forEach((s, i) => this.guests.push({ who: others[i], at: new THREE.Vector3(s.x, s.y, s.z), home: s.yaw, yaw: s.yaw, hop: 3 + i * 2.3 }));
  }

  private updateGuests(dt: number): void {
    if (this.guests.length === 0) return;
    const here = !this.waveActive && !this.order && (this.mode === 'play' || this.director.active);
    for (const g of this.guests) {
      const { root } = this.bodyOf(g.who);
      const far = this.camera.position.distanceToSquared(g.at);
      root.visible = here && far < 90 * 90;
      if (!root.visible) continue;
      const rig = this.bodyOf(g.who);
      const dx = this.playerPos.x - g.at.x;
      const dz = this.playerPos.z - g.at.z;
      const near = Math.hypot(dx, dz);
      const want = near < 9 && near > 0.4 && !this.director.active ? Math.atan2(dx, dz) : g.home;
      g.yaw += Math.atan2(Math.sin(want - g.yaw), Math.cos(want - g.yaw)) * Math.min(1, dt * 2.6);
      root.position.copy(g.at);
      root.rotation.set(0, g.yaw, 0);
      rig.putAway();
      rig.setMood?.('happy');
      if ((g.hop -= dt) < 0) {
        g.hop = 4 + Math.random() * 7;
        rig.triggerHappyBounce?.();
      }
      rig.updateAnim(this.elapsed + g.home, dt, 0, false, 0, true, 0);
      if (near < 4 && this.mode === 'play' && !this.director.active) this.radio.say(`${g.who}_party`);
    }
  }

  private updateLife(dt: number): void {
    if (!this.life) return;
    const playing = this.mode === 'play' && !this.director.active;
    const { stood } = this;
    const still = playing && !this.gameOver && this.playerGrounded && !this.leftMouseDown && !this.selectedBuild && this.dashTimer <= 0 && stood.at.distanceToSquared(this.playerPos) < 0.004;
    if (!still) stood.at.copy(this.playerPos);
    stood.seconds = still ? stood.seconds + dt : 0;
    this.life.update(dt, this.looseMovers, this.mode === 'play' ? this.playerPos : this.camera.position, this.camera.getWorldDirection(this.looseLook), {
      quiet: !this.waveActive && !this.aliens.some((a) => !a.dead && !ALIEN_SPECIES[a.species].rooted),
      head: playing ? { at: this.playerRig.crownWorldPos(), yaw: this.playerYaw, still: stood.seconds } : null,
    });
  }

  private updateLoose(dt: number): void {
    const list = this.looseMovers;
    let n = 0;
    const put = (id: number, by: LooseMover['by'], p: THREE.Vector3, r: number, h: number): void => {
      const m = (list[n++] ??= { id, by, x: 0, y: 0, z: 0, r: 0, h: 0 });
      [m.id, m.by, m.x, m.y, m.z, m.r, m.h] = [id, by, p.x, p.y, p.z, r, h];
    };
    if (this.mode === 'play') put(-1, 'player', this.playerPos, this.shift.def.radius * 0.8, 1.8);
    const helper = this.caretaker.at;
    if (helper && this.mode === 'play') put(-2, 'other', helper, 0.35, 1.5);
    if (this.mission) put(-3, 'other', this.mission.bucket.pos, 0.6, 1.2);
    for (const a of this.aliens) {
      if (a.dead || a.flying || a.launch || a.ai.airOffsetY + a.hoverY > 0.9 || ALIEN_SPECIES[a.species].rooted) continue;
      put(a.id, 'alien', a.pos, getAlienPhysicalRadius(a.radius) * 0.85, 1.6);
    }
    list.length = n;
    this.loose?.update(dt, list, this.camera.position, this.camera.getWorldDirection(this.looseLook));
  }

  /** Ten skittles, six tins or a goal. Pays once per map, is worth it every time */
  private playedWell(game: LooseGame['kind'], by: By, at: THREE.Vector3): void {
    if (this.mode !== 'play' || by === 'other') return;
    const own = by === 'alien';
    const text = game === 'goal' ? (own ? 'Own goal' : 'Goal!') : game === 'skittles' ? 'All ten!' : 'All six!';
    this.floatingTexts.push({ worldPos: new THREE.Vector3(at.x, at.y + 1.3, at.z), text, color: own ? '#ff9a7a' : '#ffd98a', life: 0, maxLife: 1.6, crit: true });
    if (own) {
      this.radio.say('play_own', 'aside');
      return;
    }
    this.sewing.reach(game === 'goal' ? 'goal' : game === 'skittles' ? 'strike' : 'shelf', 1);
    this.spawnBurst(at.x, at.y + 0.8, at.z, 26, '#ffe0a0', 7);
    this.sound.playPatchChirp('happy');
    this.playerRig.triggerHappyBounce?.();
    if (!this.waveActive) this.radio.say(`${this.shift.who}_play_${game}`, 'aside');
    const once = `played:${this.activeSector.mapId}`;
    if (this.seenIntros.has(once)) return;
    this.seenIntros.add(once);
    this.grantAward({ title: game === 'goal' ? 'Goal' : game === 'skittles' ? 'Strike' : 'Clean shelf', detail: 'Morale boost', color: '#ffd98a', scrap: 40 });
  }

  /** Shots into the balloons of the parade: a thud, a squeak, and the whole thing nods on its rope. The shot flies on */
  private balloonHits = 0;
  /** When the cutter last struck a bell: it touches it all the time */
  private laserBell = 0;
  /** What was struck since the last picture is heard now */
  private ringBells(): void {
    for (const bell of this.sectorDungeon?.bells ?? []) {
      const loud = bell.rung();
      if (loud > 0) this.sound.playBell(bell.middle(this.tmpBell), bell.body.mouth, loud);
    }
  }
  private readonly tmpBell = new THREE.Vector3();
  private pokeBalloons(from: THREE.Vector3, dir: THREE.Vector3, far: number, power: number): void {
    for (const b of (this.dungeon as SectorDungeonVisuals).balloons ?? []) {
      const t = b.hit(from, dir, far);
      if (t < 0) continue;
      b.push(dir, power);
      const at = from.clone().addScaledVector(dir, t);
      this.sound.playBalloon(at);
      if (power > 0.5 || Math.random() < 0.15) this.spawnDirectionalBurst(at, dir.clone().negate(), 3, '#e8dcc0', 3.2, 0.8, 5, 0.3);
      if (++this.balloonHits === 3 && !this.waveActive) this.radio.say(`${this.shift.who}_play_balloon`, 'aside');
    }
  }

  /** Restores burst hanging acid pods (instantly on map reset, or regrowing smoothly between waves) */
  private resetAcidPods(instant: boolean): void {
    const pods = this.sectorDungeon?.acidPods;
    if (!pods) return;
    for (const pod of pods) pod.reset(instant);
  }

  /** Tests a weapon ray against intact hanging acid pods and detonates any hit along the segment */
  private hitAcidPodsRay(from: THREE.Vector3, dir: THREE.Vector3, far: number): number {
    const pods = this.sectorDungeon?.acidPods;
    if (!pods || pods.length === 0) return -1;
    let bestT = -1;
    for (const pod of pods) {
      const t = pod.hit(from, dir, far);
      if (t < 0) continue;
      if (bestT < 0 || t < bestT) bestT = t;
      this.detonateAcidPod(pod);
    }
    return bestT;
  }

  /** Detonates any intact hanging acid pods caught inside an explosion sphere */
  private blastAcidPods(x: number, y: number, z: number, radius: number): void {
    const pods = this.sectorDungeon?.acidPods;
    if (!pods || pods.length === 0) return;
    for (const pod of pods) {
      if (pod.inBlast(x, y, z, radius)) {
        this.detonateAcidPod(pod);
      }
    }
  }

  /** Bursts a hanging hive acid pod in mid-air and splashes a bubbling corrosive acid pool onto the floor below */
  private detonateAcidPod(pod: AcidPod): void {
    if (pod.burst) return;
    pod.pop();

    const at = pod.worldPos;
    const isViolet = ((pod.color >> 16) & 0xff) < 0xb8 && (pod.color & 0xff) > 0xa0;
    const mainHex = isViolet ? '#d26eff' : '#c8ff28';
    const warmHex = isViolet ? '#a24cff' : '#ffb838';

    this.sound.playAcidPodBurst(at);
    this.hitMarker = Math.max(this.hitMarker, 0.85);

    // Mid-air burst: glowing droplets spraying outward and raining downward + acidic vapor cloud
    this.spawnDirectHitFX('acid', at, this.downVec, mainHex);
    this.spawnBurst(at.x, at.y, at.z, 18, mainHex, 7.6);
    this.spawnBurst(at.x, at.y, at.z, 10, warmHex, 5.4);
    this.spawnDirectionalBurst(at, this.downVec, 16, mainHex, 8.5, 0.72, 22, 0.52);
    this.spawnPuff(at, this.yAxis, 3, mainHex, 0.45, 1.85, 1.8, 0.58, 0.5, 0.4, false);
    this.spawnPuff(at, this.yAxis, 2, warmHex, 0.35, 1.3, 1.4, 0.42, 0.42, 0.6, true);
    this.spawnOrientedRing(at, this.yAxis, 2.2, mainHex, 0.3, 0.85);

    // Locate walkable deck directly beneath the pod (or a nearby edge point if overhanging a ledge)
    let px = at.x;
    let pz = at.z;
    let foundDeck = this.terrain.isWalkable(px, pz);
    if (!foundDeck) {
      outer: for (const r of [0.85, 1.65]) {
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const tx = at.x + Math.cos(ang) * r;
          const tz = at.z + Math.sin(ang) * r;
          if (this.terrain.isWalkable(tx, tz)) {
            px = tx;
            pz = tz;
            foundDeck = true;
            break outer;
          }
        }
      }
    }

    if (foundDeck) {
      const floorY = this.terrain.heightAt(px, pz);
      const floorPt = this.tmpV4.set(px, floorY + 0.08, pz);
      this.spawnDirectionalBurst(floorPt, this.yAxis, 16, mainHex, 6.2, 1.05, 18, 0.44);
      this.spawnPuff(floorPt, this.yAxis, 3, mainHex, 0.45, 1.55, 1.2, 0.62, 0.38, 0.9, false);
      this.spawnShockwave(px, floorY + 0.1, pz, pod.poolRadius * 1.05, mainHex, 0.42);
      this.spawnAcidPodPool(px, pz, pod, isViolet);
      this.pathfinder.recordHazardHitAt(px, pz, 0.55);
    } else if (this.terrain.kindAt(at.x, at.z) === 'pit') {
      const pitY = this.pitFloor(at.x, at.y, at.z);
      this.spawnBurst(at.x, pitY + 0.15, at.z, 14, mainHex, 6.4);
    }
  }

  /** Spawns a bubbling floor acid pool from a burst pod that corrodes aliens and players walking through it */
  private spawnAcidPodPool(x: number, z: number, pod: AcidPod, isViolet: boolean): void {
    const spec: AcidSpec = {
      effect: isViolet ? 'both' : 'damage',
      directDamage: 0,
      directSlowAmount: 0,
      directSlowDuration: 0,
      poolRadius: pod.poolRadius,
      poolDuration: 12.5,
      poolDps: 50,
      poolSlowAmount: isViolet ? 0.34 : 0.2,
      poolSlowDuration: 0.75,
      colorHex: isViolet ? '#d26eff' : '#c8ff28',
    };
    this.spawnBilePool(x, z, spec, { hurtsAliens: true, hurtsPlayer: true, playerPoolDps: isViolet ? 8 : 7 });
  }

  /** Living aliens and Patch, as upright capsules that drones and their loads keep out of */
  private listFlightMovers(): FlightMover[] {
    const list = this.flightMovers;
    let n = 0;
    const put = (x: number, y: number, z: number, r: number, h: number): void => {
      const m = (list[n++] ??= { x: 0, y: 0, z: 0, r: 0, h: 0 });
      m.x = x;
      m.y = y;
      m.z = z;
      m.r = r;
      m.h = h;
    };
    for (const a of this.aliens) {
      if (a.dead) continue;
      put(a.pos.x, a.pos.y + a.hoverY + a.ai.airOffsetY + (a.flying ? 1 : 0), a.pos.z, a.radius, Math.max(a.radius * 2, ALIEN_SPECIES[a.species].height));
    }
    if (this.mode === 'play') put(this.playerPos.x, this.playerPos.y, this.playerPos.z, 0.6, 2);
    if (this.siege) put(this.siege.wagon.pos.x, this.siege.wagon.pos.y, this.siege.wagon.pos.z, 6.4 * this.siege.size, 1 + 10 * this.siege.size);
    list.length = n;
    return list;
  }

  public clearAliens(): void {
    this.launchTraps.clear();
    this.shift.clear();
    this.cleanupSwarm.reset();
    this.liquidSplash.clear();
    this.fire.clear();
    this.corePortals.clear();
    for (const a of this.aliens) {
      if (ALIEN_SPECIES[a.species].rooted) this.lightPool.releaseRoot(a.rig.root);
      this.gameplayGroup.remove(a.rig.root);
      disposeAlienRig(a.rig);
    }
    this.aliens = [];
    this.corpseMoundsScratch.length = 0;
    this.pathfinder.syncCorpseMounds(this.corpseMoundsScratch);
    this.clearBilePools();
  }

  private clearBilePools(): void {
    for (const pool of this.bilePools) {
      this.disposeBilePool(pool);
    }
    this.bilePools = [];
    this.playerInPool = 'none';
  }

  private disposeBilePool(pool: BilePoolEntity): void {
    this.gameplayGroup.remove(pool.mesh);
    pool.mesh.geometry.dispose();
    pool.material.dispose();
  }

  private getAcidProjMat(kind: GooEffectKind): THREE.MeshPhysicalMaterial {
    let mat = this.acidProjMatCache.get(kind);
    if (!mat) {
      const pal = getGooPalette(kind);
      mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(pal.body).multiplyScalar(0.34),
        emissive: pal.emissive,
        emissiveIntensity: 0.3,
        envMapIntensity: 1.6,
        roughness: 0.08,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.94,
      });
      this.acidProjMatCache.set(kind, mat);
    }
    return mat;
  }

  private getAcidSpecForSpecies(species: AlienSpeciesId): AcidSpec {
    if (species === 'squid') return ENEMY_ACID_SPECS.squid;
    if (species === 'matriarch') return ENEMY_ACID_SPECS.matriarch;
    return ENEMY_ACID_SPECS.spitter;
  }

  private spawnBilePool(
    x: number,
    z: number,
    spec: AcidSpec,
    opts?: { hurtsAliens?: boolean; hurtsPlayer?: boolean; playerPoolDps?: number }
  ): void {
    if (!this.terrain.isWalkable(x, z)) return;
    // Puddles shrink near ledges so they never hang over a drop
    const radius = Math.min(spec.poolRadius, Math.max(0.9, this.terrain.edgeDistance(x, z) + 0.4));
    const y = this.terrain.heightAt(x, z);

    if (this.bilePools.length >= 28) {
      const oldest = this.bilePools.shift()!;
      this.disposeBilePool(oldest);
    }

    const seqOff = (this.bilePoolSeq++ % 20) * 0.0022;
    const seed = Math.random() * 1000 + this.bilePoolSeq * 17.3;
    const geo = createGooSplatterGeometry(seed, radius);
    const mat = createGooFlowMaterial(spec.effect, seed);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.018 + seqOff, z);
    mesh.quaternion.setFromUnitVectors(this.yAxis, new THREE.Vector3(...this.terrain.normalAt(x, z)));
    mesh.rotateY(Math.random() * Math.PI * 2);
    mesh.receiveShadow = true;
    this.gameplayGroup.add(mesh);

    this.bilePools.push({
      mesh,
      material: mat,
      x,
      y,
      z,
      radius,
      life: 0,
      maxLife: spec.poolDuration,
      spec,
      phase: Math.random() * Math.PI * 2,
      bubbleTimer: 0.18 + Math.random() * 0.3,
      hurtsAliens: opts?.hurtsAliens ?? false,
      hurtsPlayer: opts?.hurtsPlayer ?? true,
      playerPoolDps: opts?.playerPoolDps,
      damageTickTimer: 0.06,
    });
  }

  private getCorpseHeight(species: AlienSpeciesId): number {
    switch (species as WalkingId) {
      case 'drone':
        return 0.44;
      case 'stalker':
        return 0.68;
      case 'squid':
        return 0.78;
      case 'spitter':
        return 0.94;
      case 'juggernaut':
        return 1.28;
      case 'matriarch':
        return 1.72;
    }
  }

  private computeCorpseStackTarget(
    x: number,
    z: number,
    radius: number,
    excludeId: number
  ): { restY: number; tiltX: number; tiltZ: number } {
    const deckY = this.corpseFloorY(x, z);
    let bestY = deckY;
    let tiltX = 0;
    let tiltZ = 0;
    const maxPileY = deckY + 4.6;

    for (const o of this.aliens) {
      if (!o.dead || o.corpseDeposited || o.corpseCarriedBy !== null || o.id === excludeId) continue;
      const dx = x - o.pos.x;
      const dz = z - o.pos.z;
      const dist = Math.hypot(dx, dz);
      const combined = radius + o.corpseRadius;
      if (dist >= combined * 0.92 || Math.abs(this.corpseFloorY(o.pos.x, o.pos.z) - deckY) > 1.2) continue;
      // Full stack height when squarely centered; tapered slope when grazing an edge
      const t = THREE.MathUtils.clamp((combined * 0.92 - dist) / (combined * 0.62), 0.18, 1.0);
      const topY = Math.min(maxPileY, o.corpseRestY + o.corpseHeight * t);
      if (topY > bestY) {
        bestY = topY;
        if (dist > 0.08) {
          const slope = (1 - t) * 0.24;
          tiltX = (dz / dist) * slope;
          tiltZ = -(dx / dist) * slope;
        } else {
          tiltX = 0;
          tiltZ = 0;
        }
      }
    }
    return { restY: bestY, tiltX, tiltZ };
  }

  private recomputeCorpsePileHeights(removedId = -1): void {
    // Process bottom-up so multi-tier corpse stacks cascade downward naturally
    const grounded = this.aliens
      .filter((a) => a.dead && !a.corpseDeposited && a.corpseCarriedBy === null && a.id !== removedId)
      .sort((a, b) => a.corpseRestY - b.corpseRestY || a.id - b.id);

    const resolvedTops: Array<{ x: number; z: number; r: number; topY: number; deckY: number }> = [];
    for (const c of grounded) {
      const deckY = this.corpseFloorY(c.pos.x, c.pos.z);
      let restY = deckY;
      let tiltX = 0;
      let tiltZ = 0;
      for (const sup of resolvedTops) {
        const dx = c.pos.x - sup.x;
        const dz = c.pos.z - sup.z;
        const dist = Math.hypot(dx, dz);
        const combined = c.corpseRadius + sup.r;
        if (dist >= combined * 0.92 || Math.abs(sup.deckY - deckY) > 1.2) continue;
        const t = THREE.MathUtils.clamp((combined * 0.92 - dist) / (combined * 0.62), 0.18, 1.0);
        const candidate = deckY + Math.min(4.6, (sup.topY - deckY) * (t >= 0.99 ? 1 : 0.85 + 0.15 * t));
        if (candidate > restY) {
          restY = candidate;
          if (dist > 0.08) {
            const slope = (1 - t) * 0.24;
            tiltX = (dz / dist) * slope;
            tiltZ = -(dx / dist) * slope;
          }
        }
      }
      c.corpseRestY = restY;
      c.pileTiltX = tiltX;
      c.pileTiltZ = tiltZ;
      resolvedTops.push({ x: c.pos.x, z: c.pos.z, r: c.corpseRadius, topY: restY + c.corpseHeight, deckY });
    }
  }

  private exitPointerLockSafely(): void {
    if (document.pointerLockElement === this.canvas) {
      this.intentionalPointerUnlock = true;
      document.exitPointerLock();
    }
  }

  /** Hides and holds the mouse while somebody is played, and gives it back for everything that can be pointed at */
  private tendMouse(): void {
    const running = this.mode === 'play' && !this.paused && !this.photo;
    const playing = running && !this.tacticalCam && !this.gameOver && !this.victory;
    if (this.pointerLocked && !playing) this.exitPointerLockSafely();
    this.mouse.tend(playing || (running && this.director.active), playing && this.settings.mouse.pointerLockOnClick);
  }

  /** On the way onto a map. Asks for the mouse on the click itself, or the pointer stands there for as long as the map is being built */
  private headIn(): void {
    this.tacticalCam = false;
    if (this.settings.mouse.pointerLockOnClick) this.mouse.ask();
  }

  private releaseInputForEndScreen(): void {
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.keys.clear();
    this.hasLastPointer = false;
    this.sound.updatePlayerLaser(false, false, 1);
    this.exitPointerLockSafely();
  }

  public setKeyCaptureActive(active: boolean): void {
    this.keyCaptureActive = active;
  }

  public playUiClick(): void {
    this.sound.unlock();
    this.sound.playUiClick();
  }

  public playTestSfx(): void {
    this.sound.unlock();
    this.sound.playPatchChirp('happy');
  }

  public pauseGame(): void {
    if (this.director.active) {
      this.escapeSpentAt = performance.now();
      this.skipCinematic();
      return;
    }
    if (this.mode !== 'play' || this.paused || this.gameOver || this.victory) return;
    this.paused = true;
    this.redrawBackdrop();
    this.keyCaptureActive = false;
    this.lastPauseToggleTime = performance.now();
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.shift.dropString();
    this.keys.clear();
    this.hasLastPointer = false;
    this.sound.updatePlayerLaser(false, false, 1);
    this.sound.setPaused(true);
    this.exitPointerLockSafely();
    this.saveGame();
    this.emitHud();
  }

  public resumeGame(): void {
    this.outOfSight.rest();
    if (!this.paused) return;
    this.paused = false;
    this.keyCaptureActive = false;
    this.lastPauseToggleTime = performance.now();
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.keys.clear();
    this.hasLastPointer = false;
    this.sound.setPaused(false);
    this.emitHud();
  }

  /** Out of play, or out of the pause menu, and back to where it was opened */
  public openPhoto(): void {
    if (this.photo || this.mode !== 'play' || this.gameOver || this.victory || this.tacticalCam || this.director.active) return;
    const fromMenu = this.paused;
    this.paused = true;
    this.releaseInputForEndScreen();
    this.shift.dropString();
    this.markAimedTower(null);
    this.clearRemoveHighlight();
    this.dungeon.buildGhost.visible = false;
    this.sound.setPaused(false);
    this.sound.playUiClick();
    const { root } = this.playerRig;
    const { camYaw, camPitch, playerYaw } = this;
    const { visible } = root;
    const near = new THREE.Vector3();
    /** A spot the lens can be at: not in a wall, not in a cupboard */
    const clear = (p: THREE.Vector3): boolean =>
      !this.isCameraPointBlocked(p.x, p.y, p.z, 0.3) && (!this.flightSpace?.ready || this.flightSpace.sweep(p, p, 0.22));
    // Every dot there is, whatever the game had to do without
    const full = renderPixelRatio(this.settings.graphics.resolution, window.devicePixelRatio);
    this.sizeBuffers(full, full);
    this.photo = new PhotoMode({
      camera: this.camera,
      canvas: this.canvas,
      keys: this.settings.keyboard,
      who: this.shift.def.shortName,
      place: placeName(this.activeSector),
      subject: () => near.copy(this.playerPos).setY(this.playerPos.y + 1.4),
      clear,
      draw: (scale) => {
        if (this.pictureRatio !== full * scale) this.sizeBuffers(full * scale, full * scale);
        this.renderFrame();
      },
      click: () => this.sound.playUiClick(),
      shutter: () => this.sound.playShutter(),
      taken: () => this.sewing.add('cheese'),
      closed: () => {
        this.photo = null;
        this.sizeBuffers(this.scenePixelRatio());
        this.camYaw = camYaw;
        this.camPitch = camPitch;
        this.playerYaw = playerYaw;
        root.rotation.y = playerYaw;
        root.visible = visible;
        this.playerRig.setMood?.(this.patchMood);
        this.cinePass?.setFilm(null);
        this.lastPauseToggleTime = performance.now();
        if (fromMenu && !this.gameOver && !this.victory) {
          this.sound.setPaused(true);
          this.redrawBackdrop();
          this.emitHud();
        } else this.resumeGame();
      },
    });
    this.emitHud();
  }

  /** What moves in front of the souvenir camera while everything else stands still */
  private updatePhoto(photo: PhotoMode, dt: number): void {
    photo.update(dt);
    const { root } = this.playerRig;
    root.visible = photo.look.shown;
    if (photo.look.faces) {
      const at = this.camera.position;
      const to = Math.atan2(at.x - this.playerPos.x, at.z - this.playerPos.z) - this.playerYaw;
      const off = Math.atan2(Math.sin(to), Math.cos(to));
      this.camYaw += off * (1 - Math.exp(-dt * 6));
      this.playerYaw = this.camYaw + Math.PI;
      this.camPitch *= Math.exp(-dt * 6);
      root.rotation.y = this.playerYaw;
      this.playerRig.setMood?.('happy');
      if (!photo.rolling) this.playerRig.updateAnim(this.wall, dt, 0, false, this.camPitch * 0.85, this.playerGrounded, this.playerVelY);
    }
    if (!photo.rolling) this.lightPool.update(this.camera, this.playerPos, false, dt);
  }

  public togglePause(): void {
    if (this.paused) this.resumeGame();
    else this.pauseGame();
  }

  public exitToMainMenu(): void {
    this.sound.unlock();
    this.director.abort();
    this.cineAlarm = false;
    this.slowMo = 0;
    this.sectorHeldTimer = 0;
    if (this.hasActiveRun && !this.gameOver) {
      this.saveGame();
    }
    this.hasActiveRun = false;
    this.pendingRun = null;
    this.paused = false;
    this.keyCaptureActive = false;
    this.lastPauseToggleTime = performance.now();
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.keys.clear();
    this.hasLastPointer = false;
    this.sound.setPaused(false);
    this.selectedBuild = null;
    this.aimedTowerId = null;
    this.removeMode = false;
    this.clearRemoveHighlight();
    this.currentBuildPreview = null;
    this.buildValid = false;
    this.gameOver = false;
    this.victory = false;
    this.wave = 1;
    this.waveActive = false;
    this.wavePrepRemaining = 0;
    this.wavePrepDuration = 0;
    this.lastPrepBeepSec = 0;
    this.spawnQueue = [];
    this.waveClock = 0;
    this.radio.restore([]);
    this.resetWeaponUnlocks();
    this.resetTowerUnlocks();
    this.airJumpAvailable = false;
    this.playerGrounded = true;
    this.coyoteTimer = 0;
    this.refreshMods();
    const rebuild = !this.titleWorldReady;
    if (rebuild) this.rebuildTitleWorld();
    this.setMode('title');
    if (rebuild) this.compileBackdrop();
  }

  /** After a sector has been played: a fresh map for the title, with its skirmish in it */
  private rebuildTitleWorld(): void {
    this.clearAliens();
    this.resetShowcaseLayout();
    this.shipProps.reset();
    this.shutterActiveTimer = 0;
    this.airlockVentTimer = 0;
    this.cargoDropActive = false;
    this.cargoDropImpactDone = false;
    this.cargoDropHitIds.clear();
    this.cryoValveTimer = 0;
    this.turretOverchargeTimer = 0;
    this.dungeon.setShutterClosed(false);
    this.pathfinder.setShutterClosed(false);
    this.applyCryoWingState(false, true, true);
    this.loadSectorWorld(titleMap().mapId, { savePrevious: false, restoreTowers: false, unlockGear: false, wave: loadSaveGame()?.activeSectorWave });
    this.spawnDemoSkirmish();
    this.titleWorldReady = true;
  }

  public updateSettings(patch: {
    sound?: Partial<GameSettings['sound']>;
    mouse?: Partial<GameSettings['mouse']>;
    controller?: Partial<GameSettings['controller']>;
    graphics?: Partial<GameSettings['graphics']>;
    gameplay?: Partial<GameSettings['gameplay']>;
  }): void {
    const prev = cloneSettings(this.settings);
    if (patch.sound) {
      this.settings.sound = { ...this.settings.sound, ...patch.sound };
    }
    if (patch.mouse) {
      this.settings.mouse = { ...this.settings.mouse, ...patch.mouse };
    }
    if (patch.controller) this.settings.controller = { ...this.settings.controller, ...patch.controller };
    if (patch.gameplay) {
      this.settings.gameplay = { ...this.settings.gameplay, ...patch.gameplay };
    }
    if (patch.graphics) {
      const nextG = { ...this.settings.graphics, ...patch.graphics };
      // If user manually tweaks individual knobs without specifying preset, mark as custom
      if (
        patch.graphics.preset === undefined &&
        (patch.graphics.resolution !== undefined ||
          patch.graphics.shadows !== undefined ||
          patch.graphics.water !== undefined ||
          patch.graphics.bloom !== undefined ||
          patch.graphics.fog !== undefined ||
          patch.graphics.cornerShade !== undefined)
      ) {
        nextG.preset = 'custom';
      }
      this.settings.graphics = nextG;
    }
    saveSettings(this.settings);
    this.applySettingsToEngine(prev, true);
    this.emitHud();
  }

  public applyGraphicsPreset(preset: Exclude<GraphicsPreset, 'custom'>): void {
    const prev = cloneSettings(this.settings);
    this.settings.graphics = {
      ...this.settings.graphics,
      preset,
      ...GRAPHICS_PRESETS[preset],
    };
    saveSettings(this.settings);
    this.applySettingsToEngine(prev, true);
    this.emitHud();
  }

  public setKeyBinding(action: KeyBindAction, code: string): void {
    if (!code || code === 'Escape') return;
    const prevCode = this.settings.keyboard[action];
    // Swap bindings cleanly if another action already uses this key
    for (const k of Object.keys(this.settings.keyboard) as KeyBindAction[]) {
      if (k !== action && this.settings.keyboard[k] === code) {
        this.settings.keyboard[k] = prevCode;
      }
    }
    this.settings.keyboard[action] = code;
    saveSettings(this.settings);
    this.emitHud();
  }

  public resetKeyBindings(): void {
    this.settings.keyboard = { ...DEFAULT_KEY_BINDINGS };
    saveSettings(this.settings);
    this.emitHud();
  }

  public resetCameraSettings(): void {
    const prev = cloneSettings(this.settings);
    this.settings.gameplay = {
      ...this.settings.gameplay,
      cameraHeight: DEFAULT_SETTINGS.gameplay.cameraHeight,
      cameraLift: DEFAULT_SETTINGS.gameplay.cameraLift,
      cameraDistance: DEFAULT_SETTINGS.gameplay.cameraDistance,
      cameraShoulder: DEFAULT_SETTINGS.gameplay.cameraShoulder,
      cameraDefaultPitch: DEFAULT_SETTINGS.gameplay.cameraDefaultPitch,
    };
    this.camPitch = THREE.MathUtils.clamp(
      THREE.MathUtils.degToRad(DEFAULT_SETTINGS.gameplay.cameraDefaultPitch),
      -0.65,
      1.0
    );
    saveSettings(this.settings);
    this.applySettingsToEngine(prev, true);
    if (!this.tacticalCam && this.mode === 'play') {
      this.snapCameraNextFrame = true;
      this.updateGameplayCamera(0);
    }
    this.emitHud();
  }

  public resetAllSettings(): void {
    const prev = cloneSettings(this.settings);
    this.settings = cloneSettings(DEFAULT_SETTINGS);
    saveSettings(this.settings);
    this.applySettingsToEngine(prev, true);
    this.emitHud();
  }

  private applySettingsToEngine(prev?: GameSettings, resizeIfNeeded = true): void {
    const s = this.settings;
    this.sound.setVolumes(s.sound);
    this.redrawBackdrop();

    const ratioChanged = !prev || prev.graphics.resolution !== s.graphics.resolution;
    if (ratioChanged) {
      if (resizeIfNeeded) this.handleResize();
    }

    if (!prev || prev.graphics.water !== s.graphics.water) this.sectorDungeon?.lake?.setQuality(s.graphics.water);
    const shadowsChanged = !prev || prev.graphics.shadows !== s.graphics.shadows;
    if (shadowsChanged && this.keyDirLight) {
      const enabled = s.graphics.shadows !== 'off';
      this.renderer.shadowMap.enabled = enabled;
      this.keyDirLight.castShadow = enabled && this.mode !== 'lab';
      if (enabled) {
        const size = s.graphics.shadows === 'high' ? 2048 : 1024;
        if (this.keyDirLight.shadow.mapSize.x !== size) giveShadowMap(this.keyDirLight, size);
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.renderer.toneMappingExposure = s.graphics.exposure;

    if (this.bloomPass) {
      this.bloomPass.strength = s.graphics.bloomStrength;
    }

    this.scene.fog = this.mode === 'lab' || !s.graphics.fog ? null : this.dungeonFog;

    if (!this.tacticalCam && this.mode === 'play' && this.paused) {
      this.camera.fov = s.graphics.fov;
      this.camera.updateProjectionMatrix();
      if (
        !prev ||
        prev.gameplay.cameraHeight !== s.gameplay.cameraHeight ||
        prev.gameplay.cameraLift !== s.gameplay.cameraLift ||
        prev.gameplay.cameraDistance !== s.gameplay.cameraDistance ||
        prev.gameplay.cameraShoulder !== s.gameplay.cameraShoulder ||
        prev.gameplay.cameraDefaultPitch !== s.gameplay.cameraDefaultPitch
      ) {
        if (prev && prev.gameplay.cameraDefaultPitch !== s.gameplay.cameraDefaultPitch) {
          this.camPitch = THREE.MathUtils.clamp(
            THREE.MathUtils.degToRad(s.gameplay.cameraDefaultPitch),
            -0.65,
            1.0
          );
        }
        this.snapCameraNextFrame = true;
        this.updateGameplayCamera(0);
      }
    }
  }

  /** Swaps the dungeon and the specimen lab, with the lights and haze that belong to each */
  private dressScene(relight: boolean): void {
    const inLab = this.mode === 'lab';
    this.scene.fog = inLab || !this.settings.graphics.fog ? null : this.dungeonFog;
    this.lab.setActive(inLab);
    if (relight) this.applySectorMood();
    this.dungeon.group.visible = !inLab;
    this.playerRig.root.visible = !inLab;
    this.gameplayGroup.visible = !inLab;
    if (this.keyDirLight) {
      this.keyDirLight.castShadow = !inLab && this.settings.graphics.shadows !== 'off';
    }
  }

  /** Has the driver compile what nobody has looked at yet, so that it does not stop a menu or a fight when they do */
  private compileBackdrop(): void {
    // Shaders differ between the screen and the composer's target
    this.renderer.setRenderTarget(this.composer?.renderTarget1 ?? null);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }

  /** Bodies that have been built and drawn once, `mop` is Patch with his mop */
  private readonly warmBodies = new Set<CharacterId | 'mop'>();
  private warmingCrew = false;

  /**
   * Somebody new on shift is a body to build, a second Patch to mop round the core, and shaders nothing else uses.
   * Done one at a time behind the menus, so the choice on the deck plan answers at once. Stops when the player goes
   * off to play, and the deck plan carries on with whoever is left.
   */
  private async warmCrew(): Promise<void> {
    if (this.warmingCrew) return;
    this.warmingCrew = true;
    const breath = (): Promise<void> => new Promise((r) => window.setTimeout(r, 60));
    const inMenu = (): boolean => this.mode === 'title' || this.menuCoversScene();
    const target = sceneTarget(16);
    const cam = new THREE.PerspectiveCamera(60, 1, 0.25, 100);
    for (const who of [...CHARACTERS.map((c) => c.id), 'mop' as const]) {
      if (this.warmBodies.has(who)) continue;
      await breath();
      if (!inMenu()) break;
      const known = who === 'mop' || this.bodies.has(who);
      const { root } = who === 'mop' ? this.caretaker.body() : this.bodyOf(who);
      if (!known) root.visible = false;
      this.renderer.setRenderTarget(this.composer?.renderTarget1 ?? null);
      const ready = this.renderer.compileAsync(root, this.camera, this.scene);
      this.renderer.setRenderTarget(null);
      await ready;
      if (!inMenu()) break;
      this.drawAlone(root, target, cam);
      this.warmBodies.add(who);
    }
    target.dispose();
    this.warmingCrew = false;
  }

  /** Draws one body off screen with nothing else in the picture, under the lights of the map */
  private drawAlone(root: THREE.Object3D, target: THREE.WebGLRenderTarget, cam: THREE.PerspectiveCamera): void {
    const { parent, visible } = root;
    const others = this.scene.children.filter((o) => o.visible && !(o as THREE.Light).isLight);
    for (const o of others) o.visible = false;
    this.scene.add(root);
    root.visible = true;
    root.updateWorldMatrix(true, true);
    cam.position.copy(root.position).add(new THREE.Vector3(0, 2, 7));
    cam.lookAt(root.position.x, root.position.y + 1, root.position.z);
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, cam);
    this.renderer.setRenderTarget(null);
    root.visible = visible;
    parent?.add(root);
    for (const o of others) o.visible = true;
  }

  /**
   * The lab has its own lights, so every material in it needs a shader the dungeon never uses.
   * Compile those in the background from the title, then draw each specimen once off screen,
   * so neither opening the lab nor switching specimen waits for the graphics driver.
   */
  private warmLab(): void {
    const target = sceneTarget(16);
    const cam = new THREE.PerspectiveCamera(60, 1, 0.25, 100);
    cam.position.copy(this.lab.origin).add(new THREE.Vector3(0, 6, 16));
    cam.lookAt(this.lab.origin.x, this.lab.origin.y + 2, this.lab.origin.z);
    cam.updateMatrixWorld();

    const insideLab = (work: () => void): void => {
      const mode = this.mode;
      this.mode = 'lab';
      this.dressScene(true);
      this.renderer.setRenderTarget(target);
      work();
      this.renderer.setRenderTarget(null);
      this.mode = mode;
      this.dressScene(true);
    };

    const waiting = [...ALIEN_SPECIES_ORDER];
    const drawNext = (): void => {
      // Already in the lab, or busy playing: whatever is left can load when it is needed
      const species = this.mode === 'title' || this.mode === 'staging' || this.mode === 'upgrades' ? waiting.shift() : undefined;
      if (!species) {
        target.dispose();
        return;
      }
      insideLab(() => this.lab.withOnly(species, () => this.renderer.render(this.scene, cam)));
      window.setTimeout(drawNext, 60);
    };

    let compiled: Promise<unknown> = Promise.resolve();
    insideLab(() => {
      // `compile` counts the lights of both arguments, so the lab must not be in the scene as well
      this.scene.remove(this.lab.group);
      compiled = this.renderer.compileAsync(this.lab.group, cam, this.scene);
      this.scene.add(this.lab.group);
    });
    void compiled.then(drawNext);
  }

  /**
   * Everything a fight may bring that nothing on the title uses: aliens of every kind, the ghosts that fade, sparks and
   * goo, defenses, salvage drones. Without this the first of each stops the game for a moment.
   */
  private rehearseFight(): Promise<void> {
    const mood = (): Mood => (this.mode === 'title' || this.menuCoversScene() ? 'free' : this.waveActive || this.director.active ? 'busy' : 'calm');
    const rehearsal = new Rehearsal(this.renderer, this.scene, () => this.composer?.renderTarget1 ?? null, mood);
    const aliens = ([null, 'volatile', 'ghost', 'alpha'] as const).flatMap((strain) =>
      ALIEN_SPECIES_ORDER.flatMap((species) => [false, true].map((dead) => this.alienAct(species, strain, dead)))
    );
    const defenses = TOWERS.flatMap(({ type }) =>
      ([1, 2, 3] as const).map((tier): Act => ({ set: () => createTowerRig(type, tier, this.tex, type === 'sentry' ? this.mods.sentryBarrelCount : 1).root }))
    );
    const plain = ALIEN_SPECIES_ORDER.length * 2;
    return rehearsal.run([this.effectsAct(), ...aliens.slice(0, plain), this.cleanupSwarm.act(), ...defenses, ...aliens.slice(plain)]);
  }

  private alienAct(species: AlienSpeciesId, strain: AlienStrain | null, dead: boolean): Act {
    let rig: ReturnType<typeof createAlienRig> | null = null;
    return {
      set: () => {
        rig = createAlienRig(species, this.tex);
        if (strain) styleStrain(rig, strain);
        if (dead) {
          triggerAlienDeathPose(rig, 0, 1);
          updateAlienRigAnimation(rig, 0, 'die', 0, false, 1 / 60);
          // The dead one stands in for how they look from far away
          rig.beast?.closeUp(false);
        }
        return rig.root;
      },
      strike: () => rig && disposeAlienRig(rig),
      soon: () => !strain && waveDef(this.activeSector, this.activeSectorWave).entries.some((e) => e.species === species),
    };
  }

  /** Sparks, rings, marks on the deck: one of each, far below where nobody looks. They burn out by themselves, and what is drawn are copies. */
  private effectsAct(): Act {
    return {
      soon: () => true,
      set: () => {
        const [x, z] = this.getActiveCoreWorldCenter();
        const before = new Set<THREE.Object3D>();
        this.gameplayGroup.traverse((o) => before.add(o));
        const at = new THREE.Vector3(x + 7, this.groundY(x, z) - 60, z);
        const down = new THREE.Vector3(0, -1, 0);
        for (const kind of ['laser', 'plasma', 'cryo', 'flame', 'saw', 'arc', 'acid', 'singularity', 'shotgun'] as const) this.spawnDirectHitFX(kind, at, down, '#ffffff');
        this.spawnShockwave(at.x, at.y, at.z, 1, '#ffffff', 0.2);
        this.spawnBeamLine(at, at.clone().add(down), '#ffffff', 0.05, 0.1);
        this.spawnLightningBolt(at, at.clone().add(down), '#68e8ff', { strands: 3, forks: 1, width: 0.2, maxLife: 0.12 });
        this.lightningPool.update(0.016, this.camera.position);
        this.hits.hit({ point: at, normal: down.clone().negate(), distance: 0, stuff: 'soil', color: new THREE.Color(0x40301c) }, 1, '#ffffff');
        this.spawnDecal(at.x, at.z, '#40301c', 0.4);
        const goo = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), this.getAcidProjMat('damage'));
        const pool = new THREE.Mesh(createGooSplatterGeometry(1, 0.4), createGooFlowMaterial('damage', 1));
        pool.receiveShadow = true;
        const all = new THREE.Group();
        all.add(goo, pool, createShot('slug'), new AmmoCounter().root);
        this.gameplayGroup.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.material || (before.has(o) && !(o as THREE.InstancedMesh).isInstancedMesh)) return;
          const copy = m.clone(false);
          copy.position.set(0, 0, 0);
          if ((copy as THREE.InstancedMesh).isInstancedMesh) (copy as THREE.InstancedMesh).count = 1;
          all.add(copy);
        });
        return all;
      },
    };
  }

  public setMode(newMode: GameMode): void {
    this.sound.unlock();
    if (newMode === 'play') {
      if (this.pendingRun) {
        this.restoreFromSave({ ...this.pendingRun, mode: 'play' });
        this.emitHud();
        return;
      }
      if (this.mapCompleted) {
        this.deployToMap(this.activeSector.mapId);
        return;
      }
      this.titleWorldReady = false;
    }
    const prevMode = this.mode;
    const wasCovered = this.menuCoversScene();
    this.mode = newMode;
    if (this.menuCoversScene() !== wasCovered) this.handleResize();
    if (newMode !== 'play') {
      this.shift.dropString();
      this.sectorHeldTimer = 0;
      this.paused = false;
      this.keyCaptureActive = false;
      this.sound.setPaused(false);
      this.exitPointerLockSafely();
    }
    this.dressScene((newMode === 'lab') !== (prevMode === 'lab'));
    this.outOfSight.rest();
    this.sound.setSceneMix(newMode);
    if (newMode === 'play') {
      this.leftMouseDown = false;
      this.rightMouseDown = false;
      this.hasLastPointer = false;
      if (prevMode !== 'play') this.snapCameraNextFrame = true;
      this.updateBuildSurfaceVisuals();
    } else {
      if ((newMode === 'upgrades' || newMode === 'staging') && prevMode === 'lab') {
        this.updateTitleCamera();
      }
      this.hideBuildPreviews();
      this.clearRemoveHighlight();
      this.dungeon.setBuildSurfaceMode('none');
    }
    if (this.hasActiveRun && prevMode !== newMode && (newMode === 'play' || newMode === 'staging' || newMode === 'upgrades')) {
      this.saveGame();
    }
    this.emitHud();
  }

  public startFreshGame(difficulty: DifficultyId = 'custodian'): void {
    this.sound.unlock();
    this.headIn();
    this.director.abort();
    this.paused = false;
    this.sound.setPaused(false);
    this.difficulty = difficulty;
    this.endless = false;
    this.giveOrder(null);
    this.endlessBest.clear();
    this.unlockedSectors = new Set<SectorId>(['airlock']);
    this.clearedSectors.clear();
    this.bestGrade.clear();
    this.bestWaves.clear();
    this.savedTowers.clear();
    this.chosenMaps.clear();
    this.lastClearReport = null;
    this.showcaseAllSectorsUnlocked = false;
    this.upgrades.reset();
    setMended([]);
    this.refreshMods();
    this.scrap = FIRST_SCRAP;
    this.kills = 0;
    this.score = 0;
    this.combo = 0;
    this.resetWeaponUnlocks();
    this.resetTowerUnlocks();
    this.bannerText = null;
    this.bannerTimer = 0;
    this.gameOver = false;
    this.victory = false;
    this.radio.restore([]);
    this.loadSectorWorld(mainMap('airlock').mapId, { savePrevious: false, restoreTowers: false, unlockGear: true });
    this.lockLoadoutForMap();
    this.wave = 1;
    this.activeSectorWave = 1;
    this.sectorStartElapsed = this.elapsed;
    this.sectorScrapEarned = 0;
    this.sectorKills = 0;
    this.sectorSewn = [];
    this.waveActive = false;
    this.wavePrepRemaining = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
    this.wavePrepDuration = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
    this.lastPrepBeepSec = XenocryptEngine.INITIAL_WAVE_PREP_SECONDS;
    this.hasActiveRun = true;
    this.autoSaveTimer = 0;
    this.seenIntros.clear();
    this.seenIntros.add('sector:airlock');
    this.setMode('play');
    this.fetchTalk();
    this.playIntro();
    this.saveGame();
    this.emitHud();
  }

  /** After losing the core: back to the build phase before the wave that did it */
  public retryWave(): void {
    const c = this.waveCheckpoint;
    if (!c) return;
    this.sound.unlock();
    this.director.abort();
    // What was said is said: only the fight begins again
    this.restoreFromSave({ ...c, heard: [...this.radio.log], mode: 'play', waveActive: false, aliens: [], spawnQueue: [], wavePrepRemaining: 30, wavePrepDuration: 30, coreHp: Math.max(c.coreHp, this.coreMaxHp * (this.mission ? 1 : 0.6)) });
    this.waveCheckpoint = c;
    this.emitHud();
  }

  public startWave(waveNum?: number): void {
    if (this.sectorHeldTimer > 0) return;
    this.sound.unlock();
    if (this.mission && !this.mission.ready) {
      this.showBanner('Wait for Crumb to reach camp', '#ffb45a');
      this.sound.playError();
      return;
    }
    this.saveGame();
    this.waveCheckpoint = this.hasActiveRun ? this.lastSave : null;
    this.wavePrepRemaining = 0;
    this.wavePrepDuration = 0;
    this.lastPrepBeepSec = 0;
    const sectorWaves = this.activeSector.waves;
    const targetWave = waveNum !== undefined ? waveNum : this.activeSectorWave;
    this.activeSectorWave = Math.max(1, Math.min(this.endless ? 9999 : sectorWaves.length, targetWave));
    this.wave = this.activeSectorWave;
    this.siege?.prepare(this.activeSectorWave, false);
    const def = waveDef(this.activeSector, this.activeSectorWave);
    /** Endless: every pass through the sector's waves comes back harder */
    const over = Math.max(0, this.activeSectorWave - sectorWaves.length);
    const swarm = DIFFICULTY_MAP[this.difficulty].count * this.rules.count * (1 + over * 0.05);
    this.activeWaveHpScale = over > 0 ? Math.max(...sectorWaves.map((w) => w.hpScale ?? 1)) * (1 + over * 0.09) : (def.hpScale ?? 1);
    this.activeWaveSpeedScale = def.speedScale ?? 1;
    this.activeWaveBountyScale = def.bountyScale ?? 1;

    // Gates of earlier waves are simply open; the new ones of this wave tear before the first alien comes
    this.refreshGates(false, 'prep');
    this.waveClock = this.refreshGates(true, 'fight') ? -XenocryptEngine.GATE_OPENING_SECONDS : 0;
    this.spawnQueue = waveStream(this.activeSector, this.activeSectorWave, swarm).map(({ species, at, gate, index }) => ({
      species,
      strain: (species === 'drone' ? this.rules.drones : null) ?? strainForSpawn(this.activeSector.index, this.activeSectorWave, species, index),
      spawnAt: at,
      gate,
    }));
    this.waveActive = true;
    this.waveBook = { shots: 0, built: this.towers.length > 0 };
    this.stageWon = false;
    this.mission?.begin();
    this.siege?.begin();
    this.sound.playWaveHorn();
    this.sound.musicStinger(this.mission?.boss || def.entries.some((e) => e.species === 'matriarch') ? 'boss' : 'wave');

    const isFinalWave = !this.endless && this.activeSectorWave >= sectorWaves.length;
    const bannerColor =
      this.activeSector.isFinale && isFinalWave
        ? '#ffd166'
        : isFinalWave
        ? '#d05bff'
        : this.activeSector.accentColor;
    this.showBanner(
      this.mission ? def.title : over > 0 ? `Wave ${this.activeSectorWave}` : `Wave ${this.activeSectorWave}: ${def.title}`,
      bannerColor
    );
    if (this.siege) {
      this.radio.say(`map_${this.activeSector.mapId}_w${this.activeSectorWave}`);
    } else if (this.activeSector.id === 'atrium' && def.number === sectorWaves.length) {
      this.radio.say('sector_atrium_finale_wave7', 'story');
    } else if (this.mission) {
      this.radio.say(`${this.shift.who}_${this.activeSector.id}_s${this.activeSectorWave}`, 'story');
    } else {
      if (def.entries.some((e) => e.species === 'matriarch')) {
        if (this.pickUp((f) => f.when === 'matriarch').length > 0) this.sound.playUpgrade();
        this.radio.say('boss_spawn', 'urgent');
      }
      this.radio.say(`map_${this.activeSector.mapId}_w${this.activeSectorWave}`);
      this.radio.say(`sector_${this.activeSector.id}_w${this.activeSectorWave}`, this.activeSectorWave === 3 ? 'story' : 'talk');
    }
    this.saveGame();
    this.emitHud();
  }

  /** Extra aliens on top of whatever is coming, out of the gates of the present wave */
  private sendThroughGates(species: AlienSpeciesId[]): void {
    if (!this.waveActive) {
      this.spawnQueue = [];
      this.waveClock = 0;
    }
    this.waveActive = true;
    const wait = this.refreshGates(true) ? XenocryptEngine.GATE_OPENING_SECONDS : 0;
    const gates = gatesForWave(this.activeSector, this.activeSectorWave);
    species.forEach((sp, i) => this.spawnQueue.push({ species: sp, spawnAt: this.waveClock + wait + i * 0.3, gate: gateForSpawn(gates, 0, i) }));
    this.spawnQueue.sort((a, b) => a.spawnAt - b.spawnAt);
  }

  /** What every gate is doing right now. The title shows them all at work. */
  private currentGates(phase?: 'prep' | 'fight' | 'over'): GateStatus[] {
    const sector = this.activeSector;
    if (this.mode === 'title') return sectorGates(sector).map((g) => ({ number: g.number, open: true, role: 'active' }));
    const over = this.victory || this.sectorHeldTimer > 0;
    const gates = gateStatuses(sector, this.activeSectorWave, phase ?? (over ? 'over' : this.waveActive ? 'fight' : 'prep'));
    if (this.cineSealed && gates.length > 0) gates[0] = { number: 1, open: false, role: 'idle' };
    return gates;
  }

  /**
   * Brings the breaches in line with the wave; cheap when nothing changed. `animate` tears open what was
   * still sealed. Returns whether a gate is about to burst.
   */
  private refreshGates(animate = false, phase?: 'prep' | 'fight' | 'over'): boolean {
    if (!this.sectorDungeon) return false;
    const gates = this.currentGates(phase);
    const key = gates.map((g) => `${g.number}${g.open}${g.role}`).join();
    if (key === this.gateKey) return false;
    this.gateKey = key;
    const used = gates.filter((g) => g.role !== 'idle').map((g) => g.number);
    this.pathfinder.setGatesInUse(used.length > 0 ? sectorGates(this.activeSector).filter((g) => used.includes(g.number)).flatMap((g) => g.tiles) : null);
    const { breaches } = this.sectorDungeon!;
    breaches.onBurst = (site) => this.onGateBurst(site);
    const bursting = breaches.setStatus(gates, animate);
    for (const n of bursting) this.sound.playBreachOpen(sectorGates(this.activeSector)[n - 1]);
    return bursting.length > 0;
  }

  /** The hull gives way: plates and skin are the breach's own business, the rest of the noise is made here */
  private onGateBurst(site: BreachSite): void {
    const into = new THREE.Vector3(site.nx, 0.12, site.nz).normalize();
    const at = new THREE.Vector3(site.x + site.nx * 1.4, site.y + 3.2, site.z + site.nz * 1.4);
    // Marks on the plates have nothing left to stick to
    this.hits.wipe(at, 6);
    this.decals = this.decals.filter((d) => {
      if (d.mesh.position.distanceTo(at) > 6) return true;
      this.disposeDecal(d);
      return false;
    });
    const p = new THREE.Vector3();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      p.set(at.x + Math.cos(a) * 2.6 * site.nz, at.y + Math.sin(a) * 2.4, at.z - Math.cos(a) * 2.6 * site.nx);
      this.spawnPuff(p, into, 1, i % 3 === 0 ? '#5a3a26' : '#2a2624', 1.4, 5.2, 7, 1.3, 0.5, 0.7);
      this.spawnDirectionalBurst(p, into, 9, i % 2 ? '#ff8a3c' : '#ffd08a', 15, 0.9, 16, 0.7);
    }
    this.spawnPuff(at, into, 3, '#ff8a3c', 1.6, 6, 5, 0.35, 0.6, 0.4, true);
    const far = Math.hypot(site.x - this.playerPos.x, site.z - this.playerPos.z);
    this.recoilShake = Math.max(this.recoilShake, 1.5 * Math.max(0.12, 1 - far / 60));
  }

  public spawnAllSpeciesShowcase(): void {
    if (this.mission) return;
    this.sound.unlock();
    this.wavePrepRemaining = 0;
    this.wavePrepDuration = 0;
    this.lastPrepBeepSec = 0;
    this.sendThroughGates(['drone', 'drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch']);
    this.sound.playWaveHorn();
    this.showBanner('All species at once', '#c850ff');
    this.emitHud();
  }

  public spawnBossNow(): void {
    if (this.mission) return;
    this.sound.unlock();
    this.wavePrepRemaining = 0;
    this.wavePrepDuration = 0;
    this.lastPrepBeepSec = 0;
    this.sendThroughGates(['matriarch', 'squid', 'squid']);
    const unlockedNova = this.pickUp((f) => f.when === 'matriarch').length > 0;
    this.sound.playWaveHorn();
    this.showBanner(
      unlockedNova
        ? 'Brood Matriarch. Nova launcher unlocked'
        : 'Brood Matriarch',
      '#d65aff'
    );
    this.radio.say('boss_spawn', 'urgent');
    this.sound.playPatchChirp('alert');
    this.emitHud();
  }

  public toggleCryoWing(): void {
    this.sound.unlock();
    this.applyCryoWingState(!this.cryoWingUnlocked, false, false);
    this.emitHud();
  }

  public unlockAllMapWings(silent = false): void {
    this.sound.unlock();
    if (!this.cryoWingUnlocked) {
      this.applyCryoWingState(true, false, silent);
    } else if (!silent) {
      this.sound.playUpgrade();
      this.showBanner('Everything is already open', '#ffd166');
    }
    if (!silent) this.emitHud();
  }

  public unlockAllGameplay(): void {
    this.sound.unlock();
    if (!this.cryoWingUnlocked) {
      this.applyCryoWingState(true, false, true);
    }
    this.upgrades.unlockAll();
    this.unlockAllWeapons(true);
    this.unlockAllTowers(true);
    this.recomputeModifiers();
    this.scrap = Math.max(this.scrap, 3000);
    this.sound.playBulkheadUnlock();
    this.sound.playUpgrade();
    this.showBanner('Everything unlocked', '#ffd166');
    this.saveGame();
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
        const news = this.pickUp(readyIn('cryo'), false);
        this.sound.playBulkheadUnlock();
        this.sound.playPatchChirp('alert');
        this.playerRig.triggerHappyBounce?.();
        this.patchHappyTimer = 1.6;
        this.showBanner(
          news.length > 0 ? `Med-bay open. New: ${news.join(', ')}` : 'Med-bay open',
          '#66f0ff'
        );
        this.radio.say('cryo_unlock');
        this.recoilShake = Math.max(this.recoilShake, 0.35);
      } else {
        this.sound.playShutterSlam();
        this.showBanner('Med-bay sealed', '#ffaa3b');
      }
    }
  }

  private triggerPropById(propId: string): boolean {
    const res = this.shipProps.tryActivateProp(propId, ['airlock', 'atrium', 'cryo']);
    if (!res.ok) return false;
    const { prop, targetWorldPos } = res;
    const tx = targetWorldPos.x;
    const ty = targetWorldPos.y;
    const tz = targetWorldPos.z;

    if (prop.kind === 'airlock_vent') {
      this.airlockVentTimer = prop.activeDuration;
      this.airlockVentCenter.set(tx, ty, tz);
      this.airlockVentRadius = prop.effectRadius;
      this.sound.playAirlockVent();
      this.sound.playPatchChirp('curious');
      this.spawnShockwave(tx, ty + 0.35, tz, 8.5, '#ff6b4a', 0.55);
      this.showBanner('Airlock open', '#ff6b4a');
      this.radio.say('prop_airlock_vent', 'aside');
    } else if (prop.kind === 'cargo_drop') {
      const cargo = this.shipProps.getCargoDropState();
      this.cargoDropActive = true;
      this.cargoDropImpactDone = false;
      this.cargoDropHitIds.clear();
      this.cargoDropPrevBottomY = cargo.bottomY;
      this.sound.playCargoSnap();
      this.sound.playPatchChirp('happy');
      this.showBanner('Freight released', '#ffaa3b');
      this.radio.say('prop_cargo_drop', 'aside');
    } else if (prop.kind === 'cryo_valve') {
      this.cryoValveTimer = prop.activeDuration;
      this.cryoValveCenter.set(tx, ty, tz);
      this.cryoValveRadius = prop.effectRadius;
      const unlockedCryo = this.pickUp((f) => f.when === 'coolant').length > 0;
      this.sound.playCryoBurst();
      this.sound.playPatchChirp(unlockedCryo ? 'happy' : 'curious');
      if (unlockedCryo) {
        this.sound.playUpgrade();
        this.playerRig.triggerHappyBounce?.();
        this.patchHappyTimer = 1.6;
        this.showBanner('Coolant burst. Frost cannon charged', '#66f0ff');
        this.radio.say('unlock_cryo_cannon');
      } else {
        this.showBanner('Coolant burst', '#66f0ff');
        this.radio.say('prop_cryo_valve', 'aside');
      }
    } else if (prop.kind === 'blast_shutter') {
      this.shutterActiveTimer = prop.activeDuration;
      this.dungeon.setShutterClosed(true);
      this.pathfinder.setShutterClosed(true);
      this.sound.playShutterSlam();
      this.sound.playPatchChirp('alert');
      this.recoilShake = Math.max(this.recoilShake, 0.4);
      this.showBanner('Gate shut for 14 seconds', '#ff4f5e');
      this.radio.say('prop_blast_shutter', 'aside');
    } else if (prop.kind === 'repair_terminal') {
      this.turretOverchargeTimer = prop.activeDuration;
      this.turretOverchargeCenter.set(tx, ty, tz);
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
      this.spawnShockwave(tx, ty + 0.35, tz, 11.5, '#ffd166', 0.65);
      this.spawnBurst(tx, ty + 1.3, tz, 18, '#ffd166', 8);
      this.showBanner('Overcharge: repaired, guns 35% faster', '#ffd166');
      this.radio.say('prop_repair_terminal', 'aside');
    }

    this.emitHud();
    return true;
  }

  private computeCrushAmountFromBottomY(a: AlienEntity, pressBottomY: number): number {
    const specH = ALIEN_SPECIES[a.species].height;
    const minSy = getCrushMinScaleY(a.species);
    const baseY = a.pos.y + a.hoverY + a.ai.airOffsetY;
    const topY = baseY + specH;
    const denom = Math.max(0.25, baseY + specH * (1 - minSy));
    return THREE.MathUtils.clamp((topY - pressBottomY) / denom, 0, 1);
  }

  private releaseCrushersForSource(sourceId: number, hitDeck = false): void {
    for (const a of this.aliens) {
      if (a.crushSourceId !== sourceId) continue;
      a.crushPressBottomY = null;
      a.crushSourceId = null;
      if (hitDeck) {
        if (a.dead) {
          a.rig.crushSquash = 1.0;
        } else {
          a.crushPhase = 'pinned';
          a.crushTimer = 0;
          a.crushAmount = 1.0;
        }
      } else if (!a.dead && a.crushPhase === 'slamming') {
        a.crushPhase = 'recovering';
        a.crushTimer = 0;
      }
    }
  }

  private updateCargoDropImpact(): void {
    const CARGO_SOURCE_ID = -100;
    const cargo = this.shipProps.getCargoDropState();
    const prevBottomY = this.cargoDropPrevBottomY;
    const currBottomY = cargo.bottomY;

    if (!cargo.active && !cargo.hitFloor) {
      this.cargoDropActive = false;
      this.releaseCrushersForSource(CARGO_SOURCE_ID, false);
      this.cargoDropHitIds.clear();
      return;
    }

    // Only squash enemies actually contacted by the descending freight crate footprint
    for (const a of this.aliens) {
      if (this.cargoDropHitIds.has(a.id)) {
        if (a.dead || a.crushPhase === 'slamming') {
          a.crushPressBottomY = currBottomY;
          const desired = this.computeCrushAmountFromBottomY(a, currBottomY);
          if (a.dead) {
            a.rig.crushSquash = Math.max(a.rig.crushSquash ?? 0, desired);
          } else {
            a.crushAmount = Math.max(a.crushAmount, desired);
          }
        }
        continue;
      }
      if (a.dead) continue;
      const physR = getAlienPhysicalRadius(a.radius);
      if (
        Math.abs(a.pos.x - cargo.centerX) > cargo.halfW + physR * 0.45 ||
        Math.abs(a.pos.z - cargo.centerZ) > cargo.halfD + physR * 0.45
      ) {
        continue;
      }
      const baseY = a.pos.y + a.hoverY + a.ai.airOffsetY;
      const alienTopY = baseY + ALIEN_SPECIES[a.species].height;
      if (currBottomY <= alienTopY && prevBottomY >= Math.max(cargo.floorY, baseY - 0.5)) {
        this.cargoDropHitIds.add(a.id);
        const desired = this.computeCrushAmountFromBottomY(a, currBottomY);
        this.damageAlien(a, 240, false, true, 'tower', undefined, {
          kind: 'ceil_crusher',
          dirY: -1,
        });
        if (a.dead) {
          a.rig.crushSquash = desired;
        } else if (a.crushPhase === 'slamming') {
          a.crushPressBottomY = currBottomY;
          a.crushSourceId = CARGO_SOURCE_ID;
          a.crushAmount = Math.max(a.crushAmount, desired);
        }
        this.spawnBurst(a.pos.x, Math.max(a.pos.y + 0.4, currBottomY), a.pos.z, 10, '#ffaa3b', 8);
      }
    }

    if (cargo.hitFloor && !this.cargoDropImpactDone) {
      this.cargoDropImpactDone = true;
      this.cargoDropActive = false;
      this.releaseCrushersForSource(CARGO_SOURCE_ID, true);
      this.sound.playCargoImpact(new THREE.Vector3(cargo.centerX, cargo.floorY + 0.2, cargo.centerZ));
      this.spawnShockwave(cargo.centerX, cargo.floorY + 0.25, cargo.centerZ, cargo.effectRadius, '#ffaa3b', 0.55);
      this.spawnSurfaceImpact('crush', new THREE.Vector3(cargo.centerX, cargo.floorY, cargo.centerZ), this.yAxis, '#ffaa3b', {
        scale: 2.8,
      });
      this.spawnBurst(cargo.centerX, cargo.floorY + 0.8, cargo.centerZ, 22, '#ffaa3b', 11);
      this.recoilShake = Math.max(this.recoilShake, 0.55);
      

      // Radial shockwave pushes & damages nearby grounded enemies WITHOUT squashing them
      for (const a of this.aliens) {
        if (a.dead || a.flying || this.cargoDropHitIds.has(a.id)) continue;
        const dx = a.pos.x - cargo.centerX;
        const dz = a.pos.z - cargo.centerZ;
        const dist = Math.hypot(dx, dz);
        if (dist <= cargo.effectRadius) {
          const norm = dist / cargo.effectRadius;
          const blastDmg = Math.round(140 * (1 - 0.45 * norm));
          const inv = dist > 0.001 ? 1 / dist : 0;
          this.damageAlien(a, blastDmg, false, false, 'tower', undefined, {
            kind: 'generic',
            dirX: dx * inv,
            dirZ: dz * inv,
          });
          a.vel.x += dx * inv * (8.5 * (1 - 0.45 * norm));
          a.vel.z += dz * inv * (8.5 * (1 - 0.45 * norm));
        }
      }
      this.cargoDropHitIds.clear();
    }

    this.cargoDropPrevBottomY = currBottomY;
  }

  /**
   * Picks what the interact key acts on: of everything in reach, the thing nearest the crosshair. The prompt
   * names it, so a press never does anything else. Props that are still recharging only show without a rival.
   */
  private updateInteractTarget(): void {
    const held = interactId(this.interactTarget);
    this.interactTarget = null;
    if (this.gameOver || this.victory || this.playerDownTimer > 0) return;
    const p = this.playerPos;
    let bestScore = Infinity;
    const offer = (target: InteractTarget, x: number, y: number, z: number, handicap = 0): void => {
      const to = this.tmpInteract.set(x, y, z);
      // The large map has no crosshair of Patch's own: there it is simply the nearest
      const off = this.tacticalCam ? Math.hypot(x - p.x, z - p.z) * 0.1 : to.sub(this.camera.position).angleTo(this.camera.getWorldDirection(this.tmpInteractDir));
      // Two things side by side must not take turns while the crosshair rests between them
      const score = off + handicap - (interactId(target) === held ? 0.05 : 0);
      if (score >= bestScore) return;
      bestScore = score;
      this.interactTarget = target;
    };

    const atSentry = (tw: TowerEntity | null): boolean => tw?.type === 'sentry' && Math.hypot(tw.pos.x - p.x, tw.pos.z - p.z) < 4.2 && Math.abs(tw.pos.y - p.y) < 2.5;
    // The one with the ring round it is the one that is meant, not its neighbour
    const aimed = this.getAimedTower();
    const marked = this.tacticalCam ? atSentry(aimed) : aimed !== null;
    for (const tw of this.towers) {
      // One round short is reason enough. A full one gives way to anything else there is to do here
      if (atSentry(tw) && (!marked || tw === aimed)) offer({ kind: 'sentry', tower: tw }, tw.pos.x, tw.pos.y + 1.2, tw.pos.z, this.needsRounds(tw) ? 0 : 20);
    }

    const prop = this.shipProps.getNearestProp(p.x, p.z, 5.6, ['airlock', 'atrium', 'cryo']);
    const task = this.mission?.offer() ?? this.siege?.offer();
    if (task) offer({ kind: 'mission', offer: task, at: p }, p.x, p.y + 1.4, p.z, -10);
    if (prop) offer({ kind: 'prop', prop }, prop.worldPos[0], prop.worldPos[1] - 0.7, prop.worldPos[2], prop.ready ? 0 : 10);

    if (this.tacticalCam) return;
    const look = this.camera.getWorldDirection(this.tmpInteractDir);
    const ahead = Math.hypot(look.x, look.z) || 1;
    const job = this.jobHere();
    if (job && Math.hypot(job.at.x - p.x, job.at.z - p.z) < NOTE_REACH + 0.6 && Math.abs(job.at.y - p.y) < 2.6) offer({ kind: 'job', job: job.def }, job.at.x, job.at.y + 1.1, job.at.z);
    const film = RECORDINGS[this.activeSector.mapId];
    const lens = this.sectorDungeon?.reel?.camera;
    if (film && lens && !this.waveActive && Math.hypot(lens.x - p.x, lens.z - p.z) < NOTE_REACH + 0.5 && Math.abs(lens.y - 1.4 - p.y) < 2.6) offer({ kind: 'reel', rec: film }, lens.x, lens.y, lens.z);
    for (const spot of this.crewNotes.spots) {
      const dx = spot.x - p.x;
      const dz = spot.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > NOTE_REACH || Math.abs(spot.y - p.y) > 2.6) continue;
      // Underfoot counts as looked at; anything else has to be in front of Patch
      if (d > 0.8 && (dx * look.x + dz * look.z) / (d * ahead) < 0.35) continue;
      const out = 0.4;
      if (!this.terrain.hasLineOfSight(p.x, p.y + 1.2, p.z, spot.x + (spot.nx ?? 0) * out, spot.y + 0.3, spot.z + (spot.nz ?? 0) * out)) continue;
      const note = findNote(this.activeSector.mapId, spot.id);
      if (note) offer({ kind: 'note', note, spot }, spot.x, spot.y, spot.z);
    }
  }

  /** A spot on the deck from which a note can be read, or null: then it is out of the player's reach */
  private noteStand(spot: NoteSpot): THREE.Vector3 | null {
    const from = spot.nx === undefined ? 0 : Math.atan2(spot.nx, spot.nz ?? 0);
    let best: THREE.Vector3 | null = null;
    let room = 0;
    for (let i = 0; i < 12; i++) {
      const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      const [wantX, wantZ] = [spot.x + sx * 1.8, spot.z + sz * 1.8];
      if (!this.terrain.isWalkable(wantX, wantZ)) continue;
      // Where the furniture leaves room for a body, and not in the lava beyond the railing
      const { x, z } = this.pathfinder.resolvePlayerCollisions(wantX, wantZ, XenocryptEngine.PLAYER_RADIUS, this.dungeon.propColliders, this.terrain.heightAt(wantX, wantZ));
      if (Math.hypot(x - spot.x, z - spot.z) > NOTE_REACH - 0.1 || this.terrain.kindAt(x, z) === 'pit') continue;
      const y = this.terrain.heightAt(x, z);
      if (Math.abs(spot.y - y) > 2.6 || !this.terrain.hasLineOfSight(x, y + 1.2, z, spot.x + (spot.nx ?? 0) * 0.4, spot.y + 0.3, spot.z + (spot.nz ?? 0) * 0.4)) continue;
      // Of all sides, the one with most room behind for the camera; for a note on a wall, straight in front if that has enough
      const behind = Math.min(6, this.terrain.raycast(x, y + 1.6, z, sx, 0, sz, 6)?.dist ?? 6);
      if (behind > room + 0.01) {
        room = behind;
        best = new THREE.Vector3(x, y, z);
      }
      if (room >= 5.9) break;
    }
    return best;
  }

  private interactPrompt(): InteractPrompt | null {
    const t = this.interactTarget;
    if (!t || this.openNote || this.openJob || this.mode !== 'play') return null;
    if (t.kind === 'sentry') return this.needsRounds(t.tower) ? { kind: 'sentry', label: 'Refill mag', ready: true, towerId: t.tower.id } : null;
    if (t.kind === 'mission') return { kind: 'mission', ...t.offer };
    if (t.kind === 'note') return { kind: 'note', label: `Read: ${t.note.title}`, ready: true };
    if (t.kind === 'job') return { kind: 'note', label: `Work order: ${t.job.name}`, ready: true };
    if (t.kind === 'reel') return { kind: 'note', label: `Play recording: ${t.rec.title}`, ready: true };
    const { label, ready, activeRemaining, cooldownRemaining } = t.prop;
    return {
      kind: 'prop',
      label: label.charAt(0).toUpperCase() + label.slice(1).toLowerCase(),
      ready,
      wait: activeRemaining > 0.05 ? `running, ${Math.ceil(activeRemaining)} s` : `ready in ${Math.ceil(cooldownRemaining)} s`,
    };
  }

  private interact(): void {
    if (this.openNote || this.openJob) {
      this.closeNote();
      this.closeJob();
      return;
    }
    this.updateInteractTarget();
    const t = this.interactTarget;
    if (!t) return;
    if (t.kind === 'mission') (this.mission ?? this.siege)?.interact();
    else if (t.kind === 'sentry') {
      if (this.needsRounds(t.tower)) this.rearmSentry(t.tower);
      else {
        this.showBanner('Magazine already full', '#ffaa3b');
        this.sound.playError();
      }
    } else if (t.kind === 'note') this.readNote(t.note, t.spot);
    else if (t.kind === 'job') this.readJob();
    else if (t.kind === 'reel') this.playReel(t.rec);
    else if (t.prop.ready) this.triggerPropById(t.prop.id);
    else this.sound.playError();
  }

  private readNote(note: CrewNote, spot: NoteSpot): void {
    this.openNote = { note, spot };
    markFound(this.activeSector.mapId, note.id);
    this.countReading();
    this.sound.playNote(note.kind, true);
    this.emitHud();
  }

  private countReading(): void {
    const { read, all } = readAboard();
    this.sewing.reach('nosy', read);
    if (read >= all) this.sewing.reach('drawer', 1);
    this.sewing.reach('matinee', RECORDED.filter((id) => isFound(id, REEL_NOTE)).length);
  }

  /** For the notes tab, where nothing is picked up in the world */
  public playNoteSound(kind: NoteKind): void {
    this.sound.unlock();
    this.sound.playNote(kind, true);
  }

  private closeNote(): void {
    if (!this.openNote) return;
    this.sound.playNote(this.openNote.note.kind, false);
    this.openNote = null;
    this.escapeSpentAt = performance.now();
    this.emitHud();
  }

  /** The game goes on while Patch reads, so the note drops as soon as he is busy with something else */
  private updateOpenNote(): void {
    if (!this.openNote) return;
    const { spot } = this.openNote;
    const away = Math.hypot(spot.x - this.playerPos.x, spot.z - this.playerPos.z) > NOTE_REACH + 1.2;
    if (away || this.mode !== 'play' || this.tacticalCam || this.playerDownTimer > 0 || this.gameOver || this.victory || this.director.active) this.closeNote();
  }

  // ------------------------------------------------------------------ what the camera saw

  private playReel(rec: Recording): void {
    const place = this.sectorDungeon?.reel;
    if (this.reel || !place) return;
    const reel = (this.reel = new Reel(paced(rec, (who, text) => this.sound.voiceSeconds(inReel(who, text))), place, this.scene));
    this.radio.hush();
    this.leftMouseDown = false;
    if (rec.tune) {
      this.reelTune = { kind: rec.tune, x: place.middle.x, y: place.middle.y, z: place.middle.z, level: 0 };
      this.sectorDungeon?.hums.push(this.reelTune);
    }
    const eye = { pos: this.camera.position.clone(), look: this.camera.position.clone().addScaledVector(this.camera.getWorldDirection(new THREE.Vector3()), 8), fov: this.camera.fov };
    let rolling = false;
    this.reelRolls = () => rolling;
    this.director.play(
      recordingScene(
        this.cineHost,
        reel,
        eye,
        () => {
          rolling = true;
          // Whoever stands before the lens was not there in year twelve
          const ahead = place.middle.clone().sub(place.camera);
          this.playerRig.root.visible = ahead.dot(this.playerPos.clone().sub(place.camera).setY(0)) < 0;
          this.sound.playNote('recording', true);
          this.cinePass?.setFilm(FILMS.year12);
        },
        () => {
          const first = RECORDED.every((id) => !isFound(id, REEL_NOTE));
          markFound(rec.map, REEL_NOTE);
          this.countReading();
          this.dropReel();
          this.endCinematic();
          this.radio.say(`reel_${rec.map}`, 'urgent');
          if (first) this.radio.say('reel_marks', 'urgent');
        }
      )
    );
    this.emitHud();
  }

  /** The camera of this map as long as nobody has watched it. The first one has to be found by walking into it */
  private reelHere(): THREE.Vector3 | null {
    const { mapId } = this.activeSector;
    const at = this.sectorDungeon?.reel?.camera;
    return at && RECORDINGS[mapId] && !isFound(mapId, REEL_NOTE) && RECORDED.some((id) => isFound(id, REEL_NOTE)) ? at : null;
  }

  private updateReel(dt: number): void {
    const place = this.sectorDungeon?.reel;
    if (!place) return;
    const { reel } = this;
    // Nobody has seen one yet: somebody has to say that there is such a thing
    if (!reel) {
      if (this.mode === 'play' && !this.waveActive && !this.director.active && place.camera.distanceToSquared(this.playerPos) < 11 * 11 && RECORDED.every((id) => !isFound(id, REEL_NOTE))) this.radio.say('reel_first');
      return;
    }
    // Nobody comes through the wall while the film runs
    if (this.wavePrepRemaining > 0) this.wavePrepRemaining = Math.max(15, this.wavePrepRemaining);
    if (this.reelRolls()) reel.update(dt, this.renderer.domElement.height / (2 * Math.tan((this.camera.fov * Math.PI) / 360)));
    place.hum.level = 0.12 + reel.glow * 0.5;
    if (this.reelTune) this.reelTune.level = reel.glow * 0.8;
  }

  private dropReel(): void {
    if (this.reel) {
      this.reel.dispose();
      this.reel = null;
      this.playerRig.root.visible = true;
      this.cinePass?.setFilm(null);
      this.sound.playNote('recording', false);
    }
    if (this.sectorDungeon?.reel) this.sectorDungeon.reel.hum.level = 0.12;
    if (!this.reelTune) return;
    const hums = this.sectorDungeon?.hums ?? [];
    const i = hums.indexOf(this.reelTune);
    if (i >= 0) hums.splice(i, 1);
    this.reelTune = null;
  }

  // ------------------------------------------------------------------ the big repairs

  /** The repair this map is still waiting for, and where its work order stands */
  private jobHere(): { def: MendDef; at: { x: number; y: number; z: number } } | null {
    const def = MEND_MAP[this.activeSector.mapId];
    const at = this.sectorDungeon?.job;
    // In a siege the ground it stands on may be gone
    const stands = at && this.terrain.isWalkable(at.x, at.z);
    return def && stands && !this.order && !this.endless && !isMended(def.map) ? { def, at } : null;
  }

  private readJob(): void {
    this.openJob = true;
    this.sound.playNote('paper', true);
    this.emitHud();
  }

  private closeJob(): void {
    if (!this.openJob) return;
    this.openJob = false;
    this.sound.playNote('paper', false);
    this.escapeSpentAt = performance.now();
    this.emitHud();
  }

  private updateOpenJob(): void {
    const job = this.jobHere();
    // Patch mentions it once per map, when there is money and nobody is coming
    if (job && !this.waveActive && this.mode === 'play' && !this.director.active && this.jobWaits(job.def) === null) this.radio.say(`mend_${job.def.map}`);
    if (!this.openJob) return;
    const away = !job || Math.hypot(job.at.x - this.playerPos.x, job.at.z - this.playerPos.z) > NOTE_REACH + 1.8;
    if (away || this.mode !== 'play' || this.tacticalCam || this.playerDownTimer > 0 || this.gameOver || this.victory || this.director.active) this.closeJob();
  }

  /** Why it cannot be done now, or null */
  private jobWaits(def: MendDef): string | null {
    if (this.waveActive) return 'Wait until the wave ends';
    const left = def.last ? mendsLeft() : 0;
    if (left > 0) return left === 1 ? 'Finish 1 other repair first' : `Finish ${left} other repairs first`;
    if (this.scrap < def.cost) return `${(def.cost - Math.floor(this.scrap)).toLocaleString('en')} scrap short`;
    return null;
  }

  private jobView(): HudSnapshot['openJob'] {
    const job = this.openJob ? this.jobHere() : null;
    return job && { map: job.def.map, wait: this.jobWaits(job.def) };
  }

  /** Pays for the repair on the sheet in his hand and has it done: a dark night, a new map, and a look at it */
  private mend(): void {
    const job = this.jobHere();
    if (!this.openJob || !job) return;
    const wait = this.jobWaits(job.def);
    if (wait) {
      this.showBanner(wait, '#ff6b7a');
      this.sound.playError();
      return;
    }
    const { def } = job;
    this.openJob = false;
    this.scrap -= def.cost;
    this.sound.playBuild();
    this.radio.hush();
    this.leftMouseDown = false;
    const eye = { pos: this.camera.position.clone(), look: this.camera.position.clone().addScaledVector(this.camera.getWorldDirection(new THREE.Vector3()), 12), fov: this.camera.fov };
    this.mending = def;
    this.director.play(mendingScene(this.cineHost, this.activeSector, def, eye, this.mendWork, () => this.unveil(def)));
    this.emitHud();
  }

  /** The film of a repair, and the map it is about, which is built anew meanwhile */
  private readonly mendFilm: MendFilm;
  private mending: MendDef | null = null;
  private readonly mendWork: MendWork = {
    begin: (tripod) => {
      this.playerRig.root.visible = false;
      if (this.caretaker.at) this.caretaker.body().root.visible = false;
      this.mendFilm.begin(tripod);
      this.lightPool.useMuzzle(this.mendFilm.lamp);
    },
    work: (dt) => this.mendFilm.work(dt),
    takePhoto: () => this.mendFilm.takePhoto(),
    assemble: (dt) => this.mendFilm.assemble(dt),
    seconds: MendFilm.SECONDS,
  };

  private createMendFilm(canvas: HTMLCanvasElement): MendFilm {
    const film = new MendFilm({
      canvas,
      parent: this.scene,
      terrain: () => this.terrain,
      ground: () => this.patchGround,
      sparks: (at, much) => this.spawnBurst(at.x, at.y, at.z, much, '#ffdca6', 3.4),
      knock: (at) => {
        if (Math.random() < 0.3) this.sound.playRivetSet(at);
        else this.sound.playHit(Math.random() < 0.6 ? 'metal' : 'wood', at);
      },
    });
    // The welding shines through the lamp of the gun, which nobody fires meanwhile
    this.scene.add(film.flash);
    this.lightPool.captureLights(film.flash, { muzzleLight: film.lamp });
    this.lightPool.useMuzzle(this.playerRig.muzzleLight);
    return film;
  }

  /** The film is over, or was left: whoever is on shift is seen again */
  private endMendFilm(): void {
    this.mendFilm.end();
    this.mending = null;
    this.playerRig.root.visible = true;
    this.lightPool.useMuzzle(this.playerRig.muzzleLight);
  }

  private unveil(def: MendDef): void {
    this.mending = null;
    this.playerRig.root.visible = true;
    if (!this.mendFilm.covered) this.endMendFilm();
    markMended(def.map);
    this.wavePrepRemaining = this.wavePrepRemaining > 0 ? Math.max(20, this.wavePrepRemaining) : 0;
    this.saveGame();
    this.restoreFromSave(this.lastSave!);
    // At the party there is a place by the cake for whoever paid for it
    const place = (this.dungeon as SectorDungeonVisuals).guests?.at(-1);
    if (place) {
      this.playerPos.set(place.x, place.y, place.z);
      this.playerYaw = place.yaw;
      this.camYaw = place.yaw + Math.PI;
      this.snapCameraNextFrame = true;
      this.playerRig.putAway();
      this.playerRig.setMood?.('happy');
    }
    const aboard = new Set<string>(CHARACTERS.filter((c) => c.joinsAfter === null || this.clearedSectors.has(c.joinsAfter)).map((c) => c.id));
    this.bannerText = null;
    this.sound.musicStinger('clear');
    this.director.play(
      mendedScene(
        this.cineHost,
        this.activeSector,
        def,
        def.said.filter((l) => !l.if || aboard.has(l.if)).map((l) => l.line),
        this.mendFilm.covered ? this.mendWork : null,
        () => {
          this.endMendFilm();
          this.endCinematic();
          this.holdWeapon();
          this.showBanner(def.gain, '#ffd166');
          this.sound.playPatchChirp('happy');
        }
      )
    );
    this.emitHud();
  }

  /** The gun in slot 1 belongs to whoever is on shift, the others to the ship */
  public isWeaponUnlocked(id: WeaponId): boolean {
    return id === this.shift.def.weapon || (!WEAPON_MAP[id].personal && id !== 'pistol' && this.unlockedWeapons.has(id));
  }

  private isPersonalWeapon(id: WeaponId): boolean {
    return CHARACTERS.some((c) => c.weapon === id);
  }

  private availableWeapons(): WeaponId[] {
    return loadout(this.shift.def.weapon)
      .filter((w) => this.isWeaponUnlocked(w.id))
      .map((w) => w.id);
  }

  private isWeaponEquipped(id: WeaponId): boolean {
    return this.carried().includes(id);
  }

  /** The loadout of this map, and every gun that was found on it since */
  private carried(): WeaponId[] {
    const [own, second] = this.lockedLoadout;
    const all = second ? [own, second] : [own];
    return [...all, ...this.found.guns.filter((id) => !all.includes(id))];
  }

  /** Keeps a [primary, secondary] pair valid: Primary is always the active character's personal weapon, Secondary is an unlocked ship weapon */
  private normalizeLoadout(pair: WeaponLoadout, autoFillSecondary: boolean): WeaponLoadout {
    const own = this.shift.def.weapon;
    const shipAvail = this.availableWeapons().filter((id) => id !== own && !this.isPersonalWeapon(id));
    const validShip = (id: WeaponId | null): WeaponId | null => (id !== null && shipAvail.includes(id) ? id : null);
    let secondary = validShip(pair[1]) ?? validShip(pair[0]);
    if (secondary === null && autoFillSecondary) {
      secondary = shipAvail[0] ?? null;
    }
    return [own, secondary];
  }

  /** Locks the player's chosen loadout in for the newly deployed map */
  private lockLoadoutForMap(): void {
    this.preferredLoadout = this.normalizeLoadout(this.preferredLoadout, true);
    this.lockedLoadout = [...this.preferredLoadout];
    this.activeWeapon = this.lockedLoadout[0];
    this.holdWeapon();
  }

  /** Updates the pre-deploy Secondary weapon slot (Primary is locked to the active character's personal weapon) */
  public setPreferredWeapon(slot: 0 | 1, id: WeaponId): void {
    const own = this.shift.def.weapon;
    if (slot !== 1 || id === own || this.isPersonalWeapon(id) || !this.isWeaponUnlocked(id)) {
      this.sound.playError();
      return;
    }
    this.preferredLoadout = this.normalizeLoadout([own, id], true);
    this.sound.playUiClick();
    this.saveGame();
    this.emitHud();
  }

  private setLoadoutDebug(_primary: WeaponId, secondary: WeaponId | null): void {
    this.preferredLoadout = this.normalizeLoadout([this.shift.def.weapon, secondary], false);
    this.lockedLoadout = [...this.preferredLoadout];
    if (!this.isWeaponEquipped(this.activeWeapon)) {
      this.activeWeapon = this.lockedLoadout[0];
      this.holdWeapon();
    }
    this.emitHud();
  }

  // ------------------------------------------------------------------ who is on shift

  private bodyOf(who: CharacterId): PlayerVisualRig {
    let rig = this.bodies.get(who);
    if (!rig) {
      rig = createCharacterRig(who, () => this.patchGround);
      rig.onFootPlant = (pos, left, weight) => this.patchFootfall(pos, left, weight);
      this.bodies.set(who, rig);
      this.scene.add(rig.root);
      this.lightPool?.captureLights(rig.root, { muzzleLight: rig.muzzleLight });
    }
    return rig;
  }

  /** Joined by holding a sector; the switch that opens every sector opens everybody too */
  public hasJoined(id: CharacterId): boolean {
    const after = CHARACTER_MAP[id].joinsAfter;
    return after === null || this.showcaseAllSectorsUnlocked || this.clearedSectors.has(after);
  }

  public get character(): CharacterId {
    return this.shift.who;
  }

  /** The choice on the deck plan. Nobody hands over in the middle of a wave */
  public chooseCharacter(id: CharacterId): void {
    this.sound.unlock();
    if (id === this.shift.who) return;
    const def = CHARACTER_MAP[id];
    const why = !this.hasJoined(id)
      ? `${def.shortName} joins after clearing ${SECTOR_MAP[def.joinsAfter!].shortName}`
      : this.waveActive || this.pendingRun?.waveActive
      ? 'Cannot switch characters mid-wave'
      : null;
    if (why) {
      this.sound.playError();
      this.showBanner(why, '#ffaa3b');
      this.emitHud();
      return;
    }
    this.putOnShift(id);
    this.sound.playUpgrade();
    this.sayAloud(`shift_${id}_${Math.floor(Math.random() * SHIFT_LINES)}`);
    this.saveGame();
    this.emitHud();
  }

  private readonly rankOf = (id: string): number => this.upgrades.getRank(id);

  private putOnShift(who: CharacterId, gun?: WeaponId): void {
    this.standUp();
    const wasOwn = this.activeWeapon === this.shift.def.weapon;
    this.shift.set(who, this.rankOf);
    this.sound.voice = who;
    const next = this.bodyOf(who);
    if (next !== this.playerRig) {
      const { visible, position, rotation } = this.playerRig.root;
      this.playerRig.root.visible = false;
      next.root.visible = visible;
      next.root.position.copy(position);
      next.root.rotation.copy(rotation);
      this.playerRig = next;
      next.setMood?.(this.patchMood);
    }
    this.lightPool.useMuzzle(next.muzzleLight);
    this.playerMaxHp = this.shift.stats.health;
    this.playerHp = this.playerMaxHp;
    this.dashTimer = 0;
    this.sound.updatePlayerLaser(false, false, 1);
    this.preferredLoadout = this.normalizeLoadout(this.preferredLoadout, true);
    this.lockedLoadout = this.normalizeLoadout(this.lockedLoadout, false);
    const want = gun ?? (wasOwn ? this.shift.def.weapon : this.activeWeapon);
    if (gun !== undefined) {
      this.activeWeapon = this.isWeaponUnlocked(want) ? want : this.lockedLoadout[0];
    } else {
      this.activeWeapon = this.isWeaponEquipped(want) ? want : this.lockedLoadout[0];
    }
    this.holdWeapon();
    this.refitBarricades();
    this.caretaker.place(who !== 'patch');
    this.settleGuests();
  }

  /** Barricades hold more while Mags is on shift, and only then */
  private refitBarricades(): void {
    for (const tw of this.towers) {
      if (tw.type !== 'barricade') continue;
      const max = this.getTowerMaxHp(tw.type, tw.tier);
      tw.hp = Math.max(1, Math.round((tw.hp / tw.maxHp) * max));
      tw.maxHp = max;
    }
  }

  /** Growths of a mission that are asleep, under ground or not to be hurt yet are nothing to aim at */
  private exposed(a: AlienEntity): boolean {
    return (this.mission ?? this.siege)?.exposed(a) ?? true;
  }

  private createShift(): Shift {
    const engine = this;
    return new Shift({
      aliens: () => this.aliens,
      exposed: (a) => this.exposed(a),
      barred: (x, z) => this.mission?.barred(x, z) ?? false,
      towers: () => this.towers,
      terrain: () => this.terrain,
      now: () => this.elapsed,
      sound: this.sound,
      parent: this.gameplayGroup,
      rig: () => this.playerRig,
      get pos() {
        return engine.playerPos;
      },
      grounded: () => this.playerGrounded,
      eye: () => this.camera.position,
      power: () => this.mods.weaponDamageMult,
      dashWait: () => this.mods.playerDashCooldownMult * this.gains.ability,
      abilityWait: () => this.gains.ability,
      aim: (from) => this.computeAimPoint(from),
      ray: (from, dir, max) => this.raycastWorldSurface(from, dir, max),
      middle: (a) => this.alienAimY(a, 0.5),
      damage: (a, amount, hit, source = 'player') => this.damageAlien(a, amount, false, false, source, undefined, hit),
      stun: (a, duration, scaled) => this.applyHardCC(a, 'stun', duration, scaled),
      pin: (a, duration, scaled) => this.applyHardCC(a, 'pin', duration, scaled),
      mark: (a, key) => markHit(a.hitLedger, key, this.elapsed),
      launch: (a, dx, dz, out, up) => this.launchTraps.launch(a, dx, dz, out, up, undefined, true),
      toss: (a, dx, dz, out, up) => {
        const give = THREE.MathUtils.clamp(this.getAlienMassInv(a.species), 0.3, 1);
        this.applyCorpseHitImpulse(a, 'slam', dx, dz);
        this.launchTraps.toss(a, dx, dz, out * give, up * give);
      },
      explode: (x, y, z, radius, damage, push, key) => {
        this.launchTraps.explode(x, y, z, radius, damage, push, 'blast', key, undefined, true);
      },
      throwGrenade: (from, dir) => this.launchTraps.throwGrenade(from, dir, this.shift.stats.abilityPower * this.mods.weaponDamageMult),
      burst: (x, y, z, n, hex, speed) => this.spawnBurst(x, y, z, n, hex, speed),
      ring: (x, y, z, r, hex, life) => this.spawnShockwave(x, y, z, r, hex, life),
      puff: (pos, normal, n, hex, s0, s1, speed, life, opacity, rise, additive) => this.spawnPuff(pos, normal, n, hex, s0, s1, speed, life, opacity, rise, additive),
      print: (x, z, map, hex, scale, life) =>
        this.spawnSurfaceMark(new THREE.Vector3(x, this.terrain.heightAt(x, z), z), new THREE.Vector3(...this.terrain.normalAt(x, z)), map, hex, scale, life, { opacity: 0.85 }),
      shake: (amount) => {
        this.recoilShake = Math.max(this.recoilShake, amount);
      },
      float: (x, y, z, text, color) => this.floatingTexts.push({ worldPos: new THREE.Vector3(x, y, z), text, color, life: 0, maxLife: 0.95, crit: true }),
      award: (a) => this.grantAward(a),
      leap: (speed) => {
        this.playerVelY = speed;
        this.playerGrounded = false;
        this.coyoteTimer = 0;
      },
    });
  }

  private createMissionHost(): MissionHost {
    return {
      tex: this.tex,
      sound: this.sound,
      sector: this.activeSector,
      terrain: this.terrain,
      parent: this.gameplayGroup,
      aliens: () => this.aliens,
      towers: () => this.towers,
      now: () => this.elapsed,
      player: this.playerPos,
      playerDown: () => this.playerDownTimer > 0,
      fighting: () => this.waveActive,
      stage: (n) => {
        const def = this.activeSector.waves[n - 1];
        this.activeWaveHpScale = def.hpScale ?? 1;
        this.activeWaveSpeedScale = def.speedScale ?? 1;
        this.activeWaveBountyScale = def.bountyScale ?? 1;
        return DIFFICULTY_MAP[this.difficulty].hp * this.activeWaveHpScale;
      },
      spawn: (species, x, z) => {
        const a = this.spawnAlien(species, x, z);
        if (ALIEN_SPECIES[species].rooted) this.lightPool.captureLights(a.rig.root);
        return a;
      },
      fell: (a) => {
        if (a.dead) return;
        if (!ALIEN_SPECIES[a.species].rooted) return this.fall(a, null);
        a.hp = 0;
        a.dead = true;
      },
      lit: (root, on) => {
        if (on) this.lightPool.captureLights(root);
        else this.lightPool.releaseRoot(root);
      },
      mortar: (from, x, z, tower) => this.lobAcid(from, x, z, this.getAcidSpecForSpecies('spitter'), tower?.id),
      hurtPlayer: (amount, kx, kz, up) => {
        const { steady } = this.shift.def;
        this.hurtPlayer(amount, kx * steady, kz * steady);
        if (up > 0 && this.playerDownTimer <= 0 && this.dashTimer <= 0.05) {
          this.playerVelY = up * steady;
          this.playerGrounded = false;
        }
        this.damageFlash = Math.max(this.damageFlash, 0.7);
        this.sound.playPlayerClaw();
      },
      hurtTower: (t, amount) => this.damageTower(t, amount),
      throwAlien: (a, damage, dx, dz, out, up) => {
        this.launchTraps.launch(a, dx, dz, out, up, undefined, false);
        this.damageAlien(a, damage * this.activeWaveHpScale, false, false, 'tower', undefined, { kind: 'slam', dirX: dx, dirZ: dz });
      },
      stun: (a, seconds) => {
        a.stunTimer = Math.max(a.stunTimer, seconds * (a.species === 'matriarch' || a.species === 'juggernaut' ? 0.6 : 1));
      },
      explode: (x, y, z, radius, damage, push) => {
        this.launchTraps.explode(x, y, z, radius, damage * this.activeWaveHpScale, push, 'blast', 'charge', undefined, false);
      },
      hurtBucket: (amount) => {
        this.applyCoreDamage(amount);
        this.sound.playCrumbCry(this.mission?.bucket.pos ?? this.playerPos);
      },
      scareBucket: (share) => {
        this.applyCoreDamage(this.coreMaxHp * share);
        this.sound.playCrumbCry(this.mission?.bucket.pos ?? this.playerPos);
      },
      rethink: (core, floorChanged, from) => this.pathfinder.moveCore([this.tileOf(...core)], floorChanged, from?.map((p) => this.tileOf(...p))),
      way: (x, z) => this.pathfinder.getSteering(x, z, 'shortest', 0, 0.8),
      burst: (x, y, z, n, hex, speed) => this.spawnBurst(x, y, z, n, hex, speed),
      ring: (x, y, z, r, hex, life) => this.spawnShockwave(x, y, z, r, hex, life),
      puff: (x, y, z, n, hex, size, life) => this.spawnPuff(new THREE.Vector3(x, y, z), this.yAxis, n, hex, size * 0.4, size * 1.7, size * 1.4, life, 0.5, 0.8),
      stain: (x, z, hex, size) => this.spawnDecal(x, z, hex, size),
      shake: (amount, x, z) => {
        this.recoilShake = Math.max(this.recoilShake, amount * THREE.MathUtils.clamp(1 - (Math.hypot(this.playerPos.x - x, this.playerPos.z - z) - 6) / 40, 0, 1));
      },
      banner: (text, hex) => this.showBanner(text, hex),
      say: (beat) => {
        this.radio.say(`${this.shift.who}_${beat}`, 'urgent');
      },
    };
  }

  /** Column and row of a point, in between tiles as well */
  private tileOf(x: number, z: number): [number, number] {
    const { cols, rows, tileSize } = this.activeSector;
    return [x / tileSize + (cols - 1) / 2, z / tileSize + (rows - 1) / 2];
  }

  /** Says once in a while why shots at something that sleeps do nothing */
  private hintAsleep(): void {
    if (this.elapsed - this.asleepHintAt < 4) return;
    this.asleepHintAt = this.elapsed;
    this.showBanner(`Dormant and armored. Press ${actionCap(this.settings.keyboard, 'sendWave')} to start the stage`, '#ffb45a');
  }

  private asleepHintAt = -10;

  private resetWeaponUnlocks(): void {
    this.unlockedWeapons = new Set<WeaponId>(['pistol']);
    this.preferredLoadout = ['pistol', null];
    this.lockedLoadout = ['pistol', null];
    this.newlyUnlockedWeapon = null;
    this.newlyUnlockedTimer = 0;
    this.found = nothingFound();
    this.putOnShift('patch', 'pistol');
  }

  /**
   * Hands over whatever `want` says of the things that lie about the ship (`gear.ts`), as far as nobody has it yet.
   * Returns their names. `here`: found on this map, and not just made up for.
   */
  private pickUp(want: (f: Find) => boolean, here = true): string[] {
    const { guns, traps } = haul(want);
    const newGuns = guns.filter((id) => this.unlockWeapon(id, { silent: true }));
    const newTraps = traps.filter((id) => this.unlockTower(id, { silent: true }));
    if (here) {
      this.found.guns.push(...newGuns);
      this.found.traps.push(...newTraps);
    }
    return [...newGuns.map((id) => WEAPON_MAP[id].name), ...newTraps.map((id) => TOWER_MAP[id].name)];
  }

  private unlockWeapon(id: WeaponId, options?: { silent?: boolean; banner?: boolean }): boolean {
    if (this.unlockedWeapons.has(id)) return false;
    this.unlockedWeapons.add(id);
    this.preferredLoadout = this.normalizeLoadout(this.preferredLoadout, true);
    this.newlyUnlockedWeapon = id;
    this.newlyUnlockedTimer = 8.5;
    if (!options?.silent) {
      this.sound.playUpgrade();
      this.playerRig.triggerHappyBounce?.();
      this.patchHappyTimer = 1.6;
      if (options?.banner !== false) {
        const spec = WEAPON_MAP[id];
        this.showBanner(`New weapon: ${spec.name}`, spec.color);
      }
    }
    return true;
  }

  public unlockAllWeapons(silent = false): void {
    let added = false;
    for (const w of WEAPONS) {
      if (!this.unlockedWeapons.has(w.id)) {
        this.unlockedWeapons.add(w.id);
        added = true;
      }
    }
    this.preferredLoadout = this.normalizeLoadout(this.preferredLoadout, true);
    this.newlyUnlockedWeapon = null;
    this.newlyUnlockedTimer = 0;
    if (!silent) {
      this.sound.playUpgrade();
      this.showBanner(
        added ? 'All weapons unlocked' : 'You already have every weapon',
        '#ffd166'
      );
      this.saveGame();
      this.emitHud();
    }
  }

  public isTowerUnlocked(type: TowerType): boolean {
    return this.unlockedTowers.has(type);
  }

  private resetTowerUnlocks(): void {
    this.unlockedTowers = new Set<TowerType>(STARTING_TOWERS);
    this.newlyUnlockedTowers.clear();
    this.newlyUnlockedTowersTimer = 0;
  }

  private unlockTower(type: TowerType, options?: { silent?: boolean; banner?: boolean }): boolean {
    if (this.unlockedTowers.has(type)) return false;
    this.unlockedTowers.add(type);
    this.newlyUnlockedTowers.add(type);
    this.newlyUnlockedTowersTimer = 8.5;
    if (!options?.silent) {
      this.sound.playUpgrade();
      this.playerRig.triggerHappyBounce?.();
      this.patchHappyTimer = 1.6;
      if (options?.banner !== false) {
        const spec = TOWER_MAP[type];
        this.showBanner(`New trap: ${spec.name}`, spec.accentColor);
      }
    }
    return true;
  }

  public unlockAllTowers(silent = false): void {
    let added = false;
    for (const t of Object.keys(TOWER_MAP) as TowerType[]) {
      if (!this.unlockedTowers.has(t)) {
        this.unlockedTowers.add(t);
        added = true;
      }
    }
    this.newlyUnlockedTowers.clear();
    this.newlyUnlockedTowersTimer = 0;
    if (!silent) {
      this.sound.playUpgrade();
      this.showBanner(
        added ? 'All traps unlocked' : 'You already have every trap',
        '#ffd166'
      );
      this.saveGame();
      this.emitHud();
    }
  }

  public selectWeapon(id: WeaponId, bypassLoadout = false): void {
    if (!this.isWeaponUnlocked(id)) {
      const spec = WEAPON_MAP[id];
      this.sound.playError();
      this.showBanner(`${spec.name}. ${whereabouts(GUNS[id])}`, '#ffaa3b');
      this.emitHud();
      return;
    }
    if (!bypassLoadout && this.mode === 'play' && !this.isWeaponEquipped(id)) {
      const spec = WEAPON_MAP[id];
      this.sound.playError();
      this.showBanner(`${spec.shortName} is not in this shift's loadout`, '#ffaa3b');
      this.emitHud();
      return;
    }
    if (id !== this.activeWeapon) {
      this.sound.updatePlayerLaser(false, false, 1);
      this.shift.dropString();
      this.activeWeapon = id;
      this.holdWeapon();
      this.sound.playDraw(id);
    }
    if (this.newlyUnlockedWeapon === id) {
      this.newlyUnlockedWeapon = null;
      this.newlyUnlockedTimer = 0;
    }
    if (this.removeMode) {
      this.removeMode = false;
      this.clearRemoveHighlight();
    }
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
    if (type !== null && !this.atHand(type)) {
      const spec = TOWER_MAP[type];
      this.sound.playError();
      this.showBanner(this.unlockedTowers.has(type) ? `${spec.name} is disabled by Saving Electricity` : `${spec.name}. ${whereabouts(TRAPS[type])}`, '#ffaa3b');
      this.emitHud();
      return;
    }
    this.selectedBuild = this.selectedBuild === type ? null : type;
    if (this.selectedBuild) {
      this.lastBuild = this.selectedBuild;
      this.newlyUnlockedTowers.delete(this.selectedBuild);
      this.removeMode = false;
      this.clearRemoveHighlight();
    } else {
      this.hideBuildPreviews();
    }
    this.currentBuildPreview = null;
    this.buildWarning = null;
    this.buildValid = false;
    this.updateBuildSurfaceVisuals();
    this.emitHud();
  }

  public toggleRemoveMode(force?: boolean): void {
    const next = force !== undefined ? force : !this.removeMode;
    this.removeMode = next;
    if (next) {
      this.sound.updatePlayerLaser(false, false, 1);
      this.selectedBuild = null;
      this.currentBuildPreview = null;
      this.buildWarning = null;
      this.buildValid = false;
      this.hideBuildPreviews();
      this.updateBuildSurfaceVisuals();
      this.updateAimedTower();
    } else {
      this.clearRemoveHighlight();
    }
    this.emitHud();
  }

  public toggleTacticalCam(): void {
    this.tacticalCam = !this.tacticalCam;
    if (this.tacticalCam) {
      this.exitPointerLockSafely();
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
    if (this.mode !== 'play' || this.paused || this.tacticalCam || this.gameOver || this.victory) return;
    this.mouse.ask();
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
    this.guide.did('tree');
    this.recomputeModifiers();
    this.sound.playUpgrade();
    this.showBanner('Upgrade installed', '#4effc6');
    // Solaris has something to say about jumping on the freight
    if (id === 'cmd_jump') this.radio.say('gear_airlock_1', 'story');
    this.saveGame();
    this.emitHud();
    return true;
  }

  public unlockAllUpgrades(): void {
    this.sound.unlock();
    this.upgrades.unlockAll();
    this.unlockAllWeapons(true);
    this.unlockAllTowers(true);
    this.recomputeModifiers();
    this.scrap = Math.max(this.scrap, 3000);
    this.sound.playUpgrade();
    this.showBanner('Everything unlocked', '#ffd166');
    this.saveGame();
    this.emitHud();
  }

  public resetUpgrades(): void {
    this.upgrades.reset();
    this.recomputeModifiers();
    this.saveGame();
    this.emitHud();
  }

  /** The tree, and what has been mended */
  private refreshMods(): void {
    this.mods = applyMends(this.upgrades.computeModifiers());
    this.gains = mendGains();
  }

  private recomputeModifiers(): void {
    const prevShieldMax = this.mods.coreMaxShield;
    const prevSentryBarrels = this.mods.sentryBarrelCount;
    this.refreshMods();
    this.shift.refresh(this.rankOf);
    this.playerHp += Math.max(0, this.shift.stats.health - this.playerMaxHp);
    this.playerMaxHp = this.shift.stats.health;
    this.playerHp = Math.min(this.playerHp, this.playerMaxHp);
    this.refitBarricades();
    if (this.mods.coreMaxShield > prevShieldMax) {
      this.coreShield += this.mods.coreMaxShield - prevShieldMax;
    }
    this.coreShield = Math.min(this.coreShield, this.mods.coreMaxShield);

    if (this.mods.sentryBarrelCount !== prevSentryBarrels) {
      this.invalidateBuildPreview('sentry');
      for (const tw of this.towers) {
        if (tw.type === 'sentry') {
          this.rebuildTowerRigInPlace(tw);
          this.spawnShockwave(tw.pos.x, tw.pos.y + 1.5, tw.pos.z, 2.4, '#ffb74d', 0.35);
        }
      }
    }
  }

  private invalidateBuildPreview(type: TowerType): void {
    const cached = this.buildPreviewCache.get(type);
    if (!cached) return;
    this.buildPreviewRoot.remove(cached.root);
    cached.mat.dispose();
    this.buildPreviewCache.delete(type);
  }

  private rebuildTowerRigInPlace(tw: TowerEntity): void {
    if (tw.type === 'sentry') {
      const max = this.sentryMagazine(tw.tier);
      tw.ammo = Math.min(max, tw.ammo + Math.max(0, max - tw.ammoMax));
      tw.ammoMax = max;
    }
    if (this.removeHighlightTowerRef === tw) this.clearRemoveHighlight();
    const prevSpin = tw.rig.spinSpeed;
    this.gameplayGroup.remove(tw.rig.root);
    disposeTowerRig(tw.rig);
    const variant = tw.type === 'sentry' ? this.mods.sentryBarrelCount : 1;
    const newRig = createTowerRig(tw.type, tw.tier, this.tex, variant);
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
    newRig.head.rotation.y = tw.aimYaw;
    if (newRig.pitchPivot) newRig.pitchPivot.rotation.x = tw.aimPitch;
    if (tw.type === 'barricade' && newRig.mover && tw.rig.mover) newRig.mover.position.y = tw.rig.mover.position.y;
    if (newRig.recoilGroup) newRig.recoilGroup.position.z = -tw.recoilOffset;
    newRig.spinSpeed = prevSpin;
    this.gameplayGroup.add(newRig.root);
    if (tw.ammoCounter) newRig.head.add(tw.ammoCounter.root);
    tw.rig = newRig;
  }

  /** On the bench, and not switched off by an order */
  private atHand(type: TowerType): boolean {
    return this.unlockedTowers.has(type) && (this.rules.only?.includes(type) ?? true);
  }

  /** What a new defense costs, after everything that makes it cheaper */
  public buildPrice(type: TowerType): number {
    return Math.round(TOWER_MAP[type].cost * this.rules.price * (1 - this.mods.buildDiscount) * (type === 'barricade' ? this.shift.stats.barricadeCost : 1));
  }

  private upgradePrice(type: TowerType, tier: 1 | 2): number {
    return Math.round(TOWER_MAP[type].upgradeCosts[tier - 1] * this.rules.price * (1 - this.mods.buildDiscount) * this.shift.stats.upgradeCost);
  }

  private upgradeAimedTower(): boolean {
    const tw = this.getAimedTower();
    if (!tw || tw.tier >= 3) {
      const why = this.removeMode ? 'Leave sell mode to upgrade' : tw ? 'Already fully upgraded' : 'Aim at a nearby defense to upgrade it';
      this.showBanner(why, '#ffaa3b');
      this.sound.playError();
      return false;
    }
    const nextTier = (tw.tier + 1) as 2 | 3;
    if (nextTier > this.mods.maxTowerTier) {
      this.showBanner(nextTier === 3 ? 'Tier 3 needs Bastion Overdrive' : 'Tier 2 needs Reinforced Foundations', '#ff6b7a');
      this.sound.playError();
      return false;
    }
    const spec = TOWER_MAP[tw.type];
    const cost = this.upgradePrice(tw.type, tw.tier as 1 | 2);
    if (this.scrap < cost) {
      this.showBanner('Not enough scrap', '#ff6b7a');
      this.sound.playError();
      return false;
    }
    this.scrap -= cost;
    this.guide.did('better');
    tw.investedScrap += cost;
    tw.tier = nextTier;
    if (nextTier === 3) this.sewing.reach('top', 1);
    tw.maxHp = this.getTowerMaxHp(tw.type, tw.tier);
    tw.hp = tw.maxHp;
    this.rebuildTowerRigInPlace(tw);
    this.syncPathfinder();
    this.spawnShockwave(tw.pos.x, tw.mountKind !== 'floor' ? tw.pos.y - 1 : tw.pos.y + 0.25, tw.pos.z, 3.2, spec.accentColor, 0.4);
    this.sound.playUpgrade();
    this.sound.playPatchChirp('happy');
    this.playerRig.triggerHappyBounce?.();
    this.patchHappyTimer = 1.2;
    this.saveGame();
    this.emitHud();
    return true;
  }

  public removeTowerById(id: number): boolean {
    const tw = this.towers.find((t) => t.id === id);
    if (!tw) return false;
    const val = this.getTowerSellValue(tw);
    this.takeDown(tw, val);
    this.sound.playSalvage();
    this.showBanner(`Sold for ${val} scrap`, '#7dffb3');
    this.saveGame();
    this.emitHud();
    return true;
  }

  /** The bucket has moved on: what it left behind with nothing to guard is folded up and paid back in full */
  private packCamp(): void {
    const left = this.towers.filter((t) => !this.mission!.matters(t.pos.x, t.pos.z));
    if (left.length === 0) return;
    const back = left.reduce((sum, t) => sum + t.investedScrap, 0);
    for (const t of left) this.takeDown(t, t.investedScrap);
    this.sound.playSalvage();
    this.showBanner(`Previous defenses refunded (+${back} scrap)`, '#7dffb3');
  }

  private takeDown(tw: TowerEntity, val: number): void {
    const idx = this.towers.indexOf(tw);
    if (this.removeHighlightTowerRef === tw) {
      this.clearRemoveHighlight();
    }
    this.releaseCrushersForSource(tw.id);
    this.scrap += val;
    this.gameplayGroup.remove(tw.rig.root);
    tw.ammoCounter?.dispose();
      disposeTowerRig(tw.rig);
    this.towers.splice(idx, 1);
    if (TOWER_MAP[tw.type].blocksGround && tw.mountKind === 'floor') {
      this.syncPathfinder();
    } else {
      this.syncThreatField();
    }
    if (this.aimedTowerId === tw.id) this.markAimedTower(null);
    if (this.hoveredRemoveTowerId === tw.id) this.hoveredRemoveTowerId = null;
    this.updateBuildSurfaceVisuals();
    const fxY = tw.mountKind === 'floor' ? tw.pos.y + 0.9 : tw.pos.y;
    this.spawnShockwave(tw.pos.x, tw.mountKind === 'floor' ? tw.pos.y + 0.2 : tw.pos.y - 1.0, tw.pos.z, 3.0, '#ff6b7a', 0.35);
    this.spawnBurst(tw.pos.x, fxY, tw.pos.z, 14, '#ffaa66', 7.5);
    this.floatingTexts.push({
      worldPos: new THREE.Vector3(tw.pos.x, fxY + 1.1, tw.pos.z),
      text: `+${val}◆`,
      color: '#7dffb3',
      life: 0,
      maxLife: 1.05,
      crit: true,
    });
  }

  private getTowerSellValue(tw: TowerEntity): number {
    const spec = TOWER_MAP[tw.type];
    let baseSpent = spec.cost;
    if (tw.tier >= 2) baseSpent += spec.upgradeCosts[0];
    if (tw.tier >= 3) baseSpent += spec.upgradeCosts[1];
    const effectiveSpent = Math.min(baseSpent, tw.investedScrap);
    if (effectiveSpent <= 0) return 0;
    return Math.max(0, Math.min(effectiveSpent - 1, Math.round(effectiveSpent * 0.72)));
  }

  private clearRemoveHighlight(): void {
    if (this.removeHighlightTowerRef) {
      this.removeHighlightSavedMats.forEach((mats, mesh) => (mesh.material = mats));
      this.removeHighlightSavedMats.clear();
      for (const tint of this.removeHighlightTints) tint.dispose();
      this.removeHighlightTints.length = 0;
      this.removeHighlightTowerRef = null;
    }
    this.hoveredRemoveTowerId = null;
    this.removeHighlightGroup.visible = false;
  }

  private applyRemoveHighlight(tw: TowerEntity): void {
    if (this.removeHighlightTowerRef !== tw) {
      this.clearRemoveHighlight();
      this.removeHighlightTowerRef = tw;
      // Towers of a type share their materials, so tint copies or every one of them lights up
      const tints = new Map<THREE.Material, THREE.Material>();
      const tinted = (mat: THREE.Material): THREE.Material => {
        const done = tints.get(mat);
        if (done) return done;
        let out = mat;
        if ((mat as THREE.MeshStandardMaterial).emissive?.isColor) {
          const tint = mat.clone() as THREE.MeshStandardMaterial;
          tint.emissive.setHex(0xff3355);
          this.removeHighlightTints.push(tint);
          out = tint;
        }
        tints.set(mat, out);
        return out;
      };
      tw.rig.root.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        this.removeHighlightSavedMats.set(m, m.material);
        m.material = Array.isArray(m.material) ? m.material.map(tinted) : tinted(m.material);
      });
    }
    this.hoveredRemoveTowerId = tw.id;

    tw.rig.root.updateMatrixWorld(true);
    this.removeHighlightBoxScratch.setFromObject(tw.rig.root);
    if (this.removeHighlightBoxScratch.isEmpty()) {
      this.removeHighlightGroup.visible = false;
      return;
    }
    const size = this.removeHighlightBoxScratch.getSize(this.removeHighlightSizeScratch);
    const center = this.removeHighlightBoxScratch.getCenter(this.removeHighlightCenterScratch);
    const pad = 0.24;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 9.0);

    this.removeHighlightGroup.visible = true;
    this.removeHighlightGroup.position.set(0, 0, 0);

    this.removeHighlightBoxMesh.position.copy(center);
    this.removeHighlightBoxMesh.scale.set(
      Math.max(0.6, size.x + pad),
      Math.max(0.45, size.y + pad),
      Math.max(0.6, size.z + pad)
    );
    (this.removeHighlightBoxMesh.material as THREE.MeshBasicMaterial).opacity = 0.16 + pulse * 0.14;

    this.removeHighlightEdges.position.copy(center);
    this.removeHighlightEdges.scale.copy(this.removeHighlightBoxMesh.scale);
    (this.removeHighlightEdges.material as THREE.LineBasicMaterial).opacity = 0.78 + pulse * 0.22;

    if (tw.mountKind === 'floor') {
      const ringRad = Math.max(size.x, size.z) * 0.62 + 0.25 + pulse * 0.1;
      this.removeHighlightRing.position.set(tw.pos.x, tw.pos.y + 0.09, tw.pos.z);
      this.removeHighlightRing.scale.set(ringRad, ringRad, 1);
      (this.removeHighlightRing.material as THREE.MeshBasicMaterial).opacity = 0.58 + pulse * 0.34;
      this.removeHighlightRing.visible = true;
    } else {
      this.removeHighlightRing.visible = false;
    }

    // Subtle pulsing emissive glow on the hovered tower itself
    for (const tint of this.removeHighlightTints) tint.emissiveIntensity = 0.62 + pulse * 0.45;
  }

  /** `exact` skips the forgiving near-miss pass, for when the crosshair is busy placing something */
  private getTowerUnderAim(towers = this.towers, exact = false): TowerEntity | null {
    if (towers.length === 0) return null;
    const ndc = !this.tacticalCam ? new THREE.Vector2(0, 0) : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);
    const ro = this.raycaster.ray.origin;
    const rd = this.raycaster.ray.direction;

    // Walls hide what is behind them. The overview looks through tunnel roofs, so nothing does there
    const solid = this.tacticalCam ? null : this.terrain.raycast(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, 420);
    const cover = this.tacticalCam ? null : this.terrain.raycastProps(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, solid?.dist ?? 420, false);
    const sight = cover?.dist ?? solid?.dist ?? Infinity;

    // 1. Exact 3D mesh raycast against tower rigs (accurate for wall, ceiling, floor & spike traps)
    const roots = towers.map((t) => t.rig.root);
    const hits = this.raycaster.intersectObjects(roots, true);
    if (hits.length > 0) {
      for (const h of hits) {
        if (h.distance > sight + 1) break; // slack for rigs sunk into their wall or deck
        let cur: THREE.Object3D | null = h.object;
        while (cur) {
          const found = towers.find((t) => t.rig.root === cur);
          if (found) return found;
          cur = cur.parent;
        }
      }
    }

    if (exact) return null;

    // 2. Generous proximity fallback so thin traps / far turrets remain easy to target
    let best: TowerEntity | null = null;
    let bestScore = Infinity;
    for (const tw of towers) {
      const centerY = tw.pos.y + (tw.mountKind === 'floor' ? (TOWER_MAP[tw.type].isFloorTrap ? 0.35 : 1.2) : 0);
      const p = this.tmpV1.set(tw.pos.x, centerY, tw.pos.z);
      const proj = p.clone().sub(ro).dot(rd);
      if (proj < 0.5 || proj > sight + 2) continue;
      const closest = this.tmpV2.copy(ro).addScaledVector(rd, proj);
      const dist = closest.distanceTo(p);
      // On the large map the marks are what the player points at, and those keep their size on the screen
      const markRadius = this.tacticalCam ? this.getOverview().metresPerPixel * 11 : 0;
      const hitRadius = Math.max(markRadius, tw.mountKind === 'ceiling' ? 2.1 : tw.mountKind === 'wall' ? 1.85 : 1.95);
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
        const [col, row] = this.sWorldToGrid(hit.x, hit.z);
        best =
          towers.find(
            (t) =>
              t.mountKind === 'floor' &&
              ((t.col === col && t.row === row) || Math.hypot(t.pos.x - hit.x, t.pos.z - hit.z) < 1.65)
          ) ?? null;
      }
    }
    return best;
  }

  /** Runs every frame, so whatever a key would act on is already marked before it is pressed */
  private updateAimedTower(): void {
    if (this.removeMode) {
      this.markAimedTower(null);
      const target = this.getTowerUnderAim();
      if (target) this.applyRemoveHighlight(target);
      else this.clearRemoveHighlight();
      return;
    }
    if (this.removeHighlightTowerRef) this.clearRemoveHighlight();
    if (this.gameOver || this.victory) {
      this.markAimedTower(null);
      return;
    }
    const reach = XenocryptEngine.UPGRADE_REACH;
    const near = this.tacticalCam ? this.towers : this.towers.filter((t) => t.pos.distanceTo(this.playerPos) <= reach);
    this.markAimedTower(this.getTowerUnderAim(near, this.selectedBuild !== null));
  }

  private markAimedTower(tw: TowerEntity | null): void {
    this.aimedTowerId = tw ? tw.id : null;
    this.aimMarkerRing.visible = tw?.mountKind === 'floor';
    this.aimMarkerEdges.visible = tw !== null && tw.mountKind !== 'floor';
    if (!tw) return;
    if (tw.mountKind === 'floor') {
      this.aimMarkerRing.position.set(tw.pos.x, tw.pos.y + 0.09, tw.pos.z);
      return;
    }
    const box = this.removeHighlightBoxScratch.setFromObject(tw.rig.root);
    box.getCenter(this.aimMarkerEdges.position);
    box.getSize(this.aimMarkerEdges.scale).addScalar(0.2);
  }

  private getAimedTower(): TowerEntity | null {
    return this.towers.find((t) => t.id === this.aimedTowerId) ?? null;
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
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('focus', this.handleWindowFocus);
    // The title theme starts with whatever the player touches first
    const wake = (e: Event): void => {
      // Keys made up by the controller do not count
      if (!e.isTrusted) return;
      this.sound.unlock();
      for (const type of ['pointerdown', 'keydown']) window.removeEventListener(type, wake, { capture: true });
    };
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, wake, { capture: true });
    window.addEventListener('pagehide', this.handlePageHide);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** What a controller can do here. Everything that has a key goes the way of the key, see `PadControl` */
  private readonly padHost: PadHost = ((engine: XenocryptEngine): PadHost => ({
    get settings() {
      return engine.settings;
    },
    get photo() {
      return engine.photo;
    },
    scene: () => {
      if (this.photo) return 'camera';
      if (this.director.active) return 'film';
      if (this.mode === 'lab') return 'lab';
      if (this.mode !== 'play' || this.paused || this.gameOver || this.victory) return 'desk';
      return this.tacticalCam ? 'map' : 'play';
    },
    page: () => `${this.mode} ${this.paused} ${this.gameOver} ${this.victory}`,
    handsFull: () => (this.selectedBuild ? 'build' : this.removeMode ? 'sell' : null),
    reading: () => this.openNote !== null || this.openJob,
    waiting: () => !this.waveActive,
    turn: (yaw, pitch) => {
      this.camYaw += yaw;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + pitch, -0.65, 1.0);
    },
    target: () => this.underCrosshair(),
    point: (x, y) => this.updateMouseNdc(x, y),
    main: (down) => {
      if (down) this.useMain();
      else this.leftMouseDown = false;
    },
    putAway: () => this.putAway(),
    pause: () => this.pauseGame(),
    weapon: (step) => this.stepWeapon(step),
    build: (step) => this.stepBuild(step),
    rotate: (step) => this.rotateBuild(step * (Math.PI / 12)),
    orbit: (dx, dy) => this.lab.orbit(dx, dy),
    zoom: (d) => this.lab.zoom(d),
    wake: () => this.sound.unlock(),
    handsChanged: () => {
      this.photo?.handsChanged();
      this.emitHud();
    },
  }))(this);
  private readonly pad = new PadControl(this.padHost);

  /** The alien the crosshair is on or closest to, for the steady hand of a controller */
  private underCrosshair(): PadTarget | null {
    const eye = this.camera.position;
    const fwd = this.camera.getWorldDirection(this.tmpFwd);
    let best: { a: AlienEntity; off: number; far: number } | null = null;
    for (const a of this.aliens) {
      if (a.dead || !this.exposed(a)) continue;
      const to = this.tmpRight.set(a.pos.x, this.alienAimY(a, 0.5), a.pos.z).sub(eye);
      const far = to.length();
      if (far > 60 || far < 1) continue;
      const off = Math.acos(THREE.MathUtils.clamp(to.dot(fwd) / far, -1, 1)) - Math.atan(a.radius / far);
      if (off < 0.06 && (!best || off < best.off)) best = { a, off, far };
    }
    if (!best) return null;
    const { a, off, far } = best;
    const y = this.alienAimY(a, 0.5);
    // Nobody is given away behind a wall
    if (!this.terrain.hasLineOfSight(eye.x, eye.y, eye.z, a.pos.x, y, a.pos.z)) return null;
    return { id: a.id, off, yaw: Math.atan2(eye.x - a.pos.x, eye.z - a.pos.z), pitch: Math.asin((y - eye.y) / far) };
  }

  private stepWeapon(step: number): void {
    const have = this.carried();
    if (have.length <= 1) return;
    const i = Math.max(0, have.indexOf(this.activeWeapon));
    this.selectWeapon(have[(i + step + have.length) % have.length]);
  }

  /** Through the defenses one after the other, starting with the one that was in the hand last */
  private stepBuild(step: number): void {
    const have = TOWERS.filter((t) => this.atHand(t.type));
    if (!have.length) return;
    const i = have.findIndex((t) => t.type === (this.selectedBuild ?? this.lastBuild));
    const to = this.selectedBuild || i < 0 ? (i + step + have.length) % have.length : i;
    this.selectBuild(have[to].type);
  }

  /** Puts the defense back in the box, or ends selling. False when the hands were empty */
  private putAway(): boolean {
    if (this.removeMode) this.toggleRemoveMode(false);
    else if (this.selectedBuild) this.selectBuild(null);
    else return false;
    return true;
  }

  private handlePageHide = (): void => {
    if (this.hasActiveRun && !this.gameOver) {
      this.saveGame();
    }
  };

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden' && this.hasActiveRun && !this.gameOver) {
      this.saveGame();
    }
  };

  private handleWindowFocus = (): void => {
    this.focusedAt = performance.now();
    this.hasLastPointer = false;
    this.emitHud();
  };

  private handleWindowBlur = (): void => {
    // A key let go of in another window is never heard of here
    this.keys.clear();
    this.mouse.escapeDown = false;
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.sound.updatePlayerLaser(false, false, 1);
    this.photo?.letGoOfKeys();
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('focus', this.handleWindowFocus);
    window.removeEventListener('pagehide', this.handlePageHide);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.lightningPool.dispose();
    this.sound.dispose();
    this.renderer.dispose();
  }

  private handleResize = (): void => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.overview = null;
    this.redrawBackdrop();
    // The window may have moved to a display with a different pixel density
    this.sizeBuffers(this.scenePixelRatio());
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlayCanvas.width = Math.floor(w * dpr);
    this.overlayCanvas.height = Math.floor(h * dpr);
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  /** `ratio` is that of the picture; the screen may show it larger, see `CinematicPass` */
  private sizeBuffers(ratio: number, screen = this.screenPixelRatio(ratio)): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (!this.composer) screen = ratio;
    this.renderer.setPixelRatio(screen);
    const { width, height } = this.canvas;
    if (width !== Math.floor(w * screen) || height !== Math.floor(h * screen)) this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.pictureRatio = ratio;
    if (this.composer) {
      this.composer.setSize(Math.max(1, Math.floor(w * ratio)), Math.max(1, Math.floor(h * ratio)));
      if (this.bloomPass) {
        this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      }
    }
  }

  /** What the canvas has for a picture of this size: as many dots as the display, unless the picture is much smaller */
  private screenPixelRatio(ratio: number): number {
    const all = renderPixelRatio('native', window.devicePixelRatio);
    return Math.max(ratio, Math.min(all, renderPixelRatio(this.settings.graphics.resolution, window.devicePixelRatio) * 1.5));
  }

  /** Watches how long pictures take, and has the hall drawn a little smaller while the card cannot do sixty a second */
  private giveRelief(now: number, busy: boolean): void {
    const ms = now - this.lastFrameStart;
    this.lastFrameStart = now;
    const { graphics } = this.settings;
    if (this.photo || this.paused || this.menuCoversScene()) return;
    if (graphics.relief ? this.relief.update(ms, busy) : this.relief.reset()) this.sizeBuffers(this.scenePixelRatio());
  }

  private handlePointerLockChange = (): void => {
    const wasLocked = this.pointerLocked;
    const nowLocked = document.pointerLockElement === this.canvas;
    this.pointerLocked = nowLocked;
    this.hasLastPointer = false;
    const intentional = this.intentionalPointerUnlock;
    this.intentionalPointerUnlock = false;

    // In Chrome/Safari, pressing Escape while pointer-locked exits pointer lock and can
    // suppress the Escape keydown event: open the pause menu automatically on that unlock.
    if (
      wasLocked &&
      !nowLocked &&
      !intentional &&
      this.mode === 'play' &&
      !this.paused &&
      !this.gameOver &&
      !this.victory &&
      !this.tacticalCam &&
      document.hasFocus()
    ) {
      // Escape puts away what is in the hands first. The browser frees the pointer on the same press, before or after telling us of the key
      if (this.openNote || this.openJob) {
        this.closeNote();
        this.closeJob();
      }
      else if (this.putAway()) this.escapeSpentAt = performance.now();
      else if (performance.now() - this.escapeSpentAt > 400) this.pauseGame();
      else this.emitHud();
      return;
    }
    this.emitHud();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Any other key says that Escape is up again, in case its release was never heard of
    this.mouse.escapeDown = e.code === 'Escape';
    if (this.photo) return this.photo.key(e, true);
    if (this.keyCaptureActive) return;
    if (this.director.active) {
      if (['Space', 'Enter', 'Escape'].includes(e.code)) {
        e.preventDefault();
        // The browser frees the mouse on the same press, which is not to pause the game as well
        if (e.code === 'Escape') this.escapeSpentAt = performance.now();
        if (!e.repeat) this.skipCinematic();
      }
      return;
    }

    const kb = this.settings.keyboard;
    if (
      e.repeat &&
      ['Escape', 'Tab', kb.upgradeTree, kb.tacticalCam, kb.lockAim].includes(e.code)
    ) {
      return;
    }

    if (e.code === 'Escape') {
      e.preventDefault();
      // Some browsers free the pointer before they tell of the key: something was put away on this very press
      if (performance.now() - Math.max(this.lastPauseToggleTime, this.escapeSpentAt) < 120) return;
      if ((this.openNote || this.openJob) && !this.paused) {
        this.closeNote();
        this.closeJob();
        return;
      }
      if (!this.paused && this.mode === 'play' && this.putAway()) {
        this.escapeSpentAt = performance.now();
        return;
      }
      if (this.paused) {
        this.resumeGame();
      } else if (this.mode === 'play' && this.tacticalCam) {
        this.toggleTacticalCam();
      } else if (this.mode === 'play' && !this.gameOver && !this.victory) {
        this.pauseGame();
      } else if (this.mode === 'upgrades' || this.mode === 'lab' || this.mode === 'staging') {
        // Opened from the title there is no fight to go back to
        if (this.hasActiveRun) this.setMode('play');
        else this.exitToMainMenu();
      }
      return;
    }

    if (this.paused || this.gameOver || this.victory) return;
    this.keys.add(e.code);

    if (e.code === 'Tab' || e.code === kb.upgradeTree) {
      e.preventDefault();
      this.setMode(this.mode === 'upgrades' ? 'play' : 'upgrades');
      return;
    }
    if (this.mode !== 'play') return;

    if (e.code === 'Digit1' || e.code === 'Digit2') {
      if (e.repeat) return;
      const [own, ...others] = this.carried();
      // Pressed again, 2 goes on to what was found here
      const pick = e.code === 'Digit1' ? own : others[(others.indexOf(this.activeWeapon) + 1) % others.length];
      if (pick) this.selectWeapon(pick);
      return;
    }

    const build = TOWERS.find((t) => t.slotCode === e.code);
    if (build) {
      this.selectBuild(build.type);
      return;
    }

    if (e.code === kb.grenade && !e.repeat) {
      this.useAbility();
      return;
    }

    if (e.code === kb.rotate && this.selectedBuild) {
      this.rotateBuild((e.shiftKey ? -1 : 1) * (Math.PI / 12));
      return;
    }
    if (e.code === kb.tacticalCam) this.toggleTacticalCam();
    if (e.code === kb.lockAim) this.requestPointerLock();
    if (e.code === kb.photo && !e.repeat) {
      this.openPhoto();
      return;
    }
    if (e.code === kb.upgrade && !e.repeat) {
      if (this.openJob) this.mend();
      else this.upgradeAimedTower();
    }
    if (e.code === kb.interact && !e.repeat) this.interact();
    // Never sells outright: the player aims first, then clicks
    if (e.code === kb.salvage && !e.repeat) this.toggleRemoveMode();
    if (e.code === kb.jump && !e.repeat) {
      if (this.shift.jumpOff()) {
        this.airJumpAvailable = true;
        this.sound.playStep();
      } else if (this.playerGrounded || this.coyoteTimer > 0) {
        this.playerVelY = XenocryptEngine.SINGLE_JUMP_VEL;
        this.playerGrounded = false;
        this.coyoteTimer = 0;
        this.airJumpAvailable = true;
        this.emitHud();
      } else if (this.canAirJump && this.airJumpAvailable) {
        this.airJumpAvailable = false;
        this.playerVelY = XenocryptEngine.DOUBLE_JUMP_VEL;
        this.playerRig.triggerDoubleJump?.();
        this.sound.playDoubleJump();
        this.spawnBurst(this.playerPos.x, this.playerPos.y + 0.35, this.playerPos.z, 12, '#62f8ff', 6.2);
        this.spawnShockwave(this.playerPos.x, this.playerPos.y + 0.08, this.playerPos.z, 1.45, '#56f2ff', 0.28);
        this.emitHud();
      }
    }
    const isDashKey = e.code === kb.dash || (kb.dash === 'ShiftLeft' && e.code === 'ShiftRight');
    if (isDashKey && !e.repeat && this.playerDownTimer <= 0 && this.dashTimer <= 0 && this.shift.takeDash()) {
      this.triggerDash();
    }
    if (e.code === kb.sendWave && !this.waveActive && !this.gameOver) {
      this.startWave(this.wave);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') this.mouse.escapeDown = false;
    this.photo?.key(e, false);
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.sound.unlock();
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.hasLastPointer = true;
    this.updateMouseNdc(e.clientX, e.clientY);

    if (this.mode === 'lab') {
      this.labDrag = true;
      return;
    }
    if (this.mode !== 'play' || this.paused || this.gameOver || this.victory || this.director.active) return;
    // The click that brings the window back to the front is not meant for the game: it must not place or sell anything
    if (performance.now() - this.focusedAt < 200) {
      if (this.settings.mouse.pointerLockOnClick) this.requestPointerLock();
      return;
    }

    if (e.button === 2) {
      if (this.tacticalCam) this.rightMouseDown = true;
      else if (!this.putAway()) {
        this.rightMouseDown = true;
        this.useAbility();
      }
      return;
    }

    if (e.button === 0) {
      this.useMain();
      // Without the pointer locked, turning ends at the edge of the screen
      if (this.settings.mouse.pointerLockOnClick && !this.pointerLocked && !this.tacticalCam) {
        this.requestPointerLock();
      }
    }
  };

  /** The main button: sells or places what is marked, or pulls the trigger */
  private useMain(): void {
    if (this.removeMode) {
      const target = this.getTowerUnderAim();
      if (target) this.removeTowerById(target.id);
      else this.sound.playError();
    } else if (this.selectedBuild) this.tryPlaceSelectedTower();
    else this.leftMouseDown = true;
  }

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
   *   character directly: for both combat aiming and trap placement!
   * - In Tactical Overview (`tacticalCam`), the mouse points freely at the arena map.
   */
  private handleMouseMove = (e: MouseEvent): void => {
    this.updateMouseNdc(e.clientX, e.clientY);
    if (this.director.active) return;

    if (this.mode === 'lab' && this.labDrag) {
      this.lab.orbit(e.clientX - this.lastPointerX, e.clientY - this.lastPointerY);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }

    if (this.mode === 'play' && !this.paused && !this.gameOver && !this.victory) {
      const sens = this.settings.mouse.sensitivity;
      const ySign = this.settings.mouse.invertY ? -1 : 1;
      if (this.pointerLocked) {
        this.camYaw -= e.movementX * 0.0034 * sens;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0028 * sens * ySign, -0.65, 1.0);
      } else if (!this.hasLastPointer) {
        this.hasLastPointer = true;
      } else {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        const shouldSteer = !this.tacticalCam || this.rightMouseDown;
        if (shouldSteer && Math.abs(dx) < 180 && Math.abs(dy) < 180) {
          this.camYaw -= dx * 0.0052 * sens;
          this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042 * sens * ySign, -0.65, 1.0);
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
    if (this.mode === 'play' && !this.paused && !this.gameOver && !this.victory) {
      e.preventDefault();
      if (this.selectedBuild) {
        this.rotateBuild((e.deltaY > 0 ? 1 : -1) * (Math.PI / 12));
        return;
      }
      if (!this.settings.mouse.scrollWeaponSwap) return;
      this.stepWeapon(e.deltaY > 0 ? 1 : -1);
    }
  };

  private updateMouseNdc(x: number, y: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.mouseNdc.x = ((x - rect.left) / rect.width) * 2 - 1;
    this.mouseNdc.y = -((y - rect.top) / rect.height) * 2 + 1;
  }

  private triggerDash(): void {
    this.dashTimer = this.shift.stats.dashTime;
    this.guide.did('dash');
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    this.dashDir.set(0, 0, 0);
    const go = this.steering();
    this.dashDir.addScaledVector(fwd, -go.y).addScaledVector(right, go.x);
    if (this.dashDir.lengthSq() < 0.01) this.dashDir.copy(fwd);
    this.dashDir.normalize();
  }

  /** Where the player wants to go: x to the right, y towards the camera. From 0 to 1 long, by keys or by stick */
  private steering(): { x: number; y: number } {
    const kb = this.settings.keyboard;
    const on = (key: string, arrow: string): number => (this.keys.has(key) || this.keys.has(arrow) ? 1 : 0);
    const { move } = this.pad;
    const x = on(kb.moveRight, 'ArrowRight') - on(kb.moveLeft, 'ArrowLeft') + move.x;
    const y = on(kb.moveBack, 'ArrowDown') - on(kb.moveForward, 'ArrowUp') + move.y;
    const l = Math.max(1, Math.hypot(x, y));
    return { x: x / l, y: y / l };
  }

  private get canAirJump(): boolean {
    const { airJump } = this.shift.def;
    return airJump === 'always' || (airJump === 'earned' && this.mods.doubleJump);
  }

  private getOverview(): Overview {
    return (this.overview ??= fitOverview(this.terrain, this.canvas.clientWidth || window.innerWidth, this.canvas.clientHeight || window.innerHeight));
  }

  /** What a ray from the camera meets in the terrain; on the large map it looks past the backs of walls */
  private deckRay(o: THREE.Vector3, d: THREE.Vector3, maxDist: number): TerrainHit | null {
    return this.tacticalCam
      ? this.terrain.raycastFromAbove(o.x, o.y, o.z, d.x, d.y, d.z, this.getOverview().reach)
      : this.terrain.raycast(o.x, o.y, o.z, d.x, d.y, d.z, maxDist);
  }

  private getFloorHitPoint(): THREE.Vector3 | null {
    const ndc = !this.tacticalCam ? new THREE.Vector2(0, 0) : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);
    const { origin: o, direction: d } = this.raycaster.ray;
    const hit = this.deckRay(o, d, 420);
    if (!hit) return null;
    if (hit.kind === 'floor') return new THREE.Vector3(hit.x, this.terrain.heightAt(hit.x, hit.z), hit.z);
    if (hit.kind === 'wall') {
      // Aiming low on a wall means the deck at its foot
      const x = hit.x + hit.nx * 1.7;
      const z = hit.z + hit.nz * 1.7;
      return this.terrain.isWalkable(x, z) ? new THREE.Vector3(x, this.terrain.heightAt(x, z), z) : null;
    }
    return null;
  }

  private computeWallPlacement(
    type: TowerType,
    ro: THREE.Vector3,
    rd: THREE.Vector3
  ): BuildPlacementPreview | null {
    this.raycaster.set(ro, rd);
    const hits = this.raycaster.intersectObjects(this.dungeon.wallSurfaces, false);
    const maxDist = this.tacticalCam ? this.getOverview().reach : 140;
    let chosen: { point: THREE.Vector3; normal: THREE.Vector3 } | null = null;
    for (const h of hits) {
      if (!h.face || h.distance < 0.8 || h.distance > maxDist) continue;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
      if (Math.abs(n.y) > 0.25) continue;
      chosen = { point: h.point.clone(), normal: new THREE.Vector3(n.x, 0, n.z).normalize() };
      break;
    }
    if (!chosen) return null;
    const blocker = this.deckRay(ro, rd, chosen.point.distanceTo(ro));
    if (blocker && blocker.dist < chosen.point.distanceTo(ro) - 1) return null;
    if (!this.tacticalCam && this.terrain.raycastProps(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, chosen.point.distanceTo(ro) - 0.6, false)) return null;

    const wallAngle = this.buildWallAngle;
    const ca = Math.cos(wallAngle);
    const sa = Math.sin(wallAngle);
    // Rotate surface normal horizontally by wallAngle (Three.js +Y rotation)
    const fx = chosen.normal.x * ca + chosen.normal.z * sa;
    const fz = -chosen.normal.x * sa + chosen.normal.z * ca;
    // Usable band of this wall: above the deck at its foot, below its top or the tunnel roof
    const footX = chosen.point.x + chosen.normal.x * 0.8;
    const footZ = chosen.point.z + chosen.normal.z * 0.8;
    const footY = this.groundY(footX, footZ, chosen.point.y - 2);
    const wallTop = this.terrain.heightAt(chosen.point.x - chosen.normal.x * 0.4, chosen.point.z - chosen.normal.z * 0.4);
    const minWallY = footY + 1.25;
    const maxWallY = Math.min(footY + 12, wallTop - 1.1, this.terrain.ceilingAt(footX, footZ) - 1.1);
    // A ram only makes sense at body height
    const clampedY = type === 'wall_ram' ? footY + 1.25 : THREE.MathUtils.clamp(chosen.point.y, minWallY, Math.max(minWallY, maxWallY));
    // Traps bolt on top of wall panels and pipes, but not over a cupboard or a doorway
    const relief = this.sectorDungeon?.wallStandoff(chosen.point.x, clampedY, chosen.point.z, chosen.normal.x, chosen.normal.z) ?? 0;
    const forwardOut = 0.03 + Math.sin(Math.abs(wallAngle)) * 0.92 + Math.min(relief, MAX_WALL_RELIEF);
    const px = chosen.point.x + chosen.normal.x * forwardOut;
    const pz = chosen.point.z + chosen.normal.z * forwardOut;
    const [col, row] = this.sWorldToGrid(px, pz);

    const spec = TOWER_MAP[type];
    const cost = this.buildPrice(spec.type);
    let valid = true;
    let message: string | null = null;
    if (maxWallY < minWallY) {
      valid = false;
      message = 'This wall is too low';
    } else if (relief > MAX_WALL_RELIEF) {
      valid = false;
      message = 'Something is in the way';
    }

    for (const portal of this.dungeon.portals) {
      const dist = Math.hypot(px - portal.x, clampedY - portal.y, pz - portal.z);
      if (dist < portal.radius) {
        valid = false;
        message = 'Too close to the hive';
        break;
      }
    }

    if (valid && this.sectorDungeon?.breaches.blocksPoint(px, clampedY, pz, 0.4)) {
      valid = false;
      message = 'Too close to the hive';
    }

    if (valid && this.dungeon.droneHatches.some((h) => trapHitsBay(h, px, clampedY, pz))) {
      valid = false;
      message = 'The drone doors are in the way';
    }

    if (valid) {
      const overlap = this.towers.some((tw) => {
        if (tw.mountKind !== 'wall') return false;
        const dot =
          tw.mountNormal[0] * fx +
          tw.mountNormal[2] * fz;
        if (dot < 0.35) return false;
        return Math.hypot(tw.pos.x - px, tw.pos.y - clampedY, tw.pos.z - pz) < 2.0;
      });
      if (overlap) {
        valid = false;
        message = 'Another trap is in the way';
      }
    }

    if (valid && this.scrap < cost) {
      valid = false;
      message = `Needs ${cost} scrap`;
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
      // The map view aims at the deck; the trap mounts to whatever roof or gantry hangs above that spot
      const deck = this.getFloorHitPoint();
      if (deck) {
        this.raycaster.set(new THREE.Vector3(deck.x, deck.y + 0.5, deck.z), new THREE.Vector3(0, 1, 0));
        const above = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false)[0];
        if (above) hitPos = new THREE.Vector3(deck.x, above.point.y - 0.01, deck.z);
      }
    } else {
      let nearestWallDist = Infinity;
      const blocker = this.terrain.raycast(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, 140);
      if (blocker && blocker.kind !== 'roof') nearestWallDist = blocker.dist;

      const ceilHits = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false);
      for (const h of ceilHits) {
        if (!h.face || h.distance < 0.8 || h.distance > 140) continue;
        if (h.distance > nearestWallDist + 0.08) break;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
        if (n.y < -0.8) {
          hitPos = new THREE.Vector3(h.point.x, h.point.y - 0.01, h.point.z);
        }
        // The side of a gantry blocks the ceiling behind it
        break;
      }
    }

    if (!hitPos) return null;
    const roofY = this.terrain.ceilingAt(hitPos.x, hitPos.z);
    const inTunnel = roofY < this.terrain.ceilingY;
    if (inTunnel) hitPos.y = Math.min(hitPos.y, roofY - 0.01);
    // Below a bridge hangs an arch of stone, which is where the trap goes: at its crown, not on its haunches
    let steep = false;
    if (inTunnel && this.terrain.roofAt(hitPos.x, hitPos.z)?.zone) {
      const from = this.tacticalCam ? new THREE.Vector3(hitPos.x, roofY - 2.6, hitPos.z) : ro;
      const arch = this.sectorDungeon?.surfaces?.touch(from, this.tacticalCam ? this.yAxis : rd, from.distanceTo(hitPos));
      if (arch) {
        hitPos.copy(arch.point).y -= 0.01;
        steep = arch.normal.y > -0.95;
      }
    }

    const [col, row] = this.sWorldToGrid(hitPos.x, hitPos.z);
    const spec = TOWER_MAP[type];
    const cost = this.buildPrice(spec.type);
    let valid = true;
    let message: string | null = null;

    if (!inTunnel && this.dungeon.isInsideSkylight(hitPos.x, hitPos.z, 0.72)) {
      valid = false;
      message = 'That is a skylight';
    } else if (steep) {
      valid = false;
      message = 'Aim at the top of the arch';
    } else if (!this.terrain.isWalkable(hitPos.x, hitPos.z)) {
      valid = false;
      message = 'Nothing to hit below';
    } else if (type === 'ceil_crusher' && hitPos.y - this.groundY(hitPos.x, hitPos.z) > CRUSHER_MAX_DROP) {
      valid = false;
      message = 'Too high. Use a gantry or a tunnel roof';
    } else if (this.towers.some((tw) => tw.mountKind === 'ceiling' && Math.hypot(tw.pos.x - hitPos!.x, tw.pos.z - hitPos!.z) < 2.45)) {
      valid = false;
      message = 'Another trap is in the way';
    } else if (this.scrap < cost) {
      valid = false;
      message = `Needs ${cost} scrap`;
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
    const cost = this.buildPrice(spec.type);
    const fp = getTowerFootprintSpec(type);
    const [col, row] = this.sWorldToGrid(hit.x, hit.z);
    const floorY = this.groundY(hit.x, hit.z);

    let valid = true;
    let sealsPaths = false;
    let sealsLarge = false;
    let message: string | null = null;

    if (!this.pathfinder.inBounds(col, row)) {
      valid = false;
      message = 'Aim at the floor';
    } else if (!this.terrain.isWalkable(hit.x, hit.z)) {
      valid = false;
      message = 'No floor there';
    } else if (this.terrain.kindAt(hit.x, hit.z) === 'slope') {
      valid = false;
      message = 'Needs level floor';
    } else if (this.pathfinder.isPointReserved(hit.x, hit.z, fp.shape === 'circle' ? fp.radius * 0.4 : 0.6)) {
      valid = false;
      message = 'Too close to the hive or the core';
    } else if (this.sectorDungeon?.breaches.refuses(hit.x, hit.z, fp.radius * 0.8)) {
      valid = false;
      message = 'Too close to the hive';
    } else if (this.mission?.taken(hit.x, hit.z, fp.radius * 0.8)) {
      valid = false;
      message = this.mission.taken(hit.x, hit.z, fp.radius * 0.8);
    } else if (this.siege?.taken(hit.x, hit.z, fp.radius * 0.8)) {
      valid = false;
      message = this.siege.taken(hit.x, hit.z, fp.radius * 0.8);
    } else if (!this.terrain.isLevel(sampleFootprintPoints(hit.x, hit.z, yaw, fp))) {
      valid = false;
      message = 'Too close to a wall, ledge or stairs';
    } else if (
      this.dungeon.propColliders.some((c) => Math.hypot(c.x - hit.x, c.z - hit.z) < c.radius + fp.radius * 0.9) ||
      sampleFootprintPoints(hit.x, hit.z, yaw, fp).some(([x, z]) => this.terrain.propDistance(x, z, floorY + 0.05, floorY + 2.2, 0.5) < 0.05)
    ) {
      valid = false;
      message = 'Something is in the way';
    }

    if (valid) {
      const overlaps = this.towers.some((tw) => {
        if (tw.mountKind !== 'floor' || Math.abs(tw.pos.y - floorY) > 1) return false;
        const otherFp = getTowerFootprintSpec(tw.type);
        const pad = spec.isFloorTrap && TOWER_MAP[tw.type].isFloorTrap ? 0.04 : 0.06;
        return footprintsOverlap(hit.x, hit.z, yaw, fp, tw.pos.x, tw.pos.z, tw.yaw, otherFp, pad);
      });
      if (overlaps) {
        valid = false;
        message = 'Another trap is in the way';
      }
    }

    if (valid && this.scrap < cost) {
      valid = false;
      message = `Needs ${cost} scrap`;
    }

    if (valid && spec.blocksGround) {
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
        message = 'Blocks every path: aliens will attack barricades';
      } else if (sealsLarge) {
        message = 'Too narrow for large aliens: they will attack it';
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
    if (!this.selectedBuild || !this.atHand(this.selectedBuild)) return;
    const spec = TOWER_MAP[this.selectedBuild];
    const cost = this.buildPrice(spec.type);
    const preview = this.currentBuildPreview;

    if (!preview || !preview.valid) {
      this.buildWarning =
        preview?.message ??
        (spec.mount === 'wall'
          ? 'Aim at a wall'
          : spec.mount === 'ceiling'
          ? 'Aim at a ceiling, gantry or tunnel roof'
          : 'Aim at the floor');
      this.buildValid = false;
      this.sound.playError();
      this.emitHud();
      return;
    }

    this.scrap -= cost;
    if (spec.type === 'sentry' || spec.type === 'spikes') this.guide.did(spec.type);
    const tw = this.placeTowerInternal(
      preview.col,
      preview.row,
      this.selectedBuild,
      1,
      preview.mount,
      preview.worldPos,
      preview.normal,
      preview.yaw,
      cost
    );
    if (spec.blocksGround && preview.mount === 'floor') {
      this.syncPathfinder();
    } else {
      this.syncThreatField();
    }
    this.spawnShockwave(
      tw.pos.x,
      preview.mount === 'floor' ? tw.pos.y + 0.2 : tw.pos.y - 1.2,
      tw.pos.z,
      2.8,
      spec.accentColor,
      0.35
    );
    this.sound.playBuild();
    if (preview.sealsPaths) {
      this.showBanner('Path blocked: aliens will attack barricades', '#ffb84d');
    } else if (preview.sealsLarge) {
      this.showBanner('Gap too narrow for large aliens', '#ffd166');
    }
    this.currentBuildPreview = null;
    this.saveGame();
    this.emitHud();
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const busy = this.pace.catchUp();
    const frameStart = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    // Smaller pictures are no help when it is the script that takes long
    this.giveRelief(frameStart, busy && this.perfSimMs + this.perfRenderMs < 11);
    const { photo } = this;
    const dt = Math.min(0.05, rawDt) * (photo?.rolling ? 0.25 : 1);
    this.lastTime = now;
    this.wall += dt;
    this.pad.update(Math.min(0.1, rawDt));
    this.tendMouse();
    if (this.recoilShake > this.shakeFelt + 0.03) this.pad.shake(this.recoilShake * 0.85);
    this.shakeFelt = this.recoilShake;

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.mode !== 'play' || this.director.active) this.markAimedTower(null);
    if (this.mode === 'lab') {
      this.lightPool.silenceAll();
      this.lab.update(this.wall, dt, this.camera, !this.labDrag);
      this.clearOverlayCanvas();
      this.renderFrame();
      this.tickHudEmit(dt);
      return;
    }

    if (photo) this.updatePhoto(photo, Math.min(0.05, rawDt));
    if (this.paused && !photo?.rolling) {
      this.sound.updatePlayerLaser(false, false, 1);
      this.renderFrame();
      this.tickHudEmit(dt);
      return;
    }

    // Stands still while the game is paused: soap, tuning and pins last by it
    this.elapsed += dt;
    this.slowMo = Math.max(0, this.slowMo - dt);
    if (this.sectorHeldTimer > 0 && this.mode === 'play') {
      this.sectorHeldTimer -= dt;
      if (this.sectorHeldTimer <= 0 && this.newcomer) this.playJoining(this.newcomer);
      else if (this.sectorHeldTimer <= 0) {
        this.openStagingMenu();
        const r = this.lastClearReport;
        if (r) this.sound.say({ speaker: r.debriefSpeaker, text: r.debriefText }, 0.7);
      }
    }
    this.introCooldown = Math.max(0, this.introCooldown - dt);
    const simScale = this.mode === 'upgrades' ? 0.08 : this.director.active ? this.director.simScale : this.slowMo > 0 ? 0.24 : 1.0;
    const sdt = dt * simScale;

    this.updateDungeon(sdt);
    this.shipProps.update(sdt, this.elapsed, this.unlockedWings);
    if (this.cargoDropActive) {
      this.updateCargoDropImpact();
    }
    this.updateRadio(dt);
    if (this.airlockVentTimer > 0) this.airlockVentTimer = Math.max(0, this.airlockVentTimer - sdt);
    if (this.cryoValveTimer > 0) this.cryoValveTimer = Math.max(0, this.cryoValveTimer - sdt);
    if (this.turretOverchargeTimer > 0) this.turretOverchargeTimer = Math.max(0, this.turretOverchargeTimer - sdt);
    if (this.shutterActiveTimer > 0) {
      this.shutterActiveTimer = Math.max(0, this.shutterActiveTimer - sdt);
      if (this.shutterActiveTimer <= 0) {
        this.dungeon.setShutterClosed(false);
        this.pathfinder.setShutterClosed(false);
        this.showBanner('Gate open again', '#56e8ff');
      }
    }
    if (this.patchHappyTimer > 0) this.patchHappyTimer = Math.max(0, this.patchHappyTimer - dt);
    if (this.newlyUnlockedTimer > 0) {
      this.newlyUnlockedTimer = Math.max(0, this.newlyUnlockedTimer - dt);
      if (this.newlyUnlockedTimer <= 0) this.newlyUnlockedWeapon = null;
    }
    if (this.newlyUnlockedTowersTimer > 0) {
      this.newlyUnlockedTowersTimer = Math.max(0, this.newlyUnlockedTowersTimer - dt);
      if (this.newlyUnlockedTowersTimer <= 0) this.newlyUnlockedTowers.clear();
    }
    this.updateWaveSpawner(sdt);
    this.sewing.update(dt);
    if (
      this.mode === 'play' &&
      !this.waveActive &&
      !this.gameOver &&
      !this.victory &&
      !this.director.active &&
      this.wavePrepRemaining > 0
    ) {
      this.wavePrepRemaining = Math.max(0, this.wavePrepRemaining - dt);
      const secLeft = Math.ceil(this.wavePrepRemaining);
      if (secLeft > 0 && secLeft <= 3 && secLeft < this.lastPrepBeepSec) {
        this.lastPrepBeepSec = secLeft;
        this.sound.playUiClick();
      }
      if (this.wavePrepRemaining <= 0) {
        this.startWave(this.wave);
      }
    }

    if (this.mode === 'title' || this.mode === 'staging') {
      if (this.mode === 'title') {
        this.demoSkirmishTimer += dt;
        if (this.demoSkirmishTimer > 3.2 && !this.activeSector.mission && this.aliens.filter((a) => !a.dead).length < 10) {
          this.demoSkirmishTimer = 0;
          const pool: AlienSpeciesId[] = ['drone', 'stalker', 'squid', 'spitter', 'juggernaut'];
          this.spawnAlien(pool[Math.floor(Math.random() * pool.length)]);
        }
        const titleCorpses = this.aliens.reduce((acc, a) => acc + (this.isLingeringCorpse(a) ? 1 : 0), 0);
        if (titleCorpses >= 5 && !this.cleanupSwarm.isAnyActive()) {
          this.cleanupSwarm.deploy();
        }
      }
      this.updateTitleCamera();
    } else if (this.mode === 'play' && this.director.active) {
      this.interactTarget = null;
      this.holdPlayer(dt);
      this.director.update(dt, this.camera);
      this.dungeon.raftersGroup.visible = this.camera.position.y < this.activeSector.ceilingHeight - 0.8;
    } else if (this.mode === 'play') {
      this.updatePlayer(dt);
      this.updateBuildGhost();
      this.updateAimedTower();
      this.updateGameplayCamera(dt);
      this.updateInteractTarget();
    }
    if (this.mendFilm.running && !this.director.active) this.endMendFilm();
    // Left in the middle, for the menu
    if (this.strike && !this.director.active) this.strike();
    this.updateOpenNote();
    this.updateOpenJob();
    if (this.mode === 'play') this.crewNotes.update(dt, this.elapsed, this.camera.position, !this.openNote && this.interactTarget?.kind === 'note' ? this.interactTarget.spot.id : null);

    this.camera.updateMatrixWorld();
    const ce = this.camera.matrixWorld.elements;
    this.sound.setListener(this.camera.position.x, this.camera.position.z, ce[0], ce[2]);

    this.updateTowers(sdt);
    this.laserSights.end();
    this.casings.update(sdt, this.terrain);
    this.launchTraps.updateGrenades(sdt);
    this.updateVolatileBursts(sdt);
    if (this.mode === 'play') this.shift.update(this.director.active ? 0 : sdt);
    // While somebody is introduced he stands where the film wants him
    if (!this.strike) this.caretaker.update(sdt, this.playerPos, this.waveActive);
    if (this.mission && this.mode === 'play' && !this.gameOver && this.mission.update(sdt)) this.stageWon = true;
    if (this.activeSector.siege) this.layAhead(this.activeSector.siege);
    this.siegeSays = this.siege && this.mode === 'play' && !this.gameOver ? this.siege.update(sdt, this.spawnQueue.length, this.walkingAliens()) : 'free';
    if (this.mode === 'play' && !this.gameOver && !this.director.active) {
      if (this.waveActive) this.guide.did('start');
      this.guide.update(sdt, this.playerPos.x, this.playerPos.z, this.leftMouseDown && !this.selectedBuild && !this.removeMode);
    }
    this.updateAliens(sdt);
    this.updateLoose(sdt);
    this.updateLife(sdt);
    this.updateGuests(sdt);
    this.updateReel(sdt);
    this.hits.update(sdt);
    this.surfaceTimer -= dt;
    if (this.surfaceTimer <= 0) {
      this.surfaceTimer = 0.25;
      this.sectorDungeon?.surfaces?.prepare(this.playerPos, 26);
    }
    this.corpseTargetsScratch.length = 0;
    for (let i = 0; i < this.aliens.length; i++) {
      const a = this.aliens[i];
      if (!this.mission && this.isLingeringCorpse(a)) {
        this.corpseTargetsScratch.push(a);
      }
    }
    this.cleanupSwarm.update(this.elapsed, sdt, this.corpseTargetsScratch, this.towers);
    this.updateProjectiles(sdt);
    this.updateVortices(sdt);
    this.corePortals.update(sdt, this.elapsed);
    this.liquidSplash.update(sdt);
    this.fire.update(sdt);
    this.updateFX(sdt);

    this.hitMarker = Math.max(0, this.hitMarker - dt * 4.5);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    this.coreDamageFlash = Math.max(0, this.coreDamageFlash - dt * 2.4);
    this.coreBreachTimer = Math.max(0, this.coreBreachTimer - dt);
    this.slowFlash = Math.max(0, this.slowFlash - dt * 2.0);
    this.corrodeFlash = Math.max(0, this.corrodeFlash - dt * 2.2);
    this.updateBilePools(sdt);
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
    if (this.hasActiveRun && this.mode === 'play' && !this.paused && !this.gameOver) {
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= XenocryptEngine.AUTO_SAVE_INTERVAL_SEC) {
        this.autoSaveTimer = 0;
        this.saveGame();
      }
    }

    this.lightPool.update(
      this.camera,
      this.mode === 'play' ? this.playerPos : null,
      this.mode === 'title' || this.tacticalCam,
      dt
    );

    // Time ran on for the picture, and something came of it that must be seen in full
    if (photo && (this.gameOver || this.victory || this.director.active || this.mode !== 'play')) photo.close();

    const tBeforeRender = performance.now();
    this.perfSimMs = tBeforeRender - frameStart;
    this.renderFrame();
    const tAfterRender = performance.now();
    this.perfRenderMs = tAfterRender - tBeforeRender;
    this.drawOverlay2D();
    this.perfOverlayMs = performance.now() - tAfterRender;
    this.tickHudEmit(dt);
    this.buildAhead();
  };

  /** The deck plan, upgrades and settings panel is over the scene */
  private menuCoversScene(): boolean {
    return this.mode === 'staging' || this.mode === 'upgrades';
  }

  // The scene and the menu share the GPU: drawn at full size behind a menu, the scene makes hover
  // highlights trail the cursor
  private scenePixelRatio(): number {
    const chosen = renderPixelRatio(this.settings.graphics.resolution, window.devicePixelRatio) * this.relief.scale;
    return this.menuCoversScene() ? Math.min(chosen, XenocryptEngine.MENU_PIXEL_RATIO) : chosen;
  }

  /** Call when something behind the pause menu has changed, so the canvas catches up */
  private redrawBackdrop(): void {
    this.backdropRedrawUntil = performance.now() + 300;
  }

  private renderFrame(): void {
    // Nothing moves while paused, so the last frame can stay on the canvas
    if (this.paused && !this.photo && performance.now() > this.backdropRedrawUntil) return;
    if (this.photo) {
      this.photo.aim();
      this.dungeon.raftersGroup.visible = this.camera.position.y < this.activeSector.ceilingHeight - 0.8;
      this.cinePass?.setFilm(this.photo.film, this.photo.look.blur, this.photo.focus);
    }
    if (this.debugCam) {
      this.camera.position.copy(this.debugCam.pos);
      this.camera.lookAt(this.debugCam.look);
      this.dungeon.raftersGroup.visible = this.debugCam.pos.y < this.activeSector.ceilingHeight;
    }
    if (this.mode !== 'lab') {
      this.loose?.draw(this.camera.position);
      this.life?.draw(this.camera.position);
    }
    // From overhead the whole map sits in the shade of its own walls, so open the lens up
    const overhead = this.tacticalCam && this.mode === 'play';
    // Haze made for looking along a hall would swallow the decks from up there
    this.dungeonFog.density = moodOf(this.activeSector).fogDensity * (overhead ? Math.min(0.2, 24 / this.getOverview().distance) : 1);
    this.renderer.toneMappingExposure = this.settings.graphics.exposure * (overhead ? 2.4 : this.mode === 'lab' ? 1 : 1.18) * (this.photo?.look.light ?? 1) * (1 - 0.42 * (this.reel?.glow ?? 0));
    this.renderer.info.reset();
    if (this.bloomPass) this.bloomPass.enabled = this.settings.graphics.bloom;
    this.cinePass?.update(this.elapsed, 1 / 60);
    if (this.renderPass) {
      const cupboard = this.director.set === 'cupboard' ? this.cupboard : null;
      const outside = !cupboard && (this.director.exterior || this.companyOutside) && this.exterior !== null;
      const set = cupboard ?? (outside ? this.exterior : null);
      set?.update(this.elapsed);
      if (cupboard) {
        // No lamp of the map shines in there
        sectorLight.uSlPower.value = 0;
        sectorLight.uSlAlarm.value.setRGB(0, 0, 0);
      }
      this.renderPass.scene = set?.scene ?? this.scene;
      sectorLight.uSlShadow.value = (set?.sun ?? this.keyDirLight).shadow.map?.depthTexture ?? null;
      if (this.airPass) {
        const g = this.settings.graphics;
        // The light grid belongs to the dungeon, and from overhead haze only hides it
        const inside = !set && this.mode !== 'lab' && !overhead;
        this.airPass.haze = inside && g.fog ? (moodOf(this.activeSector).haze ?? 0.008) : 0;
        this.airPass.shade = !outside && g.cornerShade ? 1 : 0;
        this.airPass.update(this.elapsed);
      }
    }
    uploadLive(this.renderer);
    setBeastEye(this.camera.position);
    if (this.composer) this.drawScene(this.composer);
    else this.renderer.render(this.scene, this.camera);
    this.mendFilm.afterDrawing();
    this.pace.drawn();
    this.shaderKeep.hold();
  }

  private drawScene(composer: EffectComposer): void {
    const hall = this.renderPass?.scene === this.scene && this.mode !== 'lab';
    if (!hall) {
      composer.render();
      return;
    }
    const { outOfSight, keyDirLight: sun } = this;
    this.camera.updateMatrixWorld();
    this.lightPool.feed(this.camera);
    const lake = this.sectorDungeon?.lake;
    lake?.prepare(this.renderer, this.camera);
    outOfSight.hide(this.camera, this.dungeon.group, this.bodiesInView(), this.tmpV1.subVectors(sun.position, sun.target.position));
    composer.render();
    // They hang in this hall and nowhere else
    sectorLight.uSlLamps.value = 0;
    outOfSight.show();
    outOfSight.look(this.camera, composer.readBuffer.depthTexture, this.walkers());
    lake?.remember(this.renderer, this.camera, composer.readBuffer);
    lake?.photograph(this.renderer, this.scene, this.onlyThePlace);
  }

  /** Hides everybody and everything that is not part of the map */
  private readonly onlyThePlace = (): (() => void) => {
    const others = this.scene.children.filter((o) => o.visible && o !== this.dungeon.group && !(o as THREE.Light).isLight);
    const density = this.dungeonFog.density;
    this.dungeonFog.density = density * 0.4;
    for (const o of others) o.visible = false;
    return () => {
      for (const o of others) o.visible = true;
      this.dungeonFog.density = density;
    };
  };

  /** Whoever can be left out of the picture whole */
  private *bodiesInView(): Generator<{ root: THREE.Object3D }> {
    for (const a of this.aliens) if (!a.dead && !ALIEN_SPECIES[a.species].rooted) yield a.rig;
    for (const t of this.towers) yield t.rig;
  }

  /** Whoever walks about, dead or alive */
  private *walkers(): Generator<{ root: THREE.Object3D }> {
    yield this.playerRig;
    for (const a of this.aliens) yield a.rig;
  }

  /** Picks the score and the noises the ship makes on its own */
  private updateSoundscape(dt: number): void {
    this.soundscapeTimer -= dt;
    if (this.soundscapeTimer <= 0) {
      this.soundscapeTimer = 0.25;
      const d = this.director;
      const fighting = this.waveActive && (this.mode === 'play' || this.mode === 'upgrades');
      if (this.gameOver || d.id === 'defeat' || d.set === 'cupboard') this.sound.setMusic('off');
      else if (d.exterior || d.id === 'intro' || d.id === 'arrival') this.sound.setMusic('exterior');
      else if (this.mode === 'title') this.sound.setMusic('title');
      else if (fighting) {
        const [cx, cz] = this.getActiveCoreWorldCenter();
        let threat = 0;
        let boss = Boolean(this.mission?.boss) || Boolean(this.siege?.grim);
        for (const a of this.aliens) {
          if (a.dead) continue;
          if (a.species === 'matriarch') boss = true;
          const near = 1 - Math.min(1, Math.hypot(a.pos.x - cx, a.pos.z - cz) / 90);
          threat += (0.35 + near) * (a.maxHp > 600 ? 3 : 1);
        }
        this.sound.setMusic(boss ? 'boss' : 'combat', 0.12 + threat / 22);
      } else this.sound.setMusic(this.mode === 'play' ? 'calm' : 'menu');
    }
    if (this.mode !== 'play' || this.paused || this.director.active || this.gameOver || this.victory) return;

    this.hullNoiseTimer -= dt;
    if (this.hullNoiseTimer <= 0) {
      this.hullNoiseTimer = 7 + Math.random() * 13;
      const a = Math.random() * Math.PI * 2;
      const r = 12 + Math.random() * 18;
      const spot = { x: this.playerPos.x + Math.cos(a) * r, z: this.playerPos.z + Math.sin(a) * r };
      this.sound.playHullNoise(spot);
      const heard = this.currentGates().find((g) => g.role !== 'idle');
      if (heard && (this.waveActive || Math.random() < 0.35)) this.sound.playFarCall(sectorGates(this.activeSector)[heard.number - 1]);
    }
    if (this.waveActive && this.coreHp < this.coreMaxHp * 0.3) {
      this.klaxonTimer -= dt;
      if (this.klaxonTimer <= 0) {
        this.klaxonTimer = 2.4;
        this.sound.playKlaxon();
      }
    }
  }

  private tickHudEmit(dt: number): void {
    this.updateSoundscape(dt);
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    } else if (this.mode === 'play' && !this.paused && !this.tacticalCam && !this.director.active) {
      this.onMinimapFrame?.(this.minimapMovers());
    }
  }

  private updateDungeon(dt: number): void {
    this.refreshGates();
    const shieldRatio = this.mods.coreMaxShield > 0 ? this.coreShield / this.mods.coreMaxShield : 0;
    if (this.sectorDungeon) {
      const alert = this.mode === 'play' && ((this.waveActive && !this.victory) || this.cineAlarm) ? 1 : 0;
      const spawning = this.waveActive && this.spawnQueue.length > 0 ? 1 : 0;
      this.sectorDungeon.setAlert(alert, spawning);
    }
    this.sectorDungeon?.update(this.elapsed, dt, shieldRatio, this.coreHp / Math.max(1, this.coreMaxHp), this.playerPos, this.camera.position);
    this.ringBells();
    if (this.cinePower < 1) sectorLight.uSlPower.value *= this.cinePower;
  }

  /** Once Crumb is home, the title shows the two ships from outside, walking the rest of the way together */
  private get companyOutside(): boolean {
    return this.mode === 'title' && this.clearedSectors.has('nursery');
  }

  private updateOutsideCamera(): void {
    this.exterior ??= new ExteriorSet(this.studioEnv?.texture ?? null);
    const set = this.exterior;
    const t = this.elapsed;
    const biscuit = set.guest();
    biscuit.hold = 0;
    biscuit.named(true);
    biscuit.group.position.copy(set.berth).add(this.tmpV1.set(46 + 14 * Math.sin(t * 0.05), -24 + 5 * Math.sin(t * 0.083), 56 + 8 * Math.sin(t * 0.061)));
    // There and back again, and never behind the planet
    const a = 0.72 + 0.5 * Math.sin(t * 0.031);
    const { x, y } = set.berth;
    this.camera.position.set(x + 20 + Math.sin(a) * 350, y + 62 + 26 * Math.sin(t * 0.043), 20 + Math.cos(a) * 350);
    // The menu is on the left, so they keep to the right of it
    this.camera.lookAt(x + 20 - Math.cos(a) * 62, y + 26, 20 + Math.sin(a) * 62);
    this.camera.fov = 44;
    this.camera.updateProjectionMatrix();
  }

  private updateTitleCamera(): void {
    if (this.companyOutside) return this.updateOutsideCamera();
    this.exterior?.hideGuest();
    this.dungeon.raftersGroup.visible = true;
    this.laserBeamMesh.visible = false;
    this.laserBeamCore.visible = false;
    this.hideBuildPreviews();
    const shot = titleShot(this.activeSector, this.terrain, this.elapsed);
    if (shot) {
      this.camera.position.set(shot.x, shot.y, shot.z);
      this.camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
      this.camera.fov = shot.fov;
      this.camera.updateProjectionMatrix();
      return;
    }
    // A map without a view of its own: a wide circle round the middle of the hall
    const isAtrium = this.activeSector.isFinale;
    const radius = isAtrium ? 66 : 44;
    const angle = this.elapsed * 0.085;
    const camY = isAtrium
      ? 18.0 + Math.sin(this.elapsed * 0.16) * 5.0
      : Math.min(this.activeSector.ceilingHeight - 4.5, 11.5) + Math.sin(this.elapsed * 0.16) * 2.0;
    const lookY = isAtrium ? 17.0 : 5.5;
    const cx = Math.sin(angle) * radius;
    const cz = Math.cos(angle) * radius * 0.72;
    this.camera.position.set(cx, camY, cz);
    this.camera.lookAt(-cx * 0.35, lookY, -cz * 0.45);
    this.camera.fov = isAtrium ? 68 : 62;
    this.camera.updateProjectionMatrix();
  }

  private isCameraPointBlocked(x: number, y: number, z: number, pad = 0.45): boolean {
    const roof = this.terrain.overheadAt(x, z, y);
    if (y > roof - (roof < this.terrain.ceilingY ? 0.35 : 1.6)) return true;
    if (y < this.terrain.deckBelow(x, z, y) + 0.3) return true;
    if (this.sectorDungeon?.breaches.blocksPoint(x, y, z, Math.min(pad, 0.35))) return true;
    const d = this.terrain.wallDistance(x, z);
    if (d >= pad) return false;
    // Close to a bulkhead: only in the way if it is taller than the camera
    const [ax, az] = this.terrain.awayFromWall(x, z);
    return this.terrain.heightAt(x - ax * (d + 0.2), z - az * (d + 0.2)) > y - 0.2;
  }

  /**
   * Clips a camera boom segment (`from` -> `to`) against decks, walls, tunnel roofs and ceiling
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

    // 1. Decks, walls & tunnel roofs, then the ceiling gantries
    const solid = this.terrain.raycast(from.x, from.y, from.z, this.camDir.x, this.camDir.y, this.camDir.z, fullDist + pad);
    if (solid) safeDist = Math.min(safeDist, Math.max(0, solid.dist - (solid.kind === 'floor' ? 0.1 : pad)));
    const cover = this.terrain.raycastProps(from.x, from.y, from.z, this.camDir.x, this.camDir.y, this.camDir.z, safeDist + pad, false);
    if (cover) safeDist = Math.min(safeDist, Math.max(0, cover.dist - pad));
    this.raycaster.set(from, this.camDir);
    this.raycaster.near = 0.05;
    this.raycaster.far = fullDist + pad;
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

  /**
   * How far back the camera can go along `camDir` and still see Patch past the scenery as it is drawn: a tarpaulin, an
   * awning or a hanging sign has no box, or a smaller one. It draws in with a delay, so that something he only runs
   * past does not make the picture jump.
   */
  private seenBoom(from: THREE.Vector3, boom: number, dt: number): number {
    const surfaces = this.sectorDungeon?.surfaces;
    if (!surfaces || boom < 0.6) return boom;
    const clear = surfaces.clear(from, this.camDir, boom + 0.15);
    const goal = clear > boom ? boom : Math.max(0.35, clear - 0.3);
    if (this.snapCameraNextFrame) this.camSeen = goal;
    else if (goal < this.camSeen) this.camSeen = Math.max(goal, Math.min(this.camSeen, boom) - dt * 14);
    else this.camSeen = goal;
    return this.camSeen;
  }

  /** How long the boom may be before the camera hangs between the rings of the core, which turn and are in no list of surfaces */
  private boomToHeart(from: THREE.Vector3, to: THREE.Vector3, boom: number): number {
    if (this.mission || !this.sectorDungeon) return Infinity;
    const [cx, cz] = this.getActiveCoreWorldCenter();
    const r = 4.3 * this.coreScale();
    const [ox, oz] = [from.x - cx, from.z - cz];
    const [dx, dz] = [(to.x - from.x) / (boom || 1), (to.z - from.z) / (boom || 1)];
    const a = dx * dx + dz * dz;
    const b = ox * dx + oz * dz;
    const inside = ox * ox + oz * oz - r * r;
    const root = b * b - a * inside;
    if (inside <= 0 || b >= 0 || root <= 0 || a < 1e-6) return Infinity;
    return Math.max(0.35, (-b - Math.sqrt(root)) / a - 0.2);
  }

  private updateGameplayCamera(dt: number): void {
    this.recoilShake = Math.max(0, this.recoilShake - dt * 5.5);
    const shake = this.paused ? 0 : this.recoilShake * this.settings.gameplay.shake;
    const sx = (Math.random() - 0.5) * shake * 0.28;
    const sy = (Math.random() - 0.5) * shake * 0.22;

    if (this.tacticalCam) {
      this.dungeon.raftersGroup.visible = false;
      const { pos, look } = this.getOverview();
      const k = this.snapCameraNextFrame ? 1 : Math.min(1, dt * 7);
      this.snapCameraNextFrame = false;
      this.camera.position.lerp(pos, k);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, OVERVIEW_FOV, k);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(look.x, look.y, look.z);
      return;
    }

    // Over-the-shoulder 3rd-person spring-arm camera kept strictly inside the dungeon
    const gp = this.settings.gameplay;
    const seat = this.shift.def.camera;
    const maxDist = gp.cameraDistance + seat.back;
    const pivotHeight = gp.cameraHeight + seat.up;
    const baseLift = gp.cameraLift;
    const shoulder = gp.cameraShoulder + Math.sign(gp.cameraShoulder || 1) * seat.side;
    /** Highest & lowest the camera may sit at a spot: under tunnel roofs, above the local deck */
    const clampCamY = (x: number, y: number, z: number): number => {
      const roof = this.terrain.overheadAt(x, z, y);
      const hi = roof - (roof < this.terrain.ceilingY ? 0.6 : 2.0);
      const lo = Math.max(this.groundY(x, z, this.playerPos.y - 4), this.terrain.bridgeTop(x, z, 0, y)) + 0.85;
      return Math.max(Math.min(lo, hi), Math.min(y, hi));
    };

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);

    const rightX = cosY * shoulder;
    const rightZ = -sinY * shoulder;

    // 1. Safe player pivot inside room bounds
    const pivot = this.camTmpA.set(
      this.playerPos.x,
      clampCamY(this.playerPos.x, this.playerPos.y + pivotHeight, this.playerPos.z),
      this.playerPos.z
    );

    // 2. Clamp right-shoulder offset against adjacent walls
    const rawShoulder = this.camTmpB.set(pivot.x + rightX, pivot.y, pivot.z + rightZ);
    const shoulderPivot = this.tmpV2;
    this.clampCameraSegment(pivot, rawShoulder, shoulderPivot, 0.45);

    // 3. Clamp boom arm from shoulder pivot back toward desired camera location
    const rawBackX = sinY * cosP * maxDist;
    const rawBackZ = cosY * cosP * maxDist;
    const rawBackY = sinP * maxDist + baseLift;
    const backX = shoulderPivot.x + rawBackX;
    const backZ = shoulderPivot.z + rawBackZ;
    const desiredBack = this.camTmpB.set(backX, clampCamY(backX, pivot.y + rawBackY, backZ), backZ);
    const clampedBack = this.tmpV1;
    const fullBoomVecLen = shoulderPivot.distanceTo(desiredBack);
    const boxedLen = Math.min(this.clampCameraSegment(shoulderPivot, desiredBack, clampedBack, 0.45), this.boomToHeart(shoulderPivot, desiredBack, fullBoomVecLen));
    const safeBoomLen = Math.min(boxedLen, this.seenBoom(shoulderPivot, boxedLen, dt));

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
      targetY = Math.max(targetY, pivot.y + 0.55 + tightT * 0.4);
      targetY = clampCamY(cx, targetY, cz);
      this.camTmpB.set(cx + sx, targetY + sy, cz);
    } else {
      targetY = clampCamY(targetX, targetY, targetZ);
      this.camTmpB.set(targetX + sx, targetY + sy, targetZ);
    }

    // Final safety clamp guarantees camera never exits the dungeon even during fast mouse flicks or shake
    const reach = this.clampCameraSegment(pivot, this.camTmpB, this.tmpV3, 0.45);
    if (this.camBoomDist < 1.8 && reach > 0.4) {
      // Lifted and moved to the middle, it can end up behind something that was not in the way before
      const clear = this.sectorDungeon?.surfaces?.clear(pivot, this.camDir, reach + 0.15) ?? Infinity;
      if (clear < reach + 0.15) this.tmpV3.copy(pivot).addScaledVector(this.camDir, Math.max(0.3, clear - 0.3));
    }
    this.camera.position.copy(this.tmpV3);

    this.dungeon.raftersGroup.visible = this.camera.position.y < this.activeSector.ceilingHeight - 0.8;

    // Follow Patch cleanly with the directional shadow camera so shadows stay sharp across 282m rooms!
    if (this.keyDirLight) {
      const snap = 2.0;
      const tx = Math.round(this.playerPos.x / snap) * snap;
      const tz = Math.round(this.playerPos.z / snap) * snap;
      const ty = Math.round(this.playerPos.y / snap) * snap;
      this.keyDirLight.target.position.set(tx, ty, tz);
      const [sx, sy, sz] = this.keyFrom;
      this.keyDirLight.position.set(tx + sx, ty + sy, tz + sz);
    }

    const lookDist = 36;
    const lx = this.camera.position.x - sinY * cosP * lookDist;
    const lz = this.camera.position.z - cosY * cosP * lookDist;
    const ly = this.camera.position.y - sinP * lookDist;
    this.camera.lookAt(lx, ly, lz);

    const baseFov = this.settings.graphics.fov;
    // A drawn bow leans in a little
    const targetFov = this.dashTimer > 0 ? Math.min(98, baseFov + 10) : baseFov - 9 * this.shift.draw * this.shift.draw;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 9));
    this.camera.updateProjectionMatrix();
  }

  private updatePlayer(dt: number): void {
    if (this.updatePlayerDown(dt)) return;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.playerTimeSinceDamage += dt;
    if (this.playerSlowTimer > 0) {
      this.playerSlowTimer = Math.max(0, this.playerSlowTimer - dt);
      if (this.playerSlowTimer <= 0) this.playerSlowAmount = 0;
    }
    if (this.playerCorrodeTimer > 0) {
      this.playerCorrodeTimer = Math.max(0, this.playerCorrodeTimer - dt);
    }

    // Evaluate active bile floor pools (jumping 0.75 m clears puddles)
    let poolDmg = false;
    let poolSlow = false;
    let highestPoolDps = 0;
    let highestPoolSlow = 0;
    let highestPoolSlowDur = 0;
    let poolColorHex = '#c8ff24';
    if (this.mode === 'play') {
      for (const pool of this.bilePools) {
        if (pool.hurtsPlayer === false) continue;
        if (Math.abs(this.playerPos.y - pool.y) >= 0.75) continue;
        if (Math.hypot(this.playerPos.x - pool.x, this.playerPos.z - pool.z) <= pool.radius) {
          const pDps = pool.playerPoolDps ?? pool.spec.poolDps;
          if (pDps > 0) {
            poolDmg = true;
            if (pDps > highestPoolDps) {
              highestPoolDps = pDps;
              poolColorHex = pool.spec.colorHex;
            }
          }
          if (pool.spec.poolSlowAmount > 0) {
            poolSlow = true;
            if (pool.spec.poolSlowAmount >= highestPoolSlow) {
              highestPoolSlow = pool.spec.poolSlowAmount;
              highestPoolSlowDur = Math.max(highestPoolSlowDur, pool.spec.poolSlowDuration);
              this.playerSlowColor = pool.spec.colorHex;
            }
          }
        }
      }
    }
    this.playerInPool =
      poolDmg && poolSlow ? 'both' : poolDmg ? 'damage' : poolSlow ? 'slow' : 'none';

    if (poolSlow) {
      this.playerSlowAmount = Math.max(this.playerSlowAmount, highestPoolSlow);
      this.playerSlowTimer = Math.max(this.playerSlowTimer, highestPoolSlowDur);
      this.slowFlash = Math.max(this.slowFlash, 0.22);
    }
    if (poolDmg) {
      this.hurtPlayer(highestPoolDps * dt);
      this.playerCorrodeTimer = Math.max(this.playerCorrodeTimer, 0.45);
      this.playerTimeSinceDamage = 0;
      this.corrodeFlash = Math.max(this.corrodeFlash, 0.28);
      this.playerPoolTickTimer -= dt;
      if (this.playerPoolTickTimer <= 0) {
        this.playerPoolTickTimer = 0.65;
        this.damageFlash = Math.max(this.damageFlash, 0.2);
        this.sound.playAcidSplash('damage', this.playerPos);
        this.spawnBurst(this.playerPos.x, this.playerPos.y + 0.25, this.playerPos.z, 5, poolColorHex, 3.6);
      }
    } else {
      this.playerPoolTickTimer = Math.min(this.playerPoolTickTimer, 0.15);
    }

    // Gentle nanite recovery when out of acid hazards
    if (this.mode === 'play' && !poolDmg && this.playerTimeSinceDamage >= 4.5 && this.playerHp < this.playerMaxHp) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.shift.stats.mend * this.gains.recovery * dt);
    }

    const go = this.steering();
    const move = this.tmpMove.set(go.x, 0, go.y);
    if (!this.tacticalCam) {
      const [s, c] = [Math.sin(this.camYaw), Math.cos(this.camYaw)];
      move.set(go.x * c + go.y * s, 0, go.y * c - go.x * s);
    }

    const moving = move.lengthSq() > 0.001 ? 1 : 0;
    const slowMult = this.playerSlowTimer > 0 ? Math.max(0.25, 1 - this.playerSlowAmount) : 1;
    const { stats } = this.shift;
    const speed = stats.speed * this.mods.playerMoveSpeedMult * slowMult * this.shift.pace;
    const dashSpeed = stats.dashSpeed * (this.playerSlowTimer > 0 ? 0.72 : 1);
    let nextX = this.playerPos.x;
    let nextZ = this.playerPos.z;

    const tow = this.shift.tow(dt);
    if (tow) {
      this.dashTimer = 0;
      this.playerKnock.set(0, 0, 0);
    } else if (this.dashTimer > 0) {
      this.dashTimer = this.shift.dashing(dt, this.dashDir) ? this.dashTimer - dt : 0;
      nextX += this.dashDir.x * dashSpeed * dt;
      nextZ += this.dashDir.z * dashSpeed * dt;
    } else if (this.rules.waxed) {
      const grip = this.playerGrounded ? 1.7 : 0.6;
      this.glide.lerp(this.tmpGlide.copy(move).multiplyScalar(speed * 1.12), 1 - Math.exp(-grip * dt));
      nextX += this.glide.x * dt;
      nextZ += this.glide.z * dt;
    } else if (moving) {
      nextX += move.x * speed * dt;
      nextZ += move.z * speed * dt;
    }

    if (this.playerKnock.lengthSq() > 0.2) {
      nextX += this.playerKnock.x * dt;
      nextZ += this.playerKnock.z * dt;
      this.playerKnock.multiplyScalar(Math.pow(this.rules.waxed ? 0.08 : 0.004, dt));
    }

    this.climb.reach = this.playerGrounded ? this.playerPos.y + MAX_STEP_UP : Math.max(this.climb.reach, this.playerPos.y - XenocryptEngine.VAULT_CLEARANCE);
    this.climb.lift = this.playerGrounded ? MAX_STEP_UP : 0.12;
    const { mounds } = this.terrain;
    if (mounds) mounds.haste = THREE.MathUtils.damp(mounds.haste, Math.min(1, Math.hypot(nextX - this.playerPos.x, nextZ - this.playerPos.z) / (dt * 8 + 1e-6)), 16, dt);
    if (tow) {
      this.playerPos.copy(tow);
      this.playerVelY = 0;
      this.playerGrounded = false;
      this.airJumpAvailable = true;
    } else {
      this.movePlayerOnTerrain(nextX, nextZ);
      this.settlePlayerHeight(dt);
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

    const muzzle = this.playerRig.muzzleWorldPos();
    const aimPoint = this.computeAimPoint(muzzle);

    const spec = WEAPON_MAP[this.activeWeapon];
    const busy = this.selectedBuild !== null || this.removeMode || this.gameOver;
    if (this.rules.unarmed && this.leftMouseDown && !busy && !this.toldLocker) {
      this.showBanner('Your gun is in the locker', '#ffaa3b');
      this.sound.playError();
    }
    this.toldLocker = this.leftMouseDown;
    const trigger = this.leftMouseDown && !busy && !this.rules.unarmed;
    if (trigger && spec.id === 'welder') {
      this.laserBeamMesh.visible = false;
      this.laserBeamCore.visible = false;
      this.playerRig.triggerRecoil();
      const weldDir = this.tmpLaserDir.copy(aimPoint).sub(muzzle).normalize();
      this.hitAcidPodsRay(muzzle, weldDir, this.shift.stats.arc);
      this.sound.updatePlayerLaser(true, this.shift.weld(dt, muzzle, aimPoint), 1, 'welder');
    } else if (trigger && spec.isContinuous) {
      this.fireContinuousLaser(dt, muzzle, aimPoint);
    } else {
      this.shift.stopWelding();
      this.laserBeamMesh.visible = false;
      this.laserBeamCore.visible = false;
      this.sound.updatePlayerLaser(false, false, 1);
      if (spec.drawn) {
        if (busy) this.shift.dropString();
        const pulled = this.shift.pull(dt, trigger && this.fireCooldown <= 0, this.mods.weaponFireRateMult);
        if (pulled !== null) {
          this.fireWeaponProjectile(muzzle, aimPoint, pulled);
          this.fireCooldown = 0.12;
        }
      } else if (trigger && this.fireCooldown <= 0) {
        this.fireWeaponProjectile(muzzle, aimPoint);
        this.fireCooldown = 1 / (spec.fireRate * this.mods.weaponFireRateMult);
      }
    }

    const desiredMood: PatchMood =
      this.patchHappyTimer > 0
        ? 'happy'
        : this.damageFlash > 0.25
        ? 'hit'
        : this.dashTimer > 0
        ? 'dash'
        : this.selectedBuild !== null || this.removeMode
        ? 'build'
        : this.leftMouseDown || this.aliens.some((a) => !a.dead && a.pos.distanceTo(this.playerPos) < 22)
        ? 'combat'
        : 'idle';
    if (desiredMood !== this.patchMood) {
      this.patchMood = desiredMood;
      this.playerRig.setMood?.(desiredMood);
    }
    this.playerRig.updateAnim(
      this.elapsed,
      dt,
      moving,
      this.dashTimer > 0,
      armPitch,
      this.playerGrounded,
      this.playerVelY
    );

    // Sticky goo coating on PATCH: stays stuck while slowed/corroding & slowly drips off as it fades!
    let gooIntensity = 0;
    let gooKind: GooEffectKind = 'slow';
    if (this.playerSlowTimer > 0) {
      gooKind = this.playerSlowColor === '#d05bff' ? 'both' : 'slow';
      gooIntensity =
        this.playerInPool === 'slow' || this.playerInPool === 'both'
          ? 1.0
          : Math.min(1, this.playerSlowTimer / 1.85);
    } else if (this.playerCorrodeTimer > 0) {
      gooKind = 'damage';
      gooIntensity =
        this.playerInPool === 'damage'
          ? 0.88
          : Math.min(0.75, this.playerCorrodeTimer / 0.85);
    }
    this.playerRig.setGooState?.(gooIntensity, gooKind, this.elapsed, dt);

    if (gooIntensity > 0.15 && this.mode === 'play') {
      this.playerGooDripTimer -= dt;
      if (this.playerGooDripTimer <= 0) {
        this.playerGooDripTimer = 0.18 + (1 - gooIntensity) * 0.28 + Math.random() * 0.12;
        const pal = getGooPalette(gooKind);
        this.spawnBurst(
          this.playerPos.x + (Math.random() - 0.5) * 0.55,
          this.playerPos.y + 0.55 + Math.random() * 0.55,
          this.playerPos.z + (Math.random() - 0.5) * 0.55,
          1,
          pal.body,
          1.4
        );
      }
    } else {
      this.playerGooDripTimer = 0;
    }
  }

  /** Top of the prop or barricade under one of Patch's boots, if he stands on one */
  private crateUnder(x: number, z: number): number {
    const { y } = this.playerPos;
    return Math.max(this.terrain.propTop(x, z, 0.05, y + MAX_STEP_UP), this.pathfinder.barricadeUnder(x, z, 0.05, y + 0.35));
  }

  /** Top of a root or the like under one of his boots */
  private moundUnder(x: number, z: number): number {
    return this.terrain.mounds?.topAt(x, z, this.playerPos.y + MOUND_STEP) ?? -Infinity;
  }

  /** Top of a resting dead alien corpse under one of his boots */
  private corpseUnder(x: number, z: number): number {
    return this.pathfinder.corpseTopAt(x, z, this.playerPos.y + MOUND_STEP);
  }

  /** What stands on top of a barricade sinks into it for whoever comes to stand there, and rises again behind him */
  private foldBarricade(tw: TowerEntity, dt: number): void {
    const top = tw.rig.mover;
    if (!top || tw.tier === 1) return;
    const { x, y, z } = this.playerPos;
    const near = signedDistToFootprint(x, z, tw.pos.x, tw.pos.z, tw.yaw, getTowerFootprintSpec(tw.type)) < 1.1;
    const over = y - tw.pos.y - BARRICADE_CREST[tw.tier];
    const down = this.playerDownTimer <= 0 && near && over > -0.5 && over < 3;
    top.position.y = THREE.MathUtils.damp(top.position.y, down ? -1.3 : 0, down ? 16 : 5, dt);
    top.visible = top.position.y > -1.25;
  }

  /** One of Patch's boots just came down */
  private patchFootfall(pos: THREE.Vector3, left: boolean, weight: number): void {
    if (this.mode !== 'play' || this.director.active) return;
    const { heft } = this.shift.def;
    this.sound.playFootstep(left, weight, this.shift.who);
    if (heft > 1.5) this.recoilShake = Math.max(this.recoilShake, 0.09 * weight);
    if (weight * heft > 0.6) {
      this.spawnPuff(pos, this.yAxis, heft > 1.5 ? 2 : 1, '#8d8a84', 0.16 * heft, 0.6 * weight * heft, 0.5 * heft, 0.34, 0.13, 0.25);
    }
  }

  /** Walks in short strides so a dash can never skip through a wall, cliff or drawn railing */
  private movePlayerOnTerrain(targetX: number, targetZ: number): void {
    const totalX = targetX - this.playerPos.x;
    const totalZ = targetZ - this.playerPos.z;
    const strides = Math.max(1, Math.ceil(Math.hypot(totalX, totalZ) / 0.35));
    const y = this.playerPos.y;
    // Patch needs a hand's breadth more than his body, and so does everybody else
    const radius = XenocryptEngine.PLAYER_RADIUS + this.shift.def.radius - CHARACTER_MAP.patch.radius;
    const breaches = this.sectorDungeon?.breaches;
    const resolve = (x0: number, z0: number) => {
      const [x, z] = this.mission?.pushOut(x0, z0, radius, y) ?? [x0, z0];
      const to = this.pathfinder.resolvePlayerCollisions(x, z, radius, this.dungeon.propColliders, y, false, undefined, this.climb);
      const out = breaches?.push(to.x, to.z, radius, y);
      return out ? this.pathfinder.resolvePlayerCollisions(out[0], out[1], radius, this.dungeon.propColliders, y, false, undefined, this.climb) : to;
    };
    const inBreach = (x: number, z: number) => Boolean(breaches?.push(x, z, radius * 0.7, y));

    for (let i = 0; i < strides; i++) {
      const { x, z } = this.playerPos;
      const sx = totalX / strides;
      const sz = totalZ / strides;
      // Slide along one axis when the full stride is blocked
      for (const [tx, tz] of [[x + sx, z + sz], [x + sx, z], [x, z + sz], [x, z]]) {
        const to = resolve(tx, tz);
        if (this.pathfinder.blocksPlayer(to.x, to.z, y) || inBreach(to.x, to.z)) continue;
        this.playerPos.x = to.x;
        this.playerPos.z = to.z;
        break;
      }
    }
    // Swallowed after all (an old save, a gate that closed over him): straight out into the room
    if (breaches && inBreach(this.playerPos.x, this.playerPos.z)) {
      const [x, z] = breaches.eject(this.playerPos.x, this.playerPos.z, radius, y);
      this.playerPos.x = x;
      this.playerPos.z = z;
    }
  }

  /** Follows stairs, falls off ledges, lands on whatever deck or crate is below */
  private settlePlayerHeight(dt: number): void {
    this.settleOnGround(Math.max(dt, 1e-3));
    this.settledAt.copy(this.playerPos);
  }
  private readonly settledAt = new THREE.Vector3();

  private settleOnGround(dt: number): void {
    const pos = this.playerPos;
    const overPit = this.terrain.kindAt(pos.x, pos.z) === 'pit';
    if (overPit && this.mode !== 'play') {
      pos.copy(this.lastSafePos);
      this.playerVelY = 0;
    }
    const wasGrounded = this.playerGrounded;
    const supportY = this.pathfinder.getPlayerSupportHeight(pos.x, pos.z, XenocryptEngine.PLAYER_FOOT_RADIUS, pos.y, this.climb);
    const walking = wasGrounded && this.playerVelY <= 0 && pos.y - supportY <= MAX_STEP_UP;

    if (walking || (this.playerVelY <= 0 && pos.y <= supportY)) {
      // Ease over kerbs and amphitheatre tiers instead of popping
      const gap = supportY - pos.y;
      pos.y = Math.abs(gap) < 0.02 || !wasGrounded ? supportY : pos.y + gap * Math.min(1, dt * 20);
      this.landPlayer(wasGrounded);
    } else {
      if (wasGrounded && this.playerVelY <= 0) this.coyoteTimer = XenocryptEngine.COYOTE_TIME;
      else if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      this.playerVelY -= XenocryptEngine.PLAYER_GRAVITY * this.rules.gravity * dt;
      pos.y += this.playerVelY * dt;

      const headroom = this.terrain.overheadAt(pos.x, pos.z, pos.y) - Math.max(XenocryptEngine.PLAYER_HEADROOM, this.shift.def.middle * 2 + 0.2);
      if (pos.y > headroom && this.playerVelY > 0) {
        pos.y = Math.max(supportY, headroom);
        this.playerVelY = 0;
      }
      if (this.playerVelY <= 0 && pos.y <= supportY) {
        pos.y = supportY;
        this.landPlayer(wasGrounded);
      } else {
        this.playerGrounded = false;
      }
    }
    // Falling into a pond or pit kills the player (with a liquid splash where there is water/lava/goo) and triggers respawn
    if (overPit && this.mode === 'play' && this.playerDownTimer <= 0) {
      const pitY = this.terrain.heightAt(pos.x, pos.z);
      const fill = this.liquidSplash.fillAt(pos.x, pos.z);
      const deathY = fill ? pitY : Math.max(pitY, -6);
      if (supportY <= pitY + 0.05 && pos.y <= deathY) {
        pos.y = deathY;
        // The heavier, the more of it: Duchess empties half the basin
        if (fill) this.liquidSplash.splash(fill, pos.x, pitY, pos.z, 0.75 + this.shift.def.radius * 1.7, (pos.x - this.settledAt.x) / dt, (pos.z - this.settledAt.z) / dt);
        this.playerUnder = fill;
        this.playerVelY = 0;
        this.playerKnock.set(0, 0, 0);
        this.dashTimer = 0;
        this.playerGrounded = false;
        this.hurtPlayer(this.playerMaxHp * 10, 0, 0, true);
        return;
      }
    }
    if (this.playerGrounded && this.terrain.isWalkable(pos.x, pos.z)) this.lastSafePos.copy(pos);
  }

  private landPlayer(wasGrounded: boolean): void {
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.airJumpAvailable = true;
    this.coyoteTimer = 0;
    if (!wasGrounded) this.emitHud();
  }

  /** Deck height for things that stand or land here; `fallback` over pits and bulkheads */
  private groundY(x: number, z: number, fallback = 0): number {
    return this.terrain.isWalkable(x, z) ? this.terrain.heightAt(x, z) : fallback;
  }

  private raycastWorldSurface(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): SurfaceHit | null {
    const prevNear = this.raycaster.near;
    const prevFar = this.raycaster.far;
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.01;
    this.raycaster.far = maxDist;

    let best: SurfaceHit | null = null;

    const considerCeiling = (h: THREE.Intersection) => {
      if (!h.face || h.distance > maxDist) return;
      if (best && h.distance >= best.distance) return;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
      if (n.dot(dir) > 0) n.negate();
      best = {
        point: h.point.clone(),
        normal: n,
        distance: h.distance,
        kind: 'ceiling',
      };
    };

    // Shots leave the gun, not the camera, so only a ray from up there looks past the walls
    const solid =
      this.tacticalCam && origin.y > this.terrain.ceilingY
        ? this.deckRay(origin, dir, maxDist)
        : this.terrain.raycast(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, maxDist);
    if (solid) {
      best = {
        point: new THREE.Vector3(solid.x, solid.y, solid.z),
        normal: new THREE.Vector3(solid.nx, solid.ny, solid.nz),
        distance: solid.dist,
        kind: solid.kind === 'floor' ? 'floor' : solid.kind === 'roof' ? 'ceiling' : 'wall',
      };
    }
    const ground = best;
    const surfaces = this.sectorDungeon?.surfaces;
    // A box is only where to look: the shot stops at what stands in it, and goes on where there is nothing but air
    const reach = solid?.dist ?? maxDist;
    const from = this.tmpRay.copy(origin);
    for (let past = 0; past < reach; ) {
      const prop = this.terrain.raycastProps(from.x, from.y, from.z, dir.x, dir.y, dir.z, reach - past, true);
      if (!prop) break;
      const at = past + prop.dist;
      const touch = prop.still ? surfaces?.touch(from.copy(origin).addScaledVector(dir, at - 0.05), dir, prop.exit! - prop.dist + 0.1) : null;
      if (touch) touch.distance += at - 0.05;
      if (touch && touch.distance < reach) best = { point: touch.point, normal: touch.normal, distance: touch.distance, kind: 'wall', touch };
      else if (!prop.still || !surfaces) best = { point: new THREE.Vector3(prop.x, prop.y, prop.z), normal: new THREE.Vector3(prop.nx, prop.ny, prop.nz), distance: at, kind: 'wall' };
      if (best && best !== ground) break;
      past = at + 0.02;
      from.copy(origin).addScaledVector(dir, past);
    }
    // A sealed breach is as good as hull
    const seal = this.sectorDungeon?.breaches.raycastSeals(origin, dir, best ? (best as SurfaceHit).distance : maxDist);
    if (seal) {
      best = {
        point: origin.clone().addScaledVector(dir, seal.distance),
        normal: new THREE.Vector3(seal.site.nx, 0, seal.site.nz),
        distance: seal.distance,
        kind: 'wall',
      };
    }

    for (const bell of this.sectorDungeon?.bells ?? []) {
      const touch = bell.hit(origin, dir, best ? (best as SurfaceHit).distance : maxDist);
      if (touch) best = { point: touch.point, normal: touch.normal, distance: touch.distance, kind: 'wall', touch, bell };
    }

    const afloat = this.siege?.boats.hit(origin, dir, best ? (best as SurfaceHit).distance : maxDist);
    if (afloat) {
      const { touch, boat } = afloat;
      best = { point: touch.point, normal: touch.normal, distance: touch.distance, kind: 'wall', touch, boat };
    }

    if (this.dungeon.raftersGroup.visible && dir.y > 0.001) {
      const ceilHits = this.raycaster.intersectObjects(this.dungeon.ceilingSurfaces, false);
      if (ceilHits.length > 0) considerCeiling(ceilHits[0]);
    }

    this.raycaster.near = prevNear;
    this.raycaster.far = prevFar;

    return best;
  }

  /** The liquid whose surface `p` lies on, if there is one */
  private liquidAt(p: THREE.Vector3): LiquidFill | null {
    const fill = this.liquidSplash.fillAt(p.x, p.z);
    return fill && Math.abs(p.y - this.terrain.heightAt(p.x, p.z)) < 0.3 ? fill : null;
  }

  /** A shot into water, lava or goo: nothing there throws sparks or keeps a mark */
  private shootLiquid(fill: LiquidFill, kind: ImpactKind, point: THREE.Vector3, dir: THREE.Vector3 | null, force: number, scale: number): void {
    const { x, y, z } = point;
    const blast = kind === 'singularity' ? 1.6 * scale : kind === 'cryo' && scale > 2 ? 3.4 : 0;
    if (blast > 0) {
      this.liquidSplash.blast(fill, x, y, z, blast, 0);
      return;
    }
    // A flame thrower throws so many that one in four is enough
    if (kind === 'flame' && Math.random() > 0.25) return;
    const hot = kind === 'laser' || kind === 'plasma' || kind === 'flame' || kind === 'rail';
    const size = kind === 'rail' ? 2.4 : kind === 'plasma' ? 1.5 : kind === 'laser' ? 0.35 : kind === 'flame' ? 0.3 : kind === 'shotgun' ? 0.75 : kind === 'crush' ? 3 : force;
    this.liquidSplash.shot(fill, x, y, z, size, dir, hot, THREE.MathUtils.clamp(1.4 - this.camera.position.distanceTo(point) / 60, 0, 1));
  }

  /** Where a shot is seen to land: on the panelling, the pane or the wall behind the shop window, not on the plane that stopped it */
  private seen(hit: SurfaceHit, dir: THREE.Vector3): SurfaceTouch {
    if (hit.touch) return hit.touch;
    const steep = Math.max(0.2, Math.abs(dir.dot(hit.normal)));
    const back = Math.min(2.5, (hit.kind === 'floor' ? 0.12 : 0.75) / steep);
    const from = this.tmpRay.copy(hit.point).addScaledVector(dir, -back);
    // What lies under water is not what stopped it
    const beyond = hit.kind === 'wall' ? 6 : hit.kind === 'floor' && this.liquidAt(hit.point) ? 0 : 0.4;
    const touch = this.sectorDungeon?.surfaces?.touch(from, dir, back + beyond);
    if (touch) return touch;
    const deck = hit.kind === 'floor' ? this.sectorDungeon?.surfaces?.deck(this.terrain.zoneAt(hit.point.x, hit.point.z)) : null;
    return { point: hit.point, normal: hit.normal, distance: hit.distance, stuff: deck?.stuff ?? 'metal', color: deck?.color ?? new THREE.Color(0x7d858a) };
  }

  private computeAimPoint(muzzle?: THREE.Vector3): THREE.Vector3 {
    const ndc = !this.tacticalCam ? this.tmpCenterNdc : this.mouseNdc;
    this.raycaster.setFromCamera(ndc, this.camera);

    const ro = this.raycaster.ray.origin.clone();
    const rd = this.raycaster.ray.direction.clone();
    const mode = this.settings.gameplay.aimConvergence;

    // Distance along the camera ray to the muzzle plane (used in 3rd-person to prevent backwards/close snaps)
    const muzzleProj =
      !this.tacticalCam && muzzle
        ? Math.max(
            0,
            (muzzle.x - ro.x) * rd.x + (muzzle.y - ro.y) * rd.y + (muzzle.z - ro.z) * rd.z
          )
        : 0;

    let bestT = Infinity;
    if (mode !== 'world') {
      const padding = mode === 'clamped' ? 0 : 0.65;
      const minEnemyT = mode === 'clamped' && !this.tacticalCam ? muzzleProj + 3.0 : 0;
      for (const a of this.aliens) {
        if (a.dead || !this.exposed(a)) continue;
        const cy = this.alienAimY(a);
        const ocX = a.pos.x - ro.x;
        const ocY = cy - ro.y;
        const ocZ = a.pos.z - ro.z;
        const proj = ocX * rd.x + ocY * rd.y + ocZ * rd.z;
        if (proj < minEnemyT) continue;
        const distSq = ocX * ocX + ocY * ocY + ocZ * ocZ - proj * proj;
        const r = a.radius + padding;
        if (distSq < r * r && proj < bestT) bestT = proj;
      }
      // Also converge aim cleanly onto intact hanging acid pods
      const pods = this.sectorDungeon?.acidPods;
      if (pods) {
        for (const pod of pods) {
          const t = pod.hit(ro, rd, bestT);
          if (t >= minEnemyT && t < bestT) bestT = t;
        }
      }
    }

    const reach = this.tacticalCam ? this.getOverview().reach : ACROSS_THE_MAP;
    const surfHit = this.raycastWorldSurface(ro, rd, reach);
    if (bestT < reach && (!surfHit || bestT <= surfHit.distance)) {
      return ro.clone().addScaledVector(rd, bestT);
    }
    if (surfHit) {
      if (this.tacticalCam && surfHit.kind === 'floor') {
        const pt = surfHit.point.clone();
        pt.y += 1.25;
        return pt;
      }
      if (mode !== 'dynamic' && !this.tacticalCam && surfHit.distance < muzzleProj + 1.0) {
        return ro.clone().addScaledVector(rd, muzzleProj + 1.0);
      }
      return surfHit.point;
    }

    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, hit)) {
      if (this.tacticalCam) hit.y = 1.25;
      return hit;
    }
    return ro.clone().addScaledVector(rd, reach);
  }

  private fireContinuousLaser(dt: number, muzzle: THREE.Vector3, aimPoint: THREE.Vector3): void {
    this.waveBook.shots++;
    const spec = WEAPON_MAP.laser;
    const dir = aimPoint.clone().sub(muzzle).normalize();
    let maxLen = spec.range;
    const surfaceHit = this.raycastWorldSurface(muzzle, dir, spec.range);
    if (surfaceHit) {
      maxLen = surfaceHit.distance;
    }
    const end = muzzle.clone().addScaledVector(dir, maxLen);
    this.loose?.shot(muzzle, dir, maxLen, 24 * dt, true);
    this.pokeBalloons(muzzle, dir, maxLen, 9 * dt);
    this.hitAcidPodsRay(muzzle, dir, maxLen);
    if (surfaceHit?.boat !== undefined) this.siege?.boats.push(surfaceHit.boat, surfaceHit.point, dir, 5 * dt, this.sectorDungeon?.lake);
    if (surfaceHit?.bell && this.laserBell + 0.4 < this.elapsed) {
      this.laserBell = this.elapsed;
      surfaceHit.bell.strike(dir, 0.3);
    }

    if (surfaceHit) {
      const touch = this.seen(surfaceHit, dir);
      const distSinceLast = touch.point.distanceTo(this.lastLaserMarkPos);
      const timeSinceLast = this.elapsed - this.lastLaserMarkTime;
      if (distSinceLast >= 0.34 || timeSinceLast >= 0.14) {
        this.spawnSurfaceImpact('laser', touch.point, touch.normal, spec.color, {
          touch,
          force: 0.2,
          scale: 0.72 + Math.random() * 0.24,
          skipRing: timeSinceLast < 0.18,
          lightSparks: true,
        });
        this.lastLaserMarkPos.copy(touch.point);
        this.lastLaserMarkTime = this.elapsed;
      } else if (this.elapsed - this.lastLaserFlareTime >= 0.045 && !this.liquidAt(touch.point)) {
        this.spawnDirectionalBurst(touch.point, touch.normal, 2, '#ff8f3a', 6.5, 0.9, 12, 0.2);
        this.spawnDirectionalBurst(touch.point, touch.normal, 1, '#fff0c2', 5.0, 0.5, 8, 0.14);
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

    const dps = spec.damage * this.mods.weaponDamageMult;
    const beamRadius = 0.85 * w;
    let beamHit = Boolean(surfaceHit);
    for (const a of this.aliens) {
      if (a.dead) {
        if (this.hitTestCorpseSegment(a, muzzle, dir, maxLen, 0.35 * w, this.tmpV5)) {
          this.applyCorpseHitImpulse(a, 'laser', dir.x, dir.z, 1.0, { dt, continuous: true });
          if (Math.random() < 0.25) {
            this.spawnDirectHitFX('laser', this.tmpV5, dir, '#ff5c8a');
          }
        }
        continue;
      }
      const ay = this.alienAimY(a, 0.5);
      const ap = this.tmpV1.set(a.pos.x, ay, a.pos.z);
      const t = THREE.MathUtils.clamp(ap.clone().sub(muzzle).dot(dir), 0, maxLen);
      const closest = this.tmpV2.copy(muzzle).addScaledVector(dir, t);
      if (closest.distanceTo(ap) <= a.radius + beamRadius) {
        beamHit = true;
        this.damageAlien(a, dps * dt, true, false, 'player', undefined, {
          kind: 'laser',
          dirX: dir.x,
          dirZ: dir.z,
          dirY: dir.y,
          fromContinuous: true,
          dt,
        });
        if (Math.random() < 0.45) {
          this.spawnDirectHitFX('laser', closest, dir, '#ff5c8a');
        }
      }
    }
    this.sound.updatePlayerLaser(true, beamHit, w);
  }

  /** `pulled` is how far a drawn weapon was, 0 to 1 */
  private fireWeaponProjectile(muzzle: THREE.Vector3, aimPoint: THREE.Vector3, pulled = 1): void {
    const spec = WEAPON_MAP[this.activeWeapon];
    const baseDir = aimPoint.clone().sub(muzzle).normalize();
    const color = new THREE.Color(spec.color);

    this.playerRig.triggerRecoil();
    this.recoilShake = Math.max(this.recoilShake, spec.id === 'singularity' ? 1.1 : spec.id === 'shotgun' ? 0.65 : spec.id === 'rivet' ? 0.34 : 0.22);
    const strength = spec.drawn ? 0.25 + 0.75 * pulled * pulled : 1;
    const own = spec.id === this.shift.def.weapon ? this.shift.stats.weaponPower : 1;
    const speed = spec.projectileSpeed * (spec.drawn ? 0.55 + 0.45 * pulled : 1);
    this.waveBook.shots++;
    this.sound.playWeapon(spec.id);
    this.life?.startle(this.playerPos.x, this.playerPos.y, this.playerPos.z, 13);

    for (let p = 0; p < spec.pellets; p++) {
      const dir = baseDir.clone();
      if (spec.spread > 0) {
        dir.x += (Math.random() - 0.5) * spec.spread * 2;
        dir.y += (Math.random() - 0.5) * spec.spread * 1.1;
        dir.z += (Math.random() - 0.5) * spec.spread * 2;
        dir.normalize();
      }
      const mesh = createShot(shotOf(spec.id));
      mesh.position.copy(muzzle);
      mesh.quaternion.setFromUnitVectors(this.zAxis, dir);
      this.gameplayGroup.add(mesh);

      this.projectiles.push({
        mesh,
        pos: muzzle.clone(),
        vel: dir.multiplyScalar(speed),
        life: 0,
        maxLife: spec.range / speed,
        damage: spec.damage * this.mods.weaponDamageMult * own * strength,
        fromPlayer: true,
        weaponId: spec.id,
        pulled,
        pierceLeft: spec.drawn && pulled > 0.98 ? 99 : (spec.pierce ?? 1) + this.mods.pierceBonus,
        hitIds: new Set(),
        aoeRadius: spec.aoeRadius ? spec.aoeRadius * this.mods.aoeMult : undefined,
        slowAmount: spec.slowAmount,
        slowDuration: spec.slowDuration,
        knockback: spec.knockback,
        pullStrength: spec.pullStrength ? spec.pullStrength * this.mods.singularityPullMult : undefined,
        color,
      });
    }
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
            ? 'Aim at a wall'
            : this.dungeon.ceilingMountable && this.selectedBuild !== 'ceil_crusher'
              ? 'Aim at the ceiling, a gantry or a tunnel roof'
              : 'Aim at a lit gantry or a tunnel roof';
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
        const dropY = this.groundY(preview.worldPos[0], preview.worldPos[2]) + 0.12;
        dropAttr.setXYZ(1, preview.worldPos[0], dropY, preview.worldPos[2]);
        dropAttr.needsUpdate = true;
        (this.buildPreviewDropLine.material as THREE.LineBasicMaterial).color.setHex(ghostColor);
        this.buildPreviewDropLine.visible = true;

        const groundRadius = this.selectedBuild === 'ceil_crusher' ? 1.34 + 0.55 : range;
        this.buildPreviewRangeRing.position.set(preview.worldPos[0], dropY, preview.worldPos[2]);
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
        if (this.selectedBuild === 'wall_blades' || this.selectedBuild === 'wall_ram') {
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

      return;
    }

    // ALL floor defenses (barricades, towers, and spike traps) are FREE-placed & rotatable!
    const hit = this.getFloorHitPoint();
    if (!hit) {
      this.currentBuildPreview = null;
      this.buildValid = false;
      this.buildWarning = 'Aim at the floor';
      this.hideBuildPreviews();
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

    if (this.selectedBuild === 'mag_plate') {
      // Where its passengers will land
      this.buildPreviewLaneMesh.position.set(preview.worldPos[0], preview.worldPos[1] + 0.35, preview.worldPos[2]);
      this.buildPreviewLaneMesh.rotation.set(0, preview.yaw, 0);
      this.buildPreviewLaneMesh.scale.set(1, 1, 13);
      (this.buildPreviewLaneMesh.material as THREE.MeshBasicMaterial).color.setHex(ghostColor);
      this.buildPreviewLaneMesh.visible = true;
    }

    const ringRadius = this.selectedBuild === 'mine' ? spec.range : spec.isFloorTrap ? TILE_SIZE * 0.56 : spec.range * this.mods.towerRangeMult;
    this.buildPreviewRangeRing.position.set(preview.worldPos[0], preview.worldPos[1] + 0.08, preview.worldPos[2]);
    this.buildPreviewRangeRing.scale.set(ringRadius, ringRadius, 1);
    (this.buildPreviewRangeRing.material as THREE.MeshBasicMaterial).color.setHex(
      !preview.valid ? 0xff3b5c : preview.sealsPaths || preview.sealsLarge ? 0xffb84d : spec.isFloorTrap ? 0x4effb8 : 0x48e0ff
    );
    this.buildPreviewRangeRing.visible = true;
  }

  /** Whether a siege lets the wave end */
  private siegeSays: 'free' | 'busy' | 'won' = 'free';

  /** Those a wave waits for: what is rooted stays */
  private walkingAliens(): number {
    let n = 0;
    for (const a of this.aliens) if (!a.dead && !ALIEN_SPECIES[a.species].rooted) n++;
    return n;
  }

  /** Set by the mission in the frame in which its stage is won */
  private stageWon = false;

  /** Everybody of this wave is out and nobody follows. A wave that cannot be won never gets there: they come again */
  private get allOut(): boolean {
    return this.waveActive && !this.mission && this.spawnQueue.length === 0 && !this.siege?.doomed;
  }

  private updateWaveSpawner(dt: number): void {
    if (!this.waveActive || this.mode !== 'play') return;
    this.waveClock += dt;
    if (this.mission) {
      if (this.stageWon && !this.gameOver) this.finishWave();
      return;
    }
    if (this.siegeSays === 'won') return this.finishWave();
    const coming = this.spawnQueue.length;
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].spawnAt <= this.waveClock) {
      const next = this.spawnQueue.shift()!;
      this.spawnAlien(next.species, undefined, undefined, next.strain ?? null, next.gate);
    }
    const left = this.walkingAliens();
    if (coming > 0 && this.allOut && left > LAST_ONES) this.showBanner('That is all of them', '#ffb84d');
    if (this.siegeSays !== 'busy' && this.spawnQueue.length === 0 && left === 0 && !this.corePortals.busy) this.finishWave();
  }

  /** Nothing is left of the wave, or the stage has been won: pay, save, and on to the next, or to the report */
  private finishWave(): void {
    {
      this.waveActive = false;
      this.stageWon = false;
      const sector = this.activeSector;
      const sectorWaves = sector.waves;
      const bonus = Math.round((200 + this.activeSectorWave * 95 + sector.index * 80) * this.activeWaveBountyScale * this.payRate);
      this.scrap += bonus;
      this.sectorScrapEarned += bonus;
      this.coreHp = Math.min(this.coreMaxHp, this.coreHp + this.coreMaxHp * this.gains.core);
      const prevBest = this.bestWaves.get(sector.mapId) ?? 0;
      if (this.activeSectorWave > prevBest) this.bestWaves.set(sector.mapId, this.activeSectorWave);

      if (!this.mission) {
        this.sewing.reach('day_one', 1);
        if (!this.waveBook.built) this.sewing.reach('by_hand', 1);
        if (this.waveBook.shots === 0) this.sewing.reach('pockets', 1);
        if (this.endless) this.sewing.reach('overtime', this.activeSectorWave);
      }
      if (this.endless) this.endlessBest.set(sector.mapId, Math.max(this.endlessBest.get(sector.mapId) ?? 0, this.activeSectorWave));
      if (this.endless || this.activeSectorWave < sectorWaves.length) {
        this.resetAcidPods(false);
        this.showBanner(
          this.mission ? `Done. +${bonus} scrap` : `Wave ${this.activeSectorWave} held. +${bonus} scrap`,
          '#7dffb3'
        );
        this.sound.playPatchChirp('happy');
        this.sound.musicStinger('clear');
        this.playerRig.triggerHappyBounce?.();
        this.patchHappyTimer = 1.8;
        if (!this.mission) this.cleanupSwarm.deploy();
        const news = this.pickUp((f) => f.sector === sector.id && f.when === this.activeSectorWave);
        if (news.length > 0) {
          this.found.after.push(this.activeSectorWave);
          this.sound.playUpgrade();
          this.showBanner(`Wave ${this.activeSectorWave} held. +${bonus} scrap. New: ${news.join(', ')}`, '#56f2ff');
        }
        this.activeSectorWave++;
        this.wave = this.activeSectorWave;
        this.wavePrepDuration = this.rules.breaks ?? Math.round(XenocryptEngine.BETWEEN_WAVE_PREP_SECONDS * DIFFICULTY_MAP[this.difficulty].prep);
        this.wavePrepRemaining = this.wavePrepDuration;
        this.lastPrepBeepSec = XenocryptEngine.BETWEEN_WAVE_PREP_SECONDS;
        if (this.mission) {
          // Nobody is on their way: the player says when
          this.wavePrepRemaining = this.wavePrepDuration = 0;
          this.coreHp = this.coreMaxHp;
          this.mission.prepare(this.activeSectorWave, false);
          this.syncPathfinder();
          this.packCamp();
          this.radio.say(`${sector.id}_won_${this.activeSectorWave - 1}`, 'story');
        }
        this.quietTalk();
        if (this.siege) {
          const { acts } = this.activeSector.siege!;
          this.siege.prepare(this.activeSectorWave, false);
          // New ground: the player says when
          if (acts.some((a) => a.from === this.activeSectorWave)) {
            this.wavePrepRemaining = this.wavePrepDuration = 0;
            this.showBanner(`${acts[actOfWave(this.activeSector.siege!, this.activeSectorWave)].title}. +${bonus} scrap`, '#7dffb3');
          }
        }
      } else if (this.order) {
        this.finishOrder(this.order);
      } else {
        // SECTOR SECURED! Reset this map's saved state so returning later starts fresh,
        // award bonus, compute report card, unlock next sector(s), and open the Staging Menu (or Victory on Finale).
        this.mapCompleted = true;
        this.savedTowers.delete(sector.mapId);
        const joined = this.clearedSectors.has(sector.id) ? undefined : CHARACTERS.find((c) => c.joinsAfter === sector.id)?.id;
        this.clearedSectors.add(sector.id);
        const prize = Math.round(sector.clearBonusScrap * this.payRate);
        this.scrap += prize;
        this.sectorScrapEarned += prize;

        const corePct = Math.round((this.coreHp / Math.max(1, this.coreMaxHp)) * 100);
        const grade: 'S' | 'A' | 'B' | 'C' = corePct >= 90 ? 'S' : corePct >= 70 ? 'A' : corePct >= 45 ? 'B' : 'C';
        const gradeRank = { S: 4, A: 3, B: 2, C: 1 };
        const prevG = this.bestGrade.get(sector.mapId);
        if (!prevG || gradeRank[grade] > gradeRank[prevG]) {
          this.bestGrade.set(sector.mapId, grade);
        }

        if (this.mission) this.sewing.reach(sector.id === 'guest' ? 'biscuit' : sector.id === 'shore' ? 'harp' : 'lights_out', 1);
        else {
          if (this.coreHp >= this.coreMaxHp) this.sewing.reach('spotless', 1);
          if (this.difficulty === 'nightmare') this.sewing.reach('night_light', 1);
          this.sewing.shared();
          this.countHeld();
        }

        let nextSectorId: SectorId | null = null;
        for (const s of [...SECTORS, ...MISSIONS]) {
          if (s.requiresSectors.every((req) => this.clearedSectors.has(req))) {
            this.unlockedSectors.add(s.id);
            if (!this.clearedSectors.has(s.id) && nextSectorId === null) {
              nextSectorId = s.id;
            }
          }
        }
        const nextDef = nextSectorId ? SECTOR_MAP[nextSectorId] : null;
        // Whatever nobody has picked up on the way, such as the frost cannon when the coolant line was left alone
        this.pickUp((f) => f.sector === sector.id);

        this.lastClearReport = {
          sectorId: sector.id,
          sectorName: sector.name,
          mapId: sector.mapId,
          mapName: sector.mapName,
          nextSectorId,
          nextSectorName: nextDef?.name ?? null,
          wavesCleared: sectorWaves.length,
          totalWaves: sectorWaves.length,
          bonusScrap: prize,
          totalScrapEarned: this.sectorScrapEarned,
          kills: this.sectorKills,
          coreHpPct: corePct,
          durationSec: Math.max(1, Math.round(this.elapsed - this.sectorStartElapsed)),
          grade,
          unlockedWeapons: [...this.found.guns],
          unlockedTowers: [...this.found.traps],
          joined,
          sewn: [...this.sectorSewn],
          debriefSpeaker: SECTOR_DEBRIEF[sector.id][0],
          debriefText: SECTOR_DEBRIEF[sector.id][1],
        };

        if (!this.mission) this.cleanupSwarm.deploy();
        this.sound.musicStinger('victory');
        this.sound.playPatchChirp('happy');
        this.playerRig.triggerHappyBounce?.();
        this.patchHappyTimer = 3.2;

        if (sector.isFinale) {
          this.victory = true;
          this.exterior ??= new ExteriorSet(this.studioEnv?.texture ?? null);
          this.director.play(
            finaleScene(this.cineHost, () =>
              this.playCrumbFilm(() => {
                this.releaseInputForEndScreen();
                this.radio.clear();
                this.radio.say('victory', 'story');
                this.saveGame();
                this.emitHud();
              })
            )
          );
        } else {
          // A breath with the smoke still hanging before the report comes up
          this.sectorHeldTimer = 3.6;
          this.newcomer = joined && joined !== 'patch' ? joined : null;
          if (this.mission) this.playMissionEnd();
          else this.showBanner(`${sector.shortName} is ours`, '#ffb45a');
        }
      }
      this.saveGame();
      this.emitHud();
    }
  }

  /** The last wave under an odd order: paid, stamped, and everything that was built for it is given back */
  private finishOrder(id: OrderId): void {
    const def = ORDER_MAP[id];
    const sector = this.activeSector;
    const pay = this.orderPay(id, sector);
    this.scrap += pay;
    this.sectorScrapEarned += pay;
    stamp(id, sector.mapId);
    this.countHeld();
    const corePct = Math.round((this.coreHp / Math.max(1, this.coreMaxHp)) * 100);
    this.lastClearReport = {
      sectorId: sector.id,
      sectorName: sector.name,
      mapId: sector.mapId,
      mapName: sector.mapName,
      nextSectorId: null,
      nextSectorName: null,
      wavesCleared: sector.waves.length,
      totalWaves: sector.waves.length,
      bonusScrap: pay,
      totalScrapEarned: this.sectorScrapEarned,
      kills: this.sectorKills,
      coreHpPct: corePct,
      durationSec: Math.max(1, Math.round(this.elapsed - this.sectorStartElapsed)),
      grade: corePct >= 90 ? 'S' : corePct >= 70 ? 'A' : corePct >= 45 ? 'B' : 'C',
      unlockedWeapons: [],
      unlockedTowers: [],
      sewn: [...this.sectorSewn],
      order: id,
      debriefSpeaker: def.done[0],
      debriefText: def.done[1],
    };
    // It stays an order until the player goes somewhere else, so nothing here is mistaken for the plain shift
    this.payOrderBack();
    this.cleanupSwarm.deploy();
    this.sound.musicStinger('victory');
    this.sound.playPatchChirp('happy');
    this.playerRig.triggerHappyBounce?.();
    this.patchHappyTimer = 3.2;
    this.sectorHeldTimer = 3.6;
    this.showBanner(`${def.title}: carried out`, '#ffb45a');
  }

  /** The atrium pays for a whole ship, and that only once; so does a stamp */
  public orderPay(id: OrderId, map: SectorDef): number {
    return Math.round((Math.min(1700, map.clearBonusScrap) * PAY * ORDER_MAP[id].pay * (isStamped(id, map.mapId) ? 0.5 : 1)) / 10) * 10;
  }

  private updateTowers(dt: number): void {
    this.laserSights.begin();
    this.lightningPool.beginFrame();
    for (const tw of this.towers) {
      const wingLocked = false;
      const spec = TOWER_MAP[tw.type];
      const tierMult = tw.tier === 1 ? 1 : tw.tier === 2 ? 1.5 : 2.1;
      const range = spec.range * this.mods.towerRangeMult * (tw.tier === 3 ? 1.15 : 1);
      const overcharged =
        this.turretOverchargeTimer > 0 &&
        Math.hypot(tw.pos.x - this.turretOverchargeCenter.x, tw.pos.z - this.turretOverchargeCenter.z) <=
          this.turretOverchargeRadius;
      const fireRate =
        spec.fireRate *
        this.mods.towerFireRateMult *
        this.shift.rateOf(tw) *
        (tw.type === 'sentry' ? this.mods.sentryFireRateMult : 1) *
        (overcharged ? 1.35 : 1) *
        (tw.type === 'spikes' || tw.type === 'ceil_crusher' ? 1 / this.mods.spikeCooldownMult : 1);
      const damage = spec.damage * tierMult * this.mods.towerDamageMult;
      if (wingLocked) continue;

      const arcPeriod = 1 / Math.max(0.05, fireRate);
      let arcCharge = 0;
      let arcFlare = 0;
      if (tw.type === 'arc') {
        tw.activeAnimTimer = Math.max(0, tw.activeAnimTimer - dt);
        arcCharge = tw.cooldown <= 0 ? 1 : THREE.MathUtils.clamp(1 - tw.cooldown / arcPeriod, 0, 1);
        arcFlare = THREE.MathUtils.clamp(tw.activeAnimTimer / 0.36, 0, 1);
        const orbY = tw.tier === 3 ? 4.82 : tw.tier === 2 ? 4.3 : 3.82;
        const pulse = Math.sin(this.elapsed * (15 + arcCharge * 18) + tw.id * 2.1);
        tw.rig.head.position.y = orbY + Math.sin(this.elapsed * 3.4 + tw.id * 1.7) * 0.055 + arcFlare * 0.07;
        tw.rig.head.rotation.y += dt * (1.6 + arcCharge * 2.4 + arcFlare * 9.5);
        tw.rig.head.rotation.x += dt * (0.9 + arcCharge * 1.1 + arcFlare * 6.0);
        tw.rig.head.scale.setScalar(0.94 + arcCharge * 0.16 + arcFlare * 0.44 + pulse * (0.03 + arcCharge * 0.04 + arcFlare * 0.08));
        this.emitArcPylonIdleArcs(tw, orbY, arcCharge, arcFlare);
      }

      const ringSpeed = tw.type === 'arc' ? 1 + arcCharge * 0.85 + arcFlare * 5.2 : 1;
      tw.rig.haloRings.forEach((h, i) => {
        h.rotation.y += dt * (1.2 + i * 0.6) * ringSpeed;
        h.rotation.z += dt * (tw.type === 'arc' ? 0.8 * ringSpeed : 0);
      });
      if (tw.rig.barrelGroup) {
        if (tw.type === 'sentry' && this.mods.sentryBarrelCount <= 1) {
          tw.rig.spinSpeed = 0;
        } else {
          tw.rig.spinSpeed = Math.max(0, tw.rig.spinSpeed - dt * 10);
          tw.rig.barrelGroup.rotation.z += tw.rig.spinSpeed * dt;
        }
      }
      if (tw.muzzleFlashTimer > 0) {
        tw.muzzleFlashTimer -= dt;
        if (tw.rig.muzzleFlash) {
          const active = tw.muzzleFlashTimer > 0;
          tw.rig.muzzleFlash.visible = active;
          if (active) {
            const t = tw.muzzleFlashTimer / 0.045;
            tw.rig.muzzleFlash.scale.setScalar(0.55 + t * 0.65);
          }
        }
      } else if (tw.rig.muzzleFlash && tw.rig.muzzleFlash.visible) {
        tw.rig.muzzleFlash.visible = false;
      }
      if (tw.rig.recoilGroup) {
        const recK = 240;
        const recD = 24;
        tw.recoilVel += (-recK * tw.recoilOffset - recD * tw.recoilVel) * dt;
        tw.recoilOffset = THREE.MathUtils.clamp(tw.recoilOffset + tw.recoilVel * dt, 0, 0.24);
        tw.rig.recoilGroup.position.z = -tw.recoilOffset;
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
        const retractedY = -1.1;
        const slabBottomOffset = -0.48; // underside crush plate + stud teeth
        const slabHalf = 1.24 + tw.tier * 0.1;
        const crushDeckY = this.highestDeckUnder(tw.pos.x, tw.pos.z, slabHalf);
        const floorStopY = crushDeckY - tw.pos.y + 0.52;

        if (tw.crusherState === 'falling') {
          const prevBottomY = tw.pos.y + tw.rig.crusherSlab.position.y + slabBottomOffset;
          tw.crusherVelY -= 135 * dt;
          tw.rig.crusherSlab.position.y += tw.crusherVelY * dt;
          const hitDeck = tw.rig.crusherSlab.position.y <= floorStopY;
          if (hitDeck) {
            tw.rig.crusherSlab.position.y = floorStopY;
          }
          const currBottomY = tw.pos.y + tw.rig.crusherSlab.position.y + slabBottomOffset;

          // Squash only aliens actually contacted by the descending slab footprint!
          for (const a of this.aliens) {
            if (tw.crusherHitIds.has(a.id)) {
              if (a.dead || a.crushPhase === 'slamming') {
                a.crushPressBottomY = currBottomY;
                const desired = this.computeCrushAmountFromBottomY(a, currBottomY);
                if (a.dead) {
                  a.rig.crushSquash = Math.max(a.rig.crushSquash ?? 0, desired);
                } else {
                  a.crushAmount = Math.max(a.crushAmount, desired);
                }
              }
              continue;
            }
            if (a.dead) continue;
            const physR = getAlienPhysicalRadius(a.radius);
            if (signedDistToOBB(a.pos.x, a.pos.z, tw.pos.x, tw.pos.z, slabHalf, slabHalf, tw.yaw) > physR * 0.45) {
              continue;
            }
            const baseY = a.pos.y + a.hoverY + a.ai.airOffsetY;
            const alienTopY = baseY + ALIEN_SPECIES[a.species].height;
            if (currBottomY <= alienTopY && prevBottomY >= Math.max(a.pos.y, baseY - 0.5)) {
              tw.crusherHitIds.add(a.id);
              const desired = this.computeCrushAmountFromBottomY(a, currBottomY);
              this.damageAlien(a, damage, true, false, 'tower', tw, {
                kind: 'ceil_crusher',
                dirY: -1,
              });
              if (a.dead) {
                a.rig.crushSquash = desired;
              } else if (a.crushPhase === 'slamming') {
                a.crushPressBottomY = currBottomY;
                a.crushSourceId = tw.id;
                a.crushAmount = Math.max(a.crushAmount, desired);
              }
              this.pathfinder.recordHazardHitAt(a.pos.x, a.pos.z, 0.9);
              this.spawnBurst(a.pos.x, Math.max(a.pos.y + 0.4, currBottomY), a.pos.z, 8, '#ffd166', 7);
            }
          }

          if (hitDeck) {
            tw.crusherState = 'holding';
            tw.crusherHoldTimer = 0.36;
            tw.crusherVelY = 0;
            this.sound.playCrusher(tw.pos, tw.tier);
            this.spawnShockwave(tw.pos.x, crushDeckY + 0.25, tw.pos.z, slabHalf * 2.1, '#ffd166', 0.42);
            this.spawnSurfaceImpact('crush', new THREE.Vector3(tw.pos.x, crushDeckY, tw.pos.z), this.yAxis, '#ffd166', {
              scale: 2.3,
            });
            const pDist = Math.hypot(this.playerPos.x - tw.pos.x, this.playerPos.z - tw.pos.z);
            if (pDist < 28) {
              this.recoilShake = Math.max(this.recoilShake, 0.28 * (1 - pDist / 28));
            }
            this.releaseCrushersForSource(tw.id, true);
            tw.crusherHitIds.clear();
          }
        } else if (tw.crusherState === 'holding') {
          tw.crusherHoldTimer -= dt;
          tw.rig.crusherSlab.position.y = floorStopY;
          if (tw.crusherHoldTimer <= 0) {
            tw.crusherState = 'retracting';
          }
        } else if (tw.crusherState === 'retracting') {
          tw.rig.crusherSlab.position.y = Math.min(retractedY, tw.rig.crusherSlab.position.y + 14 * dt);
          if (tw.rig.crusherSlab.position.y >= retractedY - 0.005) {
            tw.rig.crusherSlab.position.y = retractedY;
            tw.crusherState = 'idle';
          }
        } else {
          tw.rig.crusherSlab.position.y = THREE.MathUtils.lerp(tw.rig.crusherSlab.position.y, retractedY, Math.min(1, dt * 7.5));
        }
        if (tw.rig.crusherPistons) {
          tw.rig.crusherPistons.scale.y = Math.max(0.8, -0.22 - tw.rig.crusherSlab.position.y);
        }
      }

      tw.cooldown -= dt;
      if (isLaunchTrap(tw.type)) {
        this.launchTraps.updateTower(tw, dt, damage, fireRate);
        continue;
      }
      if (tw.type === 'barricade') {
        this.foldBarricade(tw, dt);
        const thornsDmg = (tw.tier >= 2 ? 22 * tw.tier : 0) + this.mods.barricadeThorns;
        if (thornsDmg > 0 && tw.cooldown <= 0) {
          const hit = this.aliens.find((a) => !a.dead && !a.flying && this.exposed(a) && a.pos.distanceTo(tw.pos) < 3.2);
          if (hit) {
            tw.cooldown = 1.05;
            this.sound.playBarricadeZap(tw.pos);
            this.spawnLightningBolt(
              tw.pos.clone().add(new THREE.Vector3(0, 2.2, 0)),
              hit.pos.clone().add(new THREE.Vector3(0, 1.2, 0)),
              '#4ae8ff',
              { strands: 3, forks: 1, width: 0.16, spread: 0.36, jitter: 0.38, maxLife: 0.18 }
            );
            const awayX = hit.pos.x - tw.pos.x;
            const awayZ = hit.pos.z - tw.pos.z;
            const awayL = Math.hypot(awayX, awayZ) || 1;
            this.damageAlien(hit, thornsDmg, false, false, 'tower', tw, {
              kind: 'barricade',
              dirX: awayX / awayL,
              dirZ: awayZ / awayL,
            });
          }
        }
        continue;
      }

      // Continuous yaw-then-pitch momentum tracking for Sentry turrets (even on cooldown!)
      if (tw.type === 'sentry') {
        const sentryTarget = this.findBestTarget(tw, range);
        const wrapAngle = (a: number): number => {
          let r = (a + Math.PI) % (Math.PI * 2);
          if (r < 0) r += Math.PI * 2;
          return r - Math.PI;
        };

        let desiredYaw = Math.sin(this.elapsed * 0.55 + tw.idleScanPhase) * 0.65;
        let desiredPitch = 0;
        let horizDist = 10;
        let yawErr = wrapAngle(desiredYaw - tw.aimYaw);
        let pitchErr = desiredPitch - tw.aimPitch;

        if (sentryTarget) {
          const tAimY = this.alienAimY(sentryTarget, 0.55);
          const dx = sentryTarget.pos.x - tw.pos.x;
          const dz = sentryTarget.pos.z - tw.pos.z;
          desiredYaw = wrapAngle(Math.atan2(dx, dz) - tw.yaw);
          yawErr = wrapAngle(desiredYaw - tw.aimYaw);

          if (tw.rig.pitchPivot) {
            tw.rig.pitchPivot.getWorldPosition(this.tmpPivotPos);
            const pdx = sentryTarget.pos.x - this.tmpPivotPos.x;
            const pdy = tAimY - this.tmpPivotPos.y;
            const pdz = sentryTarget.pos.z - this.tmpPivotPos.z;
            horizDist = Math.hypot(pdx, pdz);
            desiredPitch = THREE.MathUtils.clamp(-Math.atan2(pdy, Math.max(0.001, horizDist)), -0.92, 0.72);
            pitchErr = desiredPitch - tw.aimPitch;
          }

          // Multi-barrel rotary cluster pre-spins while tracking a live target
          if (this.mods.sentryBarrelCount > 1) {
            const minSpin = this.mods.sentryBarrelCount >= 6 ? 8.5 : 5.5;
            tw.rig.spinSpeed = Math.max(tw.rig.spinSpeed, minSpin);
          }
        }

        // Yaw spring-damper with real angular momentum & subtle overshoot.
        // Tracking Servos speed up time for the whole motion (stiffness by the square), so the
        // swing keeps its shape and only takes less long. The idle sweep stays slow.
        const turn = sentryTarget ? this.mods.sentryTurnMult : 1;
        const yawK = (sentryTarget ? 34.0 : 8.0) * turn * turn;
        const yawD = (sentryTarget ? 8.4 : 5.2) * turn;
        const maxYawSpeed = (sentryTarget ? 5.6 : 1.1) * turn;
        tw.aimYawVel += (yawK * yawErr - yawD * tw.aimYawVel) * dt;
        tw.aimYawVel = THREE.MathUtils.clamp(tw.aimYawVel, -maxYawSpeed, maxYawSpeed);
        tw.aimYaw = wrapAngle(tw.aimYaw + tw.aimYawVel * dt);
        tw.rig.head.rotation.y = tw.aimYaw;

        // Sequential elevation: wait until largely rotated horizontally before locking pitch hard
        const yawRoughlyAligned = Math.abs(yawErr) <= 0.28;
        const pitchK = (sentryTarget ? (yawRoughlyAligned ? 52.0 : 4.5) : 9.0) * turn * turn;
        const pitchD = (sentryTarget ? (yawRoughlyAligned ? 10.6 : 7.5) : 5.5) * turn;
        const maxPitchSpeed = (sentryTarget ? (yawRoughlyAligned ? 4.8 : 0.85) : 0.9) * turn;
        tw.aimPitchVel += (pitchK * pitchErr - pitchD * tw.aimPitchVel) * dt;
        tw.aimPitchVel = THREE.MathUtils.clamp(tw.aimPitchVel, -maxPitchSpeed, maxPitchSpeed);
        tw.aimPitch = THREE.MathUtils.clamp(tw.aimPitch + tw.aimPitchVel * dt, -0.92, 0.72);
        if (tw.rig.pitchPivot) {
          tw.rig.pitchPivot.rotation.x = tw.aimPitch;
        }

        if (!this.updateSentryMagazine(tw, dt, sentryTarget, range)) continue;
        if (!sentryTarget || tw.cooldown > 0) continue;

        // Fire gate: ensure barrel is genuinely pointing at the enemy in both yaw & pitch
        const aimTol = horizDist < 4.0 ? 0.14 : 0.085;
        if (Math.abs(yawErr) > aimTol || Math.abs(pitchErr) > aimTol) continue;

        const aimY = this.alienAimY(sentryTarget, 0.55);
        const aimVec = this.tmpV1.set(sentryTarget.pos.x, aimY, sentryTarget.pos.z);
        tw.rig.root.updateMatrixWorld(true);
        const muzzlePos = this.tmpMuzzlePos;
        tw.rig.muzzlePoint.getWorldPosition(muzzlePos);

        tw.cooldown = 1 / fireRate;
        const barrels = this.mods.sentryBarrelCount;
        if (barrels > 1) {
          tw.rig.spinSpeed = barrels >= 6 ? 26 : 18;
        }
        // Punchy barrel recoil kick + subtle upward muzzle climb with momentum
        tw.recoilVel = Math.max(tw.recoilVel, barrels === 1 ? 4.6 : barrels === 3 ? 3.2 : 2.3);
        tw.aimPitchVel = THREE.MathUtils.clamp(tw.aimPitchVel - (barrels === 1 ? 0.56 : 0.34), -4.8, 4.8);
        tw.muzzleFlashTimer = 0.045;
        if (tw.rig.muzzleFlash) {
          tw.rig.muzzleFlash.visible = true;
          tw.rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
          tw.rig.muzzleFlash.scale.setScalar(1.0 + Math.random() * 0.3);
        }

        this.sound.fireSentry(tw.id, tw.pos, barrels, 1 / fireRate);
        tw.ammo = Math.max(0, tw.ammo - 1);
        this.ejectCasing(tw);
        const tracerHexNum = tw.tier === 3 ? 0x4effc6 : tw.tier === 2 ? 0xffd066 : 0xffb84d;
        const shotDir = aimVec.clone().sub(muzzlePos).normalize();
        const spread = barrels === 1 ? 0.01 : barrels === 3 ? 0.018 : 0.026;
        if (spread > 0) {
          shotDir.x += (Math.random() - 0.5) * spread * 2;
          shotDir.y += (Math.random() - 0.5) * spread * 1.1;
          shotDir.z += (Math.random() - 0.5) * spread * 2;
          shotDir.normalize();
        }

        // A little quicker than the Pulse Pistol
        const sentrySpeed = 430;
        const spawnPos = muzzlePos.clone();
        if (barrels > 1 && tw.rig.barrelGroup) {
          const ringRad = barrels >= 6 ? 0.165 : 0.125;
          const bAngle = tw.rig.barrelGroup.rotation.z;
          const right = this.tmpRight.crossVectors(shotDir, this.yAxis);
          if (right.lengthSq() > 0.0001) {
            right.normalize();
            const up = this.tmpV2.crossVectors(right, shotDir).normalize();
            spawnPos.addScaledVector(right, Math.cos(bAngle) * ringRad);
            spawnPos.addScaledVector(up, Math.sin(bAngle) * ringRad);
          }
        }

        const boltMesh = createShot(shotOfSentry(tw.tier));
        boltMesh.position.copy(spawnPos);
        boltMesh.quaternion.setFromUnitVectors(this.zAxis, shotDir);
        this.gameplayGroup.add(boltMesh);

        this.projectiles.push({
          mesh: boltMesh,
          pos: spawnPos,
          vel: shotDir.multiplyScalar(sentrySpeed),
          life: 0,
          maxLife: (range * 1.45) / sentrySpeed,
          damage,
          fromPlayer: false,
          isSentryBolt: true,
          pierceLeft: 1,
          hitIds: new Set(),
          color: new THREE.Color(tracerHexNum),
          sourceTower: tw,
        });
        continue;
      }

      if (tw.cooldown > 0) continue;

      if (tw.type === 'spikes') {
        const fp = getTowerFootprintSpec('spikes');
        const targets = this.aliens.filter(
          (a) =>
            !a.dead &&
            !a.flying &&
            this.exposed(a) &&
            !(a.ai.intent === 'leap' && a.ai.airOffsetY > 0.45) &&
            Math.abs(a.pos.y - tw.pos.y) < 1.2 &&
            signedDistToOBB(a.pos.x, a.pos.z, tw.pos.x, tw.pos.z, fp.halfW + 0.16, fp.halfD + 0.16, tw.yaw) <= a.radius * 0.45
        );
        if (targets.length > 0) {
          tw.cooldown = 1 / fireRate;
          tw.activeAnimTimer = 0.42;
          this.sound.playSpikes(tw.pos, tw.tier);
          for (const target of targets) {
            this.damageAlien(target, damage, false, false, 'tower', tw, {
              kind: 'spikes',
              dirX: -Math.sin(target.yaw),
              dirZ: -Math.cos(target.yaw),
              dirY: 1,
            });
            this.pathfinder.recordHazardHitAt(target.pos.x, target.pos.z, 0.72);
            if (tw.tier === 3) {
              target.slowAmount = Math.max(target.slowAmount, 0.35);
              target.slowTimer = Math.max(target.slowTimer, 2.0);
            }
            this.spawnBurst(target.pos.x, target.pos.y + 0.8, target.pos.z, 5, '#b6ff4a', 5);
          }
        }
        continue;
      }

      if (tw.type === 'ceil_crusher') {
        if (tw.crusherState === 'idle') {
          const slabHalf = 1.24 + tw.tier * 0.1;
          const triggered = this.aliens.some(
            (a) =>
              !a.dead &&
              this.exposed(a) &&
              signedDistToOBB(
                a.pos.x,
                a.pos.z,
                tw.pos.x,
                tw.pos.z,
                slabHalf + 0.35,
                slabHalf + 0.35,
                tw.yaw
              ) <= getAlienPhysicalRadius(a.radius) * 0.6
          );
          if (triggered) {
            tw.cooldown = 1 / fireRate;
            tw.crusherState = 'falling';
            tw.crusherVelY = -10;
            tw.crusherHoldTimer = 0;
            tw.crusherHitIds.clear();
            this.sound.playCrusherDrop(tw.pos);
          }
        }
        continue;
      }

      if (tw.type === 'wall_blades' && tw.mountKind === 'wall') {
        const horizDir = this.tmpHorizDir.set(tw.mountNormal[0], 0, tw.mountNormal[2]).normalize();
        const trigger = this.aliens.find((a) => {
          if (a.dead || !this.exposed(a)) return false;
          const rel = this.tmpV1.set(a.pos.x - tw.pos.x, 0, a.pos.z - tw.pos.z);
          const along = rel.dot(horizDir);
          if (along < 0 || along > range) return false;
          const perp = rel.addScaledVector(horizDir, -along).length();
          return perp < 3.0 && this.wallTrapReaches(tw, a);
        });
        if (trigger) {
          tw.cooldown = 1 / fireRate;
          this.sound.playSawLaunch(tw.pos, tw.tier);
          const targetY = this.alienAimY(trigger);
          const alongDist = Math.max(2.0, Math.hypot(trigger.pos.x - tw.pos.x, trigger.pos.z - tw.pos.z));
          const slopeY = THREE.MathUtils.clamp((targetY - tw.pos.y) / alongDist, -0.58, 0.35);
          const dir = horizDir.clone().setY(slopeY).normalize();

          const disc = new THREE.Mesh(this.geoSaw, this.getProjectileMat(tw.tier === 3 ? 0x80f2ff : 0xddeeff));
          disc.position.copy(tw.pos);
          this.gameplayGroup.add(disc);
          this.projectiles.push({
            mesh: disc,
            pos: tw.pos.clone(),
            vel: dir.multiplyScalar(56),
            life: 0,
            maxLife: range / 56,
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
        const horizDir = this.tmpHorizDir.set(tw.mountNormal[0], 0, tw.mountNormal[2]).normalize();
        const victims = this.aliens.filter((a) => {
          if (a.dead || !this.exposed(a)) return false;
          const rel = this.tmpV1.set(a.pos.x - tw.pos.x, 0, a.pos.z - tw.pos.z);
          const along = rel.dot(horizDir);
          if (along < 0 || along > range) return false;
          const perp = rel.addScaledVector(horizDir, -along).length();
          return perp < 1.8 + along * 0.34 && this.wallTrapReaches(tw, a);
        });
        if (victims.length > 0) {
          tw.cooldown = 1 / fireRate;
          this.sound.playFlamethrower(tw.pos, tw.tier);
          const primary = victims[0];
          const targetY = this.alienAimY(primary);
          const alongDist = Math.max(2.0, Math.hypot(primary.pos.x - tw.pos.x, primary.pos.z - tw.pos.z));
          const slopeY = THREE.MathUtils.clamp((targetY - tw.pos.y) / alongDist, -0.58, 0.35);
          // Burns on until it is asked again, so it never stutters while there is somebody in front of it
          this.fire.spray(tw.id, { root: tw.rig.root, mouths: flameMouths(tw.tier), tier: tw.tier, range, slope: slopeY, lasts: 1 / fireRate + 0.06 });

          // What does the burning: four unseen pieces of the jet
          for (let f = 0; f < 4; f++) {
            const start = tw.pos.clone().addScaledVector(horizDir, 0.8);
            const fDir = horizDir.clone();
            fDir.x += (Math.random() - 0.5) * 0.36;
            fDir.y = slopeY + (Math.random() - 0.5) * 0.14;
            fDir.z += (Math.random() - 0.5) * 0.36;
            fDir.normalize();
            this.projectiles.push({
              mesh: this.unseen,
              pos: start,
              vel: fDir.multiplyScalar(38 + Math.random() * 10),
              life: 0,
              maxLife: range / 42,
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
        const targets = this.aliens.filter((a) => !a.dead && this.exposed(a) && Math.abs(a.pos.y - tw.pos.y) < 3 && a.pos.distanceTo(tw.pos) <= range);
        if (targets.length > 0) {
          tw.cooldown = 1 / fireRate;
          this.sound.playCryoVent(tw.pos, tw.tier);
          this.spawnShockwave(tw.pos.x, tw.pos.y + 0.35, tw.pos.z, range, '#72f6ff', 0.58);
          for (const t of targets) {
            t.slowAmount = Math.max(t.slowAmount, 0.46 + this.mods.cryoSlowBonus + (tw.tier - 1) * 0.08);
            t.slowTimer = Math.max(t.slowTimer, 3.2 + this.mods.cryoDurationBonus);
            const rdx = t.pos.x - tw.pos.x;
            const rdz = t.pos.z - tw.pos.z;
            const rlen = Math.hypot(rdx, rdz) || 1;
            this.damageAlien(t, damage, false, false, 'tower', tw, {
              kind: 'cryo',
              dirX: rdx / rlen,
              dirZ: rdz / rlen,
              strength: 0.7,
            });
          }
          this.spawnBurst(tw.pos.x, tw.pos.y + 1.8, tw.pos.z, 10, '#9bf5ff', 6);
        }
        continue;
      }

      // Continuous yaw-then-pitch momentum tracking for rail & ceil_laser gimbals
      if (tw.type === 'rail' || tw.type === 'ceil_laser') {
        const isRail = tw.type === 'rail';
        const gimbalTarget = this.findBestTarget(tw, range);
        const wrapAngle = (a: number): number => {
          let r = (a + Math.PI) % (Math.PI * 2);
          if (r < 0) r += Math.PI * 2;
          return r - Math.PI;
        };

        const pitchMin = isRail ? -0.85 : -0.35;
        const pitchMax = isRail ? 0.58 : 1.48;
        let desiredYaw = Math.sin(this.elapsed * (isRail ? 0.36 : 0.5) + tw.idleScanPhase) * (isRail ? 0.52 : 0.9);
        let desiredPitch = isRail ? 0.0 : 0.68;
        let horizDist = 10;
        let yawErr = wrapAngle(desiredYaw - tw.aimYaw);
        let pitchErr = desiredPitch - tw.aimPitch;

        if (gimbalTarget) {
          const tAimY = this.alienAimY(gimbalTarget, 0.55);
          const dx = gimbalTarget.pos.x - tw.pos.x;
          const dz = gimbalTarget.pos.z - tw.pos.z;
          desiredYaw = wrapAngle(Math.atan2(dx, dz) - tw.yaw);
          yawErr = wrapAngle(desiredYaw - tw.aimYaw);

          if (tw.rig.pitchPivot) {
            tw.rig.pitchPivot.getWorldPosition(this.tmpPivotPos);
            const pdx = gimbalTarget.pos.x - this.tmpPivotPos.x;
            const pdy = tAimY - this.tmpPivotPos.y;
            const pdz = gimbalTarget.pos.z - this.tmpPivotPos.z;
            horizDist = Math.hypot(pdx, pdz);
            desiredPitch = THREE.MathUtils.clamp(
              -Math.atan2(pdy, Math.max(0.001, horizDist)),
              pitchMin,
              pitchMax
            );
            pitchErr = desiredPitch - tw.aimPitch;
          }
        }

        const yawK = gimbalTarget ? (isRail ? 22.0 : 30.0) : 7.0;
        const yawD = gimbalTarget ? (isRail ? 7.4 : 8.2) : 5.0;
        const maxYawSpeed = gimbalTarget ? (isRail ? 3.4 : 4.8) : 0.9;
        tw.aimYawVel += (yawK * yawErr - yawD * tw.aimYawVel) * dt;
        tw.aimYawVel = THREE.MathUtils.clamp(tw.aimYawVel, -maxYawSpeed, maxYawSpeed);
        tw.aimYaw = wrapAngle(tw.aimYaw + tw.aimYawVel * dt);
        tw.rig.head.rotation.y = tw.aimYaw;

        const yawRoughlyAligned = Math.abs(yawErr) <= 0.3;
        const pitchK = gimbalTarget ? (yawRoughlyAligned ? (isRail ? 34.0 : 42.0) : 4.0) : 8.0;
        const pitchD = gimbalTarget ? (yawRoughlyAligned ? (isRail ? 9.0 : 9.8) : 7.2) : 5.4;
        const maxPitchSpeed = gimbalTarget ? (yawRoughlyAligned ? (isRail ? 3.2 : 4.2) : 0.75) : 0.85;
        tw.aimPitchVel += (pitchK * pitchErr - pitchD * tw.aimPitchVel) * dt;
        tw.aimPitchVel = THREE.MathUtils.clamp(tw.aimPitchVel, -maxPitchSpeed, maxPitchSpeed);
        tw.aimPitch = THREE.MathUtils.clamp(tw.aimPitch + tw.aimPitchVel * dt, pitchMin, pitchMax);
        if (tw.rig.pitchPivot) {
          tw.rig.pitchPivot.rotation.x = tw.aimPitch;
        }

        if (!gimbalTarget || tw.cooldown > 0) continue;

        const aimTol = horizDist < 4.5 ? 0.14 : 0.085;
        if (Math.abs(yawErr) > aimTol || Math.abs(pitchErr) > aimTol) continue;

        const aimY = this.alienAimY(gimbalTarget, 0.55);
        const aimVec = this.tmpV1.set(gimbalTarget.pos.x, aimY, gimbalTarget.pos.z);
        tw.rig.root.updateMatrixWorld(true);
        const muzzlePos = this.tmpMuzzlePos;
        tw.rig.muzzlePoint.getWorldPosition(muzzlePos);

        tw.cooldown = 1 / fireRate;
        tw.recoilVel = Math.max(tw.recoilVel, isRail ? 5.8 : 2.2);
        tw.aimPitchVel = THREE.MathUtils.clamp(tw.aimPitchVel - (isRail ? 0.68 : 0.22), -4.8, 4.8);
        tw.muzzleFlashTimer = isRail ? 0.055 : 0.048;
        if (tw.rig.muzzleFlash) {
          tw.rig.muzzleFlash.visible = true;
          tw.rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
          tw.rig.muzzleFlash.scale.setScalar((isRail ? 1.15 : 0.92) + Math.random() * 0.25);
        }

        if (isRail) {
          this.sound.playRail(tw.pos, tw.tier);
          const railHex = tw.tier === 3 ? '#d06bff' : '#ff4d7e';
          const railDir = aimVec.clone().sub(muzzlePos).normalize();
          this.spawnBeamLine(muzzlePos, aimVec, railHex, 0.22 + tw.tier * 0.06, 0.24);
          this.spawnShockwave(aimVec.x, aimVec.y, aimVec.z, 2.8 + tw.tier * 0.5, railHex, 0.34);
          this.spawnDirectHitFX('rail', aimVec, railDir, railHex);
          const bgMark = this.raycastWorldSurface(muzzlePos, railDir, range + 16);
          if (bgMark) {
            const touch = this.seen(bgMark, railDir);
            this.spawnSurfaceImpact('rail', touch.point, touch.normal, railHex, { scale: 1.25 + tw.tier * 0.2, touch, force: 1.4 });
          }
          this.damageAlien(gimbalTarget, damage, true, false, 'tower', tw, {
            kind: 'rail',
            dirX: railDir.x,
            dirZ: railDir.z,
            strength: 1.0,
          });
          for (const other of this.aliens) {
            if (other.dead || other.id === gimbalTarget.id) continue;
            if (other.pos.distanceTo(gimbalTarget.pos) < 3.4) {
              const sdx = other.pos.x - gimbalTarget.pos.x;
              const sdz = other.pos.z - gimbalTarget.pos.z;
              const sl = Math.hypot(sdx, sdz) || 1;
              this.damageAlien(other, damage * 0.45, true, false, 'tower', tw, {
                kind: 'rail',
                dirX: sdx / sl,
                dirZ: sdz / sl,
                strength: 0.55,
              });
            }
          }
        } else {
          this.sound.playCeilLaser(tw.pos, tw.tier);
          const beamHex = tw.tier === 3 ? '#d462ff' : '#ff3674';
          this.spawnBeamLine(muzzlePos, aimVec, beamHex, 0.16 + tw.tier * 0.04, 0.22);
          const beamDir = aimVec.clone().sub(muzzlePos).normalize();
          this.spawnDirectHitFX('laser', aimVec, beamDir, beamHex);
          const floorMark = this.raycastWorldSurface(muzzlePos, beamDir, range + 14);
          if (floorMark) {
            const touch = this.seen(floorMark, beamDir);
            this.spawnSurfaceImpact('laser', touch.point, touch.normal, beamHex, {
              touch,
              force: 0.4,
              scale: 0.9 + tw.tier * 0.14,
              lightSparks: true,
            });
          }
          this.damageAlien(gimbalTarget, damage, true, false, 'tower', tw, {
            kind: 'ceil_laser',
            dirX: beamDir.x,
            dirZ: beamDir.z,
            dirY: -1,
          });
        }
        continue;
      }

      const target = this.findBestTarget(tw, range);
      if (!target) continue;

      tw.rig.root.updateMatrixWorld(true);
      const muzzlePos = this.tmpMuzzlePos;
      tw.rig.muzzlePoint.getWorldPosition(muzzlePos);

      tw.cooldown = 1 / fireRate;

      if (tw.type === 'arc') {
        tw.activeAnimTimer = 0.36;
        this.sound.playArc(tw.pos, tw.tier);
        const arcHex = tw.tier === 3 ? '#a6f8ff' : '#58e2ff';
        const maxChains = 2 + tw.tier + this.mods.arcChainBonus;
        const hitList: AlienEntity[] = [target];
        let prevPos = muzzlePos.clone();
        const visited = new Set<number>([target.id]);

        // Intense electric corona discharge at the pylon emitter orb
        this.spawnDirectHitFX('arc', muzzlePos, this.yAxis, '#a8f8ff');
        this.spawnBurst(muzzlePos.x, muzzlePos.y, muzzlePos.z, 10 + tw.tier * 3, '#a4f8ff', 8.4);
        this.spawnShockwave(muzzlePos.x, muzzlePos.y, muzzlePos.z, 1.55 + tw.tier * 0.35, arcHex, 0.22);
        this.spawnPuff(muzzlePos, this.yAxis, 2, '#7ceeff', 0.38, 1.35, 0.8, 0.22, 0.56, 0.18, true);

        for (let c = 0; c < maxChains; c++) {
          const cur = hitList[c];
          const curPos = new THREE.Vector3(cur.pos.x, cur.pos.y + (cur.flying ? 2.4 : 1.3) + cur.hoverY, cur.pos.z);
          const isPrimary = c === 0;
          this.spawnLightningBolt(prevPos, curPos, arcHex, {
            strands: isPrimary ? 3 + tw.tier : 3 + (tw.tier === 3 ? 1 : 0),
            forks: isPrimary ? 2 + tw.tier : 2,
            width: isPrimary ? 0.24 + tw.tier * 0.032 : 0.19,
            spread: isPrimary ? 0.65 + tw.tier * 0.12 : 0.52,
            jitter: isPrimary ? 0.62 : 0.54,
            maxLife: isPrimary ? 0.28 : 0.24,
            intensity: isPrimary ? 1.28 : 1.1,
          });
          // Short crackling corona arcs wrapping around each struck alien
          const wrapR = Math.max(0.55, cur.radius * 1.15);
          for (let w = 0; w < 2; w++) {
            const wa = Math.random() * Math.PI * 2;
            const wb = wa + 1.6 + Math.random() * 1.8;
            const pA = this.tmpV1.set(curPos.x + Math.cos(wa) * wrapR, curPos.y + (Math.random() - 0.5) * 0.7, curPos.z + Math.sin(wa) * wrapR);
            const pB = this.tmpV2.set(curPos.x + Math.cos(wb) * wrapR, curPos.y + (Math.random() - 0.5) * 0.7, curPos.z + Math.sin(wb) * wrapR);
            this.spawnLightningBolt(pA, pB, '#b8fcff', {
              strands: 2,
              forks: 1,
              width: 0.14,
              spread: 0.28,
              jitter: 0.32,
              maxLife: 0.2,
              intensity: 1.15,
            });
          }
          this.spawnDirectHitFX('arc', curPos, this.downVec, '#74eeff');
          this.spawnBurst(curPos.x, curPos.y, curPos.z, isPrimary ? 12 : 8, '#a6f8ff', 7.4);
          this.spawnPuff(curPos, this.yAxis, 1, '#7ceeff', 0.34, 1.15, 0.7, 0.2, 0.48, 0.2, true);
          if (!cur.flying && c === 0) {
            this.spawnSurfaceImpact('arc', cur.pos.clone(), this.yAxis, '#5ae2ff', {
              scale: 1.15,
              lightSparks: true,
            });
          }
          this.applyHardCC(cur, 'stun', 0.65 + (tw.tier - 1) * 0.25 + this.mods.arcStunBonus);
          const arcDx = curPos.x - prevPos.x;
          const arcDz = curPos.z - prevPos.z;
          const arcL = Math.hypot(arcDx, arcDz) || 1;
          this.damageAlien(cur, damage * Math.pow(0.84, c), false, false, 'tower', tw, {
            kind: 'arc',
            dirX: arcDx / arcL,
            dirZ: arcDz / arcL,
            strength: Math.pow(0.85, c),
          });
          prevPos = curPos;

          let nextTarget: AlienEntity | null = null;
          let bestD = 8.4;
          for (const other of this.aliens) {
            if (other.dead || visited.has(other.id) || !this.exposed(other)) continue;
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
      }
    }
  }

  /** Counts rounds, reloads and draws the laser sight; false while the gun cannot fire */
  private updateSentryMagazine(tw: TowerEntity, dt: number, target: AlienEntity | null, range: number): boolean {
    if (tw.reloadTimer > 0) {
      tw.reloadTimer = Math.max(0, tw.reloadTimer - dt);
      if (tw.reloadTimer <= 0) this.finishSentryReload(tw);
    } else if (tw.ammo <= 0) {
      tw.reloadTimer = XenocryptEngine.SENTRY_RELOAD_SECONDS;
      this.sound.playSentryDry(tw.pos);
      if (this.mode === 'play') this.radio.say('sentry_dry', 'aside');
    } else if (!target && !this.waveActive && tw.ammo < tw.ammoMax) {
      // Between waves the ship's feed tops every gun up
      tw.ammo = Math.min(tw.ammoMax, tw.ammo + tw.ammoMax * dt * 0.2);
    }
    tw.ammoCounter?.update(tw.ammo, tw.ammoMax, tw.reloadTimer > 0, this.elapsed + tw.id);

    if (tw.reloadTimer <= 0 && tw.rig.pitchPivot && this.camera.position.distanceToSquared(tw.pos) < 95 * 95) {
      const from = this.tmpLaserA;
      tw.rig.pitchPivot.updateWorldMatrix(true, false);
      from.set(0.24, 0.02, 0.7).applyMatrix4(tw.rig.pitchPivot.matrixWorld);
      const e = tw.rig.pitchPivot.matrixWorld.elements;
      const dir = this.tmpLaserDir.set(e[8], e[9], e[10]).normalize();
      let len = range * 1.1;
      if (target) len = Math.min(len, Math.max(1, from.distanceTo(target.pos) - target.radius * 0.6));
      const wall = this.terrain.raycast(from.x, from.y, from.z, dir.x, dir.y, dir.z, len);
      const hit = this.terrain.raycastProps(from.x, from.y, from.z, dir.x, dir.y, dir.z, wall?.dist ?? len, false) ?? wall;
      if (hit) len = Math.max(0.5, hit.dist - 0.05);
      this.laserSights.add(from, this.tmpLaserB.copy(from).addScaledVector(dir, len), target ? 0.95 : 0.42);
    }
    return tw.reloadTimer <= 0;
  }

  private finishSentryReload(tw: TowerEntity): void {
    tw.reloadTimer = 0;
    tw.ammo = tw.ammoMax;
    this.sound.playSentryReload(tw.pos);
  }

  private needsRounds(tw: TowerEntity): boolean {
    return tw.reloadTimer > 0 || tw.ammo < tw.ammoMax;
  }

  /** Hand-loading a magazine next to the gun is much faster than the automatic feed */
  private rearmSentry(tw: TowerEntity): void {
    this.guide.did('fill');
    this.finishSentryReload(tw);
    this.spawnShockwave(tw.pos.x, tw.pos.y + 0.2, tw.pos.z, 2.2, '#ffd166', 0.3);
    this.floatingTexts.push({ worldPos: tw.pos.clone().setY(tw.pos.y + 2.8), text: 'RELOADED', color: '#8dffb0', life: 0, maxLife: 0.9, crit: true });
  }

  private ejectCasing(tw: TowerEntity): void {
    const pivot = tw.rig.pitchPivot;
    if (!pivot || this.camera.position.distanceToSquared(tw.pos) > 42 * 42) return;
    const e = pivot.matrixWorld.elements;
    this.tmpLaserA.set(0.26, 0.02, -0.12).applyMatrix4(pivot.matrixWorld);
    this.casings.eject(this.tmpLaserA, e[0] * 2.6, 2.2, e[2] * 2.6);
  }

  /** World height of the part of an alien that shots and beams aim for */
  private alienAimY(a: AlienEntity, bodyFrac = 0.52): number {
    if (a.aimAt !== undefined) return a.pos.y + a.aimAt;
    return a.pos.y + a.hoverY + (a.flying ? 2.4 : ALIEN_SPECIES[a.species].height * bodyFrac);
  }

  /** Highest deck under a square footprint, so slabs land on top of a stair instead of inside it */
  private highestDeckUnder(x: number, z: number, half: number): number {
    let y = this.groundY(x, z, -Infinity);
    for (const [ox, oz] of [[-half, -half], [half, -half], [-half, half], [half, half]]) {
      y = Math.max(y, this.groundY(x + ox, z + oz, -Infinity));
    }
    return Number.isFinite(y) ? y : 0;
  }

  /** Wall traps only cover the deck in front of them, never one above or below behind a ledge */
  private wallTrapReaches(tw: TowerEntity, a: AlienEntity): boolean {
    const sx = tw.pos.x + tw.mountNormal[0] * 0.8;
    const sz = tw.pos.z + tw.mountNormal[2] * 0.8;
    if (Math.abs(a.pos.y - this.groundY(sx, sz, a.pos.y)) > 3.6) return false;
    return this.terrain.hasLineOfSight(sx, tw.pos.y, sz, a.pos.x, this.alienAimY(a), a.pos.z);
  }

  /** The visible alien in range with the shortest way left to the core */
  private findBestTarget(tw: TowerEntity, range: number): AlienEntity | null {
    const candidates: Array<{ alien: AlienEntity; left: number }> = [];
    for (const a of this.aliens) {
      if (a.dead || a.opacity < 0.4 || !this.exposed(a)) continue;
      // A ceiling mount covers the ring drawn on the deck below it, however high the hall is
      const dist = tw.mountKind === 'ceiling' ? Math.hypot(a.pos.x - tw.pos.x, a.pos.z - tw.pos.z) : a.pos.distanceTo(tw.pos);
      if (dist > range) continue;
      const left = a.flying
        ? this.pathfinder.getAirFlowDistance(a.pos.x, a.pos.z, a.routePref)
        : this.pathfinder.getFlowDistance(a.pos.x, a.pos.z, a.radius, a.routePref);
      candidates.push({ alien: a, left: Number.isFinite(left) ? left : 1e6 });
    }
    candidates.sort((p, q) => p.left - q.left);
    const eyeY = tw.mountKind === 'ceiling' ? tw.pos.y - 1.3 : tw.pos.y + 1.9;
    for (const { alien } of candidates) {
      if (this.terrain.hasLineOfSight(tw.pos.x, eyeY, tw.pos.z, alien.pos.x, this.alienAimY(alien), alien.pos.z)) return alien;
    }
    return null;
  }

  /** Flames on a body that is on fire, fewer the nearer they are to going out */
  private blaze(a: AlienEntity, dt: number): void {
    if (a.opacity < 0.4 || this.camera.position.distanceTo(a.pos) > 70) return;
    const { height } = ALIEN_SPECIES[a.species];
    if (Math.random() > dt * (12 + 11 * a.radius) * Math.min(1, 0.2 + a.burnTimer * 0.5)) return;
    const turn = Math.random() * Math.PI * 2;
    // They start inside it and come out of it, or they would hang in the air beside it
    const out = a.radius * 0.6 * Math.sqrt(Math.random());
    const y = this.alienAimY(a) + (Math.random() - 0.7) * Math.min(height, 2.4) * 0.45;
    this.fire.lick(a.pos.x + Math.cos(turn) * out, y, a.pos.z + Math.sin(turn) * out, (0.42 + 0.34 * Math.random()) * (0.6 + 0.5 * a.radius), a.vel.x * 0.8, a.vel.z * 0.8);
  }

  /** Moves a ground alien if the deck carries on there, sliding along ledges and walls otherwise */
  /** Walking against a post or the corner of a cupboard: notices it, and picks the side to go round it */
  private watchProgress(a: AlienEntity, dx: number, dz: number, wanted: number, moved: number, dt: number): void {
    const s = a.stall;
    if (wanted < a.speed * dt * 0.2 || a.vel.lengthSq() > 0.25 || a.stunTimer > 0 || a.pinTimer > 0 || a.crushPhase !== 'none') return;
    s.still += dt;
    if (Math.hypot(a.pos.x - s.x, a.pos.z - s.z) > 2.2) {
      s.x = a.pos.x;
      s.z = a.pos.z;
      s.still = 0;
    } else if (s.still > XenocryptEngine.STUCK_SECONDS) {
      // A wave that never ends is worse than an alien that brushes through the corner of a cupboard
      s.still = 0;
      if (Math.hypot(a.pos.x - this.playerPos.x, a.pos.z - this.playerPos.z) > 6) s.way = this.pathfinder.openSpotNear(a.pos.x, a.pos.z, a.radius, a.flying);
    }
    if (moved > wanted * 0.4) {
      if (s.detour <= 0) s.time = Math.max(-3, s.time - dt);
      if (s.time <= -3) s.tries = 0;
      return;
    }
    s.time = Math.max(0, s.time) + dt;
    if (s.time < 0.3) return;
    s.time = 0;
    if (s.tries === 0) {
      const reach = a.radius + 1;
      const left = (side: number) => {
        const x = a.pos.x - dz * side * reach;
        const z = a.pos.z + dx * side * reach;
        return a.flying ? this.pathfinder.getAirFlowDistance(x, z) : this.pathfinder.getFlowDistance(x, z, a.radius);
      };
      s.side = left(1) <= left(-1) ? 1 : -1;
    } else if (s.tries % 2 === 0) {
      s.side *= -1;
    }
    // Twice on the better side, then twice on the other, every time a little further
    s.tries++;
    s.detour = 0.35 + s.tries * 0.2;
  }

  /** Thrown over a railing onto a ledge that leads nowhere: looks round for a moment, then leaps back over */
  private leapFence(a: AlienEntity, dt: number): void {
    const s = a.stall;
    if (s.way || a.ai.intent === 'leap' || a.ai.intent === 'leap_windup' || a.stunTimer > 0 || a.pinTimer > 0 || a.crushPhase !== 'none') return;
    s.still += dt;
    if (s.still < 1.4) return;
    const eye = a.pos.y + 1.7;
    const to = this.pathfinder.leapOut(a.pos.x, a.pos.z, a.radius, (x, z) => this.terrain.hasLineOfSight(a.pos.x, eye, a.pos.z, x, eye, z));
    if (!to) {
      if (s.still < XenocryptEngine.STUCK_SECONDS) return;
      s.way = this.pathfinder.openSpotNear(a.pos.x, a.pos.z, a.radius, false);
    } else {
      const far = Math.hypot(to[0] - a.pos.x, to[1] - a.pos.z);
      Object.assign(a.ai, {
        intent: 'leap_windup',
        intentTimer: 0.45,
        leapEndX: to[0],
        leapEndZ: to[1],
        leapDuration: 0.5 + far * 0.07,
        leapApex: 1.9,
        leapOverBarricade: false,
      });
    }
    s.still = 0;
  }

  /** The way it wants to go, turned aside for as long as the detour lasts */
  private detourOf(a: AlienEntity, dx: number, dz: number, dt: number): [number, number] {
    a.stall.detour -= dt;
    const c = 0.17;
    const s = 0.985 * a.stall.side;
    return [dx * c - dz * s, dz * c + dx * s];
  }

  private stepAlienTo(a: AlienEntity, x: number, z: number): void {
    if (this.canStep(a.pos.x, a.pos.z, x, z)) {
      a.pos.x = x;
      a.pos.z = z;
    } else if (this.canStep(a.pos.x, a.pos.z, x, a.pos.z)) {
      a.pos.x = x;
    } else if (this.canStep(a.pos.x, a.pos.z, a.pos.x, z)) {
      a.pos.z = z;
    }
  }

  private canStep(fromX: number, fromZ: number, x: number, z: number): boolean {
    if (!this.terrain.isWalkable(x, z)) return false;
    if (!this.terrain.isWalkable(fromX, fromZ)) return true;
    return Math.abs(this.terrain.heightAt(x, z) - this.terrain.heightAt(fromX, fromZ)) <= MAX_STEP_UP + 0.15;
  }

  /** Eases an alien's feet onto the deck; over a pit it keeps the height it left the rim at */
  private settleAlienHeight(a: AlienEntity, dt: number): void {
    let target = this.groundY(a.pos.x, a.pos.z, a.pos.y);
    if (a.flying) {
      // Rise early for the ledge ahead so the bell clears it
      const ahead = this.groundY(a.pos.x + Math.sin(a.yaw) * 2.6, a.pos.z + Math.cos(a.yaw) * 2.6, target);
      target = Math.max(target, ahead);
    }
    const next = THREE.MathUtils.lerp(a.pos.y, target, Math.min(1, dt * (a.flying ? 3.2 : 15)));
    a.pos.y = this.terrain.kindAt(a.pos.x, a.pos.z) === 'pit' ? next : Math.max(next, this.groundY(a.pos.x, a.pos.z, next));
  }

  /** Uphill pitch of the deck under an alien, sampled along its heading */
  private deckPitchUnder(a: AlienEntity, reach: number): number {
    const fx = Math.sin(a.yaw) * reach;
    const fz = Math.cos(a.yaw) * reach;
    const here = this.groundY(a.pos.x, a.pos.z, a.pos.y);
    const ahead = this.groundY(a.pos.x + fx, a.pos.z + fz, here);
    const behind = this.groundY(a.pos.x - fx, a.pos.z - fz, here);
    if (Math.abs(ahead - here) > 1.2 || Math.abs(behind - here) > 1.2) return 0;
    return -Math.atan2(ahead - behind, reach * 2);
  }

  /** A body for the salvage drones; one that is in a liquid, or about to be, goes under by itself */
  private isLingeringCorpse(a: AlienEntity): boolean {
    return a.dead && !a.corpseDeposited && (a.corpseCarriedBy !== null || this.liquidSplash.fillAt(a.pos.x, a.pos.z) === null);
  }

  /** Where a body comes to rest: the deck, or the bottom of a pit */
  /** Where something ends that falls from height `y` into a pit: at the bottom, or on the ship, the roof or the boxes that lie there */
  private pitFloor(x: number, y: number, z: number): number {
    const bottom = this.terrain.heightAt(x, z);
    if (this.liquidSplash.fillAt(x, z)) return bottom;
    const from = this.pitFrom.set(x, y + 0.9, z);
    const touch = this.sectorDungeon?.surfaces?.touch(from, this.pitDown, from.y - bottom);
    return touch && touch.stuff !== 'leaf' && touch.stuff !== 'cloth' ? Math.max(bottom, touch.point.y) : bottom;
  }
  private readonly pitFrom = new THREE.Vector3();
  private readonly pitDown = new THREE.Vector3(0, -1, 0);

  private corpseFloorY(x: number, z: number): number {
    return this.terrain.kindAt(x, z) === 'solid' ? 0 : this.terrain.heightAt(x, z);
  }

  private scoreCorpseBypassSide(
    px: number,
    pz: number,
    physR: number,
    groundedCorpses: AlienEntity[],
    excludeCorpseId: number
  ): number {
    const [col, row] = this.sWorldToGrid(px, pz);
    if (this.pathfinder.isImpassableStatic(col, row)) return 10;

    let cost = 0;
    const edgePad = physR * 0.65;
    const [ce1, re1] = this.sWorldToGrid(px + edgePad, pz);
    const [ce2, re2] = this.sWorldToGrid(px - edgePad, pz);
    const [ce3, re3] = this.sWorldToGrid(px, pz + edgePad);
    const [ce4, re4] = this.sWorldToGrid(px, pz - edgePad);
    if (
      this.pathfinder.isImpassableStatic(ce1, re1) ||
      this.pathfinder.isImpassableStatic(ce2, re2) ||
      this.pathfinder.isImpassableStatic(ce3, re3) ||
      this.pathfinder.isImpassableStatic(ce4, re4)
    ) {
      cost += 4.5;
    }

    for (let t = 0; t < this.towers.length; t++) {
      const tw = this.towers[t];
      if (!TOWER_MAP[tw.type].blocksGround || tw.mountKind !== 'floor') continue;
      const fp = getTowerFootprintSpec(tw.type);
      const sd = signedDistToFootprint(px, pz, tw.pos.x, tw.pos.z, tw.yaw, fp);
      if (sd < physR * 0.9) return 10;
      if (sd < physR + 0.65) cost += 2.2;
    }

    for (let k = 0; k < groundedCorpses.length; k++) {
      const c = groundedCorpses[k];
      if (c.id === excludeCorpseId) continue;
      const d = Math.hypot(px - c.pos.x, pz - c.pos.z);
      const clearance = physR + c.corpseRadius;
      if (d < clearance * 0.95) {
        cost += 2.5 + (clearance - d);
      } else if (d < clearance + 0.45) {
        cost += 0.65;
      }
    }
    return cost;
  }

  private computeCorpseWalkOverHeight(
    x: number,
    z: number,
    physR: number,
    groundedCorpses: AlienEntity[],
    deckY: number
  ): number {
    let bestY = 0;
    const maxWalkY = 1.85;
    for (let k = 0; k < groundedCorpses.length; k++) {
      const o = groundedCorpses[k];
      const dx = x - o.pos.x;
      const dz = z - o.pos.z;
      const reach = o.corpseRadius + physR * 0.72;
      const d2 = dx * dx + dz * dz;
      if (d2 >= reach * reach) continue;
      const d = Math.sqrt(d2);
      const u = 1 - d / reach;
      const profile = u * u * (3 - 2 * u);
      const bodyTop = o.corpseY - deckY + Math.min(o.corpseHeight, 0.95) * 0.78;
      if (bodyTop <= 0 || bodyTop > maxWalkY + 1.6) continue;
      const h = Math.min(maxWalkY, bodyTop) * profile;
      if (h > bestY) bestY = h;
    }
    return bestY;
  }

  private handleAlienTacticalEvents(a: AlienEntity, events: TacticalEvent[]): void {
    for (let eIdx = 0; eIdx < events.length; eIdx++) {
      const ev = events[eIdx];
      switch (ev) {
        case 'leap_windup':
          this.spawnBurst(
            a.pos.x,
            a.pos.y + 0.4,
            a.pos.z,
            5,
            a.species === 'stalker' ? '#36f2b3' : '#ff7aa0',
            3.2
          );
          break;
        case 'leap_launch':
          this.sound.playAlienLeap(a.pos, true);
          this.spawnBurst(a.pos.x, a.pos.y + 0.25, a.pos.z, 7, '#a8b8c0', 4.6);
          break;
        case 'leap_land':
          this.sound.playAlienLeap(a.pos, false);
          this.spawnShockwave(
            a.pos.x,
            a.pos.y + 0.18,
            a.pos.z,
            a.species === 'stalker' ? 2.4 : 1.6,
            a.species === 'stalker' ? '#36f2b3' : '#96a8b2',
            0.28
          );
          break;
        case 'charge_windup':
          this.sound.playAlienCharge(a.pos, true);
          this.spawnShockwave(a.pos.x, a.pos.y + 0.25, a.pos.z, 3.8, '#ff7b24', 0.45);
          break;
        case 'charge_start':
          this.sound.playAlienCharge(a.pos, false);
          this.spawnShockwave(a.pos.x, a.pos.y + 0.3, a.pos.z, 4.8, '#ff4d1a', 0.38);
          this.spawnBurst(a.pos.x, a.pos.y + 0.9, a.pos.z, 12, '#ff9c38', 7.5);
          break;
        case 'rally_pulse':
          this.sound.playAlienRally(a.pos);
          this.spawnShockwave(a.pos.x, a.pos.y + 0.35, a.pos.z, 15.0, '#d866ff', 0.72);
          this.spawnBurst(a.pos.x, a.pos.y + 2.8, a.pos.z, 16, '#e288ff', 8.5);
          for (let j = 0; j < this.aliens.length; j++) {
            const ally = this.aliens[j];
            if (ally.dead || ally.id === a.id) continue;
            if (ally.species !== 'drone' && ally.species !== 'stalker') continue;
            if (Math.hypot(ally.pos.x - a.pos.x, ally.pos.z - a.pos.z) <= 15.5) {
              applyAlienRallyBuff(ally.ai, 4.8);
            }
          }
          break;
        case 'cover_dive':
          this.spawnBurst(a.pos.x, a.pos.y + 0.35, a.pos.z, 4, '#607882', 2.8);
          break;
        case 'drift_burst':
          this.sound.playAlienDrift(a.pos);
          this.spawnShockwave(a.pos.x, a.pos.y + 1.9 + a.hoverY, a.pos.z, 3.2, '#56f0ff', 0.34);
          break;
        case 'brace_on':
          this.spawnShockwave(a.pos.x, a.pos.y + 1.2, a.pos.z, 3.4, '#ffaa33', 0.36);
          break;
      }
    }
  }

  private static readonly SENTRY_RELOAD_SECONDS = 7;
  private static readonly REBOOT_SECONDS = 4.5;
  private readonly tmpLaserA = new THREE.Vector3();
  private readonly tmpLaserB = new THREE.Vector3();
  private readonly tmpLaserDir = new THREE.Vector3();

  /** Guaranteed uninterrupted march after hard CC finishes before new hard CC can stop this alien again */
  private ccImmuneDuration(species: AlienSpeciesId): number {
    if (species === 'matriarch') return 4.0;
    if (species === 'juggernaut') return 2.2;
    return 0.8;
  }

  /** Unified hard-CC gate (stuns, pins) with diminishing returns and a guaranteed post-CC immunity window */
  private applyHardCC(a: AlienEntity, kind: 'stun' | 'pin', baseDuration: number, alreadyScaled = false): boolean {
    if (a.dead || baseDuration <= 0) return false;
    if (ALIEN_SPECIES[a.species].rooted) {
      const dur = baseDuration * (1 - a.numb);
      if (dur <= 0.05) return false;
      if (kind === 'stun') a.stunTimer = Math.max(a.stunTimer, dur);
      else a.pinTimer = Math.max(a.pinTimer, dur);
      a.numb = Math.min(0.85, a.numb + (1 - a.numb) * 0.35);
      return true;
    }
    if (a.ccImmuneTimer > 0 || a.stunTimer > 0 || a.pinTimer > 0 || a.crushPhase === 'slamming' || a.crushPhase === 'pinned') {
      return false;
    }
    const heavyScale = alreadyScaled ? 1.0 : a.species === 'matriarch' ? 0.65 : a.species === 'juggernaut' ? 0.8 : 1.0;
    const cap = a.species === 'matriarch' ? 1.15 : a.species === 'juggernaut' ? 1.5 : 3.0;
    const dur = Math.min(cap, baseDuration * heavyScale) * (1 - a.numb);
    if (dur <= 0.05) return false;
    if (kind === 'stun') a.stunTimer = dur;
    else a.pinTimer = dur;
    const numbStep = a.species === 'matriarch' ? 0.34 : a.species === 'juggernaut' ? 0.28 : 0.16;
    a.numb = Math.min(0.65, a.numb + (1 - a.numb) * numbStep);
    a.ccImmuneTimer = this.ccImmuneDuration(a.species);
    return true;
  }

  /** Everything on an alien that wears off, whether it walks or not */
  private tickStatus(a: AlienEntity, dt: number): void {
    a.age += dt;
    a.sinceHit += dt;
    if (a.slowTimer > 0) {
      a.slowTimer -= dt;
      if (a.slowTimer <= 0) a.slowAmount = 0;
    }
    const hardCC = a.stunTimer > 0 || a.pinTimer > 0 || a.crushPhase === 'slamming' || a.crushPhase === 'pinned';
    if (a.stunTimer > 0) a.stunTimer = Math.max(0, a.stunTimer - dt);
    if (a.pinTimer > 0) a.pinTimer = Math.max(0, a.pinTimer - dt);
    if (!hardCC) {
      if (a.ccImmuneTimer > 0) a.ccImmuneTimer = Math.max(0, a.ccImmuneTimer - dt);
      if (a.numb > 0) a.numb = Math.max(0, a.numb - dt * 0.14);
    }
    if (a.rivetTimer > 0) a.rivetTimer -= dt;
    if (a.markTimer > 0) a.markTimer -= dt;
    if (a.flashTimer > 0) a.flashTimer -= dt;
  }

  /** Off the ship nobody clears away the dead: the ground does. How far it has got with this one, metres. */
  private sunk(a: AlienEntity): number {
    return this.mission ? Math.max(0, a.deathTimer - 5) * 0.4 : 0;
  }

  private sinkIntoGround(a: AlienEntity, dt: number): boolean {
    if (a.sinking || a.corpseCarriedBy !== null) return false;
    const deep = this.sunk(a);
    if (deep > 0 && deep < 0.4 && Math.random() < dt * 3) this.spawnPuff(this.tmpV1.set(a.pos.x, a.corpseY + 0.2, a.pos.z), this.yAxis, 1, ALIEN_SPECIES[a.species].acidColor, 0.5, 1.4, 0.8, 0.9, 0.2, 0.5);
    return deep > ALIEN_SPECIES[a.species].height * 0.7 + 0.5;
  }

  private updateAliens(dt: number): void {
    const [coreX, coreZ] = this.getActiveCoreWorldCenter();
    this.pathfinder.decayDeathHeat(dt);
    this.pathfinder.pumpFlow();

    // Compute horizontal player look vector so Stalkers/Squids can react to being aimed at!
    this.camera.getWorldDirection(this.tmpV1);
    const camAimX = this.tmpV1.x;
    const camAimZ = this.tmpV1.z;
    const camAimLen = Math.hypot(camAimX, camAimZ) || 1;
    const aimDirX = camAimX / camAimLen;
    const aimDirZ = camAimZ / camAimLen;

    const groundedCorpses: AlienEntity[] = [];
    let aliveCount = 0;
    for (let k = 0; k < this.aliens.length; k++) {
      const o = this.aliens[k];
      if (ALIEN_SPECIES[o.species].rooted) continue;
      if (o.dead) {
        if (!o.corpseDeposited && o.corpseCarriedBy === null && o.corpseY <= this.corpseFloorY(o.pos.x, o.pos.z) + 2.4) {
          groundedCorpses.push(o);
        }
      } else {
        aliveCount++;
      }
    }

    let anyCorpseMoved = false;
    for (let i = this.aliens.length - 1; i >= 0; i--) {
      const a = this.aliens[i];
      if (ALIEN_SPECIES[a.species].rooted) {
        this.tickStatus(a, dt);
        // Rooted ones are met when somebody comes near them, not from the other end of the map
        if (!a.dead && !this.introCooldown && Math.hypot(a.pos.x - this.playerPos.x, a.pos.z - this.playerPos.z) < 44) this.maybeIntroduce(a);
        if ((this.mission ? this.mission.drive(a, dt) : this.siege?.drive()) ?? true) continue;
        this.lightPool.releaseRoot(a.rig.root);
        this.gameplayGroup.remove(a.rig.root);
        disposeAlienRig(a.rig);
        this.aliens.splice(i, 1);
        continue;
      }
      if (a.dead) {
        a.deathTimer += dt;
        if (this.mission && this.sinkIntoGround(a, dt)) {
          this.gameplayGroup.remove(a.rig.root);
          disposeAlienRig(a.rig);
          this.aliens.splice(i, 1);
          anyCorpseMoved = true;
          continue;
        }
        if (a.sinking) {
          if (this.liquidSplash.sink(a, dt, this.elapsed)) {
            this.gameplayGroup.remove(a.rig.root);
            disposeAlienRig(a.rig);
            this.aliens.splice(i, 1);
          }
          continue;
        }
        if (a.corpseCarriedBy === null) {
          // Slide corpse along the floor from projectile/explosion momentum with strong ground drag
          if (a.vel.lengthSq() > 0.0004) {
            const slideR = a.corpseRadius * 0.72;
            const nx = a.pos.x + a.vel.x * dt;
            const nz = a.pos.z + a.vel.z * dt;
            // The rim holds back a body on the deck, not one that is already in the air over a pit
            const reach = 0.9 / a.vel.length();
            const overRim =
              a.corpseY > this.corpseFloorY(a.pos.x, a.pos.z) + 0.05 &&
              (this.terrain.kindAt(nx, nz) === 'pit' || this.terrain.kindAt(nx + a.vel.x * reach, nz + a.vel.z * reach) === 'pit');
            const [freeX, freeZ] = overRim ? this.terrain.pushOut(nx, nz, slideR) : [0, 0];
            const resolved = overRim ? { x: freeX, z: freeZ } : this.pathfinder.resolveAllCollisions(nx, nz, slideR);
            // Bodies may tumble down off a ledge but never climb one
            const topY = a.corpseY + 0.7;
            const open = (x: number, z: number) =>
              this.terrain.kindAt(x, z) !== 'solid' && this.terrain.heightAt(x, z) <= topY;
            let movedX = a.pos.x;
            let movedZ = a.pos.z;
            if (open(resolved.x, resolved.z)) {
              movedX = resolved.x;
              movedZ = resolved.z;
            } else {
              if (open(resolved.x, a.pos.z)) movedX = resolved.x;
              else a.vel.x *= -0.25;
              if (open(movedX, resolved.z)) movedZ = resolved.z;
              else a.vel.z *= -0.25;
            }
            if (Math.hypot(movedX - a.pos.x, movedZ - a.pos.z) > 0.0005) {
              a.pos.x = movedX;
              a.pos.z = movedZ;
              anyCorpseMoved = true;
            }
            a.vel.multiplyScalar(Math.pow(a.corpseY > a.corpseRestY + 0.15 ? 0.5 : 0.015, dt));
            if (a.vel.lengthSq() < 0.0004) a.vel.set(0, 0, 0);
          }
          // Run unique multi-variant death animation until settled (then freeze pose to save CPU!)
          if (!a.rig.deathSettled) {
            updateAlienRigAnimation(a.rig, this.elapsed, 'die', 0, false, dt);
          }
          // Nothing piles up in a pit
          const overPit = this.terrain.kindAt(a.pos.x, a.pos.z) === 'pit';
          const deckFloorY = overPit ? this.pitFloor(a.pos.x, a.corpseY, a.pos.z) : this.corpseFloorY(a.pos.x, a.pos.z);
          if (overPit) a.corpseRestY = deckFloorY;
          else if (a.corpseRestY < deckFloorY) a.corpseRestY = deckFloorY;
          const fallSpeed = a.corpseVelY;
          // Smooth gravity settle onto the floor or corpse pile below (also reacts when drones lift a corpse underneath!)
          if (a.corpseY < a.corpseRestY) {
            a.corpseY = Math.max(deckFloorY, THREE.MathUtils.lerp(a.corpseY, a.corpseRestY, Math.min(1, dt * 8)));
            a.corpseVelY = 0;
          } else if (a.corpseY > a.corpseRestY + 0.004 || a.corpseVelY < 0) {
            a.corpseVelY += 20.0 * dt;
            a.corpseY = Math.max(a.corpseRestY, a.corpseY - a.corpseVelY * dt);
            if (a.corpseY === a.corpseRestY && a.corpseVelY > 3.0 && !overPit) {
              this.spawnPuff(
                this.tmpV1.set(a.pos.x, a.corpseY + 0.15, a.pos.z),
                this.yAxis,
                2,
                '#52626c',
                0.45,
                1.35,
                1.4,
                0.45,
                0.3,
                0.6
              );
              a.corpseVelY = 0;
            }
          }
          if (!overPit && a.corpseY < deckFloorY) a.corpseY = deckFloorY;
          if (overPit && a.corpseY <= a.corpseRestY + 0.05) {
            const liquid = this.liquidSplash.fillAt(a.pos.x, a.pos.z);
            if (liquid) {
              this.liquidSplash.swallow(a, liquid, fallSpeed);
              anyCorpseMoved = true;
              continue;
            }
            // Swallowed by the pit: nothing left for the salvage drones
            this.spawnBurst(a.pos.x, a.corpseY + 0.4, a.pos.z, 12, ALIEN_SPECIES[a.species].acidColor, 6);
            this.gameplayGroup.remove(a.rig.root);
            disposeAlienRig(a.rig);
            this.aliens.splice(i, 1);
            anyCorpseMoved = true;
            continue;
          }
          a.rig.root.position.set(a.pos.x, a.corpseY - this.sunk(a), a.pos.z);
          a.rig.root.rotation.x = THREE.MathUtils.lerp(a.rig.root.rotation.x, a.pileTiltX, Math.min(1, dt * 6));
          a.rig.root.rotation.z = THREE.MathUtils.lerp(a.rig.root.rotation.z, a.pileTiltZ, Math.min(1, dt * 6));
        }
        continue;
      }

      this.tickStatus(a, dt);
      if (a.strain) this.updateStrain(a, dt);
      if (!this.introCooldown) this.maybeIntroduce(a);
      if (a.burnTimer > 0) {
        this.blaze(a, dt);
        a.burnTimer -= dt;
        a.hp -= 18 * dt;
        if (a.hp <= 0) {
          this.damageAlien(a, 1, true, false, 'tower', undefined, { kind: 'burn' });
          continue;
        }
      }

      // Advance momentum-driven hit recoil spring-damper
      {
        const angK = 145;
        const angD = 14.5;
        a.recoilPitchVel += (-angK * a.recoilPitch - angD * a.recoilPitchVel) * dt;
        a.recoilPitch = THREE.MathUtils.clamp(a.recoilPitch + a.recoilPitchVel * dt, -0.78, 0.68);
        a.recoilRollVel += (-angK * a.recoilRoll - angD * a.recoilRollVel) * dt;
        a.recoilRoll = THREE.MathUtils.clamp(a.recoilRoll + a.recoilRollVel * dt, -0.72, 0.72);

        const posK = 125;
        const posD = 15.0;
        a.recoilVx += (-posK * a.recoilX - posD * a.recoilVx) * dt;
        a.recoilX = THREE.MathUtils.clamp(a.recoilX + a.recoilVx * dt, -0.42, 0.42);
        a.recoilVz += (-posK * a.recoilZ - posD * a.recoilVz) * dt;
        a.recoilZ = THREE.MathUtils.clamp(a.recoilZ + a.recoilVz * dt, -0.48, 0.48);

        // Vertical jolt spring (spike impale pop / ceiling laser downward press)
        const yK = a.recoilY > 0 ? 48 : 95;
        const yD = a.recoilY > 0 ? 7.5 : 13.5;
        a.recoilYVel += (-yK * a.recoilY - yD * a.recoilYVel) * dt;
        a.recoilY = THREE.MathUtils.clamp(a.recoilY + a.recoilYVel * dt, -0.35, 1.35);

        a.hitTint = Math.max(0, a.hitTint - dt * 5.2);
      }

      if (a.launch) {
        const { vy, tiltX, tiltZ } = a.launch;
        const airborne = this.launchTraps.fly(a, dt);
        const died = a.dead as boolean;
        if (died) {
          // Keep flying as a ragdoll
          if (a.launch) {
            a.corpseVelY = -vy;
            a.launch = null;
          }
          anyCorpseMoved = true;
          continue;
        }
        const rot = a.rig.root.rotation;
        rot.order = 'YXZ';
        if (airborne) rot.set(-tiltX, a.yaw, tiltZ);
        else rot.set(-(((tiltX + Math.PI) % (Math.PI * 2)) - Math.PI), a.yaw, ((tiltZ + Math.PI * 101) % (Math.PI * 2)) - Math.PI);
        const mid = ALIEN_SPECIES[a.species].height * 0.45;
        // Tumble around the middle of the body, not the feet, and never push torso below non-pit floor
        this.tmpV1.set(0, -mid, 0).applyEuler(rot);
        let rootY = a.pos.y + mid + this.tmpV1.y;
        if (this.terrain.kindAt(a.pos.x, a.pos.z) !== 'pit') {
          const deckY = this.groundY(a.pos.x, a.pos.z, a.pos.y);
          const minOff = computeAlienRootMinY(a.rig);
          if (rootY + minOff < deckY) rootY = deckY - minOff;
        }
        a.rig.root.position.set(a.pos.x + this.tmpV1.x, rootY, a.pos.z + this.tmpV1.z);
        updateAlienRigAnimation(a.rig, this.elapsed * 1.6 + a.id * 0.4, 'stun', 0, false, dt, { hitTintHex: a.hitTintHex, hitTintIntensity: a.hitTint, air: 1 });
        continue;
      }

      // Ceiling crusher / cargo crate smash -> pinned flat -> struggling get-up cycle
      let crushSpeedMult = 1.0;
      if (a.crushPhase === 'slamming') {
        a.crushTimer += dt;
        a.crushRecover = 0;
        crushSpeedMult = 0.0;
        if (a.crushPressBottomY !== null) {
          // Stay physically locked to the descending slab/crate underside until floor impact
          const desired = this.computeCrushAmountFromBottomY(a, a.crushPressBottomY);
          a.crushAmount = Math.max(a.crushAmount, desired);
        } else {
          const slamT = Math.min(1, a.crushTimer / 0.085);
          a.crushAmount = slamT * slamT;
          a.ai.airOffsetY = THREE.MathUtils.lerp(a.ai.airOffsetY, 0, Math.min(1, dt * 28));
          a.hoverY = THREE.MathUtils.lerp(a.hoverY, 0, Math.min(1, dt * 26));
          if (slamT >= 1) {
            a.crushPhase = 'pinned';
            a.crushTimer = 0;
            a.crushAmount = 1.0;
          }
        }
      } else if (a.crushPhase === 'pinned') {
        a.crushTimer += dt;
        a.crushAmount = 1.0;
        a.crushRecover = 0;
        a.ai.airOffsetY = THREE.MathUtils.lerp(a.ai.airOffsetY, 0, Math.min(1, dt * 24));
        a.hoverY = THREE.MathUtils.lerp(a.hoverY, 0, Math.min(1, dt * 24));
        crushSpeedMult = 0.0;
        const pinDur = a.species === 'matriarch' ? 0.30 : a.species === 'juggernaut' ? 0.38 : 0.44;
        if (a.crushTimer >= pinDur) {
          a.crushPhase = 'recovering';
          a.crushTimer = 0;
        }
      } else if (a.crushPhase === 'recovering') {
        a.crushTimer += dt;
        const recDur =
          a.species === 'drone'
            ? 0.62
            : a.species === 'stalker'
            ? 0.72
            : a.species === 'matriarch'
            ? 0.60
            : a.species === 'juggernaut'
            ? 0.68
            : 0.78;
        const rp = Math.min(1, a.crushTimer / recDur);
        // Smooth push-up curve with slight struggle hesitation midway
        const eased = 1 - Math.pow(1 - rp, 2.2);
        const hesitation = Math.sin(rp * Math.PI * 2) * 0.04 * (1 - rp);
        a.crushAmount = THREE.MathUtils.clamp(1 - eased + hesitation, 0, 1);
        a.crushRecover = Math.sin(rp * Math.PI) * (1 - rp * 0.35);
        crushSpeedMult = Math.max(0.05, Math.pow(rp, 1.8));
        if (rp >= 1) {
          a.crushPhase = 'none';
          a.crushAmount = 0;
          a.crushRecover = 0;
          a.crushTimer = 0;
        }
      }

      const minSlowSpeed = a.species === 'matriarch' ? 0.55 : a.species === 'juggernaut' ? 0.4 : 0.24;
      const speedMult = a.stunTimer > 0 || a.pinTimer > 0 ? 0.0 : Math.max(minSlowSpeed, 1 - a.slowAmount) * crushSpeedMult;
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

      if (a.flying) {
        const st = this.pathfinder.getAirSteering(a.pos.x, a.pos.z, a.routePref, a.lateralBias);
        dx = st.dx;
        dz = st.dz;
      } else {
        const st = this.pathfinder.getSteering(a.pos.x, a.pos.z, a.routePref, a.lateralBias, a.radius);
        dx = st.dx;
        dz = st.dz;
        isBreachingRoute = st.breaching;
        if (st.fenced) this.leapFence(a, dt);
        if (st.targetTowerId !== null) {
          breachingBlock =
            this.towers.find((t) => t.id === st.targetTowerId && TOWER_MAP[t.type].blocksGround) ?? null;
        }
      }

      const grabbing = this.mission !== null && this.mode === 'play' && this.waveActive && this.mission.bucket.grab(a, dt);
      if (grabbing) {
        dx = 0;
        dz = 0;
      }

      const exit = a.age < 6 && !breachingBlock ? gateExit(sectorGates(this.activeSector), a.pos.x, a.pos.z) : null;
      if (exit) {
        dx += (exit.nx - dx) * exit.pull;
        dz += (exit.nz - dz) * exit.pull;
      }

      a.meleeCooldown = Math.max(0, a.meleeCooldown - dt);
      let attackingBarrier = false;
      let wallDist: number | undefined;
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
          wallDist = surfDist;
          if (a.stunTimer <= 0 && a.crushPhase === 'none' && a.meleeCooldown <= 0) {
            a.meleeCooldown = a.species === 'drone' ? 0.72 : a.species === 'juggernaut' ? 1.15 : 0.95;
            const chargeBonus = a.ai.intent === 'charge' ? 1.55 : 1.0;
            const bDmg =
              Math.round(
                (a.species === 'matriarch'
                  ? 110
                  : a.species === 'juggernaut'
                  ? 68
                  : a.species === 'spitter'
                  ? 32
                  : a.species === 'stalker'
                  ? 28
                  : 15) * chargeBonus
              );
            this.damageTower(breachingBlock, bDmg, a);
          }
        }
      }

      // Compute full-roster tactical Utility AI step!
      const toAlienX = a.pos.x - this.playerPos.x;
      const toAlienZ = a.pos.z - this.playerPos.z;
      const playerDist = Math.hypot(toAlienX, toAlienZ);
      const playerAimDot =
        playerDist > 0.2 ? (toAlienX * aimDirX + toAlienZ * aimDirZ) / playerDist : 0;

      // Nearest blocking tower/barricade only needed for Spitter siege mortars
      let nearestTowerX: number | null = null;
      let nearestTowerZ: number | null = null;
      let nearestTowerId: number | null = null;
      let nearestTowerDist = Infinity;
      if (a.species === 'spitter') {
        const routeSealed = this.pathfinder.isRouteSealedAt(a.pos.x, a.pos.z, a.radius);
        for (let tIdx = 0; tIdx < this.towers.length; tIdx++) {
          const tw = this.towers[tIdx];
          if (tw.mountKind !== 'floor' || !TOWER_MAP[tw.type].blocksGround) continue;
          if (tw.type === 'barricade' && !routeSealed) continue;
          const d = Math.hypot(tw.pos.x - a.pos.x, tw.pos.z - a.pos.z);
          if (d < nearestTowerDist) {
            nearestTowerDist = d;
            nearestTowerX = tw.pos.x;
            nearestTowerZ = tw.pos.z;
            nearestTowerId = tw.id;
          }
        }
      }

      // Nearby allies count only needed for Brood Matriarch rally pulse
      let nearbyAllies = 0;
      if (a.species === 'matriarch') {
        for (let j = 0; j < this.aliens.length; j++) {
          const o = this.aliens[j];
          if (o.dead || o.id === a.id) continue;
          if ((o.species === 'drone' || o.species === 'stalker') && Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) <= 15.5) {
            nearbyAllies++;
          }
        }
      }

      const aiRes = stepAlienAI(a.ai, {
        id: a.id,
        species: a.species,
        x: a.pos.x,
        z: a.pos.z,
        radius: a.radius,
        maxHp: a.maxHp,
        hp: a.hp,
        flying: a.flying,
        ranged: a.ranged,
        routePref: a.routePref,
        stunned: a.stunTimer > 0 || a.pinTimer > 0,
        slowAmount: a.slowAmount,
        attackingBarrier,
        flowDx: dx,
        flowDz: dz,
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        playerAimDot,
        playerDist,
        aliveCount,
        nearbyAllies,
        coreX,
        coreZ,
        nearestTowerX,
        nearestTowerZ,
        nearestTowerId,
        nearestTowerDist,
        pathfinder: this.pathfinder,
        elapsed: this.elapsed,
        dt,
      });
      a.routePref = aiRes.routePref;
      if (aiRes.events.length > 0) {
        this.handleAlienTacticalEvents(a, aiRes.events);
      }

      if (!aiRes.skipGroundCollision) {
        dx = aiRes.dx;
        dz = aiRes.dz;
      }
      let aiSpeedMult = aiRes.speedMult;
      const clawing = !attackingBarrier && this.tryAlienMelee(a, playerDist);
      // Some of the pack peels off to deal with PATCH when he gets close
      const hunts = !a.bent && (a.species === 'drone' || a.species === 'stalker') && a.id % 3 === 0;
      if (
        hunts &&
        !aiRes.skipGroundCollision &&
        this.mode === 'play' &&
        this.playerDownTimer <= 0 &&
        playerDist < 8 &&
        playerDist > 0.1 &&
        Math.abs(this.playerPos.y - a.pos.y) < 1.2 &&
        !this.terrain.blocksWalk(a.pos.x, a.pos.z, this.playerPos.x, this.playerPos.z, 0.5)
      ) {
        dx = -toAlienX / playerDist;
        dz = -toAlienZ / playerDist;
        aiSpeedMult = playerDist < a.radius + 1.1 ? 0 : Math.max(1, aiSpeedMult);
      }

      if (a.crushPhase === 'none' && aiRes.skipGroundCollision && a.ai.intent === 'leap') {
        // Ballistic parabolic vault arc directly to validated landing spot (skips low traps/Tier-1 barricade!)
        const lt = Math.min(1, a.ai.leapElapsed / Math.max(0.18, a.ai.leapDuration));
        a.pos.x = THREE.MathUtils.lerp(a.ai.leapStartX, a.ai.leapEndX, lt);
        a.pos.z = THREE.MathUtils.lerp(a.ai.leapStartZ, a.ai.leapEndZ, lt);
        dx = aiRes.dx;
        dz = aiRes.dz;
      } else if (!attackingBarrier && aiSpeedMult > 0.01) {
        const myInv = this.getAlienMassInv(a.species);
        for (let j = 0; j < this.aliens.length; j++) {
          if (i === j || this.aliens[j].dead) continue;
          const o = this.aliens[j];
          const sx = a.pos.x - o.pos.x;
          const sz = a.pos.z - o.pos.z;
          const minSep = a.radius + o.radius;
          const d2 = sx * sx + sz * sz;
          if (d2 > 0.001 && d2 < minSep * minSep) {
            const d = Math.sqrt(d2);
            const oInv = this.getAlienMassInv(o.species);
            const share = myInv + oInv > 0 ? myInv / (myInv + oInv) : 0.5;
            const push = ((minSep - d) / minSep) * 1.4 * share;
            dx += (sx / d) * push;
            dz += (sz / d) * push;
          }
        }
        const dLen = Math.hypot(dx, dz) || 1;
        dx /= dLen;
        dz /= dLen;

        // Soft tangential steering around fallen enemies when an open bypass side exists.
        // If both sides are blocked by walls, towers, or corpse piles, drop avoidance so
        // the alien walks straight over the fallen enemies instead of getting stuck.
        let corpseSpeedMult = 1.0;
        if (!a.flying && groundedCorpses.length > 0 && speedMult > 0.05) {
          let steerX = 0;
          let steerZ = 0;
          const prefSign = a.id % 2 === 0 ? 1 : -1;
          for (let k = 0; k < groundedCorpses.length; k++) {
            const o = groundedCorpses[k];
            if (Math.abs(o.corpseY - a.pos.y) > 1.35) continue;
            const toX = o.pos.x - a.pos.x;
            const toZ = o.pos.z - a.pos.z;
            const avoidR = physR + o.corpseRadius + 0.75;
            const d2 = toX * toX + toZ * toZ;
            if (d2 >= avoidR * avoidR || d2 < 0.0001) continue;
            const d = Math.sqrt(d2);
            const ux = toX / d;
            const uz = toZ / d;
            const ahead = dx * ux + dz * uz;
            if (ahead <= -0.15) continue;

            const probeDist = o.corpseRadius + physR + 0.35;
            const leftX = -uz;
            const leftZ = ux;
            const rightX = uz;
            const rightZ = -ux;

            const leftScore = this.scoreCorpseBypassSide(
              o.pos.x + leftX * probeDist,
              o.pos.z + leftZ * probeDist,
              physR,
              groundedCorpses,
              o.id
            );
            const rightScore = this.scoreCorpseBypassSide(
              o.pos.x + rightX * probeDist,
              o.pos.z + rightZ * probeDist,
              physR,
              groundedCorpses,
              o.id
            );

            // Only bypass if at least one side has reasonable clearance
            const minScore = Math.min(leftScore, rightScore);
            if (minScore >= 1.5) continue;

            let sideSign: number;
            if (Math.abs(leftScore - rightScore) > 0.4) {
              sideSign = leftScore < rightScore ? 1 : -1;
            } else {
              sideSign = prefSign;
            }
            const proximity = 1 - d / avoidR;
            const weight = proximity * (0.45 + Math.max(0, ahead) * 0.75) * 1.15;
            steerX += (sideSign > 0 ? leftX : rightX) * weight;
            steerZ += (sideSign > 0 ? leftZ : rightZ) * weight;
          }

          if (steerX !== 0 || steerZ !== 0) {
            // Keep forward progress by clamping tangential bias and blending smoothly
            const goalX = dx;
            const goalZ = dz;
            const sLen = Math.hypot(steerX, steerZ);
            const maxSteer = 1.25;
            if (sLen > maxSteer) {
              steerX = (steerX / sLen) * maxSteer;
              steerZ = (steerZ / sLen) * maxSteer;
            }
            dx += steerX;
            dz += steerZ;
            const nLen = Math.hypot(dx, dz) || 1;
            dx /= nLen;
            dz /= nLen;
            if (dx * goalX + dz * goalZ < 0.25) {
              dx = goalX * 0.65 + dx * 0.35;
              dz = goalZ * 0.65 + dz * 0.35;
              const rLen = Math.hypot(dx, dz) || 1;
              dx /= rLen;
              dz /= rLen;
            }
          }

          if (a.hoverY > 0.08) {
            corpseSpeedMult = 0.86;
          }
        }

        if (a.stall.detour > 0) [dx, dz] = this.detourOf(a, dx, dz, dt);
        const fromX = a.pos.x;
        const fromZ = a.pos.z;
        const way = a.stall.way;
        if (way) {
          const left = Math.hypot(way[0] - fromX, way[1] - fromZ);
          const go = Math.min(left, a.speed * speedMult * dt);
          dx = (way[0] - fromX) / (left || 1);
          dz = (way[1] - fromZ) / (left || 1);
          a.pos.x += dx * go;
          a.pos.z += dz * go;
          if (left - go < 0.1) a.stall.way = null;
        }
        const nx = a.pos.x + dx * a.speed * speedMult * aiSpeedMult * corpseSpeedMult * dt + a.vel.x * dt;
        const nz = a.pos.z + dz * a.speed * speedMult * aiSpeedMult * corpseSpeedMult * dt + a.vel.z * dt;
        if (way) {
          // On its way out of a corner it could not leave
        } else if (a.flying) {
          const resolved = this.pathfinder.resolveAirCollisions(nx, nz, physR);
          a.pos.x = resolved.x;
          a.pos.z = resolved.z;
        } else {
          const resolved = this.pathfinder.resolveAllCollisions(nx, nz, physR);
          this.stepAlienTo(a, resolved.x, resolved.z);
          // If physically blocked against a barricade/tower while no open route exists for this alien's size, breach it!
          if (isBreachingRoute && resolved.hitTowerId !== null && a.stunTimer <= 0 && a.meleeCooldown <= 0) {
            const hitTw = this.towers.find((t) => t.id === resolved.hitTowerId && TOWER_MAP[t.type].blocksGround);
            if (hitTw) {
              attackingBarrier = true;
              a.meleeCooldown = a.species === 'drone' ? 0.72 : a.species === 'juggernaut' ? 1.15 : 0.95;
              const chargeBonus = a.ai.intent === 'charge' ? 1.55 : 1.0;
              const bDmg =
                Math.round(
                  (a.species === 'matriarch'
                    ? 110
                    : a.species === 'juggernaut'
                    ? 68
                    : a.species === 'spitter'
                    ? 32
                    : a.species === 'stalker'
                    ? 28
                    : 15) * chargeBonus
                );
              this.damageTower(hitTw, bDmg, a);
            }
          }
        }
        if (!isBreachingRoute) {
          const wanted = a.speed * speedMult * aiSpeedMult * corpseSpeedMult * dt;
          this.watchProgress(a, dx, dz, wanted, Math.hypot(a.pos.x - fromX, a.pos.z - fromZ), dt);
        }
      } else if (a.crushPhase === 'none' && a.vel.lengthSq() > 0.04) {
        // Allow heavy knockback momentum (shotgun, railgun) to slide stunned/braced aliens too
        const kx = a.pos.x + a.vel.x * dt;
        const kz = a.pos.z + a.vel.z * dt;
        if (a.flying) {
          const resolved = this.pathfinder.resolveAirCollisions(kx, kz, physR);
          a.pos.x = resolved.x;
          a.pos.z = resolved.z;
        } else {
          const resolved = this.pathfinder.resolveAllCollisions(kx, kz, physR);
          this.stepAlienTo(a, resolved.x, resolved.z);
        }
      }
      a.vel.multiplyScalar(Math.pow(this.rules.waxed ? 0.32 : 0.05, dt));

      const yawDirX = aiRes.forceYawDir ? aiRes.lookX : dx;
      const yawDirZ = aiRes.forceYawDir ? aiRes.lookZ : dz;
      const targetYaw = Math.hypot(yawDirX, yawDirZ) > 0.01 ? Math.atan2(yawDirX, yawDirZ) : a.yaw;
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      // Its feet go on along the way, its body turns to the one it strikes
      const turn = aiRes.forceYawDir ? 0 : this.turnToPlayer(a, playerDist);
      if (turn > 0) {
        let off = Math.atan2(this.playerPos.x - a.pos.x, this.playerPos.z - a.pos.z) - targetYaw;
        while (off > Math.PI) off -= Math.PI * 2;
        while (off < -Math.PI) off += Math.PI * 2;
        diff += off * turn;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
      }
      a.yaw += diff * Math.min(1, dt * (a.ai.intent === 'leap_windup' ? 16 : 8.5));

      if (a.flying) {
        // Always right flying aliens back to upright after a grenade/trap launch tumble
        a.rig.root.rotation.order = 'YXZ';
        a.rig.root.rotation.x = THREE.MathUtils.lerp(a.rig.root.rotation.x, 0, Math.min(1, dt * 8.5));
        a.rig.root.rotation.z = THREE.MathUtils.lerp(a.rig.root.rotation.z, 0, Math.min(1, dt * 8.5));
        if (a.crushPhase !== 'slamming' && a.crushPhase !== 'pinned') {
          let targetHoverY = 0;
          for (let tIdx = 0; tIdx < this.towers.length; tIdx++) {
            const tw = this.towers[tIdx];
            if (!TOWER_MAP[tw.type].blocksGround || tw.mountKind !== 'floor') continue;
            const fp = getTowerFootprintSpec(tw.type);
            if (signedDistToFootprint(a.pos.x, a.pos.z, tw.pos.x, tw.pos.z, tw.yaw, fp) <= physR + 0.85) {
              const lift = tw.type === 'barricade' ? 1.15 + tw.tier * 0.15 : 1.45;
              if (lift > targetHoverY) targetHoverY = lift;
            }
          }
          a.hoverY = THREE.MathUtils.lerp(a.hoverY, targetHoverY, Math.min(1, dt * 6));
        }
      } else if (!a.flying) {
        // Smoothly step/clamber over fallen enemy corpses instead of getting blocked
        const targetClimbY =
          groundedCorpses.length > 0
            ? this.computeCorpseWalkOverHeight(a.pos.x, a.pos.z, physR, groundedCorpses, a.pos.y)
            : 0;
        const climbLerp = targetClimbY > a.hoverY ? 12 : 9;
        a.hoverY = THREE.MathUtils.lerp(a.hoverY, targetClimbY, Math.min(1, dt * climbLerp));
        if (a.hoverY < 0.002 && targetClimbY === 0) a.hoverY = 0;

        let targetPitch = THREE.MathUtils.clamp(this.deckPitchUnder(a, Math.max(0.7, physR)), -0.6, 0.6);
        if (groundedCorpses.length > 0 && (a.hoverY > 0.02 || targetClimbY > 0.02)) {
          const probeAhead = Math.max(0.55, physR * 0.75);
          const fwdX = Math.sin(a.yaw);
          const fwdZ = Math.cos(a.yaw);
          const aheadY = this.computeCorpseWalkOverHeight(
            a.pos.x + fwdX * probeAhead,
            a.pos.z + fwdZ * probeAhead,
            physR,
            groundedCorpses,
            a.pos.y
          );
          targetPitch = THREE.MathUtils.clamp(-(aheadY - a.hoverY) * 0.48, -0.32, 0.32);
        }
        a.rig.root.rotation.order = 'YXZ';
        a.rig.root.rotation.x = THREE.MathUtils.lerp(a.rig.root.rotation.x, targetPitch, Math.min(1, dt * 10));
        a.rig.root.rotation.z = THREE.MathUtils.lerp(a.rig.root.rotation.z, 0, Math.min(1, dt * 10));
      }

      this.settleAlienHeight(a, dt);
      const visualY = a.pos.y + (a.hoverY + a.ai.airOffsetY) * (1 - a.crushAmount);
      a.rig.root.rotation.y = a.yaw;
      const tiltX = a.rig.root.rotation.x;
      const tiltZ = a.rig.root.rotation.z;
      if (Math.abs(tiltX) > 0.25 || Math.abs(tiltZ) > 0.25) {
        // Recovering from a grenade/trap tumble: keep pivoting around mid-body and above the deck
        const mid = ALIEN_SPECIES[a.species].height * 0.45;
        this.tmpV1.set(0, -mid, 0).applyEuler(a.rig.root.rotation);
        let rootY = visualY + mid + this.tmpV1.y;
        if (this.terrain.kindAt(a.pos.x, a.pos.z) !== 'pit') {
          const deckY = this.groundY(a.pos.x, a.pos.z, visualY);
          const minOff = computeAlienRootMinY(a.rig);
          if (rootY + minOff < deckY) rootY = deckY - minOff;
        }
        a.rig.root.position.set(a.pos.x + this.tmpV1.x, rootY, a.pos.z + this.tmpV1.z);
      } else {
        a.rig.root.position.set(a.pos.x, visualY, a.pos.z);
      }

      a.attackCooldown -= dt;
      if (a.crushPhase !== 'none') a.animState = 'idle';
      else if (attackingBarrier || clawing || grabbing || a.meleeCooldown > 0.55) a.animState = 'attack';
      else if (a.ai.intent === 'artillery' && a.ai.artilleryReady && a.stunTimer <= 0 && a.attackCooldown <= 0 && this.mode === 'play') {
        a.attackCooldown = 2.65;
        a.animState = 'attack';
        if (a.ai.artilleryTargetTowerId !== null) {
          this.fireEnemyMortar(a, a.ai.artilleryTargetX, a.ai.artilleryTargetZ, a.ai.artilleryTargetTowerId);
        } else {
          this.fireEnemyMortar(a, this.playerPos.x, this.playerPos.z, undefined);
        }
      } else if (a.ranged && a.stunTimer <= 0 && a.attackCooldown <= 0 && this.mode === 'play') {
        if (a.pos.distanceTo(this.playerPos) < 22 && this.alienSeesPlayer(a)) {
          a.attackCooldown = a.species === 'matriarch' ? 2.6 : 3.4;
          a.animState = 'attack';
          if (a.species === 'spitter') {
            this.fireEnemyMortar(a, this.playerPos.x, this.playerPos.z, undefined);
          } else {
            this.fireEnemyProjectile(a);
          }
        }
      } else if (a.stunTimer > 0 || a.pinTimer > 0) a.animState = 'stun';
      else if (a.ai.intent === 'cover' && a.ai.coverArrived) a.animState = 'idle';
      else a.animState = 'walk';

      if (a.species === 'matriarch' && this.mode === 'play' && this.aliens.length < 44) {
        a.spawnTimer -= dt;
        if (a.spawnTimer <= 0) {
          a.spawnTimer = 8.0;
          // Her brood slips out behind her, on the side that is less covered, and takes the quietest way on
          const fx = Math.sin(a.yaw);
          const fz = Math.cos(a.yaw);
          const cover = (side: number) => this.pathfinder.getThreatAt(a.pos.x + fz * side * 8, a.pos.z - fx * side * 8);
          const uneven = cover(1) - cover(-1);
          const flankOffset = uneven < 0 ? 2.2 : uneven > 0 ? -2.2 : (Math.random() - 0.5) * 2.0;
          const sx = a.pos.x - fx + fz * flankOffset;
          const sz = a.pos.z - fz - fx * flankOffset;
          const safeSpawn = this.pathfinder.sampleGroundSafe(sx, sz, 0.82);
          const child = this.spawnAlien('drone', safeSpawn ? sx : a.pos.x, safeSpawn ? sz : a.pos.z);
          child.routePref = this.pathfinder.chooseRoute(child.pos.x, child.pos.z, child.radius, false, true);
          applyAlienRallyBuff(child.ai, 3.8);
          this.spawnShockwave(a.pos.x, a.pos.y + 0.3, a.pos.z, 4.5, '#c850ff', 0.45);
        }
      }

      const burnWrithe = a.burnTimer > 0 ? Math.min(1, a.burnTimer * 0.45) : 0;
      const elec = a.stunTimer > 0 ? Math.min(1, a.stunTimer * 1.6) : 0;
      let wingFlare: number | undefined;
      if (a.species === 'stalker') {
        const dx = this.playerPos.x - a.pos.x;
        const dz = this.playerPos.z - a.pos.z;
        const hd = Math.hypot(dx, dz);
        const dp = a.pos.distanceTo(this.playerPos);
        const fx = Math.sin(a.yaw);
        const fz = Math.cos(a.yaw);
        const facingPlayer = hd > 0.01 && (dx * fx + dz * fz) / hd > 0.25;
        if (attackingBarrier || clawing || grabbing || a.meleeCooldown > 0.35 || a.ai.intent === 'leap_windup' || a.ai.intent === 'leap') {
          wingFlare = 1.0;
        } else if (this.mode === 'play' && dp < 11.5 && facingPlayer && this.alienSeesPlayer(a)) {
          wingFlare = THREE.MathUtils.clamp(1.0 - Math.max(0, dp - 5.5) / 6.0, 0.72, 1.0);
        } else {
          wingFlare = 0.04;
        }
      }
      updateAlienRigAnimation(a.rig, this.elapsed + a.id * 0.4, a.animState, a.slowAmount, a.stunTimer > 0, dt, {
        crouch: a.ai.crouch,
        lean: a.ai.lean,
        pitchOffset: a.ai.pitchOffset,
        stretchY: a.ai.stretchY,
        animSpeedMult: a.ai.animSpeedMult,
        flareHex: a.ai.flareHex,
        flareIntensity: a.ai.flareIntensity,
        wingFlare,
        hitPitch: a.recoilPitch,
        hitRoll: a.recoilRoll,
        hitOffsetX: a.recoilX,
        hitOffsetZ: a.recoilZ,
        hitOffsetY: a.recoilY,
        crushAmount: a.crushAmount,
        recoverAmount: a.crushRecover,
        burnWrithe,
        electrocute: elec,
        hitTintHex: a.hitTintHex,
        hitTintIntensity: a.hitTint,
        air: a.flying ? 0 : a.hoverY + a.ai.airOffsetY,
        blow: this.blowIn(a, playerDist, attackingBarrier),
        near: wallDist ?? (!a.flying && playerDist < a.radius + 1.6 + this.shift.def.radius ? playerDist - this.shift.def.radius : undefined),
        stoop: wallDist === undefined,
      });

      if (!this.mission && Math.hypot(a.pos.x - coreX, a.pos.z - coreZ) < (this.siege ? this.siege.reach(CORE_REACH * 1.4) + a.radius * 0.5 : CORE_REACH * this.coreScale())) {
        this.aliens.splice(i, 1);
        this.drawIntoCore(a, coreX, coreZ);
        if (this.mode === 'play') this.applyCoreDamage(ALIEN_SPECIES[a.species].coreDamage);
      }
    }
    if (anyCorpseMoved) {
      this.recomputeCorpsePileHeights();
    }
    // Keep walkable/jumpable corpse mounds synced with settled resting bodies
    let moundCount = 0;
    for (let i = 0; i < this.aliens.length; i++) {
      const a = this.aliens[i];
      if (!a.dead || a.corpseDeposited || a.corpseCarriedBy !== null || a.sinking || ALIEN_SPECIES[a.species].rooted) continue;
      if (this.terrain.kindAt(a.pos.x, a.pos.z) === 'pit') continue;
      const deckY = this.corpseFloorY(a.pos.x, a.pos.z);
      if (a.corpseY > a.corpseRestY + 0.85) continue;
      const baseY = Math.max(deckY, a.corpseY);
      const topY = baseY + a.corpseHeight;
      if (moundCount < this.corpseMoundsScratch.length) {
        const m = this.corpseMoundsScratch[moundCount];
        m.x = a.pos.x;
        m.z = a.pos.z;
        m.radius = a.corpseRadius;
        m.deckY = deckY;
        m.topY = topY;
      } else {
        this.corpseMoundsScratch.push({ x: a.pos.x, z: a.pos.z, radius: a.corpseRadius, deckY, topY });
      }
      moundCount++;
    }
    this.corpseMoundsScratch.length = moundCount;
    this.pathfinder.syncCorpseMounds(this.corpseMoundsScratch);
  }

  /** Matches the size the core is built at in the sector dungeon */
  private coreScale(): number {
    if (this.siege) return 1.4 * this.siege.size;
    return this.activeSector.isFinale ? 1.4 : 1;
  }

  private drawIntoCore(a: AlienEntity, coreX: number, coreZ: number): void {
    for (const m of a.fadeMats) (m as THREE.MeshStandardMaterial).opacity = 1; // no hiding in there
    const height = ALIEN_SPECIES[a.species].height;
    this.corePortals.setSite({
      x: coreX,
      y: this.siege?.wagon.pos.y ?? this.groundY(coreX, coreZ),
      z: coreZ,
      scale: this.coreScale(),
      color: this.sectorDungeon?.coreTint.getHex() ?? 0x36c4ff,
    });
    const at = this.corePortals.swallow({ rig: a.rig, height, phase: a.id * 0.4 });
    this.sound.playCorePortal(at, height > 3.2);
  }

  private alienSeesPlayer(a: AlienEntity): boolean {
    const p = this.playerPos;
    return this.terrain.hasLineOfSight(a.pos.x, a.pos.y + a.hoverY + 2, a.pos.z, p.x, p.y + 1.1, p.z);
  }

  /** Where a shot leaves its body: out of its mouth, unless that is in a wall */
  private muzzleOf(a: AlienEntity, high: number): THREE.Vector3 {
    const at = new THREE.Vector3();
    if (a.rig.beast?.muzzle(at) && this.terrain.hasLineOfSight(a.pos.x, a.pos.y + a.hoverY + high, a.pos.z, at.x, at.y, at.z)) return at;
    return at.set(a.pos.x, a.pos.y + high + a.hoverY, a.pos.z);
  }

  private fireEnemyMortar(a: AlienEntity, targetX: number, targetZ: number, targetTowerId?: number): void {
    this.lobAcid(this.muzzleOf(a, 2), targetX, targetZ, this.getAcidSpecForSpecies(a.species), targetTowerId);
  }

  /** In a high arc on somebody's head */
  private lobAcid(start: THREE.Vector3, targetX: number, targetZ: number, acidSpec: AcidSpec, targetTowerId?: number): void {
    const dx = targetX - start.x;
    const dz = targetZ - start.z;
    const dist = Math.hypot(dx, dz);
    const flightTime = THREE.MathUtils.clamp(dist / 13.5, 0.55, 1.35);
    const gravity = 19.5;
    const endY = targetTowerId !== undefined ? this.groundY(targetX, targetZ) + 1.2 : this.playerPos.y + 0.9;
    const vx = dx / flightTime;
    const vz = dz / flightTime;
    const vy = (endY - start.y + 0.5 * gravity * flightTime * flightTime) / flightTime;

    const color = new THREE.Color(acidSpec.colorHex);
    const mesh = new THREE.Mesh(this.geoAcid, this.getAcidProjMat(acidSpec.effect));
    mesh.scale.set(1.05, 0.92, 1.18);
    mesh.position.copy(start);
    this.gameplayGroup.add(mesh);
    this.projectiles.push({
      mesh,
      pos: start,
      vel: new THREE.Vector3(vx, vy, vz),
      life: 0,
      maxLife: flightTime + 0.85,
      damage: targetTowerId !== undefined ? 34 : acidSpec.directDamage,
      fromPlayer: false,
      isEnemyAcid: true,
      acidSpec,
      gravity,
      targetTowerId,
      pierceLeft: 1,
      hitIds: new Set(),
      color,
    });
  }

  private fireEnemyProjectile(a: AlienEntity): void {
    const start = this.muzzleOf(a, a.flying ? 2.2 : 1.8);
    const target = this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const dir = target.sub(start).normalize();
    const acidSpec = this.getAcidSpecForSpecies(a.species);
    const color = new THREE.Color(acidSpec.colorHex);
    const mesh = new THREE.Mesh(this.geoAcid, this.getAcidProjMat(acidSpec.effect));
    mesh.scale.setScalar(a.species === 'matriarch' ? 1.2 : 0.92);
    mesh.position.copy(start);
    this.gameplayGroup.add(mesh);
    this.projectiles.push({
      mesh,
      pos: start,
      vel: dir.multiplyScalar(17),
      life: 0,
      maxLife: 2.2,
      damage: acidSpec.directDamage,
      fromPlayer: false,
      isEnemyAcid: true,
      acidSpec,
      pierceLeft: 1,
      hitIds: new Set(),
      color,
    });
  }

  private damageTower(tw: TowerEntity, amount: number, attacker?: AlienEntity): void {
    tw.hp -= amount;
    tw.hitFlash = 1.0;
    this.spawnBurst(tw.pos.x + (Math.random() - 0.5) * 1.1, tw.pos.y + 1.25, tw.pos.z + (Math.random() - 0.5) * 1.1, 6, '#ffb84d', 6.5);
    this.sound.playTowerHit(tw.pos);
    if (tw.hp <= 0) {
      if (this.removeHighlightTowerRef === tw) this.clearRemoveHighlight();
      const idx = this.towers.indexOf(tw);
      if (idx >= 0) this.towers.splice(idx, 1);
      if (this.aimedTowerId === tw.id) this.markAimedTower(null);
      if (this.hoveredRemoveTowerId === tw.id) this.hoveredRemoveTowerId = null;
      this.gameplayGroup.remove(tw.rig.root);
      tw.ammoCounter?.dispose();
      disposeTowerRig(tw.rig);
      this.spawnShockwave(tw.pos.x, tw.pos.y + 0.35, tw.pos.z, 4.4, '#ff7b38', 0.45);
      this.spawnBurst(tw.pos.x, tw.pos.y + 1.3, tw.pos.z, 22, '#ff9d42', 11);
      this.sound.playTowerDestroy(tw.pos);
      this.recoilShake = Math.max(this.recoilShake, 0.65);
      this.showBanner(`${TOWER_MAP[tw.type].name} destroyed`, '#ff5c72');
      this.syncPathfinder();
      this.emitHud();
    } else if (attacker && tw.type === 'barricade' && tw.tier >= 2 && this.mods.barricadeThorns > 0) {
      const awayX = attacker.pos.x - tw.pos.x;
      const awayZ = attacker.pos.z - tw.pos.z;
      const awayL = Math.hypot(awayX, awayZ) || 1;
      this.damageAlien(attacker, this.mods.barricadeThorns * 0.4, false, false, 'tower', tw, {
        kind: 'barricade',
        dirX: awayX / awayL,
        dirZ: awayZ / awayL,
      });
    }
  }

  private applyCoreDamage(dmg: number): void {
    let rem = dmg * DIFFICULTY_MAP[this.difficulty].coreDamage;
    if (this.coreShield > 0) {
      const absorbed = Math.min(this.coreShield, rem);
      this.coreShield -= absorbed;
      rem -= absorbed;
    }
    this.coreHp = Math.max(0, this.coreHp - rem);
    if (rem > 0) this.siege?.scratched();
    this.coreDamageFlash = 1.0;
    this.coreBreachTimer = 2.5;
    this.damageFlash = 0.6;
    this.recoilShake = 0.85;
    if (this.coreHp <= 0 && !this.gameOver) {
      this.gameOver = true;
      this.hasActiveRun = false;
      // Losing costs the wave, not the campaign
      if (this.waveCheckpoint) {
        writeSaveGame(this.waveCheckpoint);
        this.savedGameSummary = buildSaveSummary(this.waveCheckpoint);
      } else {
        this.savedGameSummary = null;
        clearSaveGame();
      }
      this.radio.clear();
      this.radio.say('defeat', 'story');
      this.playDefeat();
      this.sound.musicStinger('defeat');
      this.sound.playPatchChirp('hurt');
    }
    this.emitHud();
  }

  private getAlienMassInv(species: AlienSpeciesId): number {
    if (ALIEN_SPECIES[species].rooted) return 0;
    switch (species as WalkingId) {
      case 'drone':
        return 1.35;
      case 'stalker':
        return 0.95;
      case 'squid':
        return 1.15;
      case 'spitter':
        return 0.85;
      case 'juggernaut':
        return 0.28;
      case 'matriarch':
        return 0.16;
    }
  }

  private hitTestCorpseSegment(
    a: AlienEntity,
    p0: THREE.Vector3,
    dir: THREE.Vector3,
    segLen: number,
    extraRad: number,
    outHit: THREE.Vector3
  ): boolean {
    if (a.corpseDeposited || a.corpseCarriedBy !== null) return false;
    a.rig.body.getWorldPosition(this.tmpV4);
    const bx = this.tmpV4.x;
    const by = Math.max(a.corpseY + 0.16, this.tmpV4.y);
    const bz = this.tmpV4.z;

    const segT =
      segLen > 0.0001
        ? THREE.MathUtils.clamp((bx - p0.x) * dir.x + (by - p0.y) * dir.y + (bz - p0.z) * dir.z, 0, segLen)
        : 0;
    const cx = p0.x + dir.x * segT;
    const cy = p0.y + dir.y * segT;
    const cz = p0.z + dir.z * segT;

    const horizRad = a.corpseRadius + extraRad;
    const vertRad = Math.max(0.42, a.corpseHeight * 0.68) + extraRad * 0.7;
    const dx = (cx - bx) / horizRad;
    const dy = (cy - by) / vertRad;
    const dz = (cz - bz) / horizRad;
    if (dx * dx + dy * dy + dz * dz <= 1.0) {
      outHit.set(cx, cy, cz);
      return true;
    }
    return false;
  }

  private applyCorpseHitImpulse(
    a: AlienEntity,
    kind: HitReactionKind,
    dirX: number,
    dirZ: number,
    strength = 1.0,
    opts?: { dt?: number; continuous?: boolean }
  ): void {
    if (!a.dead || a.corpseDeposited || a.corpseCarriedBy !== null) return;
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.0001) return;
    const wx = dirX / len;
    const wz = dirZ / len;

    const massInv = this.getAlienMassInv(a.species);
    const continuous = Boolean(opts?.continuous);
    const ldt = continuous ? Math.min(0.05, Math.max(0.004, opts?.dt ?? 0.016)) : 1;

    let slide = 1.45;
    let ragdoll = 0.85;
    let upKick = 0.55;
    let flash = 0.12;

    switch (kind) {
      case 'shotgun':
        slide = 0.85;
        ragdoll = 0.55;
        upKick = 0.36;
        flash = 0.1;
        break;
      case 'bullet':
        slide = 1.55;
        ragdoll = 0.88;
        upKick = 0.55;
        flash = 0.12;
        break;
      case 'plasma':
        slide = 1.15;
        ragdoll = 0.68;
        upKick = 0.42;
        flash = 0.12;
        break;
      case 'sentry':
        slide = 0.72;
        ragdoll = 0.46;
        upKick = 0.25;
        flash = 0.08;
        break;
      case 'laser':
        slide = 7.5 * ldt;
        ragdoll = 0.42;
        upKick = 0;
        flash = 0.1;
        break;
      case 'saw':
        slide = 2.4;
        ragdoll = 1.15;
        upKick = 0.7;
        flash = 0.14;
        break;
      case 'flame':
        slide = 0.65;
        ragdoll = 0.35;
        upKick = 0.15;
        flash = 0.06;
        break;
      case 'cryo':
        slide = 2.3;
        ragdoll = 1.1;
        upKick = 0.85;
        flash = 0.14;
        break;
      case 'singularity':
        slide = continuous ? 10.5 * ldt : 3.6;
        ragdoll = continuous ? 0.55 : 1.45;
        upKick = continuous ? 0 : 1.25;
        flash = continuous ? 0.08 : 0.18;
        break;
      case 'rail':
        slide = 3.2;
        ragdoll = 1.35;
        upKick = 0.95;
        flash = 0.18;
        break;
      case 'slam':
        ragdoll = 1.9;
        upKick = 1.3;
        flash = 0;
        break;
      default:
        break;
    }

    const eff = massInv * strength;
    a.vel.x += wx * slide * eff;
    a.vel.z += wz * slide * eff;

    // Keep corpse slides grounded and weighty (never launch across the arena)
    const maxV = a.species === 'matriarch' ? 1.8 : a.species === 'juggernaut' ? 2.6 : 5.2;
    const vSq = a.vel.x * a.vel.x + a.vel.z * a.vel.z;
    if (vSq > maxV * maxV) {
      const s = maxV / Math.sqrt(vSq);
      a.vel.x *= s;
      a.vel.z *= s;
    }

    const cy = Math.cos(a.yaw);
    const sy = Math.sin(a.yaw);
    this.tmpV4.set(wx * cy - wz * sy, 0, wx * sy + wz * cy);
    applyAlienRagdollImpulse(a.rig, this.tmpV4, {
      strength: ragdoll * Math.max(0.28, massInv) * strength,
      upKick: upKick * Math.max(0.25, massInv) * strength,
      flash,
      continuous,
      dt: opts?.dt,
    });
  }

  private applyAlienHitImpulse(a: AlienEntity, impulse?: HitImpulseInfo, source: 'player' | 'tower' = 'tower'): void {
    const kind = impulse?.kind ?? 'generic';
    const str = impulse?.strength ?? 1.0;
    const massInv = this.getAlienMassInv(a.species);
    const eff = massInv * str;
    const heavyOrBoss = a.species === 'juggernaut' || a.species === 'matriarch';
    // Towers never push aliens back (except light/medium slip under the "Fresh wax" order);
    // character weapons keep their punchy shove on light/medium aliens, while heavies & bosses hold their ground.
    const canPush = !heavyOrBoss && (source === 'player' || this.rules.waxed);
    const pushScale = source === 'player' ? 1.0 : 0.65;

    // Resolve horizontal world impulse direction (fallback: away from player)
    let wx = impulse?.dirX ?? 0;
    let wz = impulse?.dirZ ?? 0;
    const wLen = Math.hypot(wx, wz);
    if (wLen > 0.001) {
      wx /= wLen;
      wz /= wLen;
    } else if (kind !== 'ceil_crusher' && kind !== 'burn' && kind !== 'generic') {
      wx = Math.sin(a.yaw) * -1;
      wz = Math.cos(a.yaw) * -1;
    }

    // Transform world impulse direction into the alien's local space (mesh faces +Z when yaw = 0)
    const cy = Math.cos(a.yaw);
    const sy = Math.sin(a.yaw);
    const lx = wx * cy - wz * sy;
    const lz = wx * sy + wz * cy;

    // Soft-saturate visual recoil so rapid turret fire produces a weighty shudder instead of pinning the torso backward
    const pitchHeadroom = Math.max(0.08, 1 - Math.abs(a.recoilPitch) / 0.62);
    const rollHeadroom = Math.max(0.08, 1 - Math.abs(a.recoilRoll) / 0.58);
    const posHeadroom = Math.max(0.08, 1 - Math.hypot(a.recoilX, a.recoilZ) / 0.36);
    const rapidDamp = kind === 'sentry' && heavyOrBoss ? 0.45 : 1.0;

    const addPush = (power: number, mult = eff) => {
      if (!canPush) return;
      a.vel.x += wx * power * mult * pushScale;
      a.vel.z += wz * power * mult * pushScale;
    };
    const addAngular = (power: number) => {
      a.recoilPitchVel += lz * power * eff * pitchHeadroom * rapidDamp;
      a.recoilRollVel += -lx * power * eff * rollHeadroom * rapidDamp;
    };
    const addLocalOffset = (power: number) => {
      a.recoilVx += lx * power * eff * posHeadroom * rapidDamp;
      a.recoilVz += lz * power * eff * posHeadroom * rapidDamp;
    };
    const setTint = (hex: number, amount: number) => {
      a.hitTintHex = hex;
      a.hitTint = Math.max(a.hitTint, Math.min(0.32, amount));
    };

    switch (kind) {
      case 'ceil_crusher': {
        a.recoilY = -0.18;
        a.recoilYVel = -4.5;
        a.recoilRollVel = (Math.random() - 0.5) * 2.2 * Math.min(1, massInv);
        a.rig.hitFlash = Math.max(a.rig.hitFlash, 0.3);
        const canCrushPin =
          a.ccImmuneTimer <= 0 &&
          a.stunTimer <= 0 &&
          a.pinTimer <= 0 &&
          a.crushPhase === 'none';
        if (canCrushPin) {
          // Smash straight to the floor, pin flat while the slab sits down, then get back up!
          a.vel.set(0, 0, 0);
          a.recoilX = 0;
          a.recoilZ = 0;
          a.recoilVx = 0;
          a.recoilVz = 0;
          a.recoilPitchVel = 0;
          a.crushPhase = 'slamming';
          a.crushTimer = 0;
          a.crushRecover = 0;
          const numbStep = a.species === 'matriarch' ? 0.34 : a.species === 'juggernaut' ? 0.28 : 0.16;
          a.numb = Math.min(0.65, a.numb + (1 - a.numb) * numbStep);
          a.ccImmuneTimer = this.ccImmuneDuration(a.species);
          if (a.ai.intent === 'leap' || a.ai.intent === 'leap_windup') {
            a.ai.intent = 'advance';
            a.ai.intentTimer = 0;
          }
        }
        break;
      }
      case 'spikes':
        // Floor spikes impale & pop upward, arresting horizontal charge
        a.vel.multiplyScalar(0.25);
        a.recoilYVel = Math.max(a.recoilYVel, 6.2 * Math.max(0.45, eff));
        a.recoilPitchVel -= 6.5 * eff * pitchHeadroom;
        a.recoilRollVel += (Math.random() - 0.5) * 3.0 * eff * rollHeadroom;
        a.rig.hitFlash = Math.max(a.rig.hitFlash, 0.28);
        break;
      case 'rail':
        // Dramatic torso snap-back (visual recoil only on bosses/towers, slip on Fresh wax)
        addPush(9.5, Math.max(0.32, eff));
        addAngular(10.5);
        addLocalOffset(4.8);
        a.recoilYVel += 2.2 * eff;
        setTint(0xff4d8a, 0.26);
        a.rig.hitFlash = Math.max(a.rig.hitFlash, 0.35);
        break;
      case 'shotgun':
        // Heavy pellet kick, capped slightly so 7 pellets sum into a punchy blast
        addPush(2.1);
        addAngular(3.1);
        addLocalOffset(1.45);
        a.rig.hitFlash = Math.max(a.rig.hitFlash, 0.22);
        break;
      case 'bullet':
        addPush(2.4);
        addAngular(3.4);
        addLocalOffset(1.6);
        a.rig.hitFlash = Math.max(a.rig.hitFlash, 0.20);
        break;
      case 'plasma':
        addPush(1.45);
        addAngular(2.1);
        addLocalOffset(0.95);
        setTint(0x28ffb8, 0.16);
        break;
      case 'sentry':
        // Steady hailstone micro-flinches while aliens push through sentry fire
        addPush(1.35);
        addAngular(1.8);
        addLocalOffset(0.8);
        a.rig.hitFlash = Math.max(a.rig.hitFlash, 0.12);
        break;
      case 'laser': {
        // Continuous thermal beam pressure drag (no strobe!)
        const ldt = Math.min(0.05, impulse?.dt ?? 0.016);
        addPush(9.0 * ldt);
        addAngular(14.0 * ldt);
        addLocalOffset(6.5 * ldt);
        a.recoilRollVel += (Math.random() - 0.5) * 8.0 * ldt * eff * rollHeadroom;
        setTint(0xff4a72, 0.16);
        break;
      }
      case 'ceil_laser':
        // Overhead thermal beam presses the target downward toward the deck
        a.recoilYVel -= 4.2 * Math.max(0.45, eff);
        a.recoilPitchVel -= 3.8 * eff * pitchHeadroom;
        addPush(2.0);
        setTint(0xff3870, 0.20);
        break;
      case 'saw':
        // Sharp tangential slice flinch along the saw's flight direction
        addPush(5.8);
        addAngular(6.8);
        addLocalOffset(3.2);
        a.recoilYVel += 1.1 * eff;
        a.rig.hitFlash = Math.max(a.rig.hitFlash, 0.24);
        break;
      case 'flame':
        // Heat-wave flinch (burnWrithe handles cowering/ember glow)
        addPush(3.4);
        addAngular(2.6);
        addLocalOffset(1.2);
        break;
      case 'cryo':
        // Radial frost blast jolt
        addPush(5.2);
        addAngular(5.0);
        addLocalOffset(2.1);
        setTint(0x5ee0ff, 0.24);
        break;
      case 'arc':
        // Crisp electrical jolt (arc stun visual handled by electrocute + blue glow)
        addPush(1.4);
        a.recoilRollVel += (Math.random() < 0.5 ? -1 : 1) * 4.2 * eff * rollHeadroom;
        a.recoilPitchVel -= 2.2 * eff * pitchHeadroom;
        break;
      case 'singularity':
        // Violent collapse blast outward from the singularity center
        addPush(10.5, Math.max(0.35, eff));
        addAngular(9.0);
        addLocalOffset(4.0);
        a.recoilYVel += 2.6 * eff;
        setTint(0xc864ff, 0.26);
        break;
      case 'barricade':
        addPush(2.8);
        addAngular(3.2);
        setTint(0x4ae8ff, 0.18);
        break;
      case 'burn':
        // Ambient DoT tick: zero white flash or sudden jolt!
        break;
      case 'generic':
        addAngular(2.2);
        break;
    }

    // Cap accumulated velocity & spring speeds so rapid fire stays weighty and readable
    const maxV = a.species === 'matriarch' ? 4.5 : a.species === 'juggernaut' ? 6.5 : 14;
    const vSq = a.vel.x * a.vel.x + a.vel.z * a.vel.z;
    if (vSq > maxV * maxV) {
      const s = maxV / Math.sqrt(vSq);
      a.vel.x *= s;
      a.vel.z *= s;
    }
    a.recoilPitchVel = THREE.MathUtils.clamp(a.recoilPitchVel, -9.5, 9.5);
    a.recoilRollVel = THREE.MathUtils.clamp(a.recoilRollVel, -9.0, 9.0);
    a.recoilVx = THREE.MathUtils.clamp(a.recoilVx, -4.5, 4.5);
    a.recoilVz = THREE.MathUtils.clamp(a.recoilVz, -4.5, 4.5);
  }

  private damageAlien(
    a: AlienEntity,
    rawAmount: number,
    ignoreArmor: boolean,
    isCrit: boolean,
    source: 'player' | 'tower',
    sourceTower?: TowerEntity,
    impulse?: HitImpulseInfo
  ): void {
    if (a.dead) return;
    const rooted = ALIEN_SPECIES[a.species].rooted ?? false;
    /** What gets through the horn of something rooted, at this moment */
    const worth = rooted ? ((this.mission ?? this.siege)?.worth(a, source === 'tower') ?? 0) : 1;
    if (worth === 0) {
      if (source === 'player' && this.mission?.asleep(a)) this.hintAsleep();
      return;
    }
    let dmg = (ignoreArmor ? rawAmount : rawAmount * (1 - a.armor)) * worth;

    // Tactical Juggernaut frontal brace! Grants extra damage reduction from front hemisphere: 
    // rewarding players for flanking its glowing rear magma vents or hitting with ceiling beams.
    const fromX = source === 'player' ? this.playerPos.x : sourceTower ? sourceTower.pos.x : undefined;
    const fromZ = source === 'player' ? this.playerPos.z : sourceTower ? sourceTower.pos.z : undefined;
    if (a.ai.braceActive && !ignoreArmor && fromX !== undefined && fromZ !== undefined) {
      const toSrcX = fromX - a.pos.x;
      const toSrcZ = fromZ - a.pos.z;
      const tsLen = Math.hypot(toSrcX, toSrcZ) || 1;
      const frontDot = (Math.sin(a.yaw) * toSrcX + Math.cos(a.yaw) * toSrcZ) / tsLen;
      if (frontDot > 0.25) {
        dmg *= 0.62;
        if (Math.random() < 0.45) {
          this.spawnBurst(a.pos.x + Math.sin(a.yaw) * 1.1, a.pos.y + 1.5, a.pos.z + Math.cos(a.yaw) * 1.1, 3, '#ffbb55', 4.5);
        }
      }
    }

    const ccActive = a.slowTimer > 0 || a.stunTimer > 0 || a.pinTimer > 0 || a.crushPhase !== 'none';
    if (source === 'player') this.shift.touch(a);
    else dmg *= this.shift.worth(a);
    if (ccActive && source === 'player') dmg *= this.mods.weakpointStunBonus;
    else if (a.slowTimer > 0 && a.stunTimer > 0) dmg *= this.mods.thermalShockMult;

    let crit = isCrit;
    if (source === 'player' && !crit && Math.random() < this.mods.critChance) {
      crit = true;
      dmg *= this.mods.critMult;
    }

    dmg = Math.max(1, dmg);
    a.hp -= dmg;
    if (this.rules.share > 0 && dmg >= 6 && !rooted && !this.replying) this.replyToAll(a, dmg * this.rules.share, source, sourceTower);
    const hitKind = impulse?.kind ?? 'generic';
    const hitKey =
      impulse?.key ??
      (hitKind === 'slam' ? 'slam' : hitKind === 'blast' && source === 'player' ? 'grenade' : sourceTower ? sourceTower.type : source === 'player' ? 'gun' : '');
    if (hitKey) markHit(a.hitLedger, hitKey, this.elapsed);
    a.sinceHit = 0;
    a.revealTimer = Math.max(a.revealTimer, 2.4);
    if (!impulse?.fromContinuous && impulse?.kind !== 'burn') {
      a.flashTimer = 0.08;
    }
    const flightVel = a.launch ? this.tmpLaserDir.copy(a.vel) : null;
    if (!rooted) this.applyAlienHitImpulse(a, impulse, source);
    if (flightVel) a.vel.copy(flightVel);
    notifyAlienAIHit(a.ai, dmg, a.maxHp, fromX, fromZ);

    if (sourceTower) sourceTower.damageDealt += dmg;
    if (source === 'player') {
      this.hitMarker = 1.0;
      this.hitMarkerCrit = crit;
      this.sound.playAlienHit(crit);
      const slot = this.floatingTextSeq++ & 7;
      const fan = XenocryptEngine.DAMAGE_TEXT_FAN[slot];
      const e = this.camera.matrixWorld.elements;
      let rx = e[0];
      let rz = e[2];
      const rLen = Math.hypot(rx, rz);
      if (rLen > 1e-4) {
        rx /= rLen;
        rz /= rLen;
      } else {
        rx = 1;
        rz = 0;
      }
      const lateral = (fan + (Math.random() - 0.5) * 0.2) * 0.72;
      const baseY = rooted ? this.alienAimY(a) + 1.2 : a.pos.y + (a.flying ? 3.2 : ALIEN_SPECIES[a.species].height * 0.9) + a.hoverY;
      this.floatingTexts.push({
        worldPos: new THREE.Vector3(a.pos.x + rx * lateral, baseY + XenocryptEngine.DAMAGE_TEXT_LIFT[slot] * 0.65, a.pos.z + rz * lateral),
        text: `${Math.round(dmg)}`,
        // Grey: most of it slid off
        color: worth < 0.4 ? '#9a9a94' : crit ? '#ffd166' : ccActive ? '#7ef2ff' : '#ffffff',
        life: 0,
        maxLife: 0.82,
        crit,
        vx: rx * fan * 1.4,
        vy: 1.85 + (crit ? 0.5 : 0) + (slot % 3) * 0.28,
        vz: rz * fan * 1.4,
      });
    }

    if (a.hp <= 0 && rooted) {
      a.hp = 0;
      const end = (this.mission ?? this.siege)?.strikeDown(a) ?? 'dead';
      if (end === 'sent' && a.species === 'auntie') this.sewing.reach('excuse', 1);
      if (end === 'spared') return;
      this.payFor(a, hitKey, sourceTower);
      if (end === 'dead') {
        a.dead = true;
        this.sound.playAlienDie(true, a.pos);
      }
      return;
    }
    if (a.hp <= 0) this.fall(a, hitKey, sourceTower, source, impulse);
  }

  private replying = false;

  /** An order that hands every hard hit round to whoever stands close by */
  private replyToAll(a: AlienEntity, part: number, source: 'player' | 'tower', by?: TowerEntity): void {
    this.replying = true;
    let n = 0;
    for (const o of this.aliens) {
      if (o === a || o.dead || Math.abs(o.pos.x - a.pos.x) > 5 || Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) > 5 || !this.exposed(o)) continue;
      this.damageAlien(o, part, true, false, source, by, { kind: 'arc', dirX: o.pos.x - a.pos.x, dirZ: o.pos.z - a.pos.z, strength: 0.4 });
      if (++n >= 8) break;
    }
    this.replying = false;
  }

  /** Dies here and now. Without a `hitKey` nobody gets anything for it. */
  private fall(a: AlienEntity, hitKey: string | null, sourceTower?: TowerEntity, source: 'player' | 'tower' = 'tower', impulse?: HitImpulseInfo): void {
    {
      a.dead = true;
      this.mission?.forget(a);
      a.deathTimer = 0;
      a.corpseCarriedBy = null;
      a.corpseDeposited = false;
      const overPit = this.terrain.kindAt(a.pos.x, a.pos.z) === 'pit';
      const minFloorY = overPit ? this.pitFloor(a.pos.x, a.pos.y, a.pos.z) : this.corpseFloorY(a.pos.x, a.pos.z);
      const wasLaunched = a.launch !== null;
      a.corpseY = Math.max(minFloorY, a.pos.y + a.hoverY);
      a.corpseVelY = a.launch ? -a.launch.vy : 0;
      a.launch = null;
      a.rig.deathGroundY = 0;
      a.rig.root.rotation.order = 'XYZ';
      a.rig.root.rotation.x = 0;
      a.rig.root.rotation.z = 0;
      a.rig.root.position.set(a.pos.x, a.corpseY, a.pos.z);
      // Pass local-space knockback impulse direction from hit velocity (or away from player for weapon kills)
      let impulseLocal: THREE.Vector3 | undefined;
      const worldImp = this.tmpV1.set(0, 0, 0);
      if (a.vel.lengthSq() > 0.25) {
        worldImp.set(a.vel.x, 0, a.vel.z).normalize();
      } else if (source === 'player') {
        worldImp.set(a.pos.x - this.playerPos.x, 0, a.pos.z - this.playerPos.z);
        if (worldImp.lengthSq() > 0.01) worldImp.normalize();
      }
      if (worldImp.lengthSq() > 0.01) {
        // Transform horizontal world knockback into rig.root local space
        const cy = Math.cos(-a.yaw);
        const sy = Math.sin(-a.yaw);
        impulseLocal = this.tmpV2.set(
          worldImp.x * cy + worldImp.z * sy,
          0,
          -worldImp.x * sy + worldImp.z * cy
        );
      }
      triggerAlienDeathPose(a.rig, undefined, undefined, impulseLocal, {
        crushed: impulse?.kind === 'ceil_crusher',
      });
      // Initial death momentum is driven by the ragdoll's bodyVx/bodyVz; reserve a.vel for post-death hits
      if (!wasLaunched) a.vel.set(0, 0, 0);

      // Compute pile-up rest height if falling on top of other fallen enemies!
      const stack = this.computeCorpseStackTarget(a.pos.x, a.pos.z, a.corpseRadius, a.id);
      a.corpseRestY = stack.restY;
      a.pileTiltX = stack.tiltX;
      a.pileTiltZ = stack.tiltZ;

      // Safety cap so extreme endless surges auto-trigger cleanup drones
      const corpseCount = this.aliens.reduce((acc, x) => acc + (this.isLingeringCorpse(x) ? 1 : 0), 0);
      if (!this.mission && corpseCount >= XenocryptEngine.MAX_LINGERING_CORPSES && !this.cleanupSwarm.isAnyActive()) {
        this.cleanupSwarm.deploy();
      }

      const spec = ALIEN_SPECIES[a.species];
      if (hitKey !== null) this.payFor(a, hitKey, sourceTower);
      if (a.strain === 'volatile') this.volatileBursts.push({ x: a.pos.x, y: a.pos.y, z: a.pos.z, t: 0.16 });
      for (const m of a.fadeMats) (m as THREE.MeshStandardMaterial).opacity = 1;

      this.sound.playAlienDie(a.species === 'juggernaut' || a.species === 'matriarch', a.pos);
      if (
        this.mode === 'play' &&
        this.waveActive &&
        !this.mission &&
        (a.species === 'matriarch' || (this.spawnQueue.length === 0 && this.aliens.every((o) => o.dead)))
      ) {
        this.slowMo = a.species === 'matriarch' ? 1.6 : 0.9;
        this.sound.playCineSting('boom');
      }
      this.pathfinder.recordDeathAt(
        a.pos.x,
        a.pos.z,
        a.species === 'matriarch' ? 2.4 : a.species === 'juggernaut' ? 1.8 : a.species === 'drone' ? 0.65 : 1.1
      );
      if (!impulse?.drowned) this.spawnBurst(a.pos.x, a.pos.y + (a.flying ? 2.2 : 1.1) + a.hoverY, a.pos.z, a.species === 'matriarch' ? 28 : 14, spec.acidColor, 9);
      this.spawnDecal(a.pos.x, a.pos.z, spec.acidColor, a.species === 'matriarch' ? 2.4 : 1.15);
      if (a.species === 'matriarch' || a.species === 'juggernaut') {
        if (!impulse?.drowned) this.spawnShockwave(a.pos.x, a.pos.y + 0.3, a.pos.z, 6.2, spec.bioColor, 0.55);
        this.recoilShake = 1.0;
      }
    }
  }

  private get payRate(): number {
    return this.activeSector.mission ? 1 : PAY;
  }

  /** Scrap, score and the count of kills for one that is dead */
  private payFor(a: AlienEntity, hitKey: string, sourceTower?: TowerEntity): void {
    const spec = ALIEN_SPECIES[a.species];
    const bounty = Math.round(
      spec.bounty * this.mods.scrapMult * this.activeWaveBountyScale * (a.strain ? STRAINS[a.strain].bounty : 1) * this.rules.bounty * DIFFICULTY_MAP[this.difficulty].scrap * this.payRate
    );
    this.scrap += bounty;
    this.sectorScrapEarned += bounty;
    this.kills++;
    this.sectorKills++;
    this.combo++;
    this.comboTimer = 4.2;
    this.score += bounty * (10 + Math.min(20, this.combo));
    if (sourceTower) sourceTower.kills++;
    this.rewardKill(a, hitKey, bounty);
  }

  /** Sectors, maps and people, as they stand in this run */
  private countHeld(): void {
    this.countReading();
    this.sewing.reach('mender', MENDS.length - 1 - mendsLeft());
    this.sewing.reach('odd_jobs', ORDERS.filter((o) => SECTORS.some((s) => mapsOf(s.id).some((m) => isStamped(o.id, m.mapId)))).length);
    this.sewing.reach('decks', SECTORS.filter((s) => this.clearedSectors.has(s.id)).length);
    this.sewing.reach('full_round', SECTORS.reduce((n, s) => n + mapsOf(s.id).filter((m) => this.bestGrade.has(m.mapId)).length, 0));
    this.sewing.reach('table', CHARACTERS.filter((c) => c.joinsAfter === null || this.clearedSectors.has(c.joinsAfter)).length);
  }

  /** What a kill is worth on the quilt. Comes before the scrap for it, so that both are on one slip */
  private countKill(a: AlienEntity, last: string): void {
    const { sewing } = this;
    const by = hitBy(a.hitLedger, this.elapsed);
    sewing.add('thousand');
    if (a.species === 'matriarch') sewing.reach('mothers_day', 1);
    if (last === 'pit') {
      sewing.add('wet_floor');
      if (by.includes('mag_plate')) sewing.reach('sender', 1);
    } else if (a.launch !== null && last !== 'slam') sewing.add('skeet');
    if (last === 'ceil_crusher' && by.includes('cryo')) sewing.reach('crushed_ice', 1);
    if (by.length >= 5) sewing.reach('housekeeping', 1);
    if (this.combo >= 60) sewing.reach('deep_clean', 1);
  }

  /** One more on the quilt */
  private sewnOn(p: PatchDef): void {
    this.sectorSewn.push(p.id);
    this.comboFeed.push({ id: ++this.comboFeedId, award: { title: p.name, detail: '', color: '#ffd98a', scrap: 0 }, until: this.elapsed + 6.5, patch: p.id });
    if (this.comboFeed.length > 4) this.comboFeed.shift();
    this.sound.playSewing();
    this.radio.say(sewnCount() === PATCHES.length ? 'last_patch' : 'first_patch');
  }

  /** Combo and streak bonuses for one kill */
  private rewardKill(a: AlienEntity, last: string, bounty: number): void {
    if (this.mode !== 'play') return;
    this.countKill(a, last);
    const award = scoreKill(a.hitLedger, last, a.launch !== null, bounty, this.elapsed, this.shift.def.shortName);
    if (award) {
      this.grantAward(award);
      this.sound.playComboSting(Math.min(4, a.hitLedger.size - 1));
      this.floatingTexts.push({
        worldPos: new THREE.Vector3(a.pos.x, a.pos.y + 2.6, a.pos.z),
        text: `+${award.scrap}◆`,
        color: award.color,
        life: 0,
        maxLife: 1.1,
        crit: true,
      });
    }
    const streak = streakAt(this.combo);
    if (streak) {
      this.grantAward(streak);
      this.sound.playComboSting(4);
    }
  }

  private grantAward(full: ComboAward): void {
    const award = { ...full, scrap: Math.round(full.scrap * this.payRate) };
    this.scrap += award.scrap;
    this.sectorScrapEarned += award.scrap;
    this.score += award.scrap * 25;
    const same = this.comboFeed.find((f) => f.award.title === award.title && f.until > this.elapsed);
    if (same) {
      same.award = { ...award, scrap: same.award.scrap + award.scrap };
      same.until = Math.max(same.until, this.elapsed + 3.4);
      return;
    }
    this.comboFeed.push({ id: ++this.comboFeedId, award, until: this.elapsed + 3.4 });
    if (this.comboFeed.length > 4) this.comboFeed.shift();
  }

  private createLaunchTraps(): LaunchTraps {
    return new LaunchTraps({
      aliens: () => this.aliens,
      exposed: (a) => this.exposed(a),
      scatter: (x, y, z, radius, push, byPlayer) => {
        this.loose?.blast(x, y, z, radius, push * 0.8, byPlayer ? 'player' : 'other');
        const wet = this.liquidSplash.fillAt(x, z);
        const level = wet ? this.terrain.heightAt(x, z) : 0;
        if (wet) this.liquidSplash.blast(wet, x, level, z, radius, Math.max(0, y - level));
        const at = new THREE.Vector3(x, y, z);
        for (const b of (this.dungeon as SectorDungeonVisuals).balloons ?? []) if (b.blast(at, radius * 2.5, 6) > 1) this.sound.playBalloon(at);
        for (const bell of this.sectorDungeon?.bells ?? []) bell.blast(at, radius * 2, 5);
        this.siege?.boats.blast(x, y, z, radius, this.sectorDungeon?.lake);
        this.blastAcidPods(x, y, z, radius * 1.35);
        this.life?.startle(x, y, z, 16);
        this.splatterScenery(x, y, z, radius);
      },
      towers: () => this.towers,
      terrain: () => this.terrain,
      railDistance: (x, z, y0, y1, reach) => this.pathfinder.railDistance(x, z, y0, y1, reach),
      pushOutOfRailings: (x, z, radius, y, bodyHeight) => this.pathfinder.pushOutOfRailings(x, z, radius, y, bodyHeight),
      now: () => this.elapsed,
      sound: this.sound,
      parent: this.gameplayGroup,
      damage: (a, amount, source, tower, hit) => this.damageAlien(a, amount, false, false, source, tower, hit),
      stun: (a, duration, scaled) => this.applyHardCC(a, 'stun', duration, scaled),
      mark: (a, key) => markHit(a.hitLedger, key, this.elapsed),
      burst: (x, y, z, n, hex, speed) => this.spawnBurst(x, y, z, n, hex, speed),
      ring: (x, y, z, r, hex, life) => this.spawnShockwave(x, y, z, r, hex, life),
      puff: (pos, normal, n, hex, s0, s1, speed, life, opacity, rise, additive) =>
        this.spawnPuff(pos, normal, n, hex, s0, s1, speed, life, opacity, rise, additive),
      flame: (x, y, z, size) => this.fire.stand(x, y, z, size),
      scorch: (x, z, scale) => {
        if (!this.terrain.isWalkable(x, z)) return;
        this.spawnSurfaceMark(
          new THREE.Vector3(x, this.terrain.heightAt(x, z), z),
          new THREE.Vector3(...this.terrain.normalAt(x, z)),
          this.tex.scorchBurn,
          '#0c0908',
          scale * 2.2,
          14,
          { opacity: 0.8 }
        );
      },
      shakeAt: (x, z, amount) => {
        const d = Math.hypot(x - this.playerPos.x, z - this.playerPos.z);
        if (this.mode === 'play' && d < 34) this.recoilShake = Math.max(this.recoilShake, amount * (1 - d / 34));
      },
      hazard: (x, z, w) => this.pathfinder.recordHazardHitAt(x, z, w),
      grenadeDone: (x, y, z) => this.shift.grenadeWentOff(x, y, z),
      wallTrapSees: (tw, a) => this.wallTrapReaches(tw, a),
      pitFloor: (x, y, z) => this.pitFloor(x, y, z),
      swallowed: (a) => {
        const by = a.launch?.by;
        const fromPlayer = a.launch?.fromPlayer ?? false;
        const liquid = this.liquidSplash.fillAt(a.pos.x, a.pos.z);
        const speed = -(a.launch?.vy ?? 0);
        if (!liquid) this.sound.playAlienFall(a.pos);
        if (a.pos.y > this.terrain.heightAt(a.pos.x, a.pos.z) + 0.5) this.sound.playBodySlam(a.pos);
        this.damageAlien(a, a.hp + a.maxHp * 2, true, false, fromPlayer ? 'player' : 'tower', by, { kind: 'burn', key: 'pit', drowned: liquid !== null });
        if (liquid) this.liquidSplash.swallow(a, liquid, speed);
      },
    });
  }

  private volatileBursts: Array<{ x: number; y: number; z: number; t: number }> = [];

  /** Short fuse, so a chain of volatile drones ripples instead of vanishing at once */
  private updateVolatileBursts(dt: number): void {
    for (let i = this.volatileBursts.length - 1; i >= 0; i--) {
      const b = this.volatileBursts[i];
      b.t -= dt;
      if (b.t > 0) continue;
      this.volatileBursts.splice(i, 1);
      this.launchTraps.explode(b.x, b.y + 0.3, b.z, 3.9, 130 * this.activeWaveHpScale, 8, 'blast', '', undefined, false);
      this.spawnDecal(b.x, b.z, '#ffb21e', 2);
      for (const tw of [...this.towers]) {
        if (tw.mountKind === 'floor' && TOWER_MAP[tw.type].blocksGround && Math.hypot(tw.pos.x - b.x, tw.pos.z - b.z) < 4.4) this.damageTower(tw, 95);
      }
      if (this.playerPos.distanceTo(this.tmpV1.set(b.x, b.y, b.z)) < 3.8) {
        const dx = this.playerPos.x - b.x;
        const dz = this.playerPos.z - b.z;
        const l = Math.hypot(dx, dz) || 1;
        this.hurtPlayer(32, (dx / l) * 24, (dz / l) * 24);
      }
    }
  }

  private updateStrain(a: AlienEntity, dt: number): void {
    if (a.strain === 'alpha') {
      if (a.sinceHit > 3 && a.hp < a.maxHp) {
        a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.035 * dt);
        if (Math.random() < dt * 5) this.spawnBurst(a.pos.x, a.pos.y + 1.4, a.pos.z, 1, '#ff4458', 2);
      }
      return;
    }
    if (a.strain !== 'ghost') return;
    if (a.slowTimer > 0 || a.stunTimer > 0 || a.burnTimer > 0 || a.launch) a.revealTimer = Math.max(a.revealTimer, 1.2);
    else if (a.pos.distanceToSquared(this.playerPos) < 30) a.revealTimer = Math.max(a.revealTimer, 0.4);
    a.revealTimer = Math.max(0, a.revealTimer - dt);
    // Never fully gone: a faint shimmer gives it away to a sharp eye
    const target = a.revealTimer > 0 ? 1 : 0.07 + 0.05 * Math.max(0, Math.sin(this.elapsed * 2.3 + a.id));
    a.opacity = THREE.MathUtils.lerp(a.opacity, target, Math.min(1, dt * (target > a.opacity ? 9 : 2.6)));
    for (const m of a.fadeMats) (m as THREE.MeshStandardMaterial).opacity = a.opacity;
  }

  // ------------------------------------------------------------ cinematics

  private createCineHost(): CineHost {
    return {
      terrain: () => this.terrain,
      setFade: (v) => {
        if (this.cinePass) this.cinePass.uniforms.uFade.value = v;
      },
      setGlitch: (v) => {
        if (this.cinePass) this.cinePass.uniforms.uGlitch.value = v;
      },
      setPower: (v) => {
        this.cinePower = v;
      },
      say: (line) => void this.sound.say(line, 0.25),
      seconds: (line) => this.sound.voiceSeconds(line),
      prepare: (lines) => this.sound.prepareVoices(lines),
      remember: (beat) => this.radio.remember(beat),
      beep: () => this.sound.playPatchChirp('happy'),
      silence: () => this.sound.stopVoice(),
      sting: (name, heavy) => this.sound.playCineSting(name, heavy),
    };
  }

  public skipCinematic(): void {
    if (this.director.skip()) {
      this.sound.playUiClick();
      this.emitHud();
    }
  }

  /** PATCH stands by while the camera is elsewhere */
  private holdPlayer(dt: number): void {
    this.shift.dropString();
    this.laserBeamMesh.visible = false;
    this.laserBeamCore.visible = false;
    this.sound.updatePlayerLaser(false, false, 1);
    this.settlePlayerHeight(dt);
    // Somebody else moves him while a newcomer is introduced
    if (!this.director.id?.startsWith('joins_')) {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.updateAnim(this.elapsed, dt, 0, false, 0, true, 0);
    }
    this.hideBuildPreviews();
  }

  /** Back to the over-the-shoulder camera */
  private endCinematic(): void {
    this.cineAlarm = false;
    this.snapCameraNextFrame = true;
    this.hasLastPointer = false;
    this.leftMouseDown = false;
    this.keys.clear();
    this.emitHud();
  }

  /** Follows the flow field from a breach to the core, the way a drone would */
  private traceSwarmRoute(): { route: THREE.Vector3[]; breach: THREE.Vector3; into: THREE.Vector3 } {
    const [cx, cz] = this.getActiveCoreWorldCenter();
    const gate = sectorGates(this.activeSector)[0];
    let [x, z] = this.sGridToWorld(...gate.tiles[0]);
    const pts = [new THREE.Vector3(x, this.groundY(x, z), z)];
    for (let i = 0; i < 700 && Math.hypot(cx - x, cz - z) > 6; i++) {
      const st = this.pathfinder.getSteering(x, z, 'shortest', 0, 0.8);
      const l = Math.hypot(st.dx, st.dz);
      if (l < 0.01) break;
      x += (st.dx / l) * 0.9;
      z += (st.dz / l) * 0.9;
      if (i % 9 === 8) pts.push(new THREE.Vector3(x, this.groundY(x, z, pts[pts.length - 1].y), z));
    }
    // Round the corners off so the camera glides
    const route = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      return new THREE.Vector3((a.x + p.x * 2 + b.x) / 4, (a.y + p.y * 2 + b.y) / 4, (a.z + p.z * 2 + b.z) / 4);
    });
    return { route, breach: new THREE.Vector3(gate.x, gate.y, gate.z), into: new THREE.Vector3(gate.nx, 0, gate.nz) };
  }

  private playIntro(): void {
    this.exterior ??= new ExteriorSet(this.studioEnv?.texture ?? null);
    const { breach, into } = this.traceSwarmRoute();
    let crawlers: AlienEntity[] = [];
    // The first breach is torn open before the player's eyes
    this.cineSealed = true;
    this.refreshGates();
    this.radio.clear();
    this.director.play(
      introScene(this.cineHost, {
        patch: { pos: this.playerPos.clone(), yaw: this.playerYaw },
        breach,
        into,
        openBreach: () => {
          this.cineSealed = false;
          this.refreshGates(true);
        },
        spawnCrawlers: (n, ahead) => {
          for (let i = 0; i < n; i++) {
            const side = ((crawlers.length % 3) - 1) * 1.5 + Math.random() * 0.6 - 0.3;
            const far = 1.6 + i * ahead;
            const a = this.spawnAlien('drone', breach.x + into.x * far - into.z * side, breach.z + into.z * far + into.x * side);
            a.yaw = Math.atan2(into.x, into.z);
            crawlers.push(a);
          }
        },
        clearCrawlers: () => {
          for (const a of crawlers) {
            const i = this.aliens.indexOf(a);
            if (i < 0) continue;
            this.gameplayGroup.remove(a.rig.root);
            disposeAlienRig(a.rig);
            this.aliens.splice(i, 1);
          }
          crawlers = [];
        },
        alarm: (on) => {
          this.cineAlarm = on;
        },
        done: () => {
          this.cineSealed = false;
          this.endCinematic();
          this.radio.say('sector_airlock_intro', 'story');
          this.sound.playPatchChirp('curious');
        },
      })
    );
    this.emitHud();
  }

  /** Solaris explains the room, and whoever is on shift has an opinion */
  private briefOnRadio(): void {
    const { id } = this.activeSector;
    this.radio.say(this.activeSector.siege ? `map_${this.activeSector.mapId}_intro` : `sector_${id}_intro`, 'story');
    if (this.found.guns.length + this.found.traps.length > 0) this.radio.say(`gear_${id}_0`, 'story');
    this.radio.say(`${this.shift.who}_in_${id}`);
  }

  /**
   * What must not be missed is said between two waves, while nobody is shooting: the story of the sector before its
   * third wave, a word from whoever is on shift before the fourth. Asking twice does no harm.
   */
  private quietTalk(): void {
    if (this.mission || this.order || this.waveActive || this.mapCompleted) return;
    const { id, siege, waves } = this.activeSector;
    const wave = this.activeSectorWave;
    if (this.found.after.includes(wave - 1)) this.radio.say(`gear_${id}_${wave - 1}`, 'story');
    if (!siege && wave >= 3) this.radio.say(`sector_${id}_w3`, 'story');
    if (wave >= 4) this.radio.say(`${this.shift.who}_talk_${id}`);
    if (siege && wave >= waves.length) this.radio.say('sector_atrium_song', 'story');
  }

  /** Has the voices of this place fetched while nobody needs them yet */
  private fetchTalk(): void {
    const { id, mapId } = this.activeSector;
    const { who } = this.shift;
    const near = (beat: string): boolean => beat.startsWith(`sector_${id}_`) || beat.startsWith(`gear_${id}_`) || beat.startsWith(`map_${mapId}_`) || beat.startsWith(`${id}_won`) || beat.startsWith(`${who}_${id}_`) || beat === `${who}_in_${id}` || beat === `${who}_talk_${id}` || beat === `reel_${mapId}` || (this.activeSector.siege !== undefined && beat.startsWith(`${who}_siege_`));
    this.sound.prepareVoices(Object.entries(STORY_BEATS).flatMap(([beat, lines]) => (near(beat) ? lines : [])), false);
  }

  /** Said where there is no radio: on the pages of the deck plan, where it can be read as well */
  private sayAloud(beat: string): void {
    const line = STORY_BEATS[beat]?.[0];
    if (!line) return;
    this.sound.playRadioPing(line.speaker);
    this.sound.say(line, 0.22);
  }

  /** An exchange that is played again on the notes page */
  private again: { beat: string; lines: RadioMessage[]; next: number; left: number } | null = null;

  /** Plays an exchange once more; null: stops it */
  public replay(beat: string | null): void {
    if (this.again) this.sound.stopVoice();
    const lines = beat ? STORY_BEATS[beat] : undefined;
    this.again = beat && lines ? { beat, lines, next: 0, left: 0 } : null;
    if (lines) this.sound.prepareVoices(lines);
    this.emitHud();
  }

  private updateReplay(dt: number): void {
    const { again } = this;
    if (!again) return;
    if (this.mode !== 'staging') return this.replay(null);
    again.left -= dt;
    if (again.left > 0) return;
    const line = again.lines[again.next++];
    if (!line) return this.replay(null);
    if (again.next === 1) this.sound.playRadioPing(line.speaker);
    again.left = this.sound.voiceSeconds(line) + 0.3;
    this.sound.say(line, again.next === 1 ? 0.2 : 0);
  }

  private readonly onAir = { line: null as RadioMessage | null, held: false };

  /** One voice at a time: the film if there is one, the radio if there is not, and nobody in the menus */
  private updateRadio(dt: number): void {
    this.updateReplay(dt);
    const { onAir, radio, sound } = this;
    const film = this.director.active && !this.director.overRadio;
    const held = film || (this.mode !== 'play' && this.mode !== 'upgrades');
    if (held) {
      if (!onAir.held && onAir.line) {
        // A film has something to say itself by now
        if (!film) sound.stopVoice();
        radio.rewind();
      }
      onAir.held = true;
      onAir.line = null;
      return;
    }
    onAir.held = false;
    const line = radio.update(dt);
    if (line === onAir.line) return;
    onAir.line = line;
    if (!line) {
      sound.stopVoice();
      return;
    }
    const heard = sound.voiceSeconds(line) > 0;
    if (radio.opening || !heard) sound.playRadioPing(line.speaker);
    if (heard) sound.say(line, radio.opening ? 0.2 : 0);
  }

  /** Somebody new comes across the deck that has just been held. The report comes up when it is over */
  private playJoining(who: Newcomer): void {
    this.newcomer = null;
    const mine = this.shift.who === 'patch';
    const patch = mine ? this.playerRig : this.caretaker.body();
    const home = patch.root.position.clone();
    const body = this.bodyOf(who);
    const film = joiningScene(
      {
        cine: this.cineHost,
        terrain: () => this.terrain,
        near: this.playerPos.clone(),
        built: this.towers.filter((t) => t.pos.y < this.playerPos.y + 3).map((t) => ({ x: t.pos.x, z: t.pos.z })),
        newcomer: body,
        patch,
        armed: mine,
        step: (at, left, weight) => {
          this.sound.playFootstep(left, weight, who);
          const { heft } = CHARACTER_MAP[who];
          if (heft > 1.5) this.spawnPuff(at, this.yAxis, 2, '#8d8a84', 0.16 * heft, 0.6 * weight * heft, 0.5 * heft, 0.34, 0.13, 0.25);
        },
        slam: (at) => {
          this.sound.playDeckSlam();
          this.spawnPuff(at, this.yAxis, 14, '#8d8a84', 0.5, 3.4, 1.2, 0.5, 0.2, 0.3);
        },
      },
      who,
      () => {
        this.strike?.();
        this.sectorHeldTimer = 0.05;
        this.endCinematic();
      }
    );
    if (!film) {
      this.sectorHeldTimer = 0.05;
      return;
    }
    // Until the film is over
    this.sectorHeldTimer = 999;
    this.strike = () => {
      this.strike = null;
      film.strike();
      this.holdWeapon();
      body.root.visible = this.shift.who === who;
      patch.root.position.copy(home);
      this.playerRig.root.visible = true;
    };
    this.radio.clear();
    if (!mine) this.playerRig.root.visible = false;
    this.director.play(film.scene);
    this.emitHud();
  }

  /** How a landing ends. The report comes up when it is over */
  private playMissionEnd(): void {
    const sector = this.activeSector;
    this.radio.clear();
    // Until the scene is over. He mops before he says goodbye.
    this.sectorHeldTimer = 999;
    this.mopUp();
    const over = (): void => {
      this.sectorHeldTimer = 0.4;
      this.endCinematic();
    };
    if (sector.id === 'shore') {
      this.director.play(shoreEnding(this.cineHost, sector, over));
      return;
    }
    const view = this.guestView();
    const done = (): void => {
      this.exterior?.hideGuest();
      over();
    };
    if (sector.id === 'guest') this.director.play(guestEnding(this.cineHost, sector, view, done));
    else this.director.play(nurseryEnding(this.cineHost, sector, () => this.mission!.bucket.pos.clone(), view, done));
  }

  private playArrival(): void {
    const sector = this.activeSector;
    this.snapCameraNextFrame = true;
    this.updateGameplayCamera(0.0001);
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    const home = { pos: this.camera.position.clone(), look: this.camera.position.clone().addScaledVector(dir, 20), fov: this.settings.graphics.fov };
    this.bannerText = null;
    this.radio.clear();
    const settle = (): void => {
      this.endCinematic();
      this.briefOnRadio();
    };
    const tour = sector.mission?.arrival ?? sector.siege?.arrival;
    const land = (): void => this.director.play(tourArrival(this.cineHost, sector, tour!, MISSIONS.length, home, settle));
    if (tour && sector.id === 'guest') this.playCrumbFilm(land);
    else if (tour) land();
    else {
      const { route, breach, into } = this.traceSwarmRoute();
      this.director.play(arrivalScene(this.cineHost, sector, route, breach, into, home, settle));
    }
    this.emitHud();
  }

  /** First sight of a species or strain gets its own slow-motion moment */
  private maybeIntroduce(a: AlienEntity): void {
    // Not before there is something to be seen
    if (this.mission && !this.mission.exposed(a)) return;
    if (a.age < 1.5 || this.mode !== 'play' || this.director.active || this.introCooldown > 0) return;
    if (this.gameOver || this.victory || this.paused || this.playerDownTimer > 0 || this.tacticalCam || a.launch || !this.waveActive || this.siege?.leaving || a.species === 'heron') return;
    const key = a.strain ? `strain:${a.strain}` : a.species;
    if (this.seenIntros.has(key)) return;
    const scene = specimenScene(
      this.cineHost,
      a.species,
      a.strain,
      () => (a.dead ? null : { pos: new THREE.Vector3(a.pos.x, a.pos.y + a.hoverY + a.ai.airOffsetY, a.pos.z), yaw: a.yaw }),
      SPECIES_TAGLINES[a.species],
      () => this.endCinematic()
    );
    if (!scene) {
      this.introCooldown = 1.5;
      return;
    }
    this.seenIntros.add(key);
    if (a.strain) this.seenIntros.add(a.species);
    this.introCooldown = 9;
    a.revealTimer = 6;
    this.director.play(scene);
    this.emitHud();
  }

  private playDefeat(): void {
    const [cx, cz] = this.getActiveCoreWorldCenter();
    const core = new THREE.Vector3(cx, this.groundY(cx, cz), cz);
    this.director.play(
      defeatScene(
        this.cineHost,
        core,
        () => {
          if (this.mission) return;
          const a = Math.random() * Math.PI * 2;
          const r = 1.5 + Math.random() * 4;
          this.launchTraps.explode(cx + Math.cos(a) * r, core.y + 1 + Math.random() * 3, cz + Math.sin(a) * r, 5, 0, 9, 'blast', '', undefined, false);
        },
        () => {
          this.releaseInputForEndScreen();
          this.emitHud();
        },
        this.mission !== null
      )
    );
  }

  private useAbility(): void {
    if (this.playerDownTimer > 0 || this.tacticalCam || this.gameOver) return;
    if (this.shift.useAbility() === 'empty') this.sound.playError();
    else this.guide.did('ability');
    this.emitHud();
  }

  public toggleGuide(): void {
    this.guide.set(!this.guide.on);
    this.emitHud();
  }

  /** All damage to PATCH goes through here */
  private hurtPlayer(amount: number, knockX = 0, knockZ = 0, raw = false): void {
    if (this.playerDownTimer > 0 || this.mode !== 'play' || (!raw && this.dashTimer > 0.05)) return;
    this.playerHp -= raw ? amount : amount * DIFFICULTY_MAP[this.difficulty].playerDamage;
    this.playerTimeSinceDamage = 0;
    if (knockX !== 0 || knockZ !== 0) this.playerKnock.set(knockX, 0, knockZ);
    if (this.playerHp > 0) return;
    this.playerHp = 0;
    this.playerDownTimer = XenocryptEngine.REBOOT_SECONDS * this.gains.down;
    this.playerDowns++;
    this.leftMouseDown = false;
    this.shift.interrupt();
    this.selectBuild(null);
    this.sound.playPlayerDown();
    if (!this.playerUnder) this.spawnBurst(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z, 26, '#9fe8ff', 9);
    if (!this.playerUnder) this.spawnPuff(this.playerPos.clone().setY(this.playerPos.y + 1), this.yAxis, 5, '#2a2f33', 0.6, 2, 1.6, 1.4, 0.6, 1.6);
    this.radio.say(`${this.shift.who}_down${this.mission ? '_away' : ''}`, 'urgent');
    this.emitHud();
  }

  /** The liquid whoever is on shift went under in */
  private playerUnder: LiquidFill | null = null;

  /** How deep somebody floats who fell in `t` seconds ago: down, up once more, and then to the bottom */
  private static sunk(t: number): number {
    const { smoothstep } = THREE.MathUtils;
    return -1.15 * smoothstep(t, 0, 0.35) + 0.85 * smoothstep(t, 0.35, 1.1) + 0.08 * Math.sin(t * 5) * smoothstep(t, 0.9, 1.2) - 2.6 * smoothstep(t, 1.3, 3.6);
  }

  /** Runs while PATCH lies broken on the deck; true until he is back on his feet */
  private updatePlayerDown(dt: number): boolean {
    if (this.playerDownTimer <= 0) return false;
    this.playerDownTimer = Math.max(0, this.playerDownTimer - dt);
    const root = this.playerRig.root;
    const fallen = Math.min(1, (XenocryptEngine.REBOOT_SECONDS * this.gains.down - this.playerDownTimer) * 3.2);
    root.rotation.x = -1.35 * fallen * fallen;
    root.position.set(this.playerPos.x, this.playerPos.y + 0.25 * fallen, this.playerPos.z);
    this.playerRig.updateDown();
    if (this.playerUnder) {
      const t = XenocryptEngine.REBOOT_SECONDS * this.gains.down - this.playerDownTimer;
      root.position.y += XenocryptEngine.sunk(t);
      const { x, y, z } = this.playerPos;
      if (t > 0.6 && t < 4 && Math.random() < dt * 7) this.liquidSplash.bubble(this.playerUnder, x + Math.random() - 0.5, y, z + Math.random() - 0.5, 0.35 + Math.random() * 0.3);
    } else if (Math.random() < dt * 7) this.spawnBurst(this.playerPos.x, this.playerPos.y + 0.6, this.playerPos.z, 3, '#8fe6ff', 4);
    this.laserBeamMesh.visible = false;
    this.laserBeamCore.visible = false;
    this.sound.updatePlayerLaser(false, false, 1);
    if (this.playerDownTimer > 0) return true;
    const spawn = this.activeSector.playerSpawnTile;
    const [px, pz] = (this.mission ?? this.siege)?.spawnSpot() ?? this.sGridToWorld(spawn[0], spawn[1]);
    this.playerPos.set(px, this.groundY(px, pz), pz);
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.lastSafePos.copy(this.playerPos);
    this.playerKnock.set(0, 0, 0);
    this.playerHp = this.playerMaxHp;
    this.playerSlowTimer = 0;
    this.playerSlowAmount = 0;
    this.playerCorrodeTimer = 0;
    root.rotation.x = 0;
    this.playerUnder = null;
    this.sound.playPlayerReboot();
    this.spawnShockwave(px, this.playerPos.y + 0.2, pz, 5, '#56f2ff', 0.6);
    this.spawnBurst(px, this.playerPos.y + 1, pz, 22, '#9ff4ff', 8);
    this.emitHud();
    return false;
  }

  /** Seconds until its next blow or shot goes off, so that its body can draw back for it. Nothing if none is near. */
  private blowIn(a: AlienEntity, playerDist: number, atBarrier: boolean): number | undefined {
    if (this.mode !== 'play' || a.stunTimer > 0 || a.crushPhase !== 'none') return undefined;
    if (atBarrier) return a.meleeCooldown;
    if (this.playerDownTimer > 0) return undefined;
    const gap = playerDist - (a.radius + 0.9 + this.shift.def.radius);
    if (!a.flying && gap < 4 && Math.abs(this.playerPos.y - a.pos.y) <= 1.7) {
      // It begins on the way there
      const wait = Math.max(a.meleeCooldown, gap / ALIEN_SPECIES[a.species].speed);
      if (wait < 1) return wait;
    }
    if (a.attackCooldown > 1) return undefined;
    const lobs = a.ai.intent === 'artillery' && a.ai.artilleryReady;
    if (lobs || (a.ranged && a.pos.distanceTo(this.playerPos) < 22 && this.alienSeesPlayer(a))) return Math.max(0, a.attackCooldown);
    return undefined;
  }

  /**
   * How far its body turns from its way towards Patch (0 to 1): all the way for a blow at arm's length, less the further off
   * he is, and most of the way for a shot, from drawing back until the mouth has closed again.
   */
  private turnToPlayer(a: AlienEntity, playerDist: number): number {
    if (this.mode !== 'play' || this.playerDownTimer > 0 || a.stunTimer > 0 || a.crushPhase !== 'none' || playerDist < 0.3) return 0;
    let turn = 0;
    if (!a.flying && Math.abs(this.playerPos.y - a.pos.y) <= 1.7) {
      const gap = playerDist - (a.radius + 0.9 + this.shift.def.radius);
      turn = THREE.MathUtils.clamp(1.15 - gap / 2.2, 0, 1);
    }
    if (a.ranged && turn < 0.8 && playerDist < 22) {
      const since = (a.species === 'matriarch' ? 2.6 : 3.4) - a.attackCooldown;
      if ((a.attackCooldown < 0.8 || (since >= 0 && since < 0.35)) && this.alienSeesPlayer(a)) turn = 0.8;
    }
    return turn;
  }

  /** Claws and tails for anyone standing in the way */
  private tryAlienMelee(a: AlienEntity, playerDist: number): boolean {
    if (this.mode !== 'play' || this.playerDownTimer > 0 || a.flying || a.stunTimer > 0 || a.crushPhase !== 'none' || a.meleeCooldown > 0) return false;
    const { radius, steady } = this.shift.def;
    if (playerDist > a.radius + 0.9 + radius || Math.abs(this.playerPos.y - a.pos.y) > 1.7) return false;
    a.meleeCooldown = a.species === 'drone' ? 0.95 : a.species === 'juggernaut' ? 1.6 : 1.2;
    const dmg = a.species === 'matriarch' ? 46 : a.species === 'juggernaut' ? 34 : a.species === 'stalker' ? 19 : a.species === 'spitter' ? 14 : 9;
    const l = playerDist || 1;
    const push = (a.species === 'matriarch' ? 26 : a.species === 'juggernaut' ? 22 : 8) * steady;
    this.hurtPlayer(dmg, ((this.playerPos.x - a.pos.x) / l) * push, ((this.playerPos.z - a.pos.z) / l) * push);
    this.damageFlash = Math.max(this.damageFlash, 0.6);
    this.recoilShake = Math.max(this.recoilShake, dmg > 25 ? 0.7 : 0.35);
    this.sound.playPlayerClaw();
    if (this.playerHp > 0) this.sound.playPatchChirp('hurt');
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z, 7, '#ffd9a0', 6);
    return true;
  }

  /** A blast sends splinters into whatever stands round it */
  private splatterScenery(x: number, y: number, z: number, radius: number): void {
    const surfaces = this.sectorDungeon?.surfaces;
    if (!surfaces) return;
    const from = new THREE.Vector3(x, y + 0.7, z);
    // Against a wall it went off between the hull and the panelling
    const tight = 1 - this.terrain.wallDistance(x, z);
    if (tight > 0) {
      const [ax, az] = this.terrain.awayFromWall(x, z);
      from.x += ax * tight;
      from.z += az * tight;
    }
    const dir = new THREE.Vector3();
    const n = 20;
    for (let i = 0; i < n; i++) {
      const a = ((i + Math.random()) / n) * Math.PI * 2;
      dir.set(Math.cos(a), -0.15 + Math.random() * 0.75, Math.sin(a)).normalize();
      const touch = surfaces.touch(from, dir, radius * 1.15);
      if (touch) this.hits.hit(touch, 0.5 + 0.9 * (1 - touch.distance / (radius * 1.15)), '#ffc27a', i % 3 === 0);
    }
  }

  private getProjectileImpactKind(p: ProjectileEntity): ImpactKind {
    if (p.isEnemyAcid) return 'acid';
    if (p.isFlame) return 'flame';
    if (p.isSawBlade) return 'saw';
    if (p.isSentryBolt) return p.sourceTower?.tier === 3 ? 'plasma' : 'bullet';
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
      if (p.gravity) {
        p.vel.y -= p.gravity * dt;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.isSawBlade) p.mesh.rotation.y += dt * 22;
      if (p.isEnemyAcid) {
        p.mesh.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z);
        p.mesh.rotateZ(p.life * 5);
      }

      const stepVec = this.tmpV2.copy(p.pos).sub(prevPos);
      const stepDist = stepVec.length();
      const stepDir = stepDist > 0.0001 ? this.tmpV3.copy(stepVec).divideScalar(stepDist) : this.tmpV3.copy(p.vel).normalize();
      const skipOwnWall = p.sourceTower?.mountKind === 'wall' && p.life < 0.04;
      const surfaceHit = stepDist > 0.0001 && !skipOwnWall ? this.raycastWorldSurface(prevPos, stepDir, stepDist + 0.14) : null;
      const impactKind = this.getProjectileImpactKind(p);
      const hex = '#' + p.color.getHexString();
      if (p.fromPlayer && !p.isFlame) this.pokeBalloons(prevPos, stepDir, surfaceHit ? surfaceHit.distance : stepDist, THREE.MathUtils.clamp(p.damage * 0.03, 0.7, 4));
      if (p.fromPlayer && !p.isFlame) this.loose?.shot(prevPos, stepDir, surfaceHit ? surfaceHit.distance : stepDist, THREE.MathUtils.clamp(p.damage * 0.12, 2.5, 9));
      let hitAcidPod = false;
      if (p.fromPlayer) {
        const podDist = this.hitAcidPodsRay(prevPos, stepDir, surfaceHit ? surfaceHit.distance : stepDist + 0.25);
        if (podDist >= 0) hitAcidPod = true;
      }

      let remove = p.life >= p.maxLife || (hitAcidPod && p.pierceLeft <= 0 && !p.aoeRadius);
      let hitSurface = false;

      if (p.isEnemyAcid) {
        const acidSpec = p.acidSpec ?? ENEMY_ACID_SPECS.spitter;
        const { middle, radius: girth } = this.shift.def;
        const playerCenter = new THREE.Vector3(this.playerPos.x, this.playerPos.y + middle + 0.3, this.playerPos.z);
        if (p.pos.distanceTo(playerCenter) < 0.6 + girth) {
          if (acidSpec.directDamage > 0) {
            this.hurtPlayer(p.damage);
            this.damageFlash = 0.5;
            this.corrodeFlash = Math.max(this.corrodeFlash, 0.42);
            this.playerCorrodeTimer = Math.max(this.playerCorrodeTimer, 1.15);
            this.playerTimeSinceDamage = 0;
            this.sound.playPatchChirp('hurt');
            this.floatingTexts.push({
              worldPos: new THREE.Vector3(this.playerPos.x, this.playerPos.y + 2.35, this.playerPos.z),
              text: `-${p.damage}`,
              color: acidSpec.colorHex,
              life: 0,
              maxLife: 0.85,
              crit: false,
            });
          }
          if (acidSpec.directSlowAmount > 0) {
            this.playerSlowAmount = Math.max(this.playerSlowAmount, acidSpec.directSlowAmount);
            this.playerSlowTimer = Math.max(this.playerSlowTimer, acidSpec.directSlowDuration);
            this.playerSlowColor = acidSpec.colorHex;
            this.slowFlash = Math.max(this.slowFlash, 0.55);
            if (acidSpec.directDamage <= 0) {
              this.sound.playPatchChirp('curious');
            }
            this.floatingTexts.push({
              worldPos: new THREE.Vector3(
                this.playerPos.x,
                this.playerPos.y + (acidSpec.directDamage > 0 ? 2.85 : 2.35),
                this.playerPos.z
              ),
              text: 'SLOWED!',
              color: acidSpec.colorHex,
              life: 0,
              maxLife: 0.95,
              crit: true,
            });
          }
          this.sound.playAcidSplash(acidSpec.effect, p.pos);
          this.spawnDirectHitFX('acid', p.pos, stepDir, hex);
          this.spawnBilePool(this.playerPos.x, this.playerPos.z, acidSpec);
          remove = true;
        } else if (p.targetTowerId !== undefined) {
          const tw = this.towers.find((t) => t.id === p.targetTowerId);
          if (tw && p.pos.y <= tw.pos.y + 2.3 && Math.hypot(p.pos.x - tw.pos.x, p.pos.z - tw.pos.z) < 2.2) {
            this.damageTower(tw, p.damage);
            this.sound.playAcidSplash(acidSpec.effect, p.pos);
            this.spawnDirectHitFX('acid', p.pos, stepDir, hex);
            this.spawnBilePool(tw.pos.x, tw.pos.z, acidSpec);
            remove = true;
          }
        }
      } else {
        for (const a of this.aliens) {
          if (p.hitIds.has(a.id)) continue;
          if (a.dead) {
            const corpseExtra = p.isFlame ? 0.65 : p.isSawBlade ? 0.45 : p.weaponId === 'singularity' ? 0.55 : 0.28;
            if (this.hitTestCorpseSegment(a, prevPos, stepDir, stepDist, corpseExtra, this.tmpV5)) {
              if (!surfaceHit || prevPos.distanceTo(this.tmpV4) <= surfaceHit.distance + a.corpseRadius) {
                p.hitIds.add(a.id);
                const corpseKind: HitReactionKind = p.isFlame
                  ? 'flame'
                  : p.isSawBlade
                  ? 'saw'
                  : p.sourceTower
                  ? 'sentry'
                  : p.weaponId === 'shotgun'
                  ? 'shotgun'
                  : p.weaponId === 'plasma'
                  ? 'plasma'
                  : p.weaponId === 'cryo'
                  ? 'cryo'
                  : p.weaponId === 'singularity'
                  ? 'singularity'
                  : 'bullet';
                this.applyCorpseHitImpulse(a, corpseKind, stepDir.x, stepDir.z, 1.0);
                if (!p.aoeRadius) {
                  this.spawnDirectHitFX(impactKind, this.tmpV5, stepDir, p.isSawBlade ? '#dcefff' : hex);
                }
              }
            }
            // Never let corpses block, consume, or waste pierce on shots meant for living enemies
            continue;
          }
          const ay = this.alienAimY(a);
          const hitRad = p.isFlame ? 1.35 : p.isSawBlade ? 0.95 : p.weaponId === 'singularity' ? 0.9 : 0.5;
          let hitY = p.pos.y;
          let dist: number;
          if (stepDist > 0.0001) {
            const segT = THREE.MathUtils.clamp(
              (a.pos.x - prevPos.x) * stepDir.x +
                (ay - prevPos.y) * stepDir.y +
                (a.pos.z - prevPos.z) * stepDir.z,
              0,
              stepDist
            );
            const cx = prevPos.x + stepDir.x * segT;
            const cy = prevPos.y + stepDir.y * segT;
            const cz = prevPos.z + stepDir.z * segT;
            dist = Math.hypot(cx - a.pos.x, cy - ay, cz - a.pos.z);
            hitY = cy;
          } else {
            dist = Math.hypot(p.pos.x - a.pos.x, p.pos.y - ay, p.pos.z - a.pos.z);
          }
          if (dist < a.radius + hitRad) {
            if (surfaceHit && prevPos.distanceTo(a.pos) > surfaceHit.distance + a.radius) continue;
            p.hitIds.add(a.id);

            if (p.isFlame) {
              a.burnTimer = Math.max(a.burnTimer, 2.8);
              this.launchTraps.igniteTar(p.pos.x, p.pos.z, 0.8);
              this.damageAlien(a, p.damage, false, false, 'tower', p.sourceTower, {
                kind: 'flame',
                dirX: stepDir.x,
                dirZ: stepDir.z,
              });
              this.spawnDirectHitFX('flame', p.pos, stepDir, hex);
              continue;
            }
            if (p.isSawBlade) {
              this.damageAlien(a, p.damage, true, false, 'tower', p.sourceTower, {
                kind: 'saw',
                dirX: stepDir.x,
                dirZ: stepDir.z,
              });
              this.sound.playSawHit(p.pos);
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
              if (p.weaponId === 'cryo') this.sound.playCryoDetonate(p.pos);
              const blastDeckY = this.groundY(p.pos.x, p.pos.z, p.pos.y - 1);
              this.spawnShockwave(p.pos.x, blastDeckY + Math.max(0.25, (p.pos.y - blastDeckY) * 0.4), p.pos.z, p.aoeRadius, hex, 0.45);
              this.spawnDirectHitFX(impactKind, p.pos, stepDir, hex);
              if (p.pos.y - blastDeckY < 3.6) {
                const floorCheck = this.raycastWorldSurface(p.pos, this.downVec, 4.0);
                if (floorCheck) {
                  this.spawnSurfaceImpact(impactKind, floorCheck.point, floorCheck.normal, hex, {
                    scale: p.weaponId === 'cryo' ? 2.2 : 1.5,
                    skipRing: true,
                    lightSparks: true,
                    touch: floorCheck.boat === undefined ? undefined : floorCheck.touch,
                  });
                }
              }
              for (const other of this.aliens) {
                if (other.pos.distanceTo(p.pos) <= p.aoeRadius) {
                  const rdx = other.pos.x - p.pos.x;
                  const rdz = other.pos.z - p.pos.z;
                  const rlen = Math.hypot(rdx, rdz) || 1;
                  if (other.dead) {
                    this.applyCorpseHitImpulse(
                      other,
                      p.weaponId === 'cryo' ? 'cryo' : 'bullet',
                      rdx / rlen,
                      rdz / rlen,
                      1.0
                    );
                    continue;
                  }
                  this.damageAlien(other, p.damage, false, false, 'player', undefined, {
                    kind: p.weaponId === 'cryo' ? 'cryo' : 'bullet',
                    dirX: rdx / rlen,
                    dirZ: rdz / rlen,
                  });
                  if (p.slowAmount) {
                    other.slowAmount = Math.max(other.slowAmount, p.slowAmount);
                    other.slowTimer = Math.max(other.slowTimer, p.slowDuration ?? 3.5);
                  }
                }
              }
              remove = true;
              break;
            }

            if (p.isSentryBolt) {
              this.damageAlien(a, p.damage, p.sourceTower?.tier === 3, false, 'tower', p.sourceTower, {
                kind: 'sentry',
                dirX: stepDir.x,
                dirZ: stepDir.z,
              });
              this.spawnDirectHitFX(impactKind, p.pos, stepDir, hex);
              remove = true;
              break;
            }

            const spec = ALIEN_SPECIES[a.species];
            const crit = Math.abs(hitY - (spec.weakSpotOffset[1] + a.pos.y + a.hoverY)) < spec.weakSpotRadius + 0.35;
            const projKind: HitReactionKind =
              p.weaponId === 'shotgun' ? 'shotgun' : p.weaponId === 'plasma' ? 'plasma' : 'bullet';
            this.damageAlien(a, p.damage * (crit ? 1.35 : 1), p.weaponId === 'plasma', crit, 'player', undefined, {
              kind: projKind,
              dirX: stepDir.x,
              dirZ: stepDir.z,
              strength: crit ? 1.25 : 1.0,
            });
            if (p.knockback && !a.flying && a.species !== 'juggernaut' && a.species !== 'matriarch') {
              const kd = p.vel.clone().setY(0).normalize();
              a.vel.addScaledVector(kd, p.knockback * (this.rules.waxed ? 2.4 : 1.4));
            }
            this.spawnDirectHitFX(impactKind, p.pos, stepDir, hex);
            if (!a.dead && (p.weaponId === 'rivet' || p.weaponId === 'thornbow')) this.shift.onHit(a, p.weaponId, p.pulled ?? 0, stepDir);

            p.pierceLeft--;
            if (p.pierceLeft <= 0) {
              remove = true;
              break;
            }
          }
        }
      }

      // Check world surface impacts (walls, ledges, decks, stairs, roofs) for ALL projectiles!
      if (!remove && surfaceHit) {
        hitSurface = true;
        remove = true;
        p.pos.copy(surfaceHit.point);
        p.mesh.position.copy(surfaceHit.point);
        if (surfaceHit.boat !== undefined && !p.isFlame) {
          this.siege?.boats.push(surfaceHit.boat, surfaceHit.point, stepDir, THREE.MathUtils.clamp(p.damage * 0.02, 0.4, 6), this.sectorDungeon?.lake);
        }

        if (!p.isFlame) surfaceHit.bell?.strike(stepDir, THREE.MathUtils.clamp(p.damage * 0.02, 0.5, 6));

        if (p.weaponId === 'singularity' && p.aoeRadius) {
          const vortexPos = surfaceHit.point.clone().addScaledVector(surfaceHit.normal, 0.95);
          this.spawnVortex(vortexPos, p.aoeRadius, p.pullStrength ?? 12, p.damage);
          this.spawnSurfaceImpact('singularity', surfaceHit.point, surfaceHit.normal, hex, { scale: 1.9, touch: surfaceHit.boat === undefined ? undefined : surfaceHit.touch });
        } else if (p.aoeRadius) {
          if (p.weaponId === 'cryo') this.sound.playCryoDetonate(surfaceHit.point);
          const touch = this.seen(surfaceHit, stepDir);
          this.spawnSurfaceImpact(impactKind, touch.point, touch.normal, hex, {
            scale: p.weaponId === 'cryo' ? 2.4 : 1.5,
            touch,
          });
          this.spawnOrientedRing(surfaceHit.point, surfaceHit.normal, p.aoeRadius, hex, 0.45, 0.78);
          if (p.fromPlayer) this.blastAcidPods(surfaceHit.point.x, surfaceHit.point.y, surfaceHit.point.z, p.aoeRadius * 1.15);
          for (const other of this.aliens) {
            if (other.pos.distanceTo(surfaceHit.point) <= p.aoeRadius) {
              const rdx = other.pos.x - surfaceHit.point.x;
              const rdz = other.pos.z - surfaceHit.point.z;
              const rlen = Math.hypot(rdx, rdz) || 1;
              if (other.dead) {
                this.applyCorpseHitImpulse(
                  other,
                  p.weaponId === 'cryo' ? 'cryo' : 'bullet',
                  rdx / rlen,
                  rdz / rlen,
                  1.0
                );
                continue;
              }
              this.damageAlien(other, p.damage, false, false, 'player', undefined, {
                kind: p.weaponId === 'cryo' ? 'cryo' : 'bullet',
                dirX: rdx / rlen,
                dirZ: rdz / rlen,
              });
              if (p.slowAmount) {
                other.slowAmount = Math.max(other.slowAmount, p.slowAmount);
                other.slowTimer = Math.max(other.slowTimer, p.slowDuration ?? 3.5);
              }
            }
          }
        } else {
          if (p.isEnemyAcid) {
            const acidSpec = p.acidSpec ?? ENEMY_ACID_SPECS.spitter;
            if (p.targetTowerId !== undefined) {
              const tw = this.towers.find((t) => t.id === p.targetTowerId);
              if (tw && Math.hypot(surfaceHit.point.x - tw.pos.x, surfaceHit.point.z - tw.pos.z) < 2.8) {
                this.damageTower(tw, p.damage);
              }
            }
            this.sound.playAcidSplash(acidSpec.effect, surfaceHit.point);
            if (this.isDeckPoint(surfaceHit.point, surfaceHit.normal)) {
              this.spawnBilePool(surfaceHit.point.x, surfaceHit.point.z, acidSpec);
            }
          }
          if (p.isSawBlade) this.sound.playSawHit(surfaceHit.point);
          const touch = this.seen(surfaceHit, stepDir);
          this.spawnSurfaceImpact(impactKind, touch.point, touch.normal, hex, {
            tangentDir: stepDir,
            scale: p.isFlame ? 1.15 : p.isSawBlade ? 1.35 : p.isEnemyAcid ? 1.25 : 1.0,
            touch,
            force: p.fromPlayer ? (impactKind === 'shotgun' ? 0.7 : 1) : 0.5,
          });
        }
      }

      if (remove) {
        if (!hitSurface && p.weaponId === 'singularity' && p.life >= p.maxLife && p.aoeRadius) {
          this.spawnVortex(p.pos, p.aoeRadius, p.pullStrength ?? 12, p.damage);
        }
        this.gameplayGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private getProjectileMat(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.projectileMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.projectileMatCache.set(colorHex, mat);
    }
    return mat;
  }

  private spawnVortex(pos: THREE.Vector3, radius: number, pullStrength: number, detonateDamage: number): void {
    const mesh = new THREE.Mesh(this.geoVortexCore, this.matVortexCore);
    mesh.position.set(pos.x, Math.max(this.groundY(pos.x, pos.z, pos.y - 1.2) + 1.2, pos.y), pos.z);
    const ring = new THREE.Mesh(this.geoVortexRing, this.matVortexRing);
    ring.scale.setScalar(radius * 0.42);
    ring.rotation.x = Math.PI / 2;
    mesh.add(ring);
    this.gameplayGroup.add(mesh);
    this.vortices.push({ mesh, ring, pos: mesh.position.clone(), life: 0, maxLife: 1.25, radius, pullStrength, detonateDamage });
    this.sound.playVortexSpawn(mesh.position);
  }

  private updateVortices(dt: number): void {
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      v.life += dt;
      v.ring.rotation.z += dt * 7.5;
      v.mesh.scale.setScalar(1 + Math.sin(v.life * 16) * 0.15);

      for (const a of this.aliens) {
        if (ALIEN_SPECIES[a.species].rooted) continue;
        const d = a.pos.distanceTo(v.pos);
        if (d < v.radius) {
          const dir = this.tmpV1.copy(v.pos).sub(a.pos).setY(0);
          if (dir.lengthSq() < 0.0001) continue;
          dir.normalize();
          if (a.dead) {
            this.applyCorpseHitImpulse(a, 'singularity', dir.x, dir.z, (1 - d / v.radius) * 0.85, {
              dt,
              continuous: true,
            });
            continue;
          }
          const pull = (1 - d / v.radius) * v.pullStrength * dt * (a.species === 'matriarch' ? 0.25 : 1);
          const px = a.pos.x + dir.x * pull;
          const pz = a.pos.z + dir.z * pull;
          const physR = getAlienPhysicalRadius(a.radius);
          if (a.flying) {
            const to = this.pathfinder.resolveAirCollisions(px, pz, physR);
            a.pos.x = to.x;
            a.pos.z = to.z;
          } else {
            const to = this.pathfinder.resolveAllCollisions(px, pz, physR);
            this.stepAlienTo(a, to.x, to.z);
          }
          // Lean creatures inward toward the vortex pull for convincing gravity momentum
          const cy = Math.cos(a.yaw);
          const sy = Math.sin(a.yaw);
          const lx = dir.x * cy - dir.z * sy;
          const lz = dir.x * sy + dir.z * cy;
          const m = this.getAlienMassInv(a.species);
          a.recoilPitchVel += lz * 5.2 * dt * m;
          a.recoilRollVel += -lx * 5.2 * dt * m;
        }
      }

      if (v.life >= v.maxLife) {
        this.sound.playVortexCollapse(v.pos);
        this.blastAcidPods(v.pos.x, v.pos.y, v.pos.z, v.radius * 1.15);
        this.spawnShockwave(v.pos.x, this.groundY(v.pos.x, v.pos.z, v.pos.y - 1) + 0.45, v.pos.z, v.radius * 1.15, '#c975ff', 0.55);
        this.spawnBurst(v.pos.x, v.pos.y, v.pos.z, 26, '#c975ff', 13);
        const floorMark = this.raycastWorldSurface(v.pos, this.downVec, 6.0);
        if (floorMark) {
          this.spawnSurfaceImpact('singularity', floorMark.point, floorMark.normal, '#c975ff', {
            scale: 2.8,
            skipRing: true,
            touch: floorMark.boat === undefined ? undefined : floorMark.touch,
          });
        }
        this.recoilShake = 0.95;
        for (const a of this.aliens) {
          if (a.pos.distanceTo(v.pos) <= v.radius * 1.05) {
            const rdx = a.pos.x - v.pos.x;
            const rdz = a.pos.z - v.pos.z;
            const rlen = Math.hypot(rdx, rdz) || 1;
            if (a.dead) {
              this.applyCorpseHitImpulse(a, 'singularity', rdx / rlen, rdz / rlen, 1.0);
              continue;
            }
            this.damageAlien(a, v.detonateDamage, true, true, 'player', undefined, {
              kind: 'singularity',
              dirX: rdx / rlen,
              dirZ: rdz / rlen,
            });
          }
        }
        this.gameplayGroup.remove(v.mesh);
        this.vortices.splice(i, 1);
      }
    }
  }

  private spawnBeamLine(from: THREE.Vector3, to: THREE.Vector3, hex: string, radius: number, life: number): void {
    const len = from.distanceTo(to);
    if (len < 0.001) return;
    const mesh = new THREE.Mesh(
      this.geoBeamUnit,
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    this.tmpBeamDir.copy(to).sub(from).divideScalar(len);
    mesh.quaternion.setFromUnitVectors(this.yAxis, this.tmpBeamDir);
    mesh.scale.set(radius, len, radius);
    this.gameplayGroup.add(mesh);
    this.beams.push({ mesh, life: 0, maxLife: life });
  }

  private spawnLightningBolt(from: THREE.Vector3, to: THREE.Vector3, hex: string, opts?: LightningBoltOptions): void {
    this.lightningPool.spawnBolt(from, to, {
      color: hex,
      strands: 3,
      forks: 2,
      width: 0.2,
      spread: 0.46,
      jitter: 0.48,
      maxLife: 0.22,
      ...opts,
    });
  }

  /** Emits lively idle, charge-up, and discharge-flare crackling micro-arcs on an Arc Stun Pylon */
  private emitArcPylonIdleArcs(tw: TowerEntity, orbY: number, charge: number, flare: number): void {
    const dx = tw.pos.x - this.camera.position.x;
    const dz = tw.pos.z - this.camera.position.z;
    if (dx * dx + dz * dz > 76 * 76) return;

    const px = tw.pos.x;
    const py = tw.pos.y;
    const pz = tw.pos.z;
    const ox = px;
    const oy = py + tw.rig.head.position.y;
    const oz = pz;
    const spireTopY = tw.tier === 3 ? 3.55 : tw.tier === 2 ? 3.22 : 2.86;
    const tierColR = tw.tier === 3 ? 0.82 : 0.45;
    const tierColG = tw.tier === 3 ? 1.55 : 1.32;
    const tierColB = 2.05;
    // Discrete high-frequency tick so micro-arcs snap crisply ~22 times per second
    const tick = Math.floor(this.elapsed * 22) + tw.id * 37;
    const hash = (n: number): number => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    // 1. Crown dome / horns / prongs snapping upward to the levitating plasma orb
    const crownCount = flare > 0.05 ? 4 + tw.tier : charge > 0.65 ? 2 + (tw.tier >= 2 ? 1 : 0) : 1 + (tw.tier === 3 ? 1 : 0);
    const bright = 0.72 + charge * 0.58 + flare * 1.45;
    const crownR = tw.tier === 3 ? 1.06 : tw.tier === 2 ? 0.92 : 0.62;
    const crownY = py + spireTopY + (tw.tier >= 2 ? 0.16 : 0.08);
    for (let i = 0; i < crownCount; i++) {
      const h = hash(tick + i * 19.3);
      if (flare <= 0.05 && h > 0.58 + charge * 0.36) continue;
      let ang: number;
      if (tw.tier === 2) {
        ang = (Math.floor(h * 3) / 3) * Math.PI * 2;
      } else if (tw.tier === 3) {
        ang = Math.PI / 4 + (Math.floor(h * 4) / 4) * Math.PI * 2;
      } else {
        ang = hash(tick + i * 7.1 + 5) * Math.PI * 2;
      }
      const sx = px + Math.cos(ang) * crownR;
      const sz = pz + Math.sin(ang) * crownR;
      this.lightningPool.addIdleArc(
        sx,
        crownY,
        sz,
        ox + (hash(tick + i * 3.7) - 0.5) * 0.26,
        oy + (hash(tick + i * 5.3) - 0.5) * 0.22,
        oz + (hash(tick + i * 8.9) - 0.5) * 0.26,
        0.065 + charge * 0.03 + flare * 0.08,
        0.16 + charge * 0.08 + flare * 0.2,
        tierColR * bright,
        tierColG * bright,
        tierColB * bright,
        tick + i * 11.7
      );
    }

    // 2. Orbital gimbal rings arcing inward to the emitter orb
    const ringCount = tw.rig.haloRings.length;
    for (let i = 0; i < ringCount; i++) {
      const h = hash(tick * 1.3 + i * 29.7);
      if (flare <= 0.05 && h > 0.45 + charge * 0.42) continue;
      const ringR = tw.tier === 3 ? 0.52 + i * 0.19 : tw.tier === 2 ? 0.54 + i * 0.18 : 0.56;
      const a = hash(tick + i * 41.3) * Math.PI * 2;
      const ringObj = tw.rig.haloRings[i];
      this.tmpV1.set(Math.cos(a) * ringR, Math.sin(a) * ringR, 0).applyEuler(ringObj.rotation);
      const b2 = bright * 0.92;
      this.lightningPool.addIdleArc(
        px + this.tmpV1.x,
        py + orbY + this.tmpV1.y,
        pz + this.tmpV1.z,
        ox,
        oy,
        oz,
        0.055 + flare * 0.065,
        0.13 + flare * 0.16,
        tierColR * b2,
        tierColG * b2,
        tierColB * b2,
        tick + 100 + i * 17.1
      );
    }

    // 3. Lower capacitor drums / induction helix crackling to the ceramic insulator discs
    if (flare > 0.05 || hash(tick * 0.7 + 77) < 0.34 + charge * 0.35) {
      const ca = hash(tick + 83.2) * Math.PI * 2;
      const capY = py + 0.95 + hash(tick + 91.4) * 0.65;
      const discY = py + 1.5 + hash(tick + 97.1) * (spireTopY - 1.7);
      const cb = (0.55 + charge * 0.45 + flare * 0.9) * 0.85;
      this.lightningPool.addIdleArc(
        px + Math.cos(ca) * 0.82,
        capY,
        pz + Math.sin(ca) * 0.82,
        px + Math.cos(ca + 0.55) * 0.44,
        discY,
        pz + Math.sin(ca + 0.55) * 0.44,
        0.05 + flare * 0.045,
        0.15,
        tierColR * cb,
        tierColG * cb,
        tierColB * cb,
        tick + 210
      );
    }

    // 4. Discharge flare: wild corona tendrils whipping outward into the air from the emitter orb
    if (flare > 0.08) {
      const whips = 2 + tw.tier;
      for (let i = 0; i < whips; i++) {
        const wa = hash(tick + 300 + i * 13.7) * Math.PI * 2;
        const elev = (hash(tick + 340 + i * 17.3) - 0.35) * 1.4;
        const reach = (0.85 + hash(tick + 380 + i * 23.1) * 0.95) * (0.5 + flare * 0.6);
        const fb = 1.6 * flare;
        this.lightningPool.addIdleArc(
          ox,
          oy,
          oz,
          ox + Math.cos(wa) * reach,
          oy + elev * reach * 0.65,
          oz + Math.sin(wa) * reach,
          0.095 * (0.55 + flare * 0.5),
          0.26,
          0.85 * fb,
          1.55 * fb,
          2.1 * fb,
          tick + 400 + i * 19.9
        );
      }
    }
  }

  private spawnShockwave(x: number, y: number, z: number, maxRadius: number, hex: string, maxLife: number): void {
    const mesh = new THREE.Mesh(
      this.geoRing,
      new THREE.MeshBasicMaterial({ color: hex, map: this.tex.shockRing, side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.2);
    this.gameplayGroup.add(mesh);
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
    this.gameplayGroup.add(mesh);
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
      mat.rotation = Math.random() * Math.PI * 2;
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
      this.gameplayGroup.add(sprite);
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
    const maxP = XenocryptEngine.MAX_PARTICLES;
    if (this.particleCount >= maxP) return;
    this.tmpParticleColor.set(hex);
    const cr = this.tmpParticleColor.r;
    const cg = this.tmpParticleColor.g;
    const cb = this.tmpParticleColor.b;
    const nLen = normal.length() || 1;
    const nx = normal.x / nLen;
    const ny = normal.y / nLen;
    const nz = normal.z / nLen;
    const bx = pos.x + nx * 0.06;
    const by = pos.y + ny * 0.06;
    const bz = pos.z + nz * 0.06;

    for (let i = 0; i < count && this.particleCount < maxP; i++) {
      const idx = this.particleCount++;
      let rx = Math.random() - 0.5;
      let ry = Math.random() - 0.5;
      let rz = Math.random() - 0.5;
      const rLen = Math.hypot(rx, ry, rz) || 1;
      rx /= rLen;
      ry /= rLen;
      rz /= rLen;
      let dx = nx + rx * spread;
      let dy = ny + ry * spread;
      let dz = nz + rz * spread;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      const sp = (0.35 + Math.random() * 0.8) * speed;
      this.pPx[idx] = bx;
      this.pPy[idx] = by;
      this.pPz[idx] = bz;
      this.pVx[idx] = (dx / dLen) * sp;
      this.pVy[idx] = (dy / dLen) * sp;
      this.pVz[idx] = (dz / dLen) * sp;
      this.pLife[idx] = 0;
      this.pMaxLife[idx] = maxLifeBase + Math.random() * 0.26;
      this.pGravity[idx] = gravity;
      this.pColR[idx] = cr;
      this.pColG[idx] = cg;
      this.pColB[idx] = cb;
    }
    this.particleDirty = true;
  }

  private spawnBurst(x: number, y: number, z: number, count: number, hex: string, speed: number): void {
    const maxP = XenocryptEngine.MAX_PARTICLES;
    if (this.particleCount >= maxP) return;
    this.tmpParticleColor.set(hex);
    const cr = this.tmpParticleColor.r;
    const cg = this.tmpParticleColor.g;
    const cb = this.tmpParticleColor.b;
    for (let i = 0; i < count && this.particleCount < maxP; i++) {
      const idx = this.particleCount++;
      const a = Math.random() * Math.PI * 2;
      const up = 0.2 + Math.random() * 0.85;
      const sp = (0.35 + Math.random() * 0.75) * speed;
      this.pPx[idx] = x;
      this.pPy[idx] = y;
      this.pPz[idx] = z;
      this.pVx[idx] = Math.cos(a) * sp;
      this.pVy[idx] = up * sp;
      this.pVz[idx] = Math.sin(a) * sp;
      this.pLife[idx] = 0;
      this.pMaxLife[idx] = 0.28 + Math.random() * 0.36;
      this.pGravity[idx] = 14;
      this.pColR[idx] = cr;
      this.pColG[idx] = cg;
      this.pColB[idx] = cb;
    }
    this.particleDirty = true;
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
      /** Lit, glossy fluid instead of a flat print */
      wet?: boolean;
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
      opts?.wet
        ? new THREE.MeshStandardMaterial({
            color: new THREE.Color(hex).multiplyScalar(0.42),
            emissive: hex,
            emissiveIntensity: 0.05,
            emissiveMap: map,
            map,
            roughness: 0.12,
            metalness: 0,
            transparent: true,
            opacity: baseOpacity,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        : new THREE.MeshBasicMaterial({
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
    this.gameplayGroup.add(m);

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
      this.gameplayGroup.add(glowMesh);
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
    this.gameplayGroup.remove(d.mesh);
    (d.mesh.material as THREE.Material).dispose();
    if (d.glowMesh) {
      this.gameplayGroup.remove(d.glowMesh);
      (d.glowMesh.material as THREE.Material).dispose();
    }
  }

  /** True on the walkable deck itself, where goo pools form (not on walls, roofs or props) */
  private isDeckPoint(point: THREE.Vector3, normal: THREE.Vector3): boolean {
    return normal.y > 0.65 && Math.abs(point.y - this.groundY(point.x, point.z, Infinity)) < 0.5;
  }

  private spawnSurfaceImpact(
    kind: ImpactKind,
    point: THREE.Vector3,
    normal: THREE.Vector3,
    colorHex: string,
    opts?: { scale?: number; tangentDir?: THREE.Vector3; skipRing?: boolean; lightSparks?: boolean; touch?: SurfaceTouch; /** 1 = a pistol bullet */ force?: number }
  ): void {
    // The floor of a boat lies about as high as the water, and is not it
    const moving = opts?.touch?.moving;
    const wet = normal.y > 0.9 && !moving ? this.liquidAt(point) : null;
    if (wet) return this.shootLiquid(wet, kind, point, opts?.tangentDir ?? null, opts?.force ?? 1, opts?.scale ?? 1);
    const s = opts?.scale ?? 1.0;
    const sparkMult = opts?.lightSparks ? 0.55 : 1.0;
    const bullet = kind === 'bullet' || kind === 'shotgun';
    // Fire, frost, acid and lightning lie on a thing, the rest knocks bits out of it
    if (bullet || (opts?.touch && kind !== 'cryo' && kind !== 'acid' && kind !== 'arc' && kind !== 'flame')) {
      const touch = opts?.touch ?? { point, normal, distance: 0, stuff: 'metal' as const, color: new THREE.Color(0x7d858a) };
      this.hits.hit(touch, (opts?.force ?? 1) * Math.min(1, 30 / this.camera.position.distanceTo(point)), kind === 'shotgun' ? '#ffb85c' : colorHex, !bullet);
      // Nothing to hold a scorch in a hedge
      if (touch.stuff === 'leaf') return;
    }

    // No scorch or frost is left hanging where a boat was
    const mark: XenocryptEngine['spawnSurfaceMark'] = (...what) => {
      if (!moving) this.spawnSurfaceMark(...what);
    };

    switch (kind) {
      // What a bullet does is up to what it hits, see above
      case 'bullet':
      case 'shotgun':
        break;
      case 'plasma': {
        if (!opts?.skipRing) {
          this.spawnOrientedRing(point, normal, 0.85 * s, colorHex, 0.28, 0.92);
        }
        this.spawnDirectionalBurst(point, normal, Math.ceil(9 * sparkMult), colorHex, 8.2, 0.95, 11, 0.28);
        this.spawnPuff(point, normal, 1, colorHex, 0.3, 1.05, 1.6, 0.36, 0.44, 0.9, true);
        mark(point, normal, this.tex.scorchBurn, '#ffffff', 1.05 * s, 20, {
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
        mark(point, normal, this.tex.scorchBurn, '#ffffff', 0.98 * s, 24, {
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
        mark(point, normal, this.tex.frostRime, '#d6f8ff', 1.45 * s, 20, {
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
        mark(point, normal, this.tex.voidCrater, '#ffffff', 1.55 * s, 26, {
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
        this.fire.settle(point.x, point.y, point.z, normal.x, normal.y, normal.z, s);
        // Nothing to hold a scorch in a hedge
        if (opts?.touch?.stuff === 'leaf') break;
        mark(point, normal, this.tex.scorchBurn, '#ffffff', 1.35 * s, 22, {
          opacity: 0.86,
          glowMap: this.tex.emberBed,
          glowHex: '#ffb040',
          glowCoolHex: '#ff3c14',
          glowOpacity: 1,
          glowCoolTime: 5,
          glowScale: 1.15,
          flicker: true,
        });
        break;
      }
      case 'saw': {
        this.spawnDirectionalBurst(point, normal, Math.ceil(14 * sparkMult), '#fff0c8', 11.5, 0.95, 18, 0.24);
        this.spawnDirectionalBurst(point, normal, 5, '#9ed8ff', 9.0, 0.8, 14, 0.2);
        this.spawnPuff(point, normal, 1, '#b8c4d0', 0.28, 0.95, 1.8, 0.38, 0.34, 0.5);
        mark(point, normal, this.tex.slashMark, '#ffffff', 1.35 * s, 22, {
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
        mark(point, normal, this.tex.scorchBurn, '#ffffff', 1.65 * s, 26, {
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
        mark(point, normal, this.tex.voidCrater, '#78e6ff', 0.9 * s, 14, {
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
        this.spawnDirectionalBurst(point, normal, Math.ceil(13 * sparkMult), colorHex, 6.8, 1.0, 19, 0.44);
        this.spawnPuff(point, normal, 2, colorHex, 0.22, 0.72, 0.9, 0.36, 0.32, 1.1, false);
        // Only leave a flat wall/ceiling decal when not covered by a live 3D floor goo pool
        if (!this.isDeckPoint(point, normal)) {
          mark(point, normal, this.tex.acidSplash, colorHex, 1.35 * s, 14, {
            opacity: 0.78,
          });
        }
        break;
      }
      case 'crush': {
        this.spawnDirectionalBurst(point, normal, 18, '#ffd27a', 10.5, 1.15, 18, 0.42);
        this.spawnPuff(point, normal, 4, '#9a8e7a', 0.65, 2.5, 3.0, 0.65, 0.48, 0.9);
        mark(point, normal, this.tex.scorchBurn, '#dcd0bc', 2.1 * s, 24, {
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
        this.fire.burst(point.x, point.y, point.z, incomingDir.x, incomingDir.y, incomingDir.z);
        break;
      case 'saw':
        this.spawnDirectionalBurst(point, back, 8, '#fff0cc', 10.0, 1.0, 16, 0.22);
        break;
      case 'arc':
        this.spawnDirectionalBurst(point, back, 5, '#8ef2ff', 7.8, 1.2, 6, 0.18);
        break;
      case 'acid':
        this.spawnDirectionalBurst(point, back, 11, colorHex, 6.2, 1.05, 19, 0.42);
        this.spawnPuff(point, back, 2, colorHex, 0.2, 0.58, 0.75, 0.32, 0.32, 0.9, false);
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
    if (!this.terrain.isWalkable(x, z)) return;
    this.spawnSurfaceMark(
      new THREE.Vector3(x, this.terrain.heightAt(x, z), z),
      new THREE.Vector3(...this.terrain.normalAt(x, z)),
      this.tex.splatDecal,
      hex,
      scale * 2.1,
      22,
      { opacity: 0.9, wet: true }
    );
  }

  private updateBilePools(dt: number): void {
    for (let i = this.bilePools.length - 1; i >= 0; i--) {
      const pool = this.bilePools[i];
      pool.life += dt;
      if (pool.life >= pool.maxLife) {
        this.disposeBilePool(pool);
        this.bilePools.splice(i, 1);
        continue;
      }

      const fade = pool.life > pool.maxLife - 2.0 ? Math.max(0, (pool.maxLife - pool.life) / 2.0) : 1;
      const grow = Math.min(1, pool.life / 0.12);
      // Instant impact splat that settles flat at 1.0 (never keeps expanding!)
      const easeGrow = 0.6 + 0.4 * (1 - Math.pow(1 - grow, 3));

      const u = pool.material.flow;
      u.uTime.value = pool.life;
      u.uGrow.value = easeGrow;
      u.uOpacity.value = fade;

      pool.bubbleTimer -= dt;
      if (pool.bubbleTimer <= 0 && fade > 0.35 && pool.spec.effect !== 'slow') {
        pool.bubbleTimer = pool.hurtsAliens ? 0.38 + Math.random() * 0.35 : 0.85 + Math.random() * 0.75;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * pool.radius * 0.65;
        const bx = pool.x + Math.cos(ang) * dist;
        const bz = pool.z + Math.sin(ang) * dist;
        const pal = getGooPalette(pool.spec.effect);
        this.spawnPuff(
          this.tmpV1.set(bx, pool.y + 0.06, bz),
          this.yAxis,
          1,
          pal.bright,
          0.12,
          0.32,
          0.65,
          0.26,
          0.36,
          0.95,
          false
        );
      }

      // Exploded acid pod pools corrode aliens wading across them
      if (pool.hurtsAliens && fade > 0.15) {
        pool.damageTickTimer = (pool.damageTickTimer ?? 0) - dt;
        if (pool.damageTickTimer <= 0) {
          const tickStep = 0.28;
          pool.damageTickTimer = tickStep;
          const tickDmg = pool.spec.poolDps * tickStep * this.mods.weaponDamageMult;
          const tintHex = pool.spec.effect === 'both' ? 0xd26eff : 0xc8ff28;
          for (const a of this.aliens) {
            if (a.dead || a.flying || !this.exposed(a)) continue;
            if (Math.abs(a.pos.y - pool.y) > 1.2) continue;
            const reach = pool.radius + a.radius * 0.5;
            const dx = a.pos.x - pool.x;
            const dz = a.pos.z - pool.z;
            if (dx * dx + dz * dz > reach * reach) continue;

            if (pool.spec.poolSlowAmount > 0) {
              a.slowAmount = Math.max(a.slowAmount, pool.spec.poolSlowAmount);
              a.slowTimer = Math.max(a.slowTimer, pool.spec.poolSlowDuration);
            }
            a.hitTintHex = tintHex;
            a.hitTint = Math.max(a.hitTint, 0.32);
            this.damageAlien(a, tickDmg, true, false, 'tower', undefined, {
              kind: 'burn',
              key: 'acid_pod',
              fromContinuous: true,
              dt: tickStep,
            });
            if (Math.random() < 0.65) {
              this.spawnBurst(a.pos.x, a.pos.y + 0.25, a.pos.z, 3, pool.spec.colorHex, 3.2);
            }
          }
        }
      }
    }
  }

  private updateFX(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life += dt;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - b.life / b.maxLife);
      if (b.life >= b.maxLife) {
        this.gameplayGroup.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      }
    }
    this.lightningPool.update(dt, this.camera.position);
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life += dt;
      const p = s.life / s.maxLife;
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(0.28, s.maxRadius, p));
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * s.baseOpacity;
      if (s.life >= s.maxLife) {
        this.gameplayGroup.remove(s.mesh);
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
        this.gameplayGroup.remove(pf.sprite);
        (pf.sprite.material as THREE.Material).dispose();
        this.puffs.splice(i, 1);
      }
    }
    // Instanced particle simulation + direct typed-array matrix/color upload (1 draw call total)
    if (this.particleCount > 0 || this.particleDirty) {
      const matArr = this.particleMesh.instanceMatrix.array as Float32Array;
      const colArr = this.particleMesh.instanceColor!.array as Float32Array;
      let i = 0;
      while (i < this.particleCount) {
        const life = this.pLife[i] + dt;
        const maxLife = this.pMaxLife[i];
        if (life >= maxLife) {
          const last = --this.particleCount;
          if (i < last) {
            this.pPx[i] = this.pPx[last];
            this.pPy[i] = this.pPy[last];
            this.pPz[i] = this.pPz[last];
            this.pVx[i] = this.pVx[last];
            this.pVy[i] = this.pVy[last];
            this.pVz[i] = this.pVz[last];
            this.pLife[i] = this.pLife[last];
            this.pMaxLife[i] = this.pMaxLife[last];
            this.pGravity[i] = this.pGravity[last];
            this.pColR[i] = this.pColR[last];
            this.pColG[i] = this.pColG[last];
            this.pColB[i] = this.pColB[last];
          }
          continue;
        }
        this.pLife[i] = life;
        const vy = this.pVy[i] - this.pGravity[i] * dt;
        this.pVy[i] = vy;
        const x = this.pPx[i] + this.pVx[i] * dt;
        const y = this.pPy[i] + vy * dt;
        const z = this.pPz[i] + this.pVz[i] * dt;
        this.pPx[i] = x;
        this.pPy[i] = y;
        this.pPz[i] = z;
        // Sparks stretch along their flight path
        const sc = Math.max(0.05, 1 - life / maxLife) * 0.72;
        const vx = this.pVx[i];
        const vz = this.pVz[i];
        const sp = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
        const kS = (sc * Math.min(4.5, sp * 0.38)) / (sp * sp);
        const o = i * 16;
        matArr[o] = sc + kS * vx * vx;
        matArr[o + 1] = matArr[o + 4] = kS * vx * vy;
        matArr[o + 2] = matArr[o + 8] = kS * vx * vz;
        matArr[o + 3] = 0;
        matArr[o + 5] = sc + kS * vy * vy;
        matArr[o + 6] = matArr[o + 9] = kS * vy * vz;
        matArr[o + 7] = 0;
        matArr[o + 10] = sc + kS * vz * vz;
        matArr[o + 11] = 0;
        matArr[o + 12] = x;
        matArr[o + 13] = y;
        matArr[o + 14] = z;
        matArr[o + 15] = 1;

        const c = i * 3;
        colArr[c] = this.pColR[i];
        colArr[c + 1] = this.pColG[i];
        colArr[c + 2] = this.pColB[i];
        i++;
      }
      this.particleMesh.count = this.particleCount;
      this.particleMesh.instanceMatrix.needsUpdate = true;
      this.particleMesh.instanceColor!.needsUpdate = true;
      this.particleDirty = this.particleCount > 0;
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life += dt;
      const fadeStart = d.maxLife - 3.5;
      const baseFade = d.life > fadeStart ? Math.max(0, (d.maxLife - d.life) / 3.5) : 1;
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = d.baseOpacity * baseFade;
      if (d.glowMesh) {
        const coolFrac = Math.min(1, d.life / Math.max(0.1, d.glowCoolTime));
        if (coolFrac >= 1) {
          this.gameplayGroup.remove(d.glowMesh);
          (d.glowMesh.material as THREE.Material).dispose();
          d.glowMesh = undefined;
        } else {
          const gMat = d.glowMesh.material as THREE.MeshBasicMaterial;
          const flicker = d.flicker
            ? 0.72 + 0.28 * Math.sin(this.elapsed * 22 + d.phase) * Math.sin(this.elapsed * 9.3 + d.phase * 1.7)
            : 1;
          gMat.opacity = Math.max(0, d.glowBaseOpacity * Math.pow(1 - coolFrac, 1.35) * flicker * baseFade);
          if (d.hotColor && d.coolColor) {
            gMat.color.copy(d.hotColor).lerp(d.coolColor, Math.min(1, coolFrac * 1.15));
          }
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
      ft.worldPos.x += (ft.vx ?? 0) * dt;
      ft.worldPos.y += (ft.vy ?? 1.9) * dt;
      ft.worldPos.z += (ft.vz ?? 0) * dt;
      if (ft.vx || ft.vz) {
        const damp = Math.max(0, 1 - dt * 2.4);
        if (ft.vx) ft.vx *= damp;
        if (ft.vz) ft.vz *= damp;
      }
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
    if (this.mode !== 'play' || this.director.active) return;

    const proj = this.tmpOverlayProj;
    if (this.tacticalCam) {
      const u = hudZoom(w, h);
      const project = (x: number, y: number, z: number): [number, number] | null => {
        proj.set(x, y, z).project(this.camera);
        return proj.z > 1 ? null : [(proj.x * 0.5 + 0.5) * w, (-proj.y * 0.5 + 0.5) * h];
      };
      drawDefenseOverlay(ctx, this.buildDefenseMarks(), project, u, this.aimedTowerId, this.removeMode ? this.hoveredRemoveTowerId : null);
      this.drawMapMarks(ctx, project, u);
    }
    for (const a of this.aliens) {
      if (a.dead || a.opacity < 0.4) continue;
      if (this.mission && !this.mission.exposed(a)) continue;
      if (a.hp >= a.maxHp && a.slowTimer <= 0 && a.stunTimer <= 0 && a.crushPhase === 'none' && a.species !== 'matriarch') continue;
      const spec = ALIEN_SPECIES[a.species];
      proj.set(a.pos.x, a.pos.y + (a.flying ? 4.3 : spec.height + 0.55) + a.hoverY, a.pos.z).project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      // Bars shrink with distance so a far horde does not turn into a wall of UI
      const near = THREE.MathUtils.clamp(16 / Math.max(1, a.pos.distanceTo(this.camera.position)), 0.35, 1.15);
      const bw = (a.species === 'mother' ? 220 : a.species === 'matriarch' || a.species === 'brood' ? 120 : a.species === 'juggernaut' ? 78 : 46) * near;
      const bh = Math.max(2, 4 * near);
      const pct = Math.max(0, a.hp / a.maxHp);
      ctx.fillStyle = 'rgba(4,6,7,0.72)';
      ctx.fillRect(sx - bw / 2 - 1, sy - bh / 2 - 1, bw + 2, bh + 2);
      ctx.fillStyle = a.stunTimer > 0 ? '#7fd8ff' : a.slowTimer > 0 ? '#b7f3ff' : pct < 0.3 ? '#ff5a3c' : '#e9e4d2';
      ctx.fillRect(sx - bw / 2, sy - bh / 2, bw * pct, bh);
    }

    if ((this.mission || this.siege?.leaving) && !this.tacticalCam) this.drawWaypoints(ctx, w, h);

    for (const tw of this.towers) {
      if (tw.hp >= tw.maxHp || tw.mountKind !== 'floor' || TOWER_MAP[tw.type].isFloorTrap) continue;
      proj.set(tw.pos.x, tw.pos.y + 2.55, tw.pos.z).project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      const pct = Math.max(0, tw.hp / tw.maxHp);
      ctx.fillStyle = 'rgba(5,8,14,0.84)';
      ctx.fillRect(sx - 24, sy - 3, 48, 6);
      ctx.fillStyle = pct < 0.35 ? '#ff3b5c' : '#ffb84d';
      ctx.fillRect(sx - 23, sy - 2, 46 * pct, 4);
    }

    if (this.removeMode && this.hoveredRemoveTowerId !== null) {
      const rtw = this.towers.find((t) => t.id === this.hoveredRemoveTowerId);
      if (rtw) {
        const topY = rtw.mountKind === 'ceiling' ? rtw.pos.y - 1.8 : rtw.pos.y + (TOWER_MAP[rtw.type].isFloorTrap ? 1.15 : 2.9);
        proj.set(rtw.pos.x, topY, rtw.pos.z).project(this.camera);
        if (proj.z <= 1) {
          const sx = (proj.x * 0.5 + 0.5) * w;
          const sy = (-proj.y * 0.5 + 0.5) * h;
          const label = `REMOVE • +${this.getTowerSellValue(rtw)}◆`;
          ctx.font = `700 15px ${OVERLAY_FONT}`;
          const twPx = ctx.measureText(label).width;
          const pw = twPx + 18;
          const ph = 24;
          ctx.fillStyle = 'rgba(42, 10, 18, 0.9)';
          ctx.strokeStyle = 'rgba(255, 76, 106, 0.95)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(sx - pw / 2, sy - ph / 2, pw, ph, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ff9aa9';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, sx, sy + 0.5);
          ctx.textBaseline = 'alphabetic';
        }
      }
    }

    let layoutCount = 0;
    for (const ft of this.floatingTexts) {
      proj.copy(ft.worldPos).project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      const boxW = Math.max(26, ft.text.length * (ft.crit ? 14 : 10) + 12);
      const boxH = ft.crit ? 26 : 20;
      const alpha = Math.min(1, Math.max(0, (1 - ft.life / ft.maxLife) * 1.45));
      let item = this.floatingLayout[layoutCount];
      if (!item) {
        item = { ft, sx, sy, cy: sy - boxH * 0.45, w: boxW, h: boxH, alpha };
        this.floatingLayout.push(item);
      } else {
        item.ft = ft;
        item.sx = sx;
        item.sy = sy;
        item.cy = sy - boxH * 0.45;
        item.w = boxW;
        item.h = boxH;
        item.alpha = alpha;
      }
      layoutCount++;
    }
    if (layoutCount > 0) {
      // Stable sort newest-first so fresh shots stay near impact and older values step cleanly upward
      for (let i = 1; i < layoutCount; i++) {
        const cur = this.floatingLayout[i];
        let j = i - 1;
        while (j >= 0 && this.floatingLayout[j].ft!.life > cur.ft!.life) {
          this.floatingLayout[j + 1] = this.floatingLayout[j];
          j--;
        }
        this.floatingLayout[j + 1] = cur;
      }
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (let i = 1; i < layoutCount; i++) {
          const a = this.floatingLayout[i];
          for (let j = 0; j < i; j++) {
            const b = this.floatingLayout[j];
            const dx = a.sx - b.sx;
            const dy = a.cy - b.cy;
            const ox = (a.w + b.w) * 0.5 - Math.abs(dx);
            const oy = (a.h + b.h) * 0.5 - Math.abs(dy);
            if (ox > 0 && oy > 0) {
              moved = true;
              if (Math.abs(dx) > a.w * 0.25 && ox < oy * 1.35) {
                a.sx += dx >= 0 ? ox : -ox;
              } else {
                a.cy -= oy + 1;
              }
            }
          }
          const halfW = a.w * 0.5 + 8;
          if (a.sx < halfW) a.sx = halfW;
          else if (a.sx > w - halfW) a.sx = w - halfW;
          if (a.cy < a.h * 0.55 + 8) a.cy = a.h * 0.55 + 8;
          else if (a.cy > h - a.h * 0.55 - 8) a.cy = h - a.h * 0.55 - 8;
        }
        if (!moved) break;
      }
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 3;
      for (let i = layoutCount - 1; i >= 0; i--) {
        const item = this.floatingLayout[i];
        const ft = item.ft!;
        const drawY = item.cy + item.h * 0.45;
        ctx.globalAlpha = item.alpha;
        ctx.font = ft.crit ? `700 24px ${OVERLAY_FONT}` : `700 17px ${OVERLAY_FONT}`;
        ctx.strokeText(ft.text, item.sx, drawY);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, item.sx, drawY);
        item.ft = null;
      }
      ctx.globalAlpha = 1;
    } else if (this.floatingLayout.length > 0) {
      this.floatingLayout.length = 0;
    }
  }

  /** Where to go: marks over what has to be done, or on the rim of the screen, with the way there in metres */
  private drawWaypoints(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const u = hudZoom(w, h);
    const t = performance.now() / 1000;
    const marks = this.mission?.hud().marks ?? this.siege!.hud().marks;
    const stolen = this.mission?.hud().auntie?.has ?? false;
    const eye = this.camera.position;
    const ahead = this.camera.getWorldDirection(this.tmpV1);
    for (const m of marks) {
      if ((!m.wanted && m.kind !== 'bucket') || (m.kind === 'bucket' && stolen)) continue;
      const far = Math.hypot(m.x - this.playerPos.x, m.z - this.playerPos.z);
      if (far < (m.kind === 'bucket' || m.kind === 'heart' ? 16 : m.kind === 'goal' ? 4 : 9)) continue;
      const behind = (m.x - eye.x) * ahead.x + (m.y + 3 - eye.y) * ahead.y + (m.z - eye.z) * ahead.z < 0;
      const p = this.tmpOverlayProj.set(m.x, m.y + (m.kind === 'nest' || m.kind === 'auntie' ? 5 : 3.4), m.z).project(this.camera);
      let [nx, ny] = behind ? [-p.x, -p.y] : [p.x, p.y];
      // Clear of the panels along the edges
      const [rx, ry] = [0.86, 0.62];
      const out = Math.max(Math.abs(nx) / rx, Math.abs(ny) / ry);
      const off = behind || out > 1;
      if (off) {
        if (behind && out < 1) ny = -ry;
        const k = Math.max(Math.abs(nx) / rx, Math.abs(ny) / ry) || 1;
        [nx, ny] = [nx / k, ny / k];
      }
      const [x, y] = [(nx * 0.5 + 0.5) * w, (-ny * 0.5 + 0.5) * h];
      ctx.globalAlpha = off ? 1 : 0.92;
      drawMissionMark(ctx, m, x, y, u * 1.15, t);
      if (off) {
        const a = Math.atan2(-ny * h, nx * w);
        ctx.save();
        ctx.translate(x + Math.cos(a) * 19 * u, y + Math.sin(a) * 19 * u);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(7 * u, 0);
        ctx.lineTo(-2 * u, 5 * u);
        ctx.lineTo(-2 * u, -5 * u);
        ctx.closePath();
        ctx.fillStyle = m.kind === 'bucket' || m.kind === 'heart' ? '#4effce' : m.kind === 'auntie' ? '#ff8a6a' : '#ffc24a';
        ctx.fill();
        ctx.restore();
      }
      ctx.font = `600 ${15 * u}px ${OVERLAY_FONT}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 3 * u;
      const label = m.kind === 'bucket' ? `Crumb ${Math.round(far)} m` : m.kind === 'heart' ? `Heart ${Math.round(far)} m` : m.kind === 'auntie' ? `${stolen ? 'Auntie has Crumb' : 'Auntie'} ${Math.round(far)} m` : `${Math.round(far)} m`;
      ctx.strokeText(label, x, y + 27 * u);
      ctx.fillStyle = '#f2eee2';
      ctx.fillText(label, x, y + 27 * u);
    }
    ctx.globalAlpha = 1;
  }

  /** What the minimap shows besides defenses, laid over the large map that takes its place */
  private drawMapMarks(ctx: CanvasRenderingContext2D, project: (x: number, y: number, z: number) => [number, number] | null, u: number): void {
    const parts = this.mission ?? this.siege;
    for (const m of parts ? missionInOrder(parts.hud().marks) : []) {
      const at = project(m.x, m.y, m.z);
      if (at) drawMissionMark(ctx, m, ...at, u * 1.25, performance.now() / 1000);
    }
    if (!this.mission) {
      const [cx, cz] = coreCentre(this.activeSector);
      const core = this.siege ? null : project(cx, this.terrain.heightAt(cx, cz), cz);
      if (core) drawCoreMark(ctx, ...core, u * 1.25);
      const seen = this.reelHere();
      const camera = seen && project(seen.x, seen.y, seen.z);
      if (camera) drawReelMark(ctx, ...camera, u * 1.2);
      const job = this.jobHere();
      const order = job && project(job.at.x, job.at.y, job.at.z);
      if (order) drawJobMark(ctx, ...order, u * 1.2);
    }
    for (const g of gatesInOrder(this.gateMarks())) {
      const at = project(g.x, this.terrain.heightAt(g.x, g.z), g.z);
      if (at) drawGateMark(ctx, g, ...at, u * 1.1, performance.now() / 1000);
    }
    const last = this.onlyLastOnes();
    for (const a of this.aliens) {
      const at = a.dead || ALIEN_SPECIES[a.species].rooted ? null : project(a.pos.x, a.pos.y + a.hoverY, a.pos.z);
      if (at) drawAlienMark(ctx, ...at, a.species === 'matriarch', u, last ? performance.now() / 1000 : null);
    }
    const { x, y, z } = this.playerPos;
    const at = project(x, y, z);
    const ahead = project(x + Math.sin(this.playerYaw), y, z + Math.cos(this.playerYaw));
    if (at && ahead) drawPatchMark(ctx, ...at, Math.atan2(ahead[1] - at[1], ahead[0] - at[0]), u * 1.3);
  }

  private gateMarks(): MinimapSnapshot['gates'] {
    const { allOut } = this;
    return this.currentGates().map((g) => {
      const { x, z } = sectorGates(this.activeSector)[g.number - 1];
      return { ...g, role: allOut ? 'idle' : g.role, x, z };
    });
  }

  /** So few are left that they get a ring on the map, or one looks for them for minutes */
  private onlyLastOnes(): boolean {
    return this.allOut && this.walkingAliens() <= LAST_ONES;
  }

  private getCurrentPlayerZone(): string {
    return this.activeSector.shortName;
  }

  private describeWave(): HudSnapshot['nextWave'] {
    const waves = this.activeSector.waves;
    const def = waveDef(this.activeSector, this.activeSectorWave);
    if (!def) return null;
    const counts = new Map<AlienSpeciesId, number>();
    const swarm = DIFFICULTY_MAP[this.difficulty].count * this.rules.count * (1 + Math.max(0, this.activeSectorWave - waves.length) * 0.05);
    for (const e of def.entries) counts.set(e.species, (counts.get(e.species) ?? 0) + headcount(e, swarm));
    const entries = [...counts].map(([species, count]) => ({ species, count })).sort((a, b) => ALIEN_SPECIES[a.species].hp - ALIEN_SPECIES[b.species].hp);
    return { title: def.title, entries, gates: def.gates };
  }

  private buildHudSnapshot(): HudSnapshot {
    const sel = this.getAimedTower();
    let aimedTowerInfo: HudSnapshot['aimedTowerInfo'] = null;
    if (sel) {
      const spec = TOWER_MAP[sel.type];
      const nextTier = sel.tier < 3 ? ((sel.tier + 1) as 2 | 3) : null;
      aimedTowerInfo = {
        id: sel.id,
        type: sel.type,
        mount: spec.mount,
        name:
          sel.type === 'sentry'
            ? `${spec.tierNames[sel.tier - 1]} • ${this.mods.sentryBarrelCount}× Barrel`
            : spec.tierNames[sel.tier - 1],
        tier: sel.tier,
        nextTierName: nextTier ? spec.tierNames[nextTier - 1] : null,
        upgradeCost: sel.tier < 3 ? this.upgradePrice(sel.type, sel.tier as 1 | 2) : null,
        sellValue: this.getTowerSellValue(sel),
        kills: sel.kills,
        damageDealt: Math.round(sel.damageDealt),
        lockedByTree: nextTier !== null && nextTier > this.mods.maxTowerTier,
      };
    }

    const boss = this.mission?.boss ?? this.aliens.find((a) => !a.dead && a.species === 'matriarch');
    const storyActInfo = getStoryActForWave(this.wave, this.cryoWingUnlocked);
    return {
      mode: this.mode,
      mission: this.mission?.hud() ?? null,
      siege: this.siege?.hud() ?? null,
      wave: this.activeSectorWave,
      maxWaves: this.activeSector.waves.length,
      endless: this.endless,
      order: this.order,
      unarmed: this.rules.unarmed,
      endlessBest: this.endlessBest.get(this.activeSector.mapId) ?? 0,
      difficulty: this.difficulty,
      waveActive: this.waveActive || this.sectorHeldTimer > 0,
      wavePrepRemaining: this.wavePrepRemaining,
      wavePrepDuration: this.wavePrepDuration,
      enemiesAlive: this.siege ? this.walkingAliens() : this.aliens.filter((a) => !a.dead).length,
      enemiesRemainingToSpawn: this.spawnQueue.length,
      allOut: this.allOut,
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
      playerSlowPct: this.playerSlowTimer > 0 ? Math.round(this.playerSlowAmount * 100) : 0,
      playerSlowRemaining: Number(this.playerSlowTimer.toFixed(1)),
      playerSlowColor: this.playerSlowColor,
      playerCorroding: this.playerCorrodeTimer > 0,
      playerInPool: this.playerInPool,
      playerZone: this.getCurrentPlayerZone(),
      character: this.shift.who,
      joined: CHARACTERS.filter((c) => this.hasJoined(c.id)).map((c) => c.id),
      heard: this.radio.log,
      replaying: this.again?.beat ?? null,
      ability: this.shift.abilityState,
      dash: this.shift.dashState,
      drawn: this.shift.draw,
      lineWould: this.mode === 'play' && !this.tacticalCam ? this.shift.lineWould : null,
      doubleJumpUnlocked: this.canAirJump,
      doubleJumpReady: this.canAirJump && (this.playerGrounded || this.airJumpAvailable),
      activeWeapon: this.activeWeapon,
      preferredLoadout: [...this.preferredLoadout],
      lockedLoadout: [...this.lockedLoadout],
      carried: this.carried(),
      unlockedWeapons: this.availableWeapons(),
      newlyUnlockedWeapon: this.newlyUnlockedWeapon,
      unlockedTowers: Array.from(this.unlockedTowers).filter((t) => this.atHand(t)),
      newlyUnlockedTowers: Array.from(this.newlyUnlockedTowers),
      selectedBuild: this.selectedBuild,
      removeMode: this.removeMode,
      hoveredRemoveTower: (() => {
        if (!this.removeMode || this.hoveredRemoveTowerId === null) return null;
        const rtw = this.towers.find((t) => t.id === this.hoveredRemoveTowerId);
        if (!rtw) return null;
        return {
          id: rtw.id,
          name: TOWER_MAP[rtw.type].tierNames[rtw.tier - 1],
          tier: rtw.tier,
          sellValue: this.getTowerSellValue(rtw),
        };
      })(),
      aimedTowerInfo,
      tacticalCam: this.tacticalCam,
      mouseAway: this.mouse.away,
      pad: padInHand(),
      paused: this.paused && !this.photo,
      runActive: this.hasActiveRun,
      muted: this.sound.muted,
      settings: this.paused ? cloneSettings(this.settings) : this.settings,
      bossInfo: boss
        ? { name: ALIEN_SPECIES[boss.species].name, hp: Math.max(0, Math.round(boss.hp)), maxHp: boss.maxHp }
        : null,
      bannerText: this.bannerText,
      bannerColor: this.bannerColor,
      buildWarning: this.buildWarning,
      buildValid: this.buildValid,
      buildRotationDeg: this.getCurrentBuildRotationDeg(),
      hitMarker: this.hitMarker,
      hitMarkerCrit: this.hitMarkerCrit,
      damageFlash: this.damageFlash,
      slowFlash: this.slowFlash,
      corrodeFlash: this.corrodeFlash,
      labSpecies: this.lab.activeSpecies,
      labHasRooted: this.isSectorUnlocked(MISSIONS[0].id),
      labAnim: this.lab.animState,
      labLighting: this.lab.lightingMode,
      totalUpgradePointsSpent: this.upgrades.getTotalSpent(),
      totalUpgradeRanks: this.upgrades.getTotalRanks(),
      maxUpgradeRanks: this.upgrades.getMaxRanks(),
      allUpgradesUnlocked: this.upgrades.isAllMaxed(),
      cinematic: this.mode === 'play' ? this.director.state() : null,
      comboFeed: this.comboFeed.filter((f) => f.until > this.elapsed).map((f) => ({ id: f.id, ...f.award, patch: f.patch })),
      comboLeft: this.combo > 0 ? this.comboTimer / 4.2 : 0,
      playerDown: this.playerDownTimer,
      nextWave: this.describeWave(),
      interact: this.interactPrompt(),
      openNote: this.openNote && { map: this.activeSector.mapId, id: this.openNote.note.id },
      openJob: this.jobView(),
      retryWave: this.waveCheckpoint?.activeSectorWave ?? null,
      activeTowerCount: this.mapCompleted ? 0 : this.towers.length,
      activeTowerScrap: this.mapCompleted ? 0 : this.towers.reduce((sum, t) => sum + t.investedScrap, 0),
      sentries: this.towers
        .filter((t) => t.type === 'sentry')
        .map((t) => ({ id: t.id, tier: t.tier, ammo: Math.ceil(t.ammo), max: t.ammoMax, reload: t.reloadTimer / XenocryptEngine.SENTRY_RELOAD_SECONDS, firing: t.cooldown > 0 && t.muzzleFlashTimer > -0.4 && t.reloadTimer <= 0 && t.recoilVel !== 0 })),
      gameOver: this.gameOver && !this.director.active,
      victory: this.victory && !this.director.active,
      fps: this.fps,
      storyAct: storyActInfo.act,
      storyTitle: storyActInfo.title,
      unlockedWings: Array.from(this.unlockedWings),
      cryoWingUnlocked: this.cryoWingUnlocked,
      activeRadio: this.radio.current,
      guide: this.mode === 'play' && !this.mission ? this.guide.view(this.settings.keyboard, this.shift.def.ability.name, this.activeSectorWave) : null,
      guideOn: this.guide.on,
      patchMood: this.patchMood,
      shutterClosed: this.shutterActiveTimer > 0,
      sectorId: this.pendingRun?.activeSectorId ?? this.activeSector.id,
      mapId: this.pendingRun?.activeMapId ?? this.activeSector.mapId,
      sectorIndex: this.activeSector.index,
      totalSectors: SECTORS.length,
      sectorName: this.activeSector.name,
      sectorShortName: this.activeSector.shortName,
      placeName: placeName(this.activeSector),
      sectorAreaSqm: this.activeSector.walkableSqm,
      totalPlayableAreaSqm: TOTAL_PLAYABLE_WALKABLE_SQM,
      areaMultiplier: Number(WALKABLE_AREA_MULTIPLIER.toFixed(1)),
      sectorCeilingHeight: this.activeSector.ceilingHeight,
      sectorWave: this.activeSectorWave,
      sectorMaxWaves: this.activeSector.waves.length,
      totalWavesCompleted:
        SECTORS.reduce((acc, s) => acc + (this.clearedSectors.has(s.id) ? s.waves.length : this.sectorBestWaves(s.id)), 0),
      totalCampaignWaves: TOTAL_CAMPAIGN_WAVES,
      sectorSummaries: this.buildSectorSummaries(),
      unlockedSectors: Array.from(this.unlockedSectors),
      clearedSectors: Array.from(this.clearedSectors),
      lastClearReport: this.lastClearReport,
      showcaseAllSectorsUnlocked: this.showcaseAllSectorsUnlocked,
      coreDamageFlash: this.coreDamageFlash,
      minimap: this.mode === 'play' ? this.buildMinimapSnapshot() : undefined,
      savedGame: this.savedGameSummary,
      sectorInteractiveProps: this.sectorProps
        ? this.sectorProps.props.map((pr) => {
            const st = this.sectorProps!.getPropState(pr.id);
            return {
              id: pr.id,
              label: pr.label,
              ready: st ? st.ready : true,
              cooldownRemaining: st ? st.cooldownRemaining : 0,
            };
          })
        : [],
    };
  }

  private minimapMovers(): MinimapMovers {
    const enemies: MinimapSnapshot['enemies'] = [];
    const last = this.onlyLastOnes();
    for (const a of this.aliens) {
      if (!a.dead && !ALIEN_SPECIES[a.species].rooted) enemies.push({ x: a.pos.x, z: a.pos.z, boss: a.species === 'matriarch', last });
    }
    return {
      player: { x: this.playerPos.x, z: this.playerPos.z, yaw: this.playerYaw },
      enemies,
      mission: (this.mission ?? this.siege)?.hud().marks ?? null,
    };
  }

  private buildMinimapSnapshot(): MinimapSnapshot {
    return {
      ...this.minimapMovers(),
      sector: this.activeSector,
      terrain: this.terrain,
      defenses: this.buildDefenseMarks(),
      gates: this.gateMarks(),
      job: this.jobHere()?.at ?? null,
      reel: this.reelHere(),
      breached: this.coreBreachTimer > 0,
    };
  }

  private buildDefenseMarks(): DefenseMark[] {
    return this.towers.map((t) => ({
      id: t.id,
      group: defenseGroup(t.type, t.mountKind),
      x: t.pos.x,
      y: t.pos.y,
      z: t.pos.z,
      yaw: t.yaw,
      damaged: isBarricadeDamaged(t.type, t.hp, t.maxHp),
    }));
  }

  private emitHud(): void {
    this.tendMouse();
    this.onHudUpdate(this.buildHudSnapshot());
  }
}
