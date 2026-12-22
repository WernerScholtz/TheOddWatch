import { CinemaHud } from './cinemaHud';
import { Minimap } from './minimap';
import { drawSectorBlueprint } from './sectorPlanArt';
import { getSectorTerrain } from '../world/terrain';
import type {
  AlienAnimState,
  HudSnapshot,
  PatchMood,
  SectorId,
  SectorSummaryHud,
  TowerType,
  UpgradeBranch,
  WeaponId,
  WingId,
} from '../types';
import {
  ALIEN_SPECIES,
  ALIEN_SPECIES_ORDER,
  TOWERS,
  TOWER_MAP,
  UPGRADE_TREE,
  WEAPONS,
  WEAPON_MAP,
} from '../game/data';
import {
  SECTORS,
  TOTAL_CAMPAIGN_WAVES,
  TOTAL_PLAYABLE_BBOX_SQM,
  TOTAL_PLAYABLE_WALKABLE_SQM,
  WALKABLE_AREA_MULTIPLIER,
} from '../game/sectors';
import { SHIP_WINGS, SHIP_WING_ORDER } from '../game/shipLayout';
import { PATCH_FIELD_NOTES, STORY_ACTS } from '../game/story';
import {
  KEY_BIND_LIST,
  formatKeyCode,
  type AimConvergenceMode,
  type GraphicsPreset,
  type KeyBindAction,
  type ShadowQuality,
} from '../game/settings';
import type { XenocryptEngine } from '../game/engine';

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatAreaK(sqm: number): string {
  if (sqm >= 1000) return `${Math.round(sqm / 1000)}K m²`;
  return `${Math.round(sqm)} m²`;
}

function formatExactSqm(sqm: number): string {
  return `${Math.round(sqm).toLocaleString()} m²`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toRoman(act: number): string {
  if (act === 1) return 'I';
  if (act === 2) return 'II';
  if (act === 3) return 'III';
  return String(act);
}

function renderPatchPortrait(mood: PatchMood): string {
  let eyes = '';
  let visorGlow = '#4fefff';
  let statusBadge = 'IDLE';

  if (mood === 'combat') {
    visorGlow = '#ffbe4f';
    statusBadge = 'ENGAGED';
    eyes = `
      <polygon points="15,28 29,31 28,37 15,35" fill="#ffd266" class="patch-eye"/>
      <polygon points="49,28 35,31 36,37 49,35" fill="#ffd266" class="patch-eye"/>
      <rect x="27" y="42" width="10" height="2" rx="1" fill="#ffaa3b" opacity="0.75"/>
    `;
  } else if (mood === 'hit') {
    visorGlow = '#ff6b85';
    statusBadge = 'ALERT';
    eyes = `
      <circle cx="22" cy="33" r="6.2" fill="none" stroke="#ff7a92" stroke-width="2.6" class="patch-eye-shock"/>
      <circle cx="42" cy="33" r="6.2" fill="none" stroke="#ff7a92" stroke-width="2.6" class="patch-eye-shock"/>
      <circle cx="22" cy="33" r="1.8" fill="#ffd9e0"/>
      <circle cx="42" cy="33" r="1.8" fill="#ffd9e0"/>
    `;
  } else if (mood === 'dash') {
    visorGlow = '#66f4ff';
    statusBadge = 'BOOST';
    eyes = `
      <path d="M14 29 L28 33 L14 37" fill="none" stroke="#78f7ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="patch-eye"/>
      <path d="M50 29 L36 33 L50 37" fill="none" stroke="#78f7ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="patch-eye"/>
    `;
  } else if (mood === 'build') {
    visorGlow = '#56f5d8';
    statusBadge = 'BUILD';
    eyes = `
      <circle cx="22" cy="33" r="5.2" fill="none" stroke="#5effd9" stroke-width="2.2" class="patch-eye"/>
      <line x1="15" y1="33" x2="29" y2="33" stroke="#5effd9" stroke-width="1.3" opacity="0.7"/>
      <line x1="22" y1="26" x2="22" y2="40" stroke="#5effd9" stroke-width="1.3" opacity="0.7"/>
      <rect x="37" y="28" width="10" height="10" rx="2.5" fill="#5effd9" class="patch-eye"/>
    `;
  } else if (mood === 'happy') {
    visorGlow = '#5effc6';
    statusBadge = 'HAPPY';
    eyes = `
      <path d="M15 36 Q22 26 29 36" fill="none" stroke="#6dffcc" stroke-width="3.2" stroke-linecap="round" class="patch-eye-happy"/>
      <path d="M35 36 Q42 26 49 36" fill="none" stroke="#6dffcc" stroke-width="3.2" stroke-linecap="round" class="patch-eye-happy"/>
      <path d="M27 42 Q32 46 37 42" fill="none" stroke="#6dffcc" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>
    `;
  } else {
    eyes = `
      <rect x="16" y="27" width="12" height="11.5" rx="4.5" fill="#5ef0ff" class="patch-eye patch-blink"/>
      <rect x="36" y="27" width="12" height="11.5" rx="4.5" fill="#5ef0ff" class="patch-eye patch-blink"/>
      <circle cx="19.5" cy="30.5" r="1.5" fill="#e9ffff" opacity="0.85"/>
      <circle cx="39.5" cy="30.5" r="1.5" fill="#e9ffff" opacity="0.85"/>
    `;
  }

  return `
    <div class="portrait-wrap portrait-patch mood-${mood}" style="--p-glow:${visorGlow}" title="M-08 PATCH • ${statusBadge}">
      <svg viewBox="0 0 64 64" class="portrait-svg" aria-hidden="true">
        <defs>
          <linearGradient id="patchShell" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffe175"/>
            <stop offset="55%" stop-color="#f2b632"/>
            <stop offset="100%" stop-color="#b97c10"/>
          </linearGradient>
          <linearGradient id="patchVisor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0b1726"/>
            <stop offset="100%" stop-color="#050b14"/>
          </linearGradient>
        </defs>
        <!-- Radio antenna -->
        <line x1="46" y1="15" x2="51" y2="5" stroke="#c8d6e6" stroke-width="2" stroke-linecap="round" class="patch-antenna"/>
        <circle cx="51.5" cy="4.5" r="3" fill="${visorGlow}" class="patch-beacon"/>
        <!-- Side ear pods -->
        <rect x="4" y="27" width="6" height="14" rx="2.5" fill="#9fb0c4" stroke="#303e4d" stroke-width="1"/>
        <rect x="54" y="27" width="6" height="14" rx="2.5" fill="#9fb0c4" stroke="#303e4d" stroke-width="1"/>
        <!-- Rounded yellow M-08 helmet -->
        <rect x="8" y="13" width="48" height="39" rx="14" fill="url(#patchShell)" stroke="#ffe89c" stroke-width="1.2"/>
        <!-- Ceramic top cap -->
        <path d="M18 13 Q32 9 46 13" fill="none" stroke="#eef4fa" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>
        <!-- Recessed dark visor -->
        <rect x="12" y="20" width="40" height="26" rx="8" fill="url(#patchVisor)" stroke="${visorGlow}" stroke-opacity="0.5" stroke-width="1.2"/>
        <!-- Subtle visor sheen -->
        <path d="M15 24 Q24 21 36 22" fill="none" stroke="#a8eeff" stroke-width="1.1" opacity="0.22" stroke-linecap="round"/>
        ${eyes}
        <!-- Tiny stencil badge -->
        <rect x="24" y="48.5" width="16" height="3.2" rx="1.2" fill="#2c210b" opacity="0.55"/>
        <rect x="26" y="49.5" width="12" height="1.2" rx="0.6" fill="#fff0b8" opacity="0.65"/>
      </svg>
    </div>
  `;
}

function renderSolarisPortrait(): string {
  return `
    <div class="portrait-wrap portrait-solaris" style="--p-glow:#56e8ff" title="SOLARIS // SHIP AI">
      <svg viewBox="0 0 64 64" class="portrait-svg" aria-hidden="true">
        <defs>
          <radialGradient id="solarisCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff6cc"/>
            <stop offset="40%" stop-color="#ffd166"/>
            <stop offset="78%" stop-color="#3cd8ff" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#0a2738" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="24" fill="url(#solarisCore)" class="solaris-halo"/>
        <circle cx="32" cy="32" r="21" fill="none" stroke="#56e8ff" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="10 6" class="solaris-ring-outer"/>
        <circle cx="32" cy="32" r="15.5" fill="none" stroke="#ffd166" stroke-opacity="0.72" stroke-width="1.5" stroke-dasharray="14 8" class="solaris-ring-inner"/>
        <circle cx="32" cy="32" r="10.5" fill="rgba(8, 22, 36, 0.88)" stroke="#78f0ff" stroke-width="1.4"/>
        <!-- Animated AI voice waveform bars -->
        <rect x="25.5" y="29" width="2" height="6" rx="1" fill="#ffd166" class="solaris-bar b1"/>
        <rect x="29" y="26" width="2" height="12" rx="1" fill="#78f0ff" class="solaris-bar b2"/>
        <rect x="32.5" y="24" width="2" height="16" rx="1" fill="#fff2be" class="solaris-bar b3"/>
        <rect x="36" y="27" width="2" height="10" rx="1" fill="#56e8ff" class="solaris-bar b4"/>
      </svg>
    </div>
  `;
}

interface CampaignEngineHooks {
  deployToSector?: (sectorId: SectorId) => void;
  openStagingMenu?: () => void;
  setShowcaseUnlockAllSectors?: (unlocked: boolean) => void;
  toggleCryoWing?: () => void;
  dismissRadio?: () => void;
}

const BRANCH_META: Record<UpgradeBranch, { title: string; subtitle: string; color: string }> = {
  arsenal: {
    title: 'Arsenal',
    subtitle: 'Vanguard Weapons & Ordnance',
    color: '#ff8a5c',
  },
  fortress: {
    title: 'Fortress',
    subtitle: 'Barricades, Towers & Traps',
    color: '#48d8ff',
  },
  command: {
    title: 'Command',
    subtitle: 'Core Shield, Economy & Combos',
    color: '#7dffb3',
  },
};

function nodePosPercent(tier: number, col: number, hasTier3 = false): { x: number; y: number } {
  const xMap = [26, 50, 74];
  const yMap: Record<number, number> = hasTier3
    ? {
        0: 9.5,
        1: 29.5,
        2: 50,
        3: 70.5,
        4: 90,
      }
    : {
        0: 11,
        1: 34,
        2: 60,
        3: 75,
        4: 87,
      };
  return { x: xMap[col] ?? 50, y: yMap[tier] ?? 50 };
}

interface PlayHudRefs {
  damageFlash: HTMLDivElement;
  slowFlash: HTMLDivElement;
  corrodeFlash: HTMLDivElement;
  crosshair: HTMLDivElement;
  hitMarker: HTMLDivElement;
  zoneLabel: HTMLDivElement;
  zoneVal: HTMLDivElement;
  waveVal: HTMLDivElement;
  coreLabel: HTMLDivElement;
  coreFill: HTMLDivElement;
  shieldWrap: HTMLDivElement;
  shieldFill: HTMLDivElement;
  suitHpCard: HTMLDivElement;
  suitHpVal: HTMLSpanElement;
  suitHpFill: HTMLDivElement;
  corrodePill: HTMLSpanElement;
  corrodeText: HTMLSpanElement;
  slowPill: HTMLSpanElement;
  slowText: HTMLSpanElement;
  djumpPill: HTMLSpanElement;
  djumpText: HTMLSpanElement;
  boostPill: HTMLSpanElement;
  scrapVal: HTMLDivElement;
  hostilesVal: HTMLDivElement;
  comboCard: HTMLDivElement;
  comboVal: HTMLDivElement;
  actKicker: HTMLSpanElement;
  actTitle: HTMLSpanElement;
  wingPills: Record<WingId, { el: HTMLSpanElement; label: Text }>;
  shutterPill: HTMLSpanElement;
  sendWaveBtn: HTMLButtonElement;
  deckplanBtn: HTMLButtonElement;
  cryoBtn: HTMLButtonElement;
  camBtn: HTMLButtonElement;
  minimap: Minimap;
  aimBtn: HTMLButtonElement;
  muteBtn: HTMLButtonElement;
  bossBar: HTMLDivElement;
  bossName: HTMLSpanElement;
  bossHpText: HTMLSpanElement;
  bossFill: HTMLDivElement;
  prepBanner: HTMLDivElement;
  prepCountdown: HTMLSpanElement;
  prepSkipBtn: HTMLButtonElement;
  prepFill: HTMLDivElement;
  eventBanner: HTMLDivElement;
  propCard: HTMLDivElement;
  propKeycap: HTMLDivElement;
  propLabel: HTMLSpanElement;
  propWingTag: HTMLSpanElement;
  propStatus: HTMLDivElement;
  propCdFill: HTMLDivElement;
  buildWarning: HTMLDivElement;
  radioSlot: HTMLDivElement;
  inspectorSlot: HTMLDivElement;
  endSlot: HTMLDivElement;
  weaponSlots: Map<WeaponId, { btn: HTMLButtonElement; rightTag: HTMLSpanElement; meta: HTMLDivElement }>;
  buildSlots: Map<TowerType, { btn: HTMLButtonElement; rightTag: HTMLSpanElement; meta: HTMLDivElement }>;
  removeBtn: HTMLButtonElement;
  // Last-applied scalar cache to skip redundant DOM writes
  prev: {
    damageFlashBucket: number;
    slowFlashBucket: number;
    slowFlashColor: string;
    corrodeFlashBucket: number;
    suitHpText: string;
    suitHpPct: string;
    suitHpState: string;
    corrodeKey: string;
    slowKey: string;
    djumpKey: string;
    boostActive: boolean;
    tacticalCam: boolean;
    camKey: string;
    crosshairClass: string;
    crosshairColor: string;
    hitMarkerState: number;
    zoneLabelText: string;
    zone: string;
    waveText: string;
    coreText: string;
    corePct: string;
    hasShield: boolean;
    shieldPct: string;
    scrapText: string;
    hostilesText: string;
    combo: number;
    actKicker: string;
    actTitle: string;
    wingsKey: string;
    shutterClosed: boolean;
    sendWaveVisible: boolean;
    sendWaveLabel: string;
    inCampaign: boolean;
    cryoOpen: boolean;
    pointerLocked: boolean;
    muted: boolean;
    bossKey: string;
    prepKey: string;
    bannerKey: string;
    propKey: string;
    warningKey: string;
    radioKey: string;
    inspectorKey: string;
    endKey: string;
    weaponsKey: string;
    buildsKey: string;
    removeMode: boolean;
  };
}

const FPS_STORAGE_KEY = 'xenocrypt.showFps';

export class HudRenderer {
  private readonly sectorPlanCache = new Map<SectorId, HTMLCanvasElement>();
  private root: HTMLElement;
  private contentEl: HTMLDivElement;
  private readonly cinema: CinemaHud;
  private fpsWrap: HTMLDivElement;
  private fpsBtn: HTMLButtonElement;
  private fpsNumEl: HTMLSpanElement;
  private showFps = false;
  private lastFps = -1;
  private lastFpsTier = '';
  private engine: XenocryptEngine;
  private lastKey = '';
  private activeView: 'none' | 'title' | 'play' | 'staging' | 'upgrades' | 'lab' | 'paused' = 'none';
  private playRefs: PlayHudRefs | null = null;
  private pauseTab: 'root' | 'settings' | 'gameplay' = 'root';
  private settingsTab: 'sound' | 'controls' | 'graphics' = 'sound';
  private stagingTab: 'briefing' | 'upgrades' | 'settings' = 'briefing';
  private stagingSettingsTab: 'sound' | 'controls' | 'graphics' | 'gameplay' = 'sound';
  private stagingSelectedSector: SectorId | null = null;
  private prevClearReportSig = '';
  private controlsSubTab: 'mouse' | 'keyboard' = 'mouse';
  private rebindingAction: KeyBindAction | null = null;
  private wasPaused = false;
  private currentSnap: HudSnapshot | null = null;

  private get campaignHooks(): CampaignEngineHooks {
    return this.engine as unknown as CampaignEngineHooks;
  }

  constructor(root: HTMLElement, engine: XenocryptEngine) {
    this.root = root;
    this.engine = engine;
    this.showFps = this.engine.settings.graphics.showFps || this.loadShowFps();

    this.contentEl = document.createElement('div');
    this.contentEl.className = 'hud-content';

    this.fpsWrap = document.createElement('div');
    this.fpsWrap.className = 'fps-corner interactive';
    this.fpsBtn = document.createElement('button');
    this.fpsBtn.type = 'button';
    this.fpsBtn.className = 'fps-toggle';
    this.fpsBtn.title = 'Toggle FPS counter [F3]';
    this.fpsBtn.setAttribute('aria-pressed', String(this.showFps));
    this.fpsBtn.innerHTML = `<span class="fps-dot" aria-hidden="true"></span><span class="fps-num">--</span><span class="fps-label">FPS</span>`;
    this.fpsNumEl = this.fpsBtn.querySelector('.fps-num') as HTMLSpanElement;
    this.fpsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleFps();
    });
    this.fpsWrap.appendChild(this.fpsBtn);

    this.root.appendChild(this.contentEl);
    this.cinema = new CinemaHud(() => this.engine.skipCinematic());
    this.root.appendChild(this.cinema.el);
    this.root.appendChild(this.fpsWrap);

    window.addEventListener('keydown', this.handleGlobalKeyDown, true);
    this.applyFpsToggleState();
  }

  private loadShowFps(): boolean {
    try {
      return window.localStorage.getItem(FPS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveShowFps(): void {
    try {
      window.localStorage.setItem(FPS_STORAGE_KEY, this.showFps ? '1' : '0');
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  private handleGlobalKeyDown = (e: KeyboardEvent): void => {
    if (this.rebindingAction) {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        this.cancelRebind();
        return;
      }
      const action = this.rebindingAction;
      this.rebindingAction = null;
      this.engine.setKeyCaptureActive(false);
      this.engine.setKeyBinding(action, e.code);
      this.engine.playUiClick();
      this.forceRerender();
      return;
    }
    if (e.code === 'F3' && !e.repeat) {
      e.preventDefault();
      this.toggleFps();
    }
  };

  private cancelRebind(): void {
    this.rebindingAction = null;
    this.engine.setKeyCaptureActive(false);
    this.forceRerender();
  }

  private forceRerender(): void {
    this.lastKey = '';
    if (this.currentSnap) this.render(this.currentSnap);
  }

  public toggleFps(): void {
    this.setFpsVisible(!this.showFps);
  }

  private setFpsVisible(next: boolean): void {
    this.showFps = next;
    this.saveShowFps();
    this.applyFpsToggleState();
    if (this.engine.settings.graphics.showFps !== next) {
      this.engine.updateSettings({ graphics: { showFps: next } });
    }
  }

  private applyFpsToggleState(): void {
    this.fpsBtn.classList.toggle('is-on', this.showFps);
    this.fpsBtn.setAttribute('aria-pressed', String(this.showFps));
    this.fpsNumEl.hidden = !this.showFps;
  }

  private updateFpsDisplay(fps: number): void {
    const rounded = Math.max(0, Math.round(fps));
    if (rounded === this.lastFps) return;
    this.lastFps = rounded;
    this.fpsNumEl.textContent = String(rounded);
    const tier = rounded >= 55 ? 'fps-good' : rounded >= 30 ? 'fps-warn' : 'fps-low';
    if (tier !== this.lastFpsTier) {
      if (this.lastFpsTier) this.fpsBtn.classList.remove(this.lastFpsTier);
      this.fpsBtn.classList.add(tier);
      this.lastFpsTier = tier;
    }
  }

  public render(snap: HudSnapshot): void {
    this.currentSnap = snap;
    this.updateFpsDisplay(snap.fps);
    this.cinema.update(snap.cinematic);
    this.contentEl.classList.toggle('cinematic', snap.cinematic !== null);

    // Keep FPS toggle in sync with settings
    if (snap.settings.graphics.showFps !== this.showFps) {
      this.showFps = snap.settings.graphics.showFps;
      this.applyFpsToggleState();
    }

    // Reset pause menu navigation cleanly whenever pause state flips
    if (snap.paused !== this.wasPaused) {
      this.wasPaused = snap.paused;
      this.pauseTab = 'root';
      if (this.rebindingAction) {
        this.rebindingAction = null;
        this.engine.setKeyCaptureActive(false);
      }
      this.lastKey = '';
    }

    // Pause menu overlay — use structural signature so dragging range sliders never loses focus
    if (snap.paused) {
      const kbSig = Object.values(snap.settings.keyboard).join(',');
      const pauseKey = JSON.stringify([
        'paused',
        this.pauseTab,
        this.settingsTab,
        this.controlsSubTab,
        this.rebindingAction,
        snap.muted,
        snap.settings.mouse.invertY,
        snap.settings.mouse.pointerLockOnClick,
        snap.settings.mouse.scrollWeaponSwap,
        snap.settings.graphics.preset,
        snap.settings.graphics.pixelRatioScale,
        snap.settings.graphics.shadows,
        snap.settings.graphics.bloom,
        snap.settings.graphics.fog,
        snap.settings.graphics.showFps,
        snap.settings.gameplay.aimConvergence,
        kbSig,
        snap.playerZone,
        snap.wave,
        snap.coreHp,
        snap.scrap,
        snap.kills,
        snap.unlockedWeapons?.length ?? 0,
        snap.unlockedTowers?.length ?? 0,
        snap.unlockedWings?.length ?? 0,
        Boolean(snap.cryoWingUnlocked),
        snap.totalUpgradeRanks,
        snap.allUpgradesUnlocked,
      ]);
      if (pauseKey === this.lastKey) return;
      this.lastKey = pauseKey;
      this.activeView = 'paused';
      this.playRefs = null;
      this.renderPauseMenu(snap);
      return;
    }

    // Keep title screen DOM stable during the background demo skirmish so buttons never swap mid-click
    if (snap.mode === 'title') {
      const titleKey = JSON.stringify([
        'title',
        snap.totalUpgradeRanks,
        snap.maxUpgradeRanks,
        snap.savedGame?.sectorId ?? null,
        snap.savedGame?.wave ?? null,
        snap.savedGame?.savedAt ?? null,
      ]);
      if (titleKey === this.lastKey) return;
      this.lastKey = titleKey;
      this.activeView = 'title';
      this.playRefs = null;
      this.renderTitle(snap);
      return;
    }

    // Play HUD: mount once and patch individual DOM nodes in place (zero innerHTML / backdrop-filter churn)
    if (snap.mode === 'play') {
      this.lastKey = '';
      if (this.activeView !== 'play' || !this.playRefs) {
        this.mountPlayHud();
        this.activeView = 'play';
      }
      this.patchPlayHud(snap);
      return;
    }

    // Intermediate Sector Staging Console — structural cache key preserves slider/scroll focus!
    if (snap.mode === 'staging') {
      const clearSig = snap.lastClearReport
        ? `${snap.lastClearReport.sectorId}|${snap.lastClearReport.grade}|${snap.lastClearReport.bonusScrap}|${snap.lastClearReport.kills}`
        : '';
      if (clearSig && clearSig !== this.prevClearReportSig) {
        this.prevClearReportSig = clearSig;
        this.stagingTab = 'briefing';
        if (snap.lastClearReport?.nextSectorId) {
          this.stagingSelectedSector = snap.lastClearReport.nextSectorId;
        }
      }
      const summaries = this.getSectorSummaries(snap);
      const selectedId = this.resolveStagingSector(snap, summaries);
      const kbSig = Object.values(snap.settings.keyboard).join(',');
      const stagingKey = JSON.stringify([
        'staging',
        this.stagingTab,
        selectedId,
        this.stagingSettingsTab,
        this.controlsSubTab,
        this.rebindingAction,
        snap.scrap,
        snap.totalUpgradeRanks,
        snap.maxUpgradeRanks,
        snap.allUpgradesUnlocked,
        Boolean(snap.showcaseAllSectorsUnlocked),
        snap.sectorId ?? '',
        snap.totalWavesCompleted ?? 0,
        snap.totalCampaignWaves ?? TOTAL_CAMPAIGN_WAVES,
        snap.clearedSectors?.join(',') ?? '',
        snap.unlockedSectors?.join(',') ?? '',
        snap.unlockedWeapons?.join(',') ?? '',
        snap.unlockedTowers?.join(',') ?? '',
        clearSig,
        snap.muted,
        snap.settings.mouse.invertY,
        snap.settings.mouse.pointerLockOnClick,
        snap.settings.mouse.scrollWeaponSwap,
        snap.settings.graphics.preset,
        snap.settings.graphics.pixelRatioScale,
        snap.settings.graphics.shadows,
        snap.settings.graphics.bloom,
        snap.settings.graphics.fog,
        snap.settings.graphics.showFps,
        snap.settings.gameplay.aimConvergence,
        kbSig,
        summaries.map((s) => `${s.id}:${s.unlocked ? 1 : 0}:${s.cleared ? 1 : 0}:${s.bestGrade ?? ''}:${s.savedTowers}`).join(','),
      ]);
      if (stagingKey === this.lastKey) return;
      this.lastKey = stagingKey;
      const isEntering = this.activeView !== 'staging';
      this.activeView = 'staging';
      this.playRefs = null;
      this.renderStagingMenu(snap, summaries, selectedId, isEntering);
      return;
    }

    // Upgrade Tree / Specimen Lab modal screens (low-frequency state transitions)
    const key = JSON.stringify([
      snap.mode,
      snap.scrap,
      snap.unlockedWeapons?.join(','),
      snap.unlockedTowers?.join(','),
      snap.labSpecies,
      snap.labAnim,
      snap.labLighting,
      snap.totalUpgradeRanks,
      snap.allUpgradesUnlocked,
    ]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.playRefs = null;

    if (snap.mode === 'upgrades') {
      this.activeView = 'upgrades';
      this.renderUpgradeTree(snap);
    } else {
      this.activeView = 'lab';
      this.renderSpecimenLab(snap);
    }
  }

  private getSectorSummaries(snap: HudSnapshot): SectorSummaryHud[] {
    if (snap.sectorSummaries && snap.sectorSummaries.length > 0) {
      return snap.sectorSummaries;
    }
    const unlockedSet = new Set<SectorId>(snap.unlockedSectors ?? ['airlock']);
    const clearedSet = new Set<SectorId>(snap.clearedSectors ?? []);
    const unlockAll = Boolean(snap.showcaseAllSectorsUnlocked);
    const recommended = SECTORS.find((s) => !clearedSet.has(s.id) && (unlockAll || unlockedSet.has(s.id)))?.id ?? 'atrium';
    return SECTORS.map((s) => ({
      id: s.id,
      index: s.index,
      name: s.name,
      shortName: s.shortName,
      subtitle: s.subtitle,
      accentColor: s.accentColor,
      ceilingHeight: s.ceilingHeight,
      waveCount: s.waves.length,
      bestGrade: null,
      bestWavesCleared: 0,
      unlocked: unlockAll || s.defaultUnlocked || unlockedSet.has(s.id),
      cleared: clearedSet.has(s.id),
      isCurrent: snap.sectorId === s.id,
      isRecommendedNext: s.id === recommended,
      isFinale: s.isFinale,
      savedTowers: 0,
      walkableSqm: s.walkableSqm,
      bboxSqm: s.bboxSqm,
      deckX: s.deckX,
      deckY: s.deckY,
      deckW: s.deckW,
      deckH: s.deckH,
      connections: s.connections,
      enemyPreview: s.enemyPreview,
      unlocksWeapons: s.unlocksWeaponsOnEnter,
      unlocksTowers: s.unlocksTowersOnEnter,
      propLabels: s.props.map((p) => p.label),
      hasSpaceWindows: s.hasSpaceWindows,
      hasHullAliens: s.hasHullAliens,
    }));
  }

  private resolveStagingSector(snap: HudSnapshot, summaries: SectorSummaryHud[]): SectorId {
    if (this.stagingSelectedSector && summaries.some((s) => s.id === this.stagingSelectedSector)) {
      return this.stagingSelectedSector;
    }
    if (snap.lastClearReport?.nextSectorId && summaries.some((s) => s.id === snap.lastClearReport!.nextSectorId)) {
      this.stagingSelectedSector = snap.lastClearReport.nextSectorId;
      return this.stagingSelectedSector;
    }
    if (snap.sectorId && summaries.some((s) => s.id === snap.sectorId)) {
      this.stagingSelectedSector = snap.sectorId;
      return this.stagingSelectedSector;
    }
    const rec = summaries.find((s) => s.isRecommendedNext && s.unlocked) ?? summaries.find((s) => s.unlocked) ?? summaries[0];
    this.stagingSelectedSector = rec.id;
    return rec.id;
  }

  private renderTitle(snap: HudSnapshot): void {
    const totalAreaK = formatAreaK(snap.totalPlayableAreaSqm ?? TOTAL_PLAYABLE_WALKABLE_SQM);
    const mult = Math.round(snap.areaMultiplier ?? WALKABLE_AREA_MULTIPLIER);
    const totalWaves = snap.totalCampaignWaves ?? TOTAL_CAMPAIGN_WAVES;
    const totalSectors = snap.totalSectors ?? SECTORS.length;
    const saved = snap.savedGame;
    const primaryActionsHtml = saved
      ? `
          <button class="btn btn-primary" data-act="continue-game">Continue (${escapeHtml(saved.sectorShortName)} &bull; W${saved.wave}/${saved.maxWaves})</button>
          <button class="btn" data-act="start-play">New Game</button>
        `
      : `
          <button class="btn btn-primary" data-act="start-play">Enter Combat</button>
        `;
    this.contentEl.innerHTML = `
      <div class="title-screen">
        <div class="title-kicker">USV AEGIS-IX // ${totalSectors}-SECTOR COLOSSAL ARK CAMPAIGN</div>
        <h1 class="title-logo">XENOCRYPT</h1>
        <div class="title-edition">THE LAST CUSTODIAN &mdash; ${mult}&times; EXPANDED ARK</div>
        <p class="title-sub">
          Guide <strong>M-08 &ldquo;PATCH&rdquo;</strong> and ship AI <strong>SOLARIS</strong> across
          <strong>${totalSectors} colossal interconnected sectors</strong> (<strong>${totalAreaK}</strong> playable &bull;
          <strong>${mult}&times; larger</strong>) spanning <strong>${totalWaves} escalating waves</strong>.
          Fortify through the Intermediate Staging Deckplan and defend the breathtaking
          <strong>50m-tall Grand Starlight Atrium</strong> finale beneath panoramic space windows and drifting hull aliens.
        </p>
        <div class="title-actions">
          ${primaryActionsHtml}
          <button class="btn btn-staging-cta" data-act="open-staging">Ship Deckplan (${totalSectors} Sectors)</button>
          <button class="btn" data-act="open-tree">Upgrade Tree (${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks})</button>
          <button class="btn" data-act="open-lab">Specimen Lab (6 Aliens)</button>
        </div>
        <div class="title-badges">
          <span class="pill-tag pill-gold">${totalSectors} SECTORS &bull; ${mult}&times; AREA</span>
          <span class="pill-tag">${totalWaves} WAVES &bull; STAGING DECKPLAN</span>
          <span class="pill-tag pill-gold">50m STARLIGHT ATRIUM</span>
          <span class="pill-tag">SPACE WINDOWS &amp; HULL ALIENS</span>
          <span class="pill-tag">6 WEAPONS &bull; 10 DEFENSES</span>
          <span class="pill-tag">6 HYPER-REALISTIC ALIENS</span>
        </div>
      </div>
    `;
    this.bindActions();
  }

  private mountPlayHud(): void {
    const weaponSlotsHtml = WEAPONS.map(
      (w) => `
        <button class="slot-btn" style="--slot-color:${w.color}" data-weapon="${w.id}">
          <div class="slot-stripe"></div>
          <div class="slot-top"><span>[${w.index}]</span><span class="js-slot-right"></span></div>
          <div class="slot-name">${w.shortName}</div>
          <div class="slot-meta js-slot-meta"></div>
        </button>
      `
    ).join('');

    const buildSlotsHtml = TOWERS.map(
      (t) => `
        <button class="slot-btn" style="--slot-color:${t.accentColor}" data-build="${t.type}">
          <div class="slot-stripe"></div>
          <div class="slot-top"><span>[${t.slotKey}]</span><span class="js-slot-right"></span></div>
          <div class="slot-name">${t.shortName}</div>
          <div class="slot-meta js-slot-meta"></div>
        </button>
      `
    ).join('');

    const wingPillsHtml = SHIP_WING_ORDER.map((id) => {
      const def = SHIP_WINGS[id];
      return `<span class="wing-pill" data-wing-pill="${id}" style="--wing-color:${def.accentColor}"><span class="wing-dot"></span></span>`;
    }).join('');

    this.contentEl.innerHTML = `
      <div class="damage-flash js-damage-flash" style="display:none"></div>
      <div class="slow-flash js-slow-flash" style="display:none"></div>
      <div class="corrode-flash js-corrode-flash" style="display:none"></div>
      <div class="crosshair js-crosshair"></div>
      <div class="hit-marker js-hit-marker" style="opacity:0"></div>

      <div class="hud-top">
        <div class="hud-left-stack">
          <div class="hud-cluster interactive">
            <div class="stat-card">
              <div>
                <div class="stat-label js-zone-label">USV AEGIS-IX ZONE</div>
                <div class="stat-val js-zone" style="color:var(--accent-cyan);font-size:12px"></div>
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label">WAVE</div>
                <div class="stat-val js-wave" style="color:var(--accent-amber)"></div>
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label js-core-label"></div>
                <div class="core-bar-wrap"><div class="core-bar-fill js-core-fill"></div></div>
                <div class="core-bar-wrap js-shield-wrap" style="height:4px;display:none"><div class="shield-bar-fill js-shield-fill"></div></div>
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label">SCRAP</div>
                <div class="stat-val js-scrap" style="color:var(--accent)"></div>
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label">HOSTILES</div>
                <div class="stat-val js-hostiles"></div>
              </div>
            </div>
            <div class="stat-card js-combo-card" style="display:none">
              <div class="stat-val js-combo-val" style="color:#ffd166;font-size:14px"></div>
            </div>
          </div>

          <div class="story-wing-bar">
            <div class="story-act-badge">
              <span class="story-act-kicker js-act-kicker"></span>
              <span class="story-act-title js-act-title"></span>
            </div>
            <div class="wing-status-pills">${wingPillsHtml}</div>
            <span class="wing-pill shutter-alert js-shutter-pill" style="display:none"><span class="wing-dot"></span>SOUTH SHUTTER</span>
          </div>

          <div class="player-vitals-bar">
            <div class="suit-hp-card js-suit-hp-card">
              <div class="suit-hp-head">
                <span class="suit-hp-label">PATCH SUIT</span>
                <span class="suit-hp-val js-suit-hp-val">150/150</span>
              </div>
              <div class="suit-hp-track">
                <div class="suit-hp-fill js-suit-hp-fill"></div>
              </div>
            </div>
            <span class="status-pill status-corrode js-corrode-pill" style="display:none">
              <span class="status-dot"></span><span class="js-corrode-text">CORRODING</span>
            </span>
            <span class="status-pill status-slow js-slow-pill" style="display:none">
              <span class="status-dot"></span><span class="js-slow-text">SLOWED</span>
            </span>
            <span class="status-pill status-djump js-djump-pill" data-state="locked">
              <span class="status-dot"></span><span class="js-djump-text">2× JUMP · W2</span>
            </span>
            <span class="status-pill status-boost js-boost-pill" style="display:none">
              <span class="status-dot"></span><span>BOOST</span>
            </span>
          </div>
        </div>

        <div class="hud-cluster interactive">
          <button class="btn btn-sm btn-primary js-send-wave" data-act="send-wave" style="display:none"></button>
          <button class="btn btn-sm btn-deckplan js-deckplan-btn" data-act="open-staging" title="Open Intermediate Staging Deckplan, Upgrades & Settings">Deckplan</button>
          <button class="btn btn-sm js-cryo-btn" data-act="toggle-cryo-wing"></button>
          <button class="btn btn-sm btn-amber" data-act="spawn-all">All Species</button>
          <button class="btn btn-sm" style="border-color:rgba(208,91,255,0.55);color:#e5abff" data-act="spawn-boss">Boss</button>
          <button class="btn btn-sm" data-act="open-tree">Tree [U]</button>
          <button class="btn btn-sm" data-act="open-lab">Lab</button>
          <button class="btn btn-sm js-cam-btn" data-act="toggle-cam">Map</button>
          <button class="btn btn-sm js-aim-btn" data-act="lock-aim">Aim [L]</button>
          <button class="btn btn-sm js-mute-btn" data-act="toggle-mute"></button>
        </div>
      </div>

      <div class="boss-bar js-boss-bar" style="display:none">
        <div class="boss-bar-head">
          <span class="js-boss-name"></span>
          <span class="js-boss-hp"></span>
        </div>
        <div class="boss-track">
          <div class="boss-fill js-boss-fill"></div>
        </div>
      </div>

      <div class="prep-banner interactive js-prep-banner" style="display:none">
        <div class="prep-banner-row">
          <div class="prep-banner-text">
            <span class="prep-kicker">BUILD PHASE</span>
            <span class="prep-countdown js-prep-countdown"></span>
          </div>
          <button class="btn btn-sm btn-primary prep-skip-btn js-prep-skip" data-act="send-wave"></button>
        </div>
        <div class="prep-track">
          <div class="prep-fill js-prep-fill"></div>
        </div>
      </div>

      <div class="event-banner js-event-banner" style="display:none"></div>

      <div class="prop-prompt-card js-prop-card" style="display:none">
        <div class="prop-keycap js-prop-keycap"></div>
        <div class="prop-prompt-info">
          <div class="prop-prompt-top">
            <span class="prop-label js-prop-label"></span>
            <span class="prop-wing-tag js-prop-wing-tag"></span>
          </div>
          <div class="prop-prompt-status js-prop-status"></div>
          <div class="prop-cd-track">
            <div class="prop-cd-fill js-prop-cd-fill"></div>
          </div>
        </div>
      </div>

      <div class="build-warning js-build-warning" style="display:none"></div>
      <div class="js-radio-slot"></div>
      <div class="js-inspector-slot"></div>

      <div class="controls-hint">
        Mouse Turn &amp; Aim &nbsp;•&nbsp; WASD Move &nbsp;•&nbsp; Click Fire / Place &nbsp;•&nbsp; F Prop &nbsp;•&nbsp; E Upgrade &nbsp;•&nbsp; Q Remove &nbsp;•&nbsp; 1–6 Weapons &nbsp;•&nbsp; U Tree &nbsp;•&nbsp; ESC Pause
      </div>

      <div class="hud-bottom">
        <div class="dock">${weaponSlotsHtml}</div>
        <div class="hud-bottom-right">
          <div class="js-minimap-slot"></div>
          <div class="dock">
          ${buildSlotsHtml}
          <button class="slot-btn slot-remove js-remove-btn" style="--slot-color:#ff4c6a" data-act="toggle-remove" title="Enter remove mode to salvage placed towers (72% scrap refund)">
            <div class="slot-stripe"></div>
            <div class="slot-top"><span>[Q]</span><span>72%</span></div>
            <div class="slot-name">Remove</div>
            <div class="slot-meta">Salvage</div>
          </button>
          </div>
        </div>
      </div>
      <div class="js-end-slot"></div>
    `;

    const q = <T extends HTMLElement>(sel: string) => this.contentEl.querySelector(sel) as T;

    const wingPills = {} as Record<WingId, { el: HTMLSpanElement; label: Text }>;
    for (const id of SHIP_WING_ORDER) {
      const el = q<HTMLSpanElement>(`[data-wing-pill="${id}"]`);
      const label = document.createTextNode('');
      el.appendChild(label);
      wingPills[id] = { el, label };
    }

    const weaponSlots = new Map<WeaponId, { btn: HTMLButtonElement; rightTag: HTMLSpanElement; meta: HTMLDivElement }>();
    for (const w of WEAPONS) {
      const btn = q<HTMLButtonElement>(`[data-weapon="${w.id}"]`);
      weaponSlots.set(w.id, {
        btn,
        rightTag: btn.querySelector('.js-slot-right') as HTMLSpanElement,
        meta: btn.querySelector('.js-slot-meta') as HTMLDivElement,
      });
    }

    const buildSlots = new Map<TowerType, { btn: HTMLButtonElement; rightTag: HTMLSpanElement; meta: HTMLDivElement }>();
    for (const t of TOWERS) {
      const btn = q<HTMLButtonElement>(`[data-build="${t.type}"]`);
      buildSlots.set(t.type, {
        btn,
        rightTag: btn.querySelector('.js-slot-right') as HTMLSpanElement,
        meta: btn.querySelector('.js-slot-meta') as HTMLDivElement,
      });
    }

    const minimap = new Minimap();
    q<HTMLDivElement>('.js-minimap-slot').replaceWith(minimap.el);

    this.playRefs = {
      damageFlash: q<HTMLDivElement>('.js-damage-flash'),
      slowFlash: q<HTMLDivElement>('.js-slow-flash'),
      corrodeFlash: q<HTMLDivElement>('.js-corrode-flash'),
      crosshair: q<HTMLDivElement>('.js-crosshair'),
      hitMarker: q<HTMLDivElement>('.js-hit-marker'),
      zoneLabel: q<HTMLDivElement>('.js-zone-label'),
      zoneVal: q<HTMLDivElement>('.js-zone'),
      waveVal: q<HTMLDivElement>('.js-wave'),
      coreLabel: q<HTMLDivElement>('.js-core-label'),
      coreFill: q<HTMLDivElement>('.js-core-fill'),
      shieldWrap: q<HTMLDivElement>('.js-shield-wrap'),
      shieldFill: q<HTMLDivElement>('.js-shield-fill'),
      suitHpCard: q<HTMLDivElement>('.js-suit-hp-card'),
      suitHpVal: q<HTMLSpanElement>('.js-suit-hp-val'),
      suitHpFill: q<HTMLDivElement>('.js-suit-hp-fill'),
      corrodePill: q<HTMLSpanElement>('.js-corrode-pill'),
      corrodeText: q<HTMLSpanElement>('.js-corrode-text'),
      slowPill: q<HTMLSpanElement>('.js-slow-pill'),
      slowText: q<HTMLSpanElement>('.js-slow-text'),
      djumpPill: q<HTMLSpanElement>('.js-djump-pill'),
      djumpText: q<HTMLSpanElement>('.js-djump-text'),
      boostPill: q<HTMLSpanElement>('.js-boost-pill'),
      scrapVal: q<HTMLDivElement>('.js-scrap'),
      hostilesVal: q<HTMLDivElement>('.js-hostiles'),
      comboCard: q<HTMLDivElement>('.js-combo-card'),
      comboVal: q<HTMLDivElement>('.js-combo-val'),
      actKicker: q<HTMLSpanElement>('.js-act-kicker'),
      actTitle: q<HTMLSpanElement>('.js-act-title'),
      wingPills,
      shutterPill: q<HTMLSpanElement>('.js-shutter-pill'),
      sendWaveBtn: q<HTMLButtonElement>('.js-send-wave'),
      deckplanBtn: q<HTMLButtonElement>('.js-deckplan-btn'),
      cryoBtn: q<HTMLButtonElement>('.js-cryo-btn'),
      camBtn: q<HTMLButtonElement>('.js-cam-btn'),
      minimap,
      aimBtn: q<HTMLButtonElement>('.js-aim-btn'),
      muteBtn: q<HTMLButtonElement>('.js-mute-btn'),
      bossBar: q<HTMLDivElement>('.js-boss-bar'),
      bossName: q<HTMLSpanElement>('.js-boss-name'),
      bossHpText: q<HTMLSpanElement>('.js-boss-hp'),
      bossFill: q<HTMLDivElement>('.js-boss-fill'),
      prepBanner: q<HTMLDivElement>('.js-prep-banner'),
      prepCountdown: q<HTMLSpanElement>('.js-prep-countdown'),
      prepSkipBtn: q<HTMLButtonElement>('.js-prep-skip'),
      prepFill: q<HTMLDivElement>('.js-prep-fill'),
      eventBanner: q<HTMLDivElement>('.js-event-banner'),
      propCard: q<HTMLDivElement>('.js-prop-card'),
      propKeycap: q<HTMLDivElement>('.js-prop-keycap'),
      propLabel: q<HTMLSpanElement>('.js-prop-label'),
      propWingTag: q<HTMLSpanElement>('.js-prop-wing-tag'),
      propStatus: q<HTMLDivElement>('.js-prop-status'),
      propCdFill: q<HTMLDivElement>('.js-prop-cd-fill'),
      buildWarning: q<HTMLDivElement>('.js-build-warning'),
      radioSlot: q<HTMLDivElement>('.js-radio-slot'),
      inspectorSlot: q<HTMLDivElement>('.js-inspector-slot'),
      endSlot: q<HTMLDivElement>('.js-end-slot'),
      weaponSlots,
      buildSlots,
      removeBtn: q<HTMLButtonElement>('.js-remove-btn'),
      prev: {
        damageFlashBucket: -1,
        slowFlashBucket: -1,
        slowFlashColor: '',
        corrodeFlashBucket: -1,
        suitHpText: '',
        suitHpPct: '',
        suitHpState: '',
        corrodeKey: '',
        slowKey: '',
        djumpKey: '',
        boostActive: false,
        tacticalCam: false,
        camKey: '',
        crosshairClass: '',
        crosshairColor: '',
        hitMarkerState: -1,
        zoneLabelText: '',
        zone: '',
        waveText: '',
        coreText: '',
        corePct: '',
        hasShield: false,
        shieldPct: '',
        scrapText: '',
        hostilesText: '',
        combo: -1,
        actKicker: '',
        actTitle: '',
        wingsKey: '',
        shutterClosed: false,
        sendWaveVisible: false,
        sendWaveLabel: '',
        inCampaign: false,
        cryoOpen: false,
        pointerLocked: false,
        muted: false,
        bossKey: '',
        prepKey: '',
        bannerKey: '',
        propKey: '',
        warningKey: '',
        radioKey: '',
        inspectorKey: '',
        endKey: '',
        weaponsKey: '',
        buildsKey: '',
        removeMode: false,
      },
    };

    this.bindActions();
  }

  private patchPlayHud(snap: HudSnapshot): void {
    const r = this.playRefs!;
    const p = r.prev;

    // Damage, slow & corrosion flashes
    const flashBucket = snap.damageFlash > 0.12 ? Math.round(snap.damageFlash * 20) : 0;
    if (flashBucket !== p.damageFlashBucket) {
      p.damageFlashBucket = flashBucket;
      if (flashBucket > 0) {
        r.damageFlash.style.display = '';
        r.damageFlash.style.opacity = String(snap.damageFlash);
      } else {
        r.damageFlash.style.display = 'none';
      }
    }

    const slowFlashBucket = snap.slowFlash > 0.08 ? Math.round(snap.slowFlash * 20) : 0;
    if (slowFlashBucket !== p.slowFlashBucket || snap.playerSlowColor !== p.slowFlashColor) {
      p.slowFlashBucket = slowFlashBucket;
      p.slowFlashColor = snap.playerSlowColor;
      if (slowFlashBucket > 0) {
        r.slowFlash.style.display = '';
        r.slowFlash.style.opacity = String(snap.slowFlash);
        r.slowFlash.style.setProperty('--slow-color', snap.playerSlowColor || '#40f6ff');
      } else {
        r.slowFlash.style.display = 'none';
      }
    }

    const corrodeFlashBucket = snap.corrodeFlash > 0.08 ? Math.round(snap.corrodeFlash * 20) : 0;
    if (corrodeFlashBucket !== p.corrodeFlashBucket) {
      p.corrodeFlashBucket = corrodeFlashBucket;
      if (corrodeFlashBucket > 0) {
        r.corrodeFlash.style.display = '';
        r.corrodeFlash.style.opacity = String(snap.corrodeFlash);
      } else {
        r.corrodeFlash.style.display = 'none';
      }
    }

    if (snap.minimap) r.minimap.update(snap.minimap);
    const camKey = formatKeyCode(snap.settings.keyboard.tacticalCam);
    if (camKey !== p.camKey) {
      p.camKey = camKey;
      r.camBtn.textContent = `Map [${camKey}]`;
    }

    // Crosshair & hit marker
    if (snap.tacticalCam !== p.tacticalCam) {
      p.tacticalCam = snap.tacticalCam;
      const disp = snap.tacticalCam ? 'none' : '';
      r.crosshair.style.display = disp;
      r.hitMarker.style.display = disp;
      r.camBtn.classList.toggle('btn-active', snap.tacticalCam);
    }

    const xhairClass = snap.removeMode
      ? 'crosshair js-crosshair remove-mode'
      : snap.selectedBuild
      ? 'crosshair js-crosshair build-mode'
      : 'crosshair js-crosshair';
    if (xhairClass !== p.crosshairClass) {
      p.crosshairClass = xhairClass;
      r.crosshair.className = xhairClass;
    }
    const xhairColor = snap.selectedBuild
      ? TOWERS.find((t) => t.type === snap.selectedBuild)?.accentColor ?? '#4effce'
      : '';
    if (xhairColor !== p.crosshairColor) {
      p.crosshairColor = xhairColor;
      if (xhairColor) r.crosshair.style.setProperty('--xhair-color', xhairColor);
      else r.crosshair.style.removeProperty('--xhair-color');
    }

    const hmState = snap.hitMarker > 0.25 ? (snap.hitMarkerCrit ? 2 : 1) : 0;
    if (hmState !== p.hitMarkerState) {
      p.hitMarkerState = hmState;
      if (hmState === 0) {
        r.hitMarker.style.opacity = '0';
      } else {
        r.hitMarker.style.borderColor = hmState === 2 ? '#ffd166' : '#ffffff';
        r.hitMarker.style.opacity = '0.95';
      }
    }

    // Top-left stat cards
    const inCampaign = Boolean(snap.sectorId);
    const zoneLabelText = inCampaign
      ? `SECTOR ${(snap.sectorIndex ?? 0) + 1}/${snap.totalSectors ?? SECTORS.length}`
      : 'USV AEGIS-IX ZONE';
    if (zoneLabelText !== p.zoneLabelText) {
      p.zoneLabelText = zoneLabelText;
      r.zoneLabel.textContent = zoneLabelText;
    }
    const zoneText = snap.sectorShortName || snap.playerZone;
    if (zoneText !== p.zone) {
      p.zone = zoneText;
      r.zoneVal.textContent = zoneText;
    }
    const waveText = `${snap.sectorWave ?? snap.wave}/${snap.sectorMaxWaves ?? snap.maxWaves}`;
    if (waveText !== p.waveText) {
      p.waveText = waveText;
      r.waveVal.textContent = waveText;
    }
    const coreText = `AEGIS CORE ${snap.coreHp}/${snap.coreMaxHp}`;
    if (coreText !== p.coreText) {
      p.coreText = coreText;
      r.coreLabel.textContent = coreText;
    }
    const corePctStr = `${Math.max(0, Math.min(100, (snap.coreHp / snap.coreMaxHp) * 100)).toFixed(1)}%`;
    if (corePctStr !== p.corePct) {
      p.corePct = corePctStr;
      r.coreFill.style.width = corePctStr;
    }
    const hasShield = snap.coreMaxShield > 0;
    if (hasShield !== p.hasShield) {
      p.hasShield = hasShield;
      r.shieldWrap.style.display = hasShield ? '' : 'none';
    }
    if (hasShield) {
      const shieldPctStr = `${Math.max(0, Math.min(100, (snap.coreShield / snap.coreMaxShield) * 100)).toFixed(1)}%`;
      if (shieldPctStr !== p.shieldPct) {
        p.shieldPct = shieldPctStr;
        r.shieldFill.style.width = shieldPctStr;
      }
    }

    // Player Suit HP & Acid/Slow status pills
    const hpRatio = snap.playerMaxHp > 0 ? Math.max(0, Math.min(1, snap.playerHp / snap.playerMaxHp)) : 0;
    const suitHpText = `${snap.playerHp}/${snap.playerMaxHp}`;
    if (suitHpText !== p.suitHpText) {
      p.suitHpText = suitHpText;
      r.suitHpVal.textContent = suitHpText;
    }
    const suitHpPct = `${(hpRatio * 100).toFixed(1)}%`;
    if (suitHpPct !== p.suitHpPct) {
      p.suitHpPct = suitHpPct;
      r.suitHpFill.style.width = suitHpPct;
    }
    const suitHpState = snap.playerCorroding
      ? 'corrode'
      : hpRatio <= 0.25
      ? 'critical'
      : hpRatio <= 0.55
      ? 'warn'
      : 'ok';
    if (suitHpState !== p.suitHpState) {
      p.suitHpState = suitHpState;
      r.suitHpCard.dataset.state = suitHpState;
    }

    const corrodeKey = snap.playerCorroding
      ? snap.playerInPool === 'damage' || snap.playerInPool === 'both'
        ? 'ACID POOL'
        : 'CORRODING'
      : '';
    if (corrodeKey !== p.corrodeKey) {
      p.corrodeKey = corrodeKey;
      if (corrodeKey) {
        r.corrodePill.style.display = '';
        r.corrodeText.textContent = corrodeKey;
      } else {
        r.corrodePill.style.display = 'none';
      }
    }

    const slowActive = snap.playerSlowRemaining > 0 && snap.playerSlowPct > 0;
    const slowLabel = slowActive
      ? snap.playerInPool === 'slow' || snap.playerInPool === 'both'
        ? `SLOWED ${snap.playerSlowPct}% • POOL`
        : `SLOWED ${snap.playerSlowPct}% • ${snap.playerSlowRemaining.toFixed(1)}s`
      : '';
    const slowKey = slowActive ? `${slowLabel}|${snap.playerSlowColor}` : '';
    if (slowKey !== p.slowKey) {
      p.slowKey = slowKey;
      if (slowActive) {
        r.slowPill.style.display = '';
        r.slowPill.style.setProperty('--status-color', snap.playerSlowColor || '#40f6ff');
        r.slowText.textContent = slowLabel;
      } else {
        r.slowPill.style.display = 'none';
      }
    }

    const djumpState = snap.doubleJumpUnlocked
      ? snap.doubleJumpReady
        ? 'ready'
        : 'spent'
      : 'locked';
    const djumpText = snap.doubleJumpUnlocked ? '2× JUMP' : '2× JUMP · W2';
    const djumpKey = `${djumpState}|${djumpText}`;
    if (djumpKey !== p.djumpKey) {
      p.djumpKey = djumpKey;
      r.djumpPill.dataset.state = djumpState;
      r.djumpText.textContent = djumpText;
    }
    const boostActive = Boolean(snap.playerBoostActive);
    if (boostActive !== p.boostActive) {
      p.boostActive = boostActive;
      r.boostPill.style.display = boostActive ? '' : 'none';
    }
    const scrapText = `${snap.scrap}◆`;
    if (scrapText !== p.scrapText) {
      p.scrapText = scrapText;
      r.scrapVal.textContent = scrapText;
    }
    const hostilesText = String(snap.enemiesAlive + snap.enemiesRemainingToSpawn);
    if (hostilesText !== p.hostilesText) {
      p.hostilesText = hostilesText;
      r.hostilesVal.textContent = hostilesText;
    }
    if (snap.combo !== p.combo) {
      p.combo = snap.combo;
      if (snap.combo > 1) {
        r.comboCard.style.display = '';
        r.comboVal.textContent = `${snap.combo}x COMBO`;
      } else {
        r.comboCard.style.display = 'none';
      }
    }

    // Story wing bar
    const unlockedSet = new Set<WingId>(
      snap.unlockedWings && snap.unlockedWings.length > 0
        ? snap.unlockedWings
        : snap.cryoWingUnlocked
        ? ['airlock', 'atrium', 'cryo']
        : ['airlock', 'atrium']
    );
    const cryoOpen = Boolean(snap.cryoWingUnlocked ?? unlockedSet.has('cryo'));
    const actNum = snap.storyAct ?? (cryoOpen ? 2 : 1);
    const actTitle = snap.storyTitle ?? STORY_ACTS[Math.max(0, Math.min(STORY_ACTS.length - 1, actNum - 1))].title;
    const actKicker = `ACT ${toRoman(actNum)}`;
    if (actKicker !== p.actKicker) {
      p.actKicker = actKicker;
      r.actKicker.textContent = actKicker;
    }
    if (actTitle !== p.actTitle) {
      p.actTitle = actTitle;
      r.actTitle.textContent = actTitle;
    }
    const wingsKey = `${cryoOpen ? 1 : 0}:${snap.unlockedWings?.join(',') ?? ''}`;
    if (wingsKey !== p.wingsKey) {
      p.wingsKey = wingsKey;
      for (const id of SHIP_WING_ORDER) {
        const open = unlockedSet.has(id);
        const pill = r.wingPills[id];
        pill.el.classList.toggle('open', open);
        pill.el.classList.toggle('locked', !open);
        pill.label.data =
          id === 'airlock' ? 'AIRLOCK' : id === 'atrium' ? 'ATRIUM' : open ? 'CRYO OPEN' : 'CRYO LOCKED';
      }
    }
    const shutterClosed = Boolean(snap.shutterClosed);
    if (shutterClosed !== p.shutterClosed) {
      p.shutterClosed = shutterClosed;
      r.shutterPill.style.display = shutterClosed ? '' : 'none';
    }

    // Top-right action buttons
    const sendWaveKey = formatKeyCode(snap.settings.keyboard.sendWave);
    const prepActive =
      !snap.waveActive && !snap.gameOver && !snap.victory && snap.wavePrepRemaining > 0;
    const sendWaveVisible = !snap.waveActive && !snap.gameOver && !prepActive;
    if (sendWaveVisible !== p.sendWaveVisible) {
      p.sendWaveVisible = sendWaveVisible;
      r.sendWaveBtn.style.display = sendWaveVisible ? '' : 'none';
    }
    const sendWaveLabel = `Send Wave [${sendWaveKey}]`;
    if (sendWaveVisible && sendWaveLabel !== p.sendWaveLabel) {
      p.sendWaveLabel = sendWaveLabel;
      r.sendWaveBtn.textContent = sendWaveLabel;
    }
    if (inCampaign !== p.inCampaign) {
      p.inCampaign = inCampaign;
      r.cryoBtn.style.display = inCampaign ? 'none' : '';
    }
    if (!inCampaign && (cryoOpen !== p.cryoOpen || r.cryoBtn.textContent === '')) {
      p.cryoOpen = cryoOpen;
      r.cryoBtn.className = `btn btn-sm js-cryo-btn ${cryoOpen ? 'btn-active' : 'btn-amber'}`;
      r.cryoBtn.textContent = cryoOpen ? 'Cryo Open' : 'Unlock Cryo Wing';
    }
    if (snap.pointerLocked !== p.pointerLocked) {
      p.pointerLocked = snap.pointerLocked;
      r.aimBtn.classList.toggle('btn-active', snap.pointerLocked);
    }
    if (snap.muted !== p.muted || r.muteBtn.textContent === '') {
      p.muted = snap.muted;
      r.muteBtn.textContent = snap.muted ? 'Muted' : 'SFX';
    }

    // Boss bar
    const bossKey = snap.bossInfo ? `${snap.bossInfo.name}:${snap.bossInfo.hp}:${snap.bossInfo.maxHp}` : '';
    if (bossKey !== p.bossKey) {
      p.bossKey = bossKey;
      if (snap.bossInfo) {
        r.bossBar.style.display = '';
        r.bossName.textContent = snap.bossInfo.name;
        r.bossHpText.textContent = `${snap.bossInfo.hp} / ${snap.bossInfo.maxHp}`;
        r.bossFill.style.width = `${(snap.bossInfo.hp / snap.bossInfo.maxHp) * 100}%`;
      } else {
        r.bossBar.style.display = 'none';
      }
    }

    // Prep banner
    const showPrep = prepActive && !snap.bossInfo;
    const prepSecLeft = Math.ceil(snap.wavePrepRemaining);
    const prepKey = showPrep ? `${snap.wave}:${prepSecLeft}:${snap.wavePrepDuration}:${sendWaveKey}` : '';
    if (prepKey !== p.prepKey) {
      p.prepKey = prepKey;
      if (showPrep) {
        const prepPct =
          snap.wavePrepDuration > 0
            ? Math.max(0, Math.min(100, (prepSecLeft / snap.wavePrepDuration) * 100))
            : 0;
        r.prepBanner.style.display = '';
        r.prepBanner.classList.toggle('urgent', prepSecLeft <= 5);
        r.prepCountdown.textContent = `WAVE ${snap.wave} IN ${prepSecLeft}s`;
        r.prepSkipBtn.textContent = `Start Wave ${snap.wave} [${sendWaveKey}]`;
        r.prepFill.style.width = `${prepPct}%`;
      } else {
        r.prepBanner.style.display = 'none';
      }
    }

    // Event banner
    const bannerKey = snap.bannerText ? `${snap.bannerText}|${snap.bannerColor}|${showPrep ? 1 : 0}` : '';
    if (bannerKey !== p.bannerKey) {
      p.bannerKey = bannerKey;
      if (snap.bannerText) {
        r.eventBanner.style.display = '';
        r.eventBanner.classList.toggle('below-prep', showPrep);
        r.eventBanner.style.color = snap.bannerColor;
        r.eventBanner.textContent = snap.bannerText;
      } else {
        r.eventBanner.style.display = 'none';
      }
    }

    // Nearby interactive prop prompt
    const prop = snap.nearbyProp;
    const propKey = prop
      ? `${prop.id}|${prop.ready ? 1 : 0}|${Math.ceil(prop.cooldownRemaining)}|${Math.ceil(prop.activeRemaining)}`
      : '';
    if (propKey !== p.propKey) {
      p.propKey = propKey;
      if (prop) {
        const wingDef = SHIP_WINGS[prop.wing];
        const cdTotal = Math.max(0.01, prop.cooldownDuration);
        const cdRem = Math.max(0, prop.cooldownRemaining);
        const activeRem = Math.max(0, prop.activeRemaining);
        const cdPct = prop.ready ? 100 : Math.max(0, Math.min(100, ((cdTotal - cdRem) / cdTotal) * 100));
        const stateCls = prop.ready ? 'ready' : activeRem > 0.05 ? 'active' : 'cooling';
        r.propCard.style.display = '';
        r.propCard.className = `prop-prompt-card js-prop-card ${stateCls}`;
        r.propCard.style.setProperty('--prop-accent', wingDef.accentColor);
        r.propKeycap.textContent = prop.key || 'F';
        r.propLabel.textContent = prop.label;
        r.propWingTag.textContent = wingDef.shortName.toUpperCase();
        r.propStatus.textContent = prop.ready
          ? 'READY'
          : activeRem > 0.05
          ? `ACTIVE • ${Math.ceil(activeRem)}s`
          : `COOLING • ${Math.ceil(cdRem)}s`;
        r.propCdFill.style.width = `${cdPct}%`;
      } else {
        r.propCard.style.display = 'none';
      }
    }

    // Build / remove mode warning bar
    const warningKey = snap.removeMode
      ? `rem|${snap.hoveredRemoveTower?.id ?? ''}|${snap.hoveredRemoveTower?.sellValue ?? ''}`
      : snap.selectedBuild && snap.buildWarning
      ? `bld|${snap.buildValid ? 1 : 0}|${snap.buildWarning}`
      : '';
    if (warningKey !== p.warningKey) {
      p.warningKey = warningKey;
      if (!warningKey) {
        r.buildWarning.style.display = 'none';
      } else if (snap.removeMode) {
        r.buildWarning.style.display = '';
        if (snap.hoveredRemoveTower) {
          r.buildWarning.style.cssText =
            'color:#ff9aa9;background:rgba(46,10,18,0.92);border-color:rgba(255,76,106,0.85);';
          r.buildWarning.textContent = `CLICK TO REMOVE ${snap.hoveredRemoveTower.name.toUpperCase()} (T${snap.hoveredRemoveTower.tier}) — +${snap.hoveredRemoveTower.sellValue}◆ SCRAP`;
        } else {
          r.buildWarning.style.cssText =
            'color:#ffbd8f;background:rgba(36,16,14,0.88);border-color:rgba(255,108,108,0.6);';
          r.buildWarning.textContent = 'REMOVE MODE — AIM AT ANY TOWER OR TRAP TO SALVAGE (72% REFUND)';
        }
      } else {
        r.buildWarning.style.display = '';
        if (snap.buildValid && snap.buildWarning!.includes('BREACH')) {
          r.buildWarning.style.cssText =
            'color:#ffd166;background:rgba(36,24,6,0.9);border-color:rgba(255,184,77,0.75);';
        } else if (snap.buildValid) {
          r.buildWarning.style.cssText =
            'color:#6bffd2;background:rgba(6,28,26,0.9);border-color:rgba(78,255,184,0.72);';
        } else if (snap.buildWarning!.startsWith('AIM AT')) {
          r.buildWarning.style.cssText =
            'color:#7ef2ff;background:rgba(8,24,38,0.9);border-color:rgba(78,224,255,0.65);';
        } else {
          r.buildWarning.style.cssText = '';
        }
        r.buildWarning.textContent = snap.buildWarning!;
      }
    }

    // Radio comms card (only re-rendered when transmission ID or mood changes)
    const radio = snap.activeRadio;
    const radioMood: PatchMood = radio ? radio.mood ?? snap.patchMood ?? 'idle' : 'idle';
    const radioKey = radio ? `${radio.id}|${radio.speaker}|${radioMood}` : '';
    if (radioKey !== p.radioKey) {
      p.radioKey = radioKey;
      if (!radio) {
        r.radioSlot.innerHTML = '';
      } else {
        const isPatch = radio.speaker === 'patch';
        const speakerTag = isPatch ? 'M-08 &ldquo;PATCH&rdquo;' : 'SOLARIS // SHIP AI';
        const speakerClass = isPatch ? 'speaker-patch' : 'speaker-solaris';
        r.radioSlot.innerHTML = `
          <button type="button" class="radio-comms-card ${speakerClass} interactive" data-act="dismiss-radio" title="Click to dismiss transmission">
            ${isPatch ? renderPatchPortrait(radioMood) : renderSolarisPortrait()}
            <div class="radio-body">
              <div class="radio-head">
                <span class="radio-speaker">${speakerTag}</span>
                <span class="radio-meta">${isPatch ? radioMood.toUpperCase() : 'LIVE COMMS'} &nbsp;×</span>
              </div>
              <div class="radio-text">${escapeHtml(radio.text)}</div>
            </div>
            <div class="radio-signal-bar"></div>
          </button>
        `;
        const dismissBtn = r.radioSlot.querySelector<HTMLElement>('[data-act="dismiss-radio"]');
        if (dismissBtn) {
          dismissBtn.onclick = (e) => {
            e.stopPropagation();
            this.campaignHooks.dismissRadio?.();
          };
        }
      }
    }

    // Tower inspector card (only re-rendered when selected tower stats change)
    const ti = snap.selectedTowerInfo;
    const inspectorKey = ti
      ? `${ti.id}|${ti.tier}|${ti.kills}|${ti.damageDealt}|${ti.upgradeCost}|${ti.sellValue}|${ti.lockedByTree ? 1 : 0}`
      : '';
    if (inspectorKey !== p.inspectorKey) {
      p.inspectorKey = inspectorKey;
      if (!ti) {
        r.inspectorSlot.innerHTML = '';
      } else {
        r.inspectorSlot.innerHTML = `
          <div class="tower-inspector interactive">
            <div class="ti-title">${ti.name}</div>
            <div class="ti-sub">TIER ${ti.tier} / 3 • ${ti.type.toUpperCase()}</div>
            <div class="ti-stats">
              <div><div class="stat-label">KILLS</div><div>${ti.kills}</div></div>
              <div><div class="stat-label">DAMAGE</div><div>${ti.damageDealt}</div></div>
            </div>
            <div class="ti-actions">
              ${
                ti.upgradeCost !== null
                  ? `<button class="btn btn-sm ${ti.lockedByTree ? 'btn-amber' : 'btn-primary'}" data-act="${
                      ti.lockedByTree ? 'open-tree' : 'upgrade-tower'
                    }">
                      ${ti.lockedByTree ? `Unlock T${ti.tier + 1} in Tree` : `Upgrade [E] (${ti.upgradeCost}◆)`}
                    </button>`
                  : `<div class="stat-label" style="text-align:center;color:#ffd166;padding:4px 0;">MAX TIER EVOLVED</div>`
              }
              <button class="btn btn-sm btn-danger" data-act="sell-tower">Salvage [Q] (+${ti.sellValue}◆)</button>
            </div>
          </div>
        `;
        this.bindActionsIn(r.inspectorSlot);
      }
    }

    // Weapon dock slots (patched in place only when active/unlocked/new changes)
    const weaponsKey = `${snap.activeWeapon}|${snap.newlyUnlockedWeapon ?? ''}|${snap.unlockedWeapons?.join(',') ?? ''}`;
    if (weaponsKey !== p.weaponsKey) {
      p.weaponsKey = weaponsKey;
      const unlockedWeapons = new Set<WeaponId>(
        snap.unlockedWeapons && snap.unlockedWeapons.length > 0 ? snap.unlockedWeapons : ['pistol']
      );
      for (const w of WEAPONS) {
        const slot = r.weaponSlots.get(w.id)!;
        const unlocked = unlockedWeapons.has(w.id);
        const active = unlocked && snap.activeWeapon === w.id;
        const isNew = unlocked && snap.newlyUnlockedWeapon === w.id;
        slot.btn.classList.toggle('active', active);
        slot.btn.classList.toggle('locked', !unlocked);
        slot.btn.classList.toggle('newly-unlocked', isNew);
        slot.btn.title = unlocked ? `${w.name} — ${w.role}` : `Locked — ${w.unlockEventLabel}`;
        slot.rightTag.textContent = unlocked ? (isNew ? 'NEW' : `T${w.tier}`) : w.unlockShortTag;
        slot.meta.textContent = unlocked ? w.role.split(' ')[0] : 'LOCKED';
      }
    }

    // Build dock slots (patched in place only when selection/unlock/discount changes)
    const buildsKey = `${snap.selectedBuild ?? ''}|${this.engine.mods.buildDiscount}|${snap.unlockedTowers?.join(',') ?? ''}|${snap.newlyUnlockedTowers?.join(',') ?? ''}`;
    if (buildsKey !== p.buildsKey) {
      p.buildsKey = buildsKey;
      const unlockedTowers = new Set<TowerType>(
        snap.unlockedTowers && snap.unlockedTowers.length > 0
          ? snap.unlockedTowers
          : ['barricade', 'sentry', 'spikes']
      );
      const newlyUnlockedTowers = new Set<TowerType>(snap.newlyUnlockedTowers ?? []);
      for (const t of TOWERS) {
        const slot = r.buildSlots.get(t.type)!;
        const unlocked = unlockedTowers.has(t.type);
        const cost = Math.round(t.cost * (1 - this.engine.mods.buildDiscount));
        const active = unlocked && snap.selectedBuild === t.type;
        const isNew = unlocked && newlyUnlockedTowers.has(t.type);
        const tag =
          t.mount === 'wall'
            ? 'WALL'
            : t.mount === 'ceiling'
            ? 'CEIL'
            : t.isFloorTrap
            ? 'Trap'
            : t.type === 'barricade'
            ? 'Reroute'
            : 'Tower';
        slot.btn.classList.toggle('active', active);
        slot.btn.classList.toggle('locked', !unlocked);
        slot.btn.classList.toggle('newly-unlocked', isNew);
        slot.btn.title = unlocked ? `${t.name} (${cost}◆) — ${t.description}` : `Locked — ${t.unlockEventLabel}`;
        slot.rightTag.textContent = unlocked ? (isNew ? 'NEW' : `${cost}◆`) : t.unlockShortTag;
        slot.meta.textContent = unlocked ? tag : 'LOCKED';
      }
    }

    // Remove slot
    if (snap.removeMode !== p.removeMode) {
      p.removeMode = snap.removeMode;
      r.removeBtn.classList.toggle('active', snap.removeMode);
    }

    // End-of-game modal
    const endKey = snap.gameOver || snap.victory ? `${snap.victory ? 'V' : 'D'}|${snap.kills}|${snap.score}` : '';
    if (endKey !== p.endKey) {
      p.endKey = endKey;
      if (!endKey) {
        r.endSlot.innerHTML = '';
      } else {
        r.endSlot.innerHTML = `
          <div class="end-modal">
            <div class="end-card">
              <div class="modal-sub" style="color:${snap.victory ? '#ffd166' : '#ff4468'}">
                ${snap.victory ? 'SECTOR SECURED' : 'CONTAINMENT LOST'}
              </div>
              <h2 class="modal-title" style="margin-top:6px">${snap.victory ? 'SHOWCASE COMPLETE' : 'CORE BREACHED'}</h2>
              <p style="margin:12px 0 20px;color:#b8cfe5;font-family:var(--font-mono);font-size:12px">
                KILLS: ${snap.kills} &nbsp;|&nbsp; SCORE: ${snap.score}
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">
                <button class="btn btn-primary" data-act="open-staging">Return to Staging Deckplan</button>
                <button class="btn" data-act="restart">Play Again</button>
                <button class="btn" data-act="open-lab">Specimen Lab</button>
              </div>
            </div>
          </div>
        `;
        this.bindActionsIn(r.endSlot);
      }
    }
  }

  private buildUpgradeTreeMarkup(snap: HudSnapshot): { colsHtml: string; weaponStrip: string } {
    const branches: UpgradeBranch[] = ['arsenal', 'fortress', 'command'];

    const colsHtml = branches
      .map((branch) => {
        const meta = BRANCH_META[branch];
        const nodes = UPGRADE_TREE.filter((n) => n.branch === branch);
        const byId = new Map(nodes.map((n) => [n.id, n]));
        const hasTier3 = nodes.some((n) => n.tier === 3);

        // Draw SVG connector lines between prerequisite nodes
        const linesSvg = nodes
          .flatMap((n) => {
            const p2 = nodePosPercent(n.tier, n.col, hasTier3);
            return n.requires.map((reqId) => {
              const req = byId.get(reqId);
              if (!req) return '';
              const p1 = nodePosPercent(req.tier, req.col, hasTier3);
              const active = this.engine.upgrades.getRank(reqId) > 0;
              const bothMax = active && this.engine.upgrades.getRank(n.id) >= n.maxRank;
              const stroke = bothMax ? meta.color : active ? 'rgba(255,220,120,0.8)' : 'rgba(130,165,200,0.28)';
              const dash = active ? '' : 'stroke-dasharray="5 5"';
              return `<line x1="${p1.x}%" y1="${p1.y}%" x2="${p2.x}%" y2="${p2.y}%" stroke="${stroke}" stroke-width="${bothMax ? 2.5 : 1.5}" vector-effect="non-scaling-stroke" ${dash} />`;
            });
          })
          .join('');

        const nodesHtml = nodes
          .map((n) => {
            const rank = this.engine.upgrades.getRank(n.id);
            const unlocked = this.engine.upgrades.isUnlocked(n);
            const maxed = rank >= n.maxRank;
            const nextCost = this.engine.upgrades.getNodeCost(n, rank);
            const canBuy = this.engine.upgrades.canPurchase(n, snap.scrap);
            const p = nodePosPercent(n.tier, n.col, hasTier3);
            const cls = [
              'tree-node',
              n.tier === 4 ? 'capstone' : '',
              hasTier3 ? 'compact' : '',
              maxed ? 'maxed' : canBuy ? 'available' : !unlocked ? 'locked' : '',
            ].join(' ');
            const pips = Array.from(
              { length: n.maxRank },
              (_, idx) => `<span class="tn-pip ${idx < rank ? 'filled' : ''}"></span>`
            ).join('');
            return `
              <button class="${cls}" style="left:${p.x}%;top:${p.y}%;--node-color:${n.accentColor}" data-upgrade="${n.id}">
                <div class="tn-top">
                  <span>${n.tier === 4 ? 'CAPSTONE' : `TIER ${n.tier + 1}`}</span>
                  <span>${rank}/${n.maxRank}</span>
                </div>
                <div class="tn-name">${n.name}</div>
                <div class="tn-pips" aria-hidden="true">${pips}</div>
                <div class="tn-stat">${n.statLabel}</div>
                <div class="tn-desc">${n.shortDesc}</div>
                <div class="tn-foot">
                  <span style="color:${maxed ? meta.color : canBuy ? '#ffd166' : '#8094ac'}">
                    ${maxed ? 'MAXED' : `${nextCost}◆`}
                  </span>
                  <span style="color:${unlocked ? '#9ef2d2' : '#73859a'}">
                    ${maxed ? 'ONLINE' : canBuy ? 'PURCHASE' : unlocked ? 'NEED SCRAP' : 'LOCKED'}
                  </span>
                </div>
              </button>
            `;
          })
          .join('');

        return `
          <div class="branch-col">
            <div class="branch-head">
              <div>
                <div class="branch-name" style="color:${meta.color}">${meta.title}</div>
                <div class="stat-label">${meta.subtitle}</div>
              </div>
              <div class="stat-label" style="color:${meta.color}">
                ${nodes.reduce((s, n) => s + this.engine.upgrades.getRank(n.id), 0)}/${nodes.reduce((s, n) => s + n.maxRank, 0)}
              </div>
            </div>
            <div class="branch-canvas">
              <svg class="branch-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${linesSvg}</svg>
              ${nodesHtml}
            </div>
          </div>
        `;
      })
      .join('');

    const unlockedWeapons = new Set<WeaponId>(
      snap.unlockedWeapons && snap.unlockedWeapons.length > 0 ? snap.unlockedWeapons : ['pistol']
    );
    const weaponStrip = WEAPONS.map((w) => {
      const unlocked = unlockedWeapons.has(w.id);
      const dmg = Math.round(w.damage * this.engine.mods.weaponDamageMult);
      const statusText = unlocked ? 'UNLOCKED' : `LOCKED • ${w.unlockShortTag}`;
      const statusColor = unlocked ? w.color : '#8da5be';
      return `
        <div class="ws-card ${unlocked ? '' : 'locked'}" style="border-top:2px solid ${unlocked ? w.color : 'rgba(130,155,180,0.35)'}" title="${escapeHtml(w.unlockEventLabel)}">
          <div class="tn-top"><span>WEAPON ${w.index} • T${w.tier}</span><span style="color:${statusColor}">${statusText}</span></div>
          <div class="tn-name">${w.name}</div>
          <div class="tn-stat" style="color:${statusColor}">${unlocked ? `${w.isContinuous ? `${dmg} DPS` : `${dmg}${w.pellets > 1 ? `×${w.pellets}` : ''} DMG`} • ${w.role}` : w.unlockEventLabel}</div>
        </div>
      `;
    }).join('');

    return { colsHtml, weaponStrip };
  }

  private renderUpgradeTree(snap: HudSnapshot): void {
    const { colsHtml, weaponStrip } = this.buildUpgradeTreeMarkup(snap);
    this.contentEl.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-header">
          <div>
            <div class="modal-sub">XENOCRYPT // FULL CAMPAIGN TECH TREE (${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks} RANKS)</div>
            <div class="modal-title">BASTION UPGRADE MATRIX</div>
          </div>
          <div class="hud-cluster">
            <div class="stat-card">
              <div>
                <div class="stat-label">AVAILABLE SCRAP</div>
                <div class="stat-val" style="color:var(--accent)">${snap.scrap}◆</div>
              </div>
            </div>
            <button class="btn btn-sm btn-deckplan" data-act="open-staging">← Staging</button>
            <button class="btn btn-sm btn-amber" data-act="unlock-all" title="Unlocks all 18 upgrade nodes, 6 weapons, and 10 defenses for showcase inspection">Unlock All Showcase</button>
            <button class="btn btn-sm" data-act="reset-tree">Reset</button>
            <button class="btn btn-sm" data-act="open-lab">Specimen Lab</button>
            <button class="btn btn-sm btn-primary" data-act="resume-play">Back to Combat [U]</button>
          </div>
        </div>

        <div class="tree-grid">${colsHtml}</div>
        <div class="weapon-strip">${weaponStrip}</div>
      </div>
    `;
    this.bindActions();
  }

  private renderStagingMenu(
    snap: HudSnapshot,
    summaries: SectorSummaryHud[],
    selectedId: SectorId,
    isEntering = false
  ): void {
    const selected = summaries.find((s) => s.id === selectedId) ?? summaries[0];
    const totalSectors = summaries.length;
    const clearedCount = summaries.filter((s) => s.cleared).length;
    const totalWavesDone =
      snap.totalWavesCompleted ?? summaries.reduce((sum, s) => sum + s.bestWavesCleared, 0);
    const totalCampaignWaves =
      snap.totalCampaignWaves ?? summaries.reduce((sum, s) => sum + s.waveCount, 0);
    const totalPlayableSqm =
      snap.totalPlayableAreaSqm ?? summaries.reduce((sum, s) => sum + s.walkableSqm, 0);
    const areaMult = Math.round(snap.areaMultiplier ?? WALKABLE_AREA_MULTIPLIER);
    const showcaseAll = Boolean(snap.showcaseAllSectorsUnlocked);
    const canResumeCurrent = Boolean(snap.sectorId);

    let tabContentHtml = '';
    if (this.stagingTab === 'briefing') {
      tabContentHtml = this.renderStagingBriefingTab(snap, summaries, selected);
    } else if (this.stagingTab === 'upgrades') {
      const { colsHtml, weaponStrip } = this.buildUpgradeTreeMarkup(snap);
      tabContentHtml = `
        <div class="staging-upgrades-panel">
          <div class="staging-subbar">
            <div class="staging-subbar-left">
              <span class="staging-sub-kicker">PROGRESSIVE MULTI-RANK TECH MATRIX</span>
              <span class="staging-sub-note">Higher ranks scale dynamically across all ${totalCampaignWaves} campaign waves.</span>
            </div>
            <div class="hud-cluster">
              <div class="stat-card">
                <div>
                  <div class="stat-label">SCRAP</div>
                  <div class="stat-val" style="color:var(--accent)">${snap.scrap}◆</div>
                </div>
              </div>
              <button type="button" class="btn btn-sm btn-amber" data-act="unlock-all">Unlock All Showcase</button>
              <button type="button" class="btn btn-sm" data-act="reset-tree">Reset</button>
            </div>
          </div>
          <div class="tree-grid staging-tree-grid">${colsHtml}</div>
          <div class="weapon-strip">${weaponStrip}</div>
        </div>
      `;
    } else {
      const st = this.stagingSettingsTab;
      const bodyHtml =
        st === 'sound'
          ? this.renderSoundSettings(snap)
          : st === 'controls'
          ? this.renderControlsSettings(snap)
          : st === 'graphics'
          ? this.renderGraphicsSettings(snap)
          : this.renderGameplaySettingsSection(snap, true);

      tabContentHtml = `
        <div class="staging-settings-panel">
          <div class="staging-settings-shell">
            <div class="staging-settings-nav" role="tablist">
              <button type="button" role="tab" aria-selected="${st === 'sound'}" class="stg-snav-btn ${st === 'sound' ? 'active' : ''}" data-sstab="sound">
                <span class="stg-snav-title">Sound</span>
                <span class="stg-snav-meta">Volumes &amp; Mute</span>
              </button>
              <button type="button" role="tab" aria-selected="${st === 'controls'}" class="stg-snav-btn ${st === 'controls' ? 'active' : ''}" data-sstab="controls">
                <span class="stg-snav-title">Controls</span>
                <span class="stg-snav-meta">Mouse &amp; Keybinds</span>
              </button>
              <button type="button" role="tab" aria-selected="${st === 'graphics'}" class="stg-snav-btn ${st === 'graphics' ? 'active' : ''}" data-sstab="graphics">
                <span class="stg-snav-title">Graphics</span>
                <span class="stg-snav-meta">Presets, Bloom, FOV</span>
              </button>
              <button type="button" role="tab" aria-selected="${st === 'gameplay'}" class="stg-snav-btn ${st === 'gameplay' ? 'active' : ''}" data-sstab="gameplay">
                <span class="stg-snav-title">Gameplay</span>
                <span class="stg-snav-meta">Camera &amp; Overrides</span>
              </button>
              <div class="staging-settings-foot">
                <span class="pause-foot-inline">Preset: <strong style="color:var(--accent)">${snap.settings.graphics.preset.toUpperCase()}</strong></span>
                <button type="button" class="btn btn-sm btn-danger" data-act="settings-reset-all">Reset Defaults</button>
              </div>
            </div>
            <div class="staging-settings-body">${bodyHtml}</div>
          </div>
        </div>
      `;
    }

    const headerHtml = `
      <div class="staging-brand">
        <div class="staging-kicker">USV AEGIS-IX // TACTICAL STAGING CONSOLE</div>
        <h1 class="staging-title">ARK COMMAND DECK</h1>
      </div>

      <div class="staging-telemetry">
        <div class="stg-metric">
          <span class="stg-metric-label">SCRAP</span>
          <span class="stg-metric-val" style="color:var(--accent)">${snap.scrap}◆</span>
        </div>
        <div class="stg-metric">
          <span class="stg-metric-label">CAMPAIGN</span>
          <span class="stg-metric-val" style="color:var(--accent-amber)">${clearedCount}/${totalSectors} <small>SEC</small> &bull; ${totalWavesDone}/${totalCampaignWaves} <small>WV</small></span>
        </div>
        <div class="stg-metric">
          <span class="stg-metric-label">SHIP SCALE</span>
          <span class="stg-metric-val" style="color:var(--accent-cyan)">${formatAreaK(totalPlayableSqm)} &bull; ${areaMult}&times;</span>
        </div>
        <div class="stg-metric">
          <span class="stg-metric-label">UPGRADES</span>
          <span class="stg-metric-val">${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks}</span>
        </div>
      </div>

      <div class="staging-header-actions">
        ${
          canResumeCurrent
            ? `<button type="button" class="btn btn-sm btn-primary" data-act="resume-play">Resume Sector</button>`
            : ''
        }
        <button type="button" class="btn btn-sm" data-act="open-lab">Lab</button>
        <button type="button" class="btn btn-sm" data-act="pause-exit-title">Main Menu</button>
      </div>
    `;

    const tabsHtml = `
      <button type="button" role="tab" aria-selected="${this.stagingTab === 'briefing'}" class="staging-tab ${this.stagingTab === 'briefing' ? 'active' : ''}" data-staging-tab="briefing">
        <span class="stab-dot"></span>Deckplan &amp; Briefing
      </button>
      <button type="button" role="tab" aria-selected="${this.stagingTab === 'upgrades'}" class="staging-tab ${this.stagingTab === 'upgrades' ? 'active' : ''}" data-staging-tab="upgrades">
        <span class="stab-dot"></span>Upgrades (${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks})
      </button>
      <button type="button" role="tab" aria-selected="${this.stagingTab === 'settings'}" class="staging-tab ${this.stagingTab === 'settings' ? 'active' : ''}" data-staging-tab="settings">
        <span class="stab-dot"></span>Settings
      </button>
    `;

    // Keep the existing overlay root mounted across clicks/updates so the fade animation
    // and backdrop-filter never disappear & reappear (flicker).
    const existingOverlay = !isEntering
      ? this.contentEl.querySelector<HTMLElement>('.staging-overlay')
      : null;

    if (existingOverlay) {
      existingOverlay.classList.remove('is-entering');
      const headerEl = existingOverlay.querySelector<HTMLElement>('.staging-header');
      const tabsEl = existingOverlay.querySelector<HTMLElement>('.staging-tabs');
      const mainEl = existingOverlay.querySelector<HTMLElement>('.staging-main');
      if (headerEl && tabsEl && mainEl) {
        const scrollSelectors = [
          '.staging-map-col',
          '.staging-dossier-col',
          '.staging-upgrades-panel',
          '.staging-settings-body',
        ];
        const savedScroll = scrollSelectors.map((sel) => mainEl.querySelector<HTMLElement>(sel)?.scrollTop ?? 0);

        headerEl.innerHTML = headerHtml;
        tabsEl.innerHTML = tabsHtml;
        mainEl.className = `staging-main ${showcaseAll ? 'showcase-active' : ''}`;
        mainEl.innerHTML = tabContentHtml;

        scrollSelectors.forEach((sel, idx) => {
          const el = mainEl.querySelector<HTMLElement>(sel);
          if (el && savedScroll[idx] > 0) el.scrollTop = savedScroll[idx];
        });

        this.bindActions();
        this.bindStagingControls();
        this.mountSectorPlan();
        if (this.stagingTab === 'settings') {
          this.bindSettingsControls();
        }
        return;
      }
    }

    this.contentEl.innerHTML = `
      <div class="staging-overlay interactive ${isEntering ? 'is-entering' : ''}" role="region" aria-label="USV Aegis-IX Staging Console">
        <div class="staging-scanlines" aria-hidden="true"></div>
        <header class="staging-header">${headerHtml}</header>
        <nav class="staging-tabs" role="tablist">${tabsHtml}</nav>
        <main class="staging-main ${showcaseAll ? 'showcase-active' : ''}">
          ${tabContentHtml}
        </main>
      </div>
    `;

    this.bindActions();
    this.bindStagingControls();
    this.mountSectorPlan();
    if (this.stagingTab === 'settings') {
      this.bindSettingsControls();
    }
  }

  /** Blueprints are drawn once per sector; the staging markup is rebuilt around them */
  private mountSectorPlan(): void {
    const slot = this.contentEl.querySelector<HTMLElement>('[data-plan]');
    const sector = slot && SECTORS.find((s) => s.id === slot.dataset.plan);
    if (!slot || !sector) return;
    let art = this.sectorPlanCache.get(sector.id);
    if (!art) {
      art = document.createElement('canvas');
      drawSectorBlueprint(art, sector, getSectorTerrain(sector), 10);
      this.sectorPlanCache.set(sector.id, art);
    }
    slot.append(art);
  }

  private renderStagingBriefingTab(
    snap: HudSnapshot,
    summaries: SectorSummaryHud[],
    selected: SectorSummaryHud
  ): string {
    const showcaseAll = Boolean(snap.showcaseAllSectorsUnlocked);
    const report = snap.lastClearReport;

    // Optional Sector Clear Report Card
    const clearReportHtml = report
      ? `
        <div class="clear-report-card grade-${report.grade.toLowerCase()}">
          <div class="cr-head">
            <div class="cr-seal" aria-label="Grade ${report.grade}">
              <span class="cr-seal-label">GRADE</span>
              <span class="cr-seal-letter">${report.grade}</span>
            </div>
            <div class="cr-title-wrap">
              <div class="cr-kicker">SECTOR SECURED &bull; ${formatDuration(report.durationSec)}</div>
              <div class="cr-title">${escapeHtml(report.sectorName)}</div>
              <div class="cr-stats-row">
                <span class="cr-stat"><strong>${report.wavesCleared}/${report.totalWaves}</strong> WAVES</span>
                <span class="cr-stat cr-scrap"><strong>+${report.bonusScrap}◆</strong> BONUS</span>
                <span class="cr-stat"><strong>${report.kills}</strong> KILLS</span>
                <span class="cr-stat"><strong>${Math.round(report.coreHpPct)}%</strong> CORE</span>
              </div>
            </div>
          </div>
          ${
            report.unlockedWeapons.length > 0 || report.unlockedTowers.length > 0
              ? `<div class="cr-unlocks">
                  <span class="cr-unlock-label">ONLINE:</span>
                  ${report.unlockedWeapons
                    .map((w) => `<span class="cr-pill weapon">${escapeHtml(WEAPON_MAP[w]?.shortName ?? w)}</span>`)
                    .join('')}
                  ${report.unlockedTowers
                    .map((t) => `<span class="cr-pill tower">${escapeHtml(TOWER_MAP[t]?.shortName ?? t)}</span>`)
                    .join('')}
                </div>`
              : ''
          }
          <div class="cr-debrief">
            <div class="cr-portrait-mini">
              ${report.debriefSpeaker === 'patch' ? renderPatchPortrait('happy') : renderSolarisPortrait()}
            </div>
            <div class="cr-debrief-body">
              <span class="cr-speaker">${report.debriefSpeaker === 'patch' ? 'M-08 &ldquo;PATCH&rdquo;' : 'SOLARIS'}</span>
              <p class="cr-line">&ldquo;${escapeHtml(report.debriefText)}&rdquo;</p>
            </div>
          </div>
        </div>
      `
      : '';

    // Build deduplicated SVG conduit connections
    const byId = new Map(summaries.map((s) => [s.id, s]));
    const drawnEdges = new Set<string>();
    const edgesSvg = summaries
      .flatMap((a) => {
        const ax = a.deckX + a.deckW / 2;
        const ay = a.deckY + a.deckH / 2;
        return a.connections.map((targetId) => {
          const b = byId.get(targetId);
          if (!b) return '';
          const edgeKey = [a.id, b.id].sort().join('--');
          if (drawnEdges.has(edgeKey)) return '';
          drawnEdges.add(edgeKey);
          const bx = b.deckX + b.deckW / 2;
          const by = b.deckY + b.deckH / 2;
          const bothClear = a.cleared && b.cleared;
          const live = a.unlocked && b.unlocked;
          const touchesSelected = a.id === selected.id || b.id === selected.id;
          const cls = bothClear ? 'edge-cleared' : touchesSelected ? 'edge-selected' : live ? 'edge-open' : 'edge-locked';
          return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="ark-conduit ${cls}" />`;
        });
      })
      .join('');

    // Build all 8 interactive clickable sector nodes on USV Aegis-IX holographic hull
    const nodesSvg = summaries
      .map((s) => {
        const isSelected = s.id === selected.id;
        const cx = s.deckX + s.deckW / 2;
        const cy = s.deckY + s.deckH / 2;
        const statusCls = s.cleared
          ? 'is-cleared'
          : s.isRecommendedNext
          ? 'is-recommended'
          : s.unlocked || showcaseAll
          ? 'is-unlocked'
          : 'is-locked';
        const statusLine = s.cleared
          ? `✓ ${s.bestGrade ?? 'CLR'}`
          : s.isCurrent
          ? 'ACTIVE'
          : s.unlocked || showcaseAll
          ? s.isFinale
            ? '★ FINALE'
            : 'READY'
          : 'LOCKED';
        const strokeCol = isSelected
          ? '#fff3c4'
          : s.isFinale
          ? '#ffd166'
          : s.cleared
          ? '#4effc6'
          : s.unlocked || showcaseAll
          ? s.accentColor
          : '#4c5f76';

        const crownHalo = s.isFinale
          ? `
            <ellipse cx="${cx}" cy="${cy}" rx="${s.deckW * 0.68}" ry="${s.deckH * 0.6}" class="atrium-halo-outer" />
            <ellipse cx="${cx}" cy="${cy}" rx="${s.deckW * 0.59}" ry="${s.deckH * 0.55}" class="atrium-halo-inner" />
            <g transform="translate(${cx}, ${s.deckY - 3.6})">
              <rect x="-8.6" y="-2.5" width="17.2" height="4.4" rx="1.2" fill="#1b1404" stroke="#ffd166" stroke-width="0.45" />
              <text x="0" y="0.65" text-anchor="middle" class="ark-crown-badge">★ 50m CEILING</text>
            </g>
          `
          : '';

        const recPulse =
          s.isRecommendedNext && !s.cleared
            ? `<rect x="${s.deckX - 1.1}" y="${s.deckY - 1.1}" width="${s.deckW + 2.2}" height="${s.deckH + 2.2}" rx="2.6" class="ark-rec-ring" />`
            : '';

        const selBrackets = isSelected
          ? `
            <path d="M${s.deckX - 1.5} ${s.deckY + 3.2} L${s.deckX - 1.5} ${s.deckY - 1.5} L${s.deckX + 3.2} ${s.deckY - 1.5}" class="ark-bracket" />
            <path d="M${s.deckX + s.deckW - 3.2} ${s.deckY - 1.5} L${s.deckX + s.deckW + 1.5} ${s.deckY - 1.5} L${s.deckX + s.deckW + 1.5} ${s.deckY + 3.2}" class="ark-bracket" />
            <path d="M${s.deckX - 1.5} ${s.deckY + s.deckH - 3.2} L${s.deckX - 1.5} ${s.deckY + s.deckH + 1.5} L${s.deckX + 3.2} ${s.deckY + s.deckH + 1.5}" class="ark-bracket" />
            <path d="M${s.deckX + s.deckW - 3.2} ${s.deckY + s.deckH + 1.5} L${s.deckX + s.deckW + 1.5} ${s.deckY + s.deckH + 1.5} L${s.deckX + s.deckW + 1.5} ${s.deckY + s.deckH - 3.2}" class="ark-bracket" />
          `
          : '';

        const shortLabel =
          s.shortName.length > 14 ? s.shortName.replace('Command ', 'Cmd. ').replace('Xenocrypt ', 'Xeno ') : s.shortName;

        return `
          <g class="ark-node ${statusCls} ${isSelected ? 'is-selected' : ''} ${s.isFinale ? 'is-finale' : ''}" data-select-sector="${s.id}" role="button" tabindex="0" aria-label="${escapeHtml(s.name)}">
            ${crownHalo}
            ${recPulse}
            <rect
              x="${s.deckX}"
              y="${s.deckY}"
              width="${s.deckW}"
              height="${s.deckH}"
              rx="1.8"
              fill="${s.isFinale ? 'url(#atriumFill)' : 'rgba(7, 17, 30, 0.88)'}"
              stroke="${strokeCol}"
              stroke-width="${isSelected ? 0.95 : s.isFinale ? 0.8 : 0.52}"
            />
            <rect
              x="${s.deckX}"
              y="${s.deckY}"
              width="${s.deckW}"
              height="1.7"
              rx="0.9"
              fill="${s.unlocked || showcaseAll ? s.accentColor : '#4c5f76'}"
              opacity="${s.unlocked || showcaseAll ? 0.92 : 0.45}"
            />
            <text x="${s.deckX + 1.3}" y="${s.deckY + 4.3}" class="ark-node-idx">0${s.index + 1}</text>
            ${
              s.savedTowers > 0
                ? `<text x="${s.deckX + s.deckW - 1.2}" y="${s.deckY + 4.3}" text-anchor="end" class="ark-node-towers">🛡${s.savedTowers}</text>`
                : ''
            }
            <text x="${cx}" y="${cy + 0.1}" text-anchor="middle" class="ark-node-name ${s.isFinale ? 'finale' : ''}">${escapeHtml(shortLabel)}</text>
            <text x="${cx}" y="${cy + 3.6}" text-anchor="middle" class="ark-node-ceil">${s.ceilingHeight.toFixed(0)}m &bull; ${s.waveCount}WV</text>
            <text x="${cx}" y="${s.deckY + s.deckH - 2.1}" text-anchor="middle" class="ark-node-status ${statusCls}">${statusLine}</text>
            ${selBrackets}
          </g>
        `;
      })
      .join('');

    const isSelectedUnlocked = selected.unlocked || showcaseAll;
    const isAtrium = selected.isFinale || selected.ceilingHeight >= 45;

    const unlockWeaponsChips = selected.unlocksWeapons.map((id) => {
      const w = WEAPON_MAP[id];
      return `<span class="dossier-chip" style="--chip-color:${w?.color ?? '#4effc6'}">⚔ ${escapeHtml(w?.shortName ?? id)}</span>`;
    });
    const unlockTowersChips = selected.unlocksTowers.map((id) => {
      const t = TOWER_MAP[id];
      return `<span class="dossier-chip" style="--chip-color:${t?.accentColor ?? '#48d8ff'}">⛨ ${escapeHtml(t?.shortName ?? id)}</span>`;
    });
    const allGearChips = [...unlockWeaponsChips, ...unlockTowersChips].join('');

    const hostileChips = selected.enemyPreview
      .map((id) => {
        const sp = ALIEN_SPECIES[id];
        return `
          <span class="hostile-chip" style="--sp-col:${sp.bioColor}">
            <span class="hostile-dot"></span>
            <span>${escapeHtml(sp.name)}</span>
            <small>${sp.threatClass}</small>
          </span>
        `;
      })
      .join('');

    const propChips = selected.propLabels
      .map((label) => `<span class="device-chip"><kbd>F</kbd>${escapeHtml(label)}</span>`)
      .join('');

    return `
      <div class="staging-briefing-grid">
        <section class="staging-map-col">
          ${clearReportHtml}
          <div class="ark-map-card">
            <div class="ark-map-head">
              <div>
                <div class="ark-map-kicker">USV AEGIS-IX // HOLOGRAPHIC DECKPLAN</div>
                <div class="ark-map-sub">Click any wing to inspect &bull; Total ship footprint: ${formatExactSqm(snap.totalPlayableAreaSqm ?? TOTAL_PLAYABLE_WALKABLE_SQM)} walkable (${formatAreaK(TOTAL_PLAYABLE_BBOX_SQM)} hull)</div>
              </div>
              <div class="ark-legend">
                <span class="lg-item"><i class="lg-dot cleared"></i>Cleared</span>
                <span class="lg-item"><i class="lg-dot ready"></i>Ready</span>
                <span class="lg-item"><i class="lg-dot locked"></i>Locked</span>
                <span class="lg-item"><i class="lg-dot finale"></i>50m Atrium</span>
              </div>
            </div>

            <div class="ark-svg-wrap">
              <svg class="ark-svg" viewBox="-2 -6 104 108" preserveAspectRatio="xMidYMid meet">
                <defs>
                  <linearGradient id="hullFill" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#0b1b30" stop-opacity="0.92" />
                    <stop offset="50%" stop-color="#0d233a" stop-opacity="0.72" />
                    <stop offset="100%" stop-color="#081426" stop-opacity="0.92" />
                  </linearGradient>
                  <linearGradient id="atriumFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#2b2109" stop-opacity="0.95" />
                    <stop offset="50%" stop-color="#172033" stop-opacity="0.95" />
                    <stop offset="100%" stop-color="#281d07" stop-opacity="0.95" />
                  </linearGradient>
                  <linearGradient id="enginePlume" x1="1" y1="0" x2="0" y2="0">
                    <stop offset="0%" stop-color="#48e6ff" stop-opacity="0.75" />
                    <stop offset="50%" stop-color="#4effc6" stop-opacity="0.28" />
                    <stop offset="100%" stop-color="#48e6ff" stop-opacity="0" />
                  </linearGradient>
                  <pattern id="holoGrid" width="6" height="6" patternUnits="userSpaceOnUse">
                    <path d="M 6 0 L 0 0 0 6" fill="none" stroke="rgba(72,216,255,0.08)" stroke-width="0.22" />
                  </pattern>
                </defs>

                <!-- Blueprint background grid -->
                <rect x="-2" y="-6" width="104" height="108" fill="url(#holoGrid)" />
                <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(72,216,255,0.12)" stroke-width="0.3" stroke-dasharray="1.8 1.8" />
                <line x1="51" y1="0" x2="51" y2="98" stroke="rgba(72,216,255,0.1)" stroke-width="0.3" stroke-dasharray="1.8 1.8" />

                <!-- Twin stern plasma engine plumes -->
                <polygon points="4,40 -2,36 -2,45 4,45" fill="url(#enginePlume)" class="ark-plume" />
                <polygon points="4,52 -2,52 -2,61 4,57" fill="url(#enginePlume)" class="ark-plume" />

                <!-- Stylized USV Aegis-IX outer hull silhouette -->
                <path
                  d="M4,36 L14,29 L24,10 L42,2 L60,2 L80,14 L94,35 L98,48 L94,61 L80,84 L60,96 L42,96 L24,88 L14,67 L4,60 Z"
                  fill="url(#hullFill)"
                  stroke="rgba(78, 224, 255, 0.34)"
                  stroke-width="0.55"
                />
                <path
                  d="M8,38 L16,32 L26,13 L43,5 L59,5 L78,16 L90,36 L94,48 L90,60 L78,81 L59,93 L43,93 L26,85 L16,64 L8,58 Z"
                  fill="none"
                  stroke="rgba(255, 209, 102, 0.14)"
                  stroke-width="0.3"
                  stroke-dasharray="2.4 1.6"
                />

                <!-- Fore bow indicator -->
                <text x="95" y="49.2" text-anchor="end" class="ark-axis-tag">BOW ▶</text>
                <text x="4.5" y="33.5" class="ark-axis-tag">◀ STERN</text>

                <!-- Pulsing wing transit conduits -->
                ${edgesSvg}

                <!-- Interactive Sector Nodes -->
                ${nodesSvg}
              </svg>
            </div>

            <div class="ark-map-toolbar">
              <button
                type="button"
                class="showcase-toggle-btn ${showcaseAll ? 'is-on' : ''}"
                data-act="toggle-showcase-sectors"
                aria-pressed="${showcaseAll}"
              >
                <span class="st-switch"><span class="st-knob"></span></span>
                <span class="st-text">
                  <strong>SHOWCASE: UNLOCK ALL ${summaries.length} SECTORS</strong>
                  <small>${showcaseAll ? 'ALL WINGS & 50m ATRIUM ACCESSIBLE' : 'Toggle to tour any sector including the Finale'}</small>
                </span>
              </button>
              <button type="button" class="btn btn-sm btn-gold-jump" data-jump-atrium="1">
                ★ 50m Atrium
              </button>
            </div>
          </div>
        </section>

        <aside class="staging-dossier-col" style="--sec-accent:${selected.accentColor}">
          <div class="dossier-accent-bar"></div>
          <div class="dossier-top">
            <span class="dossier-idx">SECTOR ${selected.index + 1} / ${summaries.length}</span>
            <span class="dossier-status ${selected.cleared ? 'cleared' : isSelectedUnlocked ? (selected.isFinale ? 'finale' : 'ready') : 'locked'}">
              ${selected.cleared ? `CLEARED ✓ ${selected.bestGrade ?? ''}` : isSelectedUnlocked ? (selected.isFinale ? '★ GRAND FINALE' : 'READY TO DEPLOY') : 'LOCKED'}
            </span>
          </div>

          <h2 class="dossier-title">${escapeHtml(selected.name)}</h2>
          <div class="dossier-subtitle">${escapeHtml(selected.subtitle)}</div>

          <div class="dossier-features">
            ${isAtrium ? `<span class="feat-badge feat-gold">★ 50m CATHEDRAL FINALE</span>` : ''}
            ${selected.hasSpaceWindows ? `<span class="feat-badge feat-cyan">PANORAMIC SPACE WINDOWS</span>` : ''}
            ${selected.hasHullAliens ? `<span class="feat-badge feat-violet">EXTERIOR HULL ALIENS</span>` : ''}
          </div>

          <div class="dossier-metrics">
            <div class="d-metric ${isAtrium ? 'is-gold' : ''}">
              <span class="d-m-label">CEILING HEIGHT</span>
              <span class="d-m-val">${selected.ceilingHeight.toFixed(1)}m</span>
              <span class="d-m-sub">${isAtrium ? 'VAULTED STARLIGHT DOME' : 'HIGH-BAY INTERIOR'}</span>
            </div>
            <div class="d-metric">
              <span class="d-m-label">WALKABLE AREA</span>
              <span class="d-m-val">${formatExactSqm(selected.walkableSqm)}</span>
              <span class="d-m-sub">${formatExactSqm(selected.bboxSqm)} hull footprint</span>
            </div>
            <div class="d-metric">
              <span class="d-m-label">WAVES</span>
              <span class="d-m-val">${selected.waveCount} WAVES</span>
              <span class="d-m-sub">${selected.bestWavesCleared > 0 ? `Best: ${selected.bestWavesCleared}/${selected.waveCount}` : 'Full sector assault'}</span>
            </div>
            <div class="d-metric">
              <span class="d-m-label">SAVED DEFENSES</span>
              <span class="d-m-val">🛡 ${selected.savedTowers}</span>
              <span class="d-m-sub">${selected.savedTowers > 0 ? 'Persisted traps live' : 'Fresh build grid'}</span>
            </div>
          </div>

          ${
            allGearChips
              ? `<div class="dossier-section">
                  <div class="dossier-sec-label">GEAR &amp; DEFENSES ONLINE</div>
                  <div class="dossier-chip-row">${allGearChips}</div>
                </div>`
              : ''
          }

          <div class="dossier-section">
            <div class="dossier-sec-label">HOSTILE FORECAST</div>
            <div class="dossier-chip-row">${hostileChips}</div>
          </div>

          <div class="dossier-section">
            <div class="dossier-sec-label">INTERACTIVE ROOM DEVICES</div>
            <div class="dossier-chip-row">${propChips}</div>
          </div>

          <div class="dossier-section dossier-plan">
            <div class="dossier-sec-label">
              FLOOR PLAN
              <span class="plan-key gate">BREACH GATES</span>
              <span class="plan-key core">AEGIS CORE</span>
            </div>
            <div class="dossier-plan-art" data-plan="${selected.id}"></div>
          </div>

          <div class="dossier-cta-wrap">
            ${
              isSelectedUnlocked
                ? `<button type="button" class="btn-deploy-primary" data-act="deploy-selected">
                    <span>DEPLOY TO ${escapeHtml(selected.shortName.toUpperCase())}</span>
                    <span class="deploy-arrow">→</span>
                  </button>`
                : `<button type="button" class="btn-deploy-primary is-locked" disabled>
                    <span>LOCKED — CLEAR PREREQ</span>
                  </button>
                  <div class="dossier-lock-hint">Enable <strong>SHOWCASE: UNLOCK ALL</strong> below the deckplan to jump in early.</div>`
            }
          </div>
        </aside>
      </div>
    `;
  }

  private bindStagingControls(): void {
    this.contentEl.querySelectorAll<HTMLElement>('[data-staging-tab]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        if (this.rebindingAction) this.cancelRebind();
        this.stagingTab = el.dataset.stagingTab as 'briefing' | 'upgrades' | 'settings';
        this.forceRerender();
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-sstab]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        if (this.rebindingAction) this.cancelRebind();
        this.stagingSettingsTab = el.dataset.sstab as 'sound' | 'controls' | 'graphics' | 'gameplay';
        this.forceRerender();
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-select-sector]').forEach((el) => {
      const selectIt = () => {
        const id = el.dataset.selectSector as SectorId;
        this.engine.playUiClick();
        this.stagingSelectedSector = id;
        this.forceRerender();
      };
      el.onclick = (e) => {
        e.stopPropagation();
        selectIt();
      };
      el.ondblclick = (e) => {
        e.stopPropagation();
        const id = el.dataset.selectSector as SectorId;
        this.stagingSelectedSector = id;
        const snap = this.currentSnap;
        if (!snap) return;
        const summaries = this.getSectorSummaries(snap);
        const s = summaries.find((item) => item.id === id);
        if (s && (s.unlocked || snap.showcaseAllSectorsUnlocked)) {
          this.campaignHooks.deployToSector?.(id);
        }
      };
      el.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectIt();
        }
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-jump-atrium]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        const snap = this.currentSnap;
        const alreadySelected = this.stagingSelectedSector === 'atrium';
        this.stagingSelectedSector = 'atrium';
        if (alreadySelected && snap) {
          const atrium = this.getSectorSummaries(snap).find((s) => s.id === 'atrium');
          if (atrium && (atrium.unlocked || snap.showcaseAllSectorsUnlocked)) {
            this.campaignHooks.deployToSector?.('atrium');
            return;
          }
        }
        this.forceRerender();
      };
    });
  }

  private renderSpecimenLab(snap: HudSnapshot): void {
    const spec = ALIEN_SPECIES[snap.labSpecies];
    const itemsHtml = ALIEN_SPECIES_ORDER.map((id) => {
      const s = ALIEN_SPECIES[id];
      const active = id === snap.labSpecies ? 'active' : '';
      return `
        <button class="lab-item ${active}" style="--sp-color:${s.bioColor}" data-species="${id}">
          <div class="tn-top"><span style="color:${s.bioColor}">${s.threatClass}</span><span>${s.flying ? 'AIR' : 'GND'}</span></div>
          <div class="tn-name">${s.name}</div>
          <div class="stat-label" style="margin-top:2px">${s.subtitle}</div>
        </button>
      `;
    }).join('');

    const animStates: AlienAnimState[] = ['idle', 'walk', 'attack', 'hit', 'stun', 'die'];
    const animBtns = animStates
      .map(
        (a) =>
          `<button class="btn btn-sm ${snap.labAnim === a ? 'btn-active' : ''}" data-anim="${a}">${a}</button>`
      )
      .join('');

    const lights: Array<{ id: 'biolab' | 'dungeon' | 'noir'; label: string }> = [
      { id: 'biolab', label: 'Bio-Lab' },
      { id: 'dungeon', label: 'Dungeon' },
      { id: 'noir', label: 'Rim Noir' },
    ];
    const lightBtns = lights
      .map(
        (l) =>
          `<button class="btn btn-sm ${snap.labLighting === l.id ? 'btn-active' : ''}" data-light="${l.id}">${l.label}</button>`
      )
      .join('');

    this.contentEl.innerHTML = `
      <div class="hud-top">
        <div class="stat-card interactive">
          <div>
            <div class="stat-label" style="color:var(--accent-amber)">PATCH&rsquo;S QUARANTINE FIELD GUIDE</div>
            <div class="stat-val" style="color:var(--accent)">SPECIMEN LAB</div>
          </div>
        </div>
        <div class="hud-cluster interactive">
          <button class="btn btn-sm" data-act="open-tree">Upgrade Tree</button>
          <button class="btn btn-sm btn-primary" data-act="resume-play">Return to Dungeon</button>
        </div>
      </div>

      <div class="lab-left">${itemsHtml}</div>

      <div class="lab-right">
        <div class="modal-sub" style="color:${spec.bioColor}">${spec.threatClass} THREAT • ${spec.subtitle.toUpperCase()}</div>
        <h2 style="font-size:24px;font-weight:900;letter-spacing:0.06em;margin-top:4px">${spec.name}</h2>
        <p style="margin-top:10px;font-size:13px;line-height:1.5;color:#bfd5ec">${spec.description}</p>
        <div class="patch-field-note">
          <div class="pfn-tape"></div>
          <div class="pfn-head">M-08 &ldquo;PATCH&rdquo; // CUSTODIAL NOTE</div>
          <div class="pfn-body">&ldquo;${escapeHtml(PATCH_FIELD_NOTES[spec.id])}&rdquo;</div>
        </div>
        <div class="stat-grid">
          <div class="mini-stat"><div class="stat-label">BASE HP</div><div class="stat-val">${spec.hp}</div></div>
          <div class="mini-stat"><div class="stat-label">SPEED</div><div class="stat-val">${spec.speed}</div></div>
          <div class="mini-stat"><div class="stat-label">ARMOR</div><div class="stat-val">${Math.round(spec.armor * 100)}%</div></div>
          <div class="mini-stat"><div class="stat-label">BOUNTY</div><div class="stat-val" style="color:var(--accent)">${spec.bounty}◆</div></div>
        </div>
        <div class="trait-row">
          ${spec.traits.map((t) => `<span class="trait-chip">${t}</span>`).join('')}
        </div>
      </div>

      <div class="lab-bottom">
        <div class="lab-group"><span class="lab-group-label">ANIM</span>${animBtns}</div>
        <div class="lab-group"><span class="lab-group-label">LIGHT</span>${lightBtns}</div>
      </div>
    `;
    this.bindActions();
  }

  private renderPauseMenu(snap: HudSnapshot): void {
    const s = snap.settings;

    if (this.pauseTab === 'root') {
      this.contentEl.innerHTML = `
        <div class="pause-overlay interactive" role="dialog" aria-modal="true" aria-label="Game Paused">
          <div class="pause-card">
            <div class="pause-kicker">SYSTEM PAUSED // USV AEGIS-IX</div>
            <h2 class="pause-title">PAUSED</h2>
            <div class="pause-telemetry">
              <div class="pause-stat"><span class="stat-label">ZONE</span><span class="pause-stat-val">${escapeHtml(snap.playerZone)}</span></div>
              <div class="pause-stat"><span class="stat-label">WAVE</span><span class="pause-stat-val" style="color:var(--accent-amber)">${snap.wave}/${snap.maxWaves}</span></div>
              <div class="pause-stat"><span class="stat-label">CORE</span><span class="pause-stat-val" style="color:var(--accent-cyan)">${snap.coreHp}/${snap.coreMaxHp}</span></div>
              <div class="pause-stat"><span class="stat-label">SCRAP</span><span class="pause-stat-val" style="color:var(--accent)">${snap.scrap}◆</span></div>
              <div class="pause-stat"><span class="stat-label">KILLS</span><span class="pause-stat-val">${snap.kills}</span></div>
            </div>
            <div class="pause-actions">
              <button type="button" class="btn btn-primary pause-btn" data-act="pause-resume">
                <span>Resume</span><span class="pause-kbd">ESC</span>
              </button>
              <button type="button" class="btn pause-btn" data-act="pause-open-settings">
                <span>Settings</span><span class="pause-btn-meta">Audio • Controls • Graphics</span>
              </button>
              <button type="button" class="btn pause-btn" data-act="pause-open-gameplay">
                <span>Gameplay</span><span class="pause-btn-meta">Camera • Aiming • Overrides</span>
              </button>
              <button type="button" class="btn btn-danger pause-btn" data-act="pause-exit-title">
                <span>Exit to Main Menu</span><span class="pause-btn-meta">Title Screen</span>
              </button>
            </div>
            <div class="pause-foot">Tap <kbd>ESC</kbd> again to close menu and resume</div>
          </div>
        </div>
      `;
      this.bindActions();
      return;
    }

    if (this.pauseTab === 'gameplay') {
      const unlockedWeaponCount = snap.unlockedWeapons?.length ?? 0;
      const totalWeapons = WEAPONS.length;
      const allWeaponsUnlocked = unlockedWeaponCount >= totalWeapons;
      const unlockedTowerCount = snap.unlockedTowers?.length ?? 0;
      const totalTowers = TOWERS.length;
      const allTowersUnlocked = unlockedTowerCount >= totalTowers;
      const cryoOpen = Boolean(snap.cryoWingUnlocked);
      const allUpgrades = snap.allUpgradesUnlocked;
      const everythingUnlocked = cryoOpen && allWeaponsUnlocked && allTowersUnlocked && allUpgrades;

      this.contentEl.innerHTML = `
        <div class="pause-overlay interactive" role="dialog" aria-modal="true" aria-label="Gameplay">
          <div class="pause-card pause-card-wide">
            <div class="settings-header">
              <div class="settings-header-left">
                <button type="button" class="btn btn-sm" data-act="pause-back-root">← Back</button>
                <div>
                  <div class="pause-kicker" style="margin-bottom:2px">CAMERA // AIMING // TESTING OVERRIDES</div>
                  <h2 class="settings-title">GAMEPLAY</h2>
                </div>
              </div>
              <button type="button" class="btn btn-sm btn-primary" data-act="pause-resume">Resume [ESC]</button>
            </div>

            <div class="settings-body">
              ${this.renderGameplaySettingsSection(snap, true)}
            </div>

            <div class="settings-footer">
              <div style="display:flex;align-items:center;gap:8px">
                <button type="button" class="btn btn-sm ${everythingUnlocked ? '' : 'btn-primary'}" data-act="gameplay-unlock-all" ${everythingUnlocked ? 'disabled' : ''}>
                  ${everythingUnlocked ? 'Everything Unlocked' : 'Unlock Everything'}
                </button>
                <button type="button" class="btn btn-sm btn-danger" data-act="gameplay-reset-camera">Reset Camera Defaults</button>
              </div>
              <span class="pause-foot-inline">Applies immediately</span>
              <button type="button" class="btn btn-sm" data-act="pause-back-root">Done</button>
            </div>
          </div>
        </div>
      `;
      this.bindActions();
      this.bindSettingsControls();
      return;
    }

    const bodyHtml =
      this.settingsTab === 'sound'
        ? this.renderSoundSettings(snap)
        : this.settingsTab === 'controls'
        ? this.renderControlsSettings(snap)
        : this.renderGraphicsSettings(snap);

    this.contentEl.innerHTML = `
      <div class="pause-overlay interactive" role="dialog" aria-modal="true" aria-label="Settings">
        <div class="pause-card pause-card-wide">
          <div class="settings-header">
            <div class="settings-header-left">
              <button type="button" class="btn btn-sm" data-act="pause-back-root">← Back</button>
              <div>
                <div class="pause-kicker" style="margin-bottom:2px">SYSTEM CONFIG // ${this.settingsTab.toUpperCase()}</div>
                <h2 class="settings-title">SETTINGS</h2>
              </div>
            </div>
            <button type="button" class="btn btn-sm btn-primary" data-act="pause-resume">Resume [ESC]</button>
          </div>

          <div class="settings-tabs" role="tablist">
            <button type="button" role="tab" aria-selected="${this.settingsTab === 'sound'}" class="settings-tab ${this.settingsTab === 'sound' ? 'active' : ''}" data-stab="sound">Sound</button>
            <button type="button" role="tab" aria-selected="${this.settingsTab === 'controls'}" class="settings-tab ${this.settingsTab === 'controls' ? 'active' : ''}" data-stab="controls">Controls</button>
            <button type="button" role="tab" aria-selected="${this.settingsTab === 'graphics'}" class="settings-tab ${this.settingsTab === 'graphics' ? 'active' : ''}" data-stab="graphics">Graphics</button>
          </div>

          <div class="settings-body">${bodyHtml}</div>

          <div class="settings-footer">
            <button type="button" class="btn btn-sm btn-danger" data-act="settings-reset-all">Reset Defaults</button>
            <span class="pause-foot-inline">Changes save automatically &nbsp;•&nbsp; Preset: <strong style="color:var(--accent)">${s.graphics.preset.toUpperCase()}</strong></span>
            <button type="button" class="btn btn-sm" data-act="pause-back-root">Done</button>
          </div>
        </div>
      </div>
    `;
    this.bindActions();
    this.bindSettingsControls();
  }

  private renderGameplaySettingsSection(snap: HudSnapshot, includeOverrides: boolean): string {
    const unlockedWeaponCount = snap.unlockedWeapons?.length ?? 0;
    const totalWeapons = WEAPONS.length;
    const allWeaponsUnlocked = unlockedWeaponCount >= totalWeapons;
    const unlockedTowerCount = snap.unlockedTowers?.length ?? 0;
    const totalTowers = TOWERS.length;
    const allTowersUnlocked = unlockedTowerCount >= totalTowers;
    const wingCount = snap.unlockedWings?.length ?? 2;
    const cryoOpen = Boolean(snap.cryoWingUnlocked);
    const allUpgrades = snap.allUpgradesUnlocked;
    const aimMode = snap.settings.gameplay.aimConvergence;
    const gp = snap.settings.gameplay;
    const signedM = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)}m`;
    const aimModeOptions: Array<{ id: AimConvergenceMode; label: string }> = [
      { id: 'dynamic', label: 'Dynamic' },
      { id: 'world', label: 'World-Only' },
      { id: 'clamped', label: 'Clamped' },
    ];
    const aimModeBtns = aimModeOptions
      .map(
        (opt) =>
          `<button type="button" class="seg-btn ${aimMode === opt.id ? 'active' : ''}" data-aim-mode="${opt.id}">${opt.label}</button>`
      )
      .join('');
    const aimModeDesc =
      aimMode === 'world'
        ? 'Default: ignores enemies when computing aim depth; converges only on walls, floor, and ceilings so passing enemies never shift trajectory.'
        : aimMode === 'clamped'
        ? 'Removes the +0.65m enemy sphere padding and ignores enemies within 3m of the muzzle so close passers-by do not whip the beam.'
        : 'Legacy: snaps aim depth to enemies under/near the reticle (+0.65m padding) or world surfaces.';

    const overridesHtml = includeOverrides
      ? `
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Unlock All 8 Sectors (Showcase Tour)</div>
            <div class="setting-desc">Bypass prerequisite locks to deploy straight to any wing including the 50m Grand Starlight Atrium.</div>
          </div>
          <div class="setting-control">
            <button type="button" class="toggle-pill ${snap.showcaseAllSectorsUnlocked ? 'is-on' : ''}" data-act="toggle-showcase-sectors">
              <span class="toggle-knob"></span><span>${snap.showcaseAllSectorsUnlocked ? 'ALL OPEN' : 'LOCKED'}</span>
            </button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Unlock Rest of Map (Cryo Wing)</div>
            <div class="setting-desc">Open or seal Wing 2 (Cryo Foundry &amp; Med-Bay) bulkheads immediately. ${wingCount}/3 wings accessible.</div>
          </div>
          <div class="setting-control">
            <button type="button" class="toggle-pill ${cryoOpen ? 'is-on' : ''}" data-act="toggle-cryo-wing">
              <span class="toggle-knob"></span><span>${cryoOpen ? 'UNLOCKED' : 'LOCKED'}</span>
            </button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Unlock All Weapons</div>
            <div class="setting-desc">Grant access to all ${totalWeapons} weapons immediately for testing. (${unlockedWeaponCount}/${totalWeapons} unlocked)</div>
          </div>
          <div class="setting-control">
            <button type="button" class="btn btn-sm ${allWeaponsUnlocked ? '' : 'btn-primary'}" data-act="gameplay-unlock-weapons" ${allWeaponsUnlocked ? 'disabled' : ''}>
              ${allWeaponsUnlocked ? 'All Unlocked' : 'Unlock All'}
            </button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Unlock All Defenses</div>
            <div class="setting-desc">Unlock every floor, wall, and ceiling trap/tower in the build dock. (${unlockedTowerCount}/${totalTowers} unlocked)</div>
          </div>
          <div class="setting-control">
            <button type="button" class="btn btn-sm ${allTowersUnlocked ? '' : 'btn-primary'}" data-act="gameplay-unlock-towers" ${allTowersUnlocked ? 'disabled' : ''}>
              ${allTowersUnlocked ? 'All Unlocked' : 'Unlock All'}
            </button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Unlock All Upgrades &amp; +Scrap</div>
            <div class="setting-desc">Max out the full upgrade tree and ensure at least 3,000 scrap. (${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks} ranks)</div>
          </div>
          <div class="setting-control">
            <button type="button" class="btn btn-sm ${allUpgrades ? '' : 'btn-primary'}" data-act="unlock-all" ${allUpgrades ? 'disabled' : ''}>
              ${allUpgrades ? 'All Unlocked' : 'Unlock All'}
            </button>
          </div>
        </div>
      `
      : '';

    return `
      <div class="settings-section">
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Weapon Aim Convergence</div>
            <div class="setting-desc">${aimModeDesc}</div>
          </div>
          <div class="setting-control seg-group">${aimModeBtns}</div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Camera Height (Pivot)</div>
            <div class="setting-desc">Vertical look pivot above the floor. PATCH's weapon sits at 0.90m, head at 1.15m.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="80" max="320" step="5" value="${Math.round(gp.cameraHeight * 100)}" data-range="cameraHeight" />
            <span class="setting-val" data-val="cameraHeight">${gp.cameraHeight.toFixed(2)}m</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Camera Lift Offset</div>
            <div class="setting-desc">Extra vertical offset on top of the pivot. Lower values sit more inline with the weapon.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="-80" max="220" step="5" value="${Math.round(gp.cameraLift * 100)}" data-range="cameraLift" />
            <span class="setting-val" data-val="cameraLift">${signedM(gp.cameraLift)}</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Camera Distance (Boom)</div>
            <div class="setting-desc">Distance of the third-person camera behind PATCH.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="300" max="1200" step="10" value="${Math.round(gp.cameraDistance * 100)}" data-range="cameraDistance" />
            <span class="setting-val" data-val="cameraDistance">${gp.cameraDistance.toFixed(1)}m</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Shoulder Offset</div>
            <div class="setting-desc">Horizontal over-the-shoulder shift (negative = left, 0 = centered, positive = right).</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="-200" max="250" step="5" value="${Math.round(gp.cameraShoulder * 100)}" data-range="cameraShoulder" />
            <span class="setting-val" data-val="cameraShoulder">${signedM(gp.cameraShoulder)}</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Camera Pitch Angle</div>
            <div class="setting-desc">Default vertical tilt on spawn; adjusting previews live behind this menu.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="-10" max="25" step="1" value="${Math.round(gp.cameraDefaultPitch)}" data-range="cameraDefaultPitch" />
            <span class="setting-val" data-val="cameraDefaultPitch">${Math.round(gp.cameraDefaultPitch)}°</span>
          </div>
        </div>

        ${overridesHtml}
      </div>
    `;
  }

  private renderSoundSettings(snap: HudSnapshot): string {
    const snd = snap.settings.sound;
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    return `
      <div class="settings-section">
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Main Volume</div>
            <div class="setting-desc">Master output level for all audio channels.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="0" max="100" step="1" value="${Math.round(snd.masterVolume * 100)}" data-range="masterVolume" />
            <span class="setting-val" data-val="masterVolume">${pct(snd.masterVolume)}</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Music Volume</div>
            <div class="setting-desc">Soundtrack channel level (dedicated bus ready).</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="0" max="100" step="1" value="${Math.round(snd.musicVolume * 100)}" data-range="musicVolume" />
            <span class="setting-val" data-val="musicVolume">${pct(snd.musicVolume)}</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Environment &amp; Gameplay</div>
            <div class="setting-desc">Weapons, towers, traps, aliens, props, and atrium air circulation.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="0" max="100" step="1" value="${Math.round(snd.gameplayVolume * 100)}" data-range="gameplayVolume" />
            <span class="setting-val" data-val="gameplayVolume">${pct(snd.gameplayVolume)}</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Mute All Audio</div>
            <div class="setting-desc">Instantly silence every channel without losing your volume mix.</div>
          </div>
          <div class="setting-control">
            <button type="button" class="btn btn-sm" data-act="sound-test">Test Chime</button>
            <button type="button" class="toggle-pill ${snap.muted ? 'is-on warn' : ''}" data-act="toggle-mute">
              <span class="toggle-knob"></span><span>${snap.muted ? 'MUTED' : 'ACTIVE'}</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private renderControlsSettings(snap: HudSnapshot): string {
    const subTabs = `
      <div class="subtab-bar">
        <button type="button" class="subtab-btn ${this.controlsSubTab === 'mouse' ? 'active' : ''}" data-ctab="mouse">Mouse</button>
        <button type="button" class="subtab-btn ${this.controlsSubTab === 'keyboard' ? 'active' : ''}" data-ctab="keyboard">Keyboard</button>
      </div>
    `;

    if (this.controlsSubTab === 'mouse') {
      const m = snap.settings.mouse;
      return `
        ${subTabs}
        <div class="settings-section">
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-label">Mouse Sensitivity</div>
              <div class="setting-desc">Applies to both pointer-locked and fallback unlocked camera look.</div>
            </div>
            <div class="setting-control setting-slider-wrap">
              <input type="range" class="setting-range" min="25" max="250" step="5" value="${Math.round(m.sensitivity * 100)}" data-range="mouseSensitivity" />
              <span class="setting-val" data-val="mouseSensitivity">${m.sensitivity.toFixed(2)}×</span>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-label">Invert Y-Axis</div>
              <div class="setting-desc">Reverse vertical pitch direction when moving the mouse up or down.</div>
            </div>
            <div class="setting-control">
              <button type="button" class="toggle-pill ${m.invertY ? 'is-on' : ''}" data-toggle="invertY">
                <span class="toggle-knob"></span><span>${m.invertY ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-label">Lock Cursor on Combat Click</div>
              <div class="setting-desc">Capture cursor for unlimited turning. Turn off for free-cursor aiming.</div>
            </div>
            <div class="setting-control">
              <button type="button" class="toggle-pill ${m.pointerLockOnClick ? 'is-on' : ''}" data-toggle="pointerLockOnClick">
                <span class="toggle-knob"></span><span>${m.pointerLockOnClick ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-label">Scroll Wheel Weapon Swap</div>
              <div class="setting-desc">Cycle weapons with mouse wheel when not rotating a build blueprint.</div>
            </div>
            <div class="setting-control">
              <button type="button" class="toggle-pill ${m.scrollWeaponSwap ? 'is-on' : ''}" data-toggle="scrollWeaponSwap">
                <span class="toggle-knob"></span><span>${m.scrollWeaponSwap ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const kb = snap.settings.keyboard;
    const groups: Array<'Movement' | 'Combat & Build' | 'Interface'> = [
      'Movement',
      'Combat & Build',
      'Interface',
    ];
    const groupHtml = groups
      .map((group) => {
        const rows = KEY_BIND_LIST.filter((item) => item.group === group)
          .map((item) => {
            const listening = this.rebindingAction === item.action;
            const keyText = listening ? 'PRESS KEY...' : formatKeyCode(kb[item.action]);
            return `
              <div class="kb-row">
                <span class="kb-label">${escapeHtml(item.label)}</span>
                <button type="button" class="kb-key ${listening ? 'listening' : ''}" data-rebind="${item.action}">
                  ${escapeHtml(keyText)}
                </button>
              </div>
            `;
          })
          .join('');
        return `
          <div class="kb-group">
            <div class="kb-group-title">${group}</div>
            <div class="kb-grid">${rows}</div>
          </div>
        `;
      })
      .join('');

    return `
      ${subTabs}
      <div class="settings-section kb-section">
        <div class="kb-toolbar">
          <span class="setting-desc">${
            this.rebindingAction
              ? 'Press any key to assign &nbsp;•&nbsp; ESC cancels'
              : 'Click any keycap to rebind. Duplicate keys swap automatically.'
          }</span>
          <button type="button" class="btn btn-sm" data-act="reset-keys">Reset Keys</button>
        </div>
        ${groupHtml}
        <div class="kb-fixed-strip">
          <span><kbd>ESC</kbd> Pause / Resume</span>
          <span><kbd>1–6</kbd> Weapons</span>
          <span><kbd>Z–N</kbd> Floor Traps</span>
          <span><kbd>7–0</kbd> Wall / Ceil Traps</span>
          <span><kbd>F3</kbd> FPS Counter</span>
        </div>
      </div>
    `;
  }

  private renderGraphicsSettings(snap: HudSnapshot): string {
    const g = snap.settings.graphics;
    const presets: Array<{ id: Exclude<GraphicsPreset, 'custom'>; label: string }> = [
      { id: 'low', label: 'Low' },
      { id: 'medium', label: 'Medium' },
      { id: 'high', label: 'High' },
      { id: 'ultra', label: 'Ultra' },
    ];
    const presetBtns = presets
      .map(
        (p) =>
          `<button type="button" class="seg-btn ${g.preset === p.id ? 'active' : ''}" data-preset="${p.id}">${p.label}</button>`
      )
      .join('');

    const scales = [0.5, 0.75, 1.0, 1.5, 2.0];
    const scaleBtns = scales
      .map(
        (sc) =>
          `<button type="button" class="seg-btn ${Math.abs(g.pixelRatioScale - sc) < 0.01 ? 'active' : ''}" data-scale="${sc}">${sc}×</button>`
      )
      .join('');

    const shadowOpts: Array<{ id: ShadowQuality; label: string }> = [
      { id: 'off', label: 'Off' },
      { id: 'standard', label: 'Standard' },
      { id: 'high', label: 'High' },
    ];
    const shadowBtns = shadowOpts
      .map(
        (opt) =>
          `<button type="button" class="seg-btn ${g.shadows === opt.id ? 'active' : ''}" data-shadow="${opt.id}">${opt.label}</button>`
      )
      .join('');

    return `
      <div class="settings-section">
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Quality Preset</div>
            <div class="setting-desc">Quickly balance visual fidelity and frame rate.</div>
          </div>
          <div class="setting-control seg-group">${presetBtns}</div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Resolution Scale</div>
            <div class="setting-desc">Internal WebGL pixel ratio. Lowering boosts FPS significantly.</div>
          </div>
          <div class="setting-control seg-group">${scaleBtns}</div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Shadow Quality</div>
            <div class="setting-desc">Directional key light shadow map resolution (Off / 1024 / 2048).</div>
          </div>
          <div class="setting-control seg-group">${shadowBtns}</div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Bloom &amp; Post-Processing</div>
            <div class="setting-desc">Glow halos on lasers, bioluminescence, and energy vents.</div>
          </div>
          <div class="setting-control">
            <button type="button" class="toggle-pill ${g.bloom ? 'is-on' : ''}" data-toggle="bloom">
              <span class="toggle-knob"></span><span>${g.bloom ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        <div class="setting-row ${g.bloom ? '' : 'is-disabled'}">
          <div class="setting-info">
            <div class="setting-label">Bloom Intensity</div>
            <div class="setting-desc">Adjust glow strength when post-processing is enabled.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="0" max="80" step="2" value="${Math.round(g.bloomStrength * 100)}" data-range="bloomStrength" ${g.bloom ? '' : 'disabled'} />
            <span class="setting-val" data-val="bloomStrength">${Math.round(g.bloomStrength * 100)}%</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Exposure / Brightness</div>
            <div class="setting-desc">ACES filmic tone-mapping exposure across the ship interior.</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="80" max="170" step="2" value="${Math.round(g.exposure * 100)}" data-range="exposure" />
            <span class="setting-val" data-val="exposure">${g.exposure.toFixed(2)}</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Field of View (FOV)</div>
            <div class="setting-desc">Third-person camera perspective angle (dash adds +10° boost).</div>
          </div>
          <div class="setting-control setting-slider-wrap">
            <input type="range" class="setting-range" min="50" max="85" step="1" value="${Math.round(g.fov)}" data-range="fov" />
            <span class="setting-val" data-val="fov">${Math.round(g.fov)}°</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Atmosphere Fog</div>
            <div class="setting-desc">Volumetric exponential depth haze across the Atrium and corridors.</div>
          </div>
          <div class="setting-control">
            <button type="button" class="toggle-pill ${g.fog ? 'is-on' : ''}" data-toggle="fog">
              <span class="toggle-knob"></span><span>${g.fog ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label">Show FPS Counter</div>
            <div class="setting-desc">Toggle the top-right live frame rate badge (shortcut: F3).</div>
          </div>
          <div class="setting-control">
            <button type="button" class="toggle-pill ${this.showFps ? 'is-on' : ''}" data-toggle="showFps">
              <span class="toggle-knob"></span><span>${this.showFps ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private bindSettingsControls(): void {
    this.contentEl.querySelectorAll<HTMLElement>('[data-stab]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        if (this.rebindingAction) this.cancelRebind();
        this.settingsTab = el.dataset.stab as 'sound' | 'controls' | 'graphics';
        this.forceRerender();
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-ctab]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        if (this.rebindingAction) this.cancelRebind();
        this.controlsSubTab = el.dataset.ctab as 'mouse' | 'keyboard';
        this.forceRerender();
      };
    });

    this.contentEl.querySelectorAll<HTMLInputElement>('[data-range]').forEach((input) => {
      const key = input.dataset.range!;
      const readout = this.contentEl.querySelector<HTMLElement>(`[data-val="${key}"]`);
      input.oninput = (e) => {
        e.stopPropagation();
        const raw = Number(input.value);
        if (key === 'masterVolume') {
          if (readout) readout.textContent = `${Math.round(raw)}%`;
          this.engine.updateSettings({ sound: { masterVolume: raw / 100 } });
        } else if (key === 'musicVolume') {
          if (readout) readout.textContent = `${Math.round(raw)}%`;
          this.engine.updateSettings({ sound: { musicVolume: raw / 100 } });
        } else if (key === 'gameplayVolume') {
          if (readout) readout.textContent = `${Math.round(raw)}%`;
          this.engine.updateSettings({ sound: { gameplayVolume: raw / 100 } });
        } else if (key === 'mouseSensitivity') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val.toFixed(2)}×`;
          this.engine.updateSettings({ mouse: { sensitivity: val } });
        } else if (key === 'bloomStrength') {
          if (readout) readout.textContent = `${Math.round(raw)}%`;
          this.engine.updateSettings({ graphics: { bloomStrength: raw / 100 } });
        } else if (key === 'exposure') {
          const val = raw / 100;
          if (readout) readout.textContent = val.toFixed(2);
          this.engine.updateSettings({ graphics: { exposure: val } });
        } else if (key === 'fov') {
          if (readout) readout.textContent = `${Math.round(raw)}°`;
          this.engine.updateSettings({ graphics: { fov: raw } });
        } else if (key === 'cameraHeight') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val.toFixed(2)}m`;
          this.engine.updateSettings({ gameplay: { cameraHeight: val } });
        } else if (key === 'cameraLift') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val > 0 ? '+' : ''}${val.toFixed(2)}m`;
          this.engine.updateSettings({ gameplay: { cameraLift: val } });
        } else if (key === 'cameraDistance') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val.toFixed(1)}m`;
          this.engine.updateSettings({ gameplay: { cameraDistance: val } });
        } else if (key === 'cameraShoulder') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val > 0 ? '+' : ''}${val.toFixed(2)}m`;
          this.engine.updateSettings({ gameplay: { cameraShoulder: val } });
        } else if (key === 'cameraDefaultPitch') {
          if (readout) readout.textContent = `${Math.round(raw)}°`;
          this.engine.updateSettings({ gameplay: { cameraDefaultPitch: raw } });
        }
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-toggle]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        const key = el.dataset.toggle!;
        const s = this.engine.settings;
        if (key === 'invertY') this.engine.updateSettings({ mouse: { invertY: !s.mouse.invertY } });
        else if (key === 'pointerLockOnClick') {
          this.engine.updateSettings({ mouse: { pointerLockOnClick: !s.mouse.pointerLockOnClick } });
        } else if (key === 'scrollWeaponSwap') {
          this.engine.updateSettings({ mouse: { scrollWeaponSwap: !s.mouse.scrollWeaponSwap } });
        } else if (key === 'bloom') {
          this.engine.updateSettings({ graphics: { bloom: !s.graphics.bloom } });
        } else if (key === 'fog') {
          this.engine.updateSettings({ graphics: { fog: !s.graphics.fog } });
        } else if (key === 'showFps') {
          this.setFpsVisible(!this.showFps);
        }
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-preset]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.engine.applyGraphicsPreset(el.dataset.preset as Exclude<GraphicsPreset, 'custom'>);
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-scale]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.engine.updateSettings({ graphics: { pixelRatioScale: Number(el.dataset.scale) } });
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-shadow]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.engine.updateSettings({ graphics: { shadows: el.dataset.shadow as ShadowQuality } });
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-rebind]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        const action = el.dataset.rebind as KeyBindAction;
        if (this.rebindingAction === action) {
          this.cancelRebind();
          return;
        }
        this.rebindingAction = action;
        this.engine.setKeyCaptureActive(true);
        this.forceRerender();
      };
    });
  }

  private bindActions(): void {
    this.bindActionsIn(this.contentEl);
  }

  private bindActionsIn(container: HTMLElement): void {
    container.querySelectorAll<HTMLElement>('[data-act]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        const act = el.dataset.act;
        if (act === 'continue-game') this.engine.continueSavedGame();
        else if (act === 'start-play' || act === 'restart') this.engine.startFreshGame();
        else if (act === 'resume-play') this.engine.setMode('play');
        else if (act === 'pause-resume') {
          this.engine.playUiClick();
          this.engine.resumeGame();
        } else if (act === 'pause-open-settings') {
          this.engine.playUiClick();
          this.pauseTab = 'settings';
          this.forceRerender();
        } else if (act === 'pause-open-gameplay') {
          this.engine.playUiClick();
          this.pauseTab = 'gameplay';
          this.forceRerender();
        } else if (act === 'gameplay-unlock-weapons') {
          this.engine.unlockAllWeapons();
        } else if (act === 'gameplay-unlock-towers') {
          this.engine.unlockAllTowers();
        } else if (act === 'gameplay-unlock-all') {
          this.engine.unlockAllGameplay();
        } else if (act === 'gameplay-reset-camera') {
          this.engine.playUiClick();
          this.engine.resetCameraSettings();
          this.forceRerender();
        } else if (act === 'pause-back-root') {
          this.engine.playUiClick();
          if (this.rebindingAction) this.cancelRebind();
          this.pauseTab = 'root';
          this.forceRerender();
        } else if (act === 'pause-exit-title') {
          this.engine.playUiClick();
          this.engine.exitToMainMenu();
        } else if (act === 'sound-test') {
          this.engine.playTestSfx();
        } else if (act === 'reset-keys') {
          this.engine.playUiClick();
          this.engine.resetKeyBindings();
        } else if (act === 'settings-reset-all') {
          this.engine.playUiClick();
          this.engine.resetAllSettings();
          this.showFps = this.engine.settings.graphics.showFps;
          this.applyFpsToggleState();
        } else if (act === 'open-tree') this.engine.setMode('upgrades');
        else if (act === 'open-lab') this.engine.setMode('lab');
        else if (act === 'open-staging') {
          this.engine.playUiClick();
          if (this.campaignHooks.openStagingMenu) this.campaignHooks.openStagingMenu();
          else this.engine.setMode('staging');
        } else if (act === 'deploy-selected') {
          this.engine.playUiClick();
          const snap = this.currentSnap;
          if (snap) {
            const targetId = this.resolveStagingSector(snap, this.getSectorSummaries(snap));
            if (this.campaignHooks.deployToSector) this.campaignHooks.deployToSector(targetId);
            else this.engine.startFreshGame();
          }
        } else if (act === 'toggle-showcase-sectors') {
          this.engine.playUiClick();
          const next = !Boolean(this.currentSnap?.showcaseAllSectorsUnlocked);
          this.campaignHooks.setShowcaseUnlockAllSectors?.(next);
          this.forceRerender();
        } else if (act === 'send-wave') this.engine.startWave();
        else if (act === 'spawn-all') this.engine.spawnAllSpeciesShowcase();
        else if (act === 'spawn-boss') this.engine.spawnBossNow();
        else if (act === 'toggle-cam') this.engine.toggleTacticalCam();
        else if (act === 'lock-aim') this.engine.requestPointerLock();
        else if (act === 'toggle-mute') this.engine.toggleMute();
        else if (act === 'upgrade-tower') this.engine.upgradeSelectedTower();
        else if (act === 'sell-tower') this.engine.sellSelectedTower();
        else if (act === 'toggle-remove') this.engine.toggleRemoveMode();
        else if (act === 'unlock-all') this.engine.unlockAllUpgrades();
        else if (act === 'reset-tree') this.engine.resetUpgrades();
        else if (act === 'toggle-cryo-wing') this.campaignHooks.toggleCryoWing?.();
        else if (act === 'dismiss-radio') this.campaignHooks.dismissRadio?.();
      };
    });

    container.querySelectorAll<HTMLElement>('[data-aim-mode]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.engine.updateSettings({
          gameplay: { aimConvergence: el.dataset.aimMode as AimConvergenceMode },
        });
      };
    });

    container.querySelectorAll<HTMLElement>('[data-weapon]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.selectWeapon(el.dataset.weapon as typeof WEAPONS[number]['id']);
      };
    });

    container.querySelectorAll<HTMLElement>('[data-build]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.selectBuild(el.dataset.build as typeof TOWERS[number]['type']);
      };
    });

    container.querySelectorAll<HTMLElement>('[data-upgrade]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.purchaseUpgrade(el.dataset.upgrade!);
      };
    });

    container.querySelectorAll<HTMLElement>('[data-species]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabSpecies(el.dataset.species as typeof ALIEN_SPECIES_ORDER[number]);
      };
    });

    container.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabAnim(el.dataset.anim as AlienAnimState);
      };
    });

    container.querySelectorAll<HTMLElement>('[data-light]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabLighting(el.dataset.light as 'biolab' | 'dungeon' | 'noir');
      };
    });
  }
}
