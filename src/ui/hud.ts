import { CinemaHud } from './cinemaHud';
import { labMarkup, nodeDetailMarkup, pauseMarkup, upgradeTreeMarkup } from './menus';
import { settingsMarkup, type SettingsTab, type SettingsView } from './settingsMarkup';
import type { CharacterId } from '../game/characters/roster';
import { isMission } from '../game/missions';
import { ALL_UPGRADES } from '../game/upgrades';
import { ICONS, onIconsReady } from '../graphics/iconStudio';
import { crewMarkup } from './crewView';
import { deckPlanMarkup, difficultyName, titleMarkup, type TitlePage } from './deckPlan';
import { fitNote } from './noteSheet';
import { isRadioKey, noteByKey, notesSignature, notesTabLabel, notesTabMarkup } from './notesTab';
import { type Known, mountPatches, patchCard, quiltMarkup, quiltSignature, quiltTabLabel } from './quiltPage';
import type { PatchId } from '../game/patchwork';
import { type OrderId, isOrder } from '../game/orders';
import { firstOrder, ordersMarkup } from './ordersView';
import { MAP_MAP } from '../game/maps';
import { hudZoom } from '../game/overview';
import { Minimap } from './minimap';
import { PlayHud } from './playHud';
import { SectorPlans } from './sectorPlans';
import type {
  AlienAnimState,
  DifficultyId,
  HudSnapshot,
  MapId,
  SectorId,
  SectorSummaryHud,
} from '../types';
import {
  ALIEN_SPECIES_ORDER,
  TOWERS,
  WEAPONS,
} from '../game/data';
import {
  TOTAL_CAMPAIGN_WAVES,
} from '../game/sectors';
import {
  type AimConvergenceMode,
  type GraphicsPreset,
  type KeyBindAction,
  type ShadowQuality,
  type WaterQuality,
  type RenderResolution,
} from '../game/settings';
import type { XenocryptEngine } from '../game/engine';

interface CampaignEngineHooks {
  deployToSector?: (sectorId: SectorId) => void;
  openStagingMenu?: () => void;
  setShowcaseUnlockAllSectors?: (unlocked: boolean) => void;
  toggleCryoWing?: () => void;
  dismissRadio?: () => void;
}

type StagingTab = 'briefing' | 'crew' | 'lab' | 'upgrades' | 'notes' | 'quilt' | 'settings';

const FPS_STORAGE_KEY = 'oddwatch.showFps';

/** The O, the D and the other D of "Odd", counted through the letters of the whole name */
const KNOCK = [3, 4, 5];

export class HudRenderer {
  private readonly sectorPlans = new SectorPlans();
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
  private titleLit = 0;
  private activeView: 'none' | 'title' | 'play' | 'staging' | 'paused' = 'none';
  private play: PlayHud | null = null;
  private readonly minimap = new Minimap();
  private titlePage: TitlePage = 'main';
  private pickedDifficulty: DifficultyId = 'custodian';
  private difficultyOpenedAt = 0;
  /** How much of the knock on the name has been heard */
  private knocked = 0;
  private pauseTab: 'root' | 'settings' = 'root';
  private settingsTab: SettingsTab = 'sound';
  private treeNode = 'ars_base';
  private stagingTab: StagingTab = 'briefing';
  /** Whose card is open on the crew page; null = whoever is on shift */
  private crewPick: CharacterId | null = null;
  /** The found note being read in the notes tab */
  private noteOpen: string | null = null;
  /** The slip that is picked, while the odd orders are open instead of the briefing */
  private orderPick: OrderId | null = null;
  /** Whether the secondary weapon armory tray is open on the deck plan */
  private pickingSecondary = false;
  /** Map whose Reset map button is awaiting a second confirmation click */
  private resetConfirmMap: MapId | null = null;
  /** Brief confirmation line after resetting a map on the deck plan */
  private resetNotice: { mapId: MapId; text: string } | null = null;
  /** Whether the pause menu Reset map action is awaiting confirmation */
  private pauseResetConfirm = false;
  /** The patch being looked at on the quilt */
  private patchPick: PatchId | null = null;
  private stagingSelectedSector: SectorId | null = null;
  private prevClearReportSig = '';
  private rebindingAction: KeyBindAction | null = null;
  private wasPaused = false;
  private currentSnap: HudSnapshot | null = null;

  private get campaignHooks(): CampaignEngineHooks {
    return this.engine as unknown as CampaignEngineHooks;
  }

  constructor(root: HTMLElement, engine: XenocryptEngine) {
    this.root = root;
    const fit = (): void => {
      document.documentElement.style.setProperty('--ui-zoom', String(hudZoom(window.innerWidth, window.innerHeight)));
    };
    fit();
    window.addEventListener('resize', fit);
    this.engine = engine;
    engine.onMinimapFrame = (movers) => this.play?.moveMinimap(movers);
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
    this.root.append(this.cinema.el, this.cinema.radioEl);
    this.root.appendChild(this.fpsWrap);

    window.addEventListener('keydown', this.handleGlobalKeyDown, true);
    this.applyFpsToggleState();
    onIconsReady(() => this.contentEl.querySelectorAll<HTMLImageElement>('img[data-icon]').forEach((i) => (i.src = ICONS.get(i.dataset.icon as string) ?? '')));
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
    if (e.code === 'Escape' && !e.repeat && this.currentSnap?.mode === 'title' && this.titlePage !== 'main') {
      this.engine.playUiClick();
      this.titlePage = 'main';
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

  /** Which sectors may be talked about */
  private known(snap: HudSnapshot): Known {
    return (id) => Boolean(snap.showcaseAllSectorsUnlocked || snap.unlockedSectors?.includes(id));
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
    this.fpsWrap.style.display = this.showFps ? '' : 'none';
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
    this.cinema.update(snap.cinematic, !snap.paused && (snap.cinematic || snap.mode === 'upgrades' || snap.victory || snap.gameOver) ? (snap.activeRadio ?? null) : null, snap.mode === 'upgrades');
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
      this.pauseResetConfirm = false;
      if (this.rebindingAction) {
        this.rebindingAction = null;
        this.engine.setKeyCaptureActive(false);
      }
      this.lastKey = '';
    }

    // Pause menu overlay: use structural signature so dragging range sliders never loses focus
    if (snap.paused) {
      const kbSig = Object.values(snap.settings.keyboard).join(',');
      const pauseKey = JSON.stringify([
        'paused',
        this.pauseTab,
        this.pauseResetConfirm,
        this.settingsTab,
        this.rebindingAction,
        snap.activeTowerCount,
        snap.activeTowerScrap,
        snap.muted,
        snap.settings.mouse.invertY,
        snap.settings.mouse.pointerLockOnClick,
        snap.settings.mouse.scrollWeaponSwap,
        snap.pad,
        Object.values(snap.settings.controller).slice(1).join(),
        snap.settings.graphics.preset,
        snap.settings.graphics.resolution,
        snap.settings.graphics.shadows,
        snap.settings.graphics.water,
        snap.settings.graphics.bloom,
        snap.settings.graphics.fog,
        snap.settings.graphics.cornerShade,
        snap.settings.graphics.relief,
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
      this.play = null;
      this.renderPauseMenu(snap);
      return;
    }

    // Keep title screen DOM stable during the background demo skirmish so buttons never swap mid-click
    if (snap.mode === 'title') {
      // Coming back to the title, it is shut again
      if (this.activeView !== 'title') {
        this.titlePage = 'main';
        this.knocked = 0;
      }
      const titleKey = JSON.stringify([
        'title',
        this.titlePage,
        this.pickedDifficulty,
        snap.totalUpgradeRanks,
        snap.maxUpgradeRanks,
        snap.savedGame?.mapId ?? null,
        snap.savedGame?.wave ?? null,
        snap.savedGame?.savedAt ?? null,
      ]);
      if (titleKey === this.lastKey) return;
      this.lastKey = titleKey;
      if (this.activeView !== 'title') this.titleLit = performance.now();
      this.activeView = 'title';
      this.play = null;
      this.renderTitle(snap);
      return;
    }

    // Play HUD: mount once and patch individual DOM nodes in place (zero innerHTML / backdrop-filter churn)
    if (snap.mode === 'play') {
      this.lastKey = '';
      if (this.activeView !== 'play' || !this.play) {
        this.play = new PlayHud(this.contentEl, this.engine, this.minimap, (el) => this.bindActionsIn(el));
        this.activeView = 'play';
      }
      this.play.update(snap);
      return;
    }

    // Intermediate Sector Staging Console (also hosts the Upgrades and Specimen lab tabs)
    if (snap.mode === 'staging' || snap.mode === 'upgrades' || snap.mode === 'lab') {
      const clearSig = snap.lastClearReport
        ? `${snap.lastClearReport.mapId ?? snap.lastClearReport.sectorId}|${snap.lastClearReport.grade}|${snap.lastClearReport.bonusScrap}|${snap.lastClearReport.kills}`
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
      if (snap.mode !== 'lab') this.engine.expectSector(selectedId);
      const kbSig = Object.values(snap.settings.keyboard).join(',');
      const stagingKey = JSON.stringify([
        snap.mode,
        snap.runActive,
        this.stagingTab,
        snap.labSpecies,
        snap.labHasRooted,
        snap.labAnim,
        snap.labLighting,
        this.crewPick,
        snap.character,
        snap.joined.join(),
        ALL_UPGRADES.filter((n) => n.branch === 'personal').map((n) => this.engine.upgrades.getRank(n.id)).join(''),
        this.noteOpen,
        this.orderPick,
        this.pickingSecondary,
        this.resetConfirmMap,
        this.resetNotice?.mapId ?? null,
        this.resetNotice?.text ?? null,
        snap.preferredLoadout.join(','),
        snap.lockedLoadout.join(','),
        notesSignature(),
        snap.heard.length,
        snap.replaying,
        quiltSignature(),
        selectedId,
        this.settingsTab,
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
        snap.pad,
        Object.values(snap.settings.controller).slice(1).join(),
        snap.settings.graphics.preset,
        snap.settings.graphics.resolution,
        snap.settings.graphics.shadows,
        snap.settings.graphics.water,
        snap.settings.graphics.bloom,
        snap.settings.graphics.fog,
        snap.settings.graphics.cornerShade,
        snap.settings.graphics.relief,
        snap.settings.graphics.showFps,
        snap.settings.gameplay.aimConvergence,
        kbSig,
        summaries.map((s) => [s.unlocked, s.cleared, s.inProgress, s.mapId, s.maps]),
      ]);
      if (stagingKey === this.lastKey) return;
      this.lastKey = stagingKey;
      const isEntering = this.activeView !== 'staging';
      this.activeView = 'staging';
      this.play = null;
      this.renderStagingMenu(snap, summaries, selectedId, isEntering);
      return;
    }
  }

  private getSectorSummaries(snap: HudSnapshot): SectorSummaryHud[] {
    return snap.sectorSummaries ?? [];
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
    this.contentEl.innerHTML = titleMarkup(snap, this.titlePage, (performance.now() - this.titleLit) / 1000, this.pickedDifficulty);
    this.sectorPlans.mount(this.contentEl);
    this.contentEl.querySelectorAll<HTMLElement>('.tt-word span').forEach((el, i) => {
      el.onclick = () => this.knock(i);
    });
    this.contentEl.querySelectorAll<HTMLElement>('[data-old-deck]').forEach((el) => {
      el.onclick = () => {
        this.engine.playUiClick();
        // The run that is saved goes down there, not what goes on behind the title
        this.loadSavedRun();
        this.engine.deployToMap(el.dataset.oldDeck as MapId);
      };
    });
    this.contentEl.querySelectorAll<HTMLElement>('[data-title-view]').forEach((el) => {
      el.onclick = () => {
        this.engine.playUiClick();
        const next = el.dataset.titleView as TitlePage;
        this.titlePage = next;
        if (next === 'new') {
          this.pickedDifficulty = 'custodian';
          this.difficultyOpenedAt = performance.now();
        }
        this.forceRerender();
      };
    });
    this.contentEl.querySelectorAll<HTMLElement>('[data-pick-difficulty]').forEach((el) => {
      const pick = (id: DifficultyId) => {
        if (id === this.pickedDifficulty) return;
        this.engine.playUiClick();
        this.pickedDifficulty = id;
        this.forceRerender();
        this.contentEl.querySelector<HTMLElement>(`[data-pick-difficulty="${id}"]`)?.focus({ preventScroll: true });
      };
      el.onclick = (e) => {
        e.stopPropagation();
        pick(el.dataset.pickDifficulty as DifficultyId);
      };
      el.onkeydown = (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        const buttons = [...this.contentEl.querySelectorAll<HTMLElement>('[data-pick-difficulty]')];
        const idx = buttons.indexOf(el);
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        const next = buttons[(idx + step + buttons.length) % buttons.length];
        if (next) pick(next.dataset.pickDifficulty as DifficultyId);
      };
    });
    const startNew = this.contentEl.querySelector<HTMLElement>('[data-start-watch]');
    if (startNew) {
      startNew.ondblclick = (e) => e.stopPropagation();
      startNew.onclick = (e) => {
        e.stopPropagation();
        if (e.detail > 1 || performance.now() - this.difficultyOpenedAt < 350) return;
        this.engine.playUiClick();
        const difficulty = this.pickedDifficulty;
        this.titlePage = 'main';
        this.engine.startFreshGame(difficulty);
      };
    }
    const settings = this.contentEl.querySelector<HTMLElement>('[data-title-settings]');
    if (settings)
      settings.onclick = () => {
        this.engine.playUiClick();
        this.stagingTab = 'settings';
        this.engine.openStagingMenu();
      };
    this.bindActions();
  }

  /** A letter of the name was pressed. The right three in a row open the old decks */
  private knock(letter: number): void {
    const next = letter === KNOCK[this.knocked] ? this.knocked + 1 : letter === KNOCK[0] ? 1 : 0;
    this.knocked = next % KNOCK.length;
    if (next === 0) return;
    if (next === KNOCK.length) {
      this.titlePage = 'old';
      this.forceRerender();
    }
    // The same stutter as the tube that never settles, on the page as it is now
    this.contentEl
      .querySelectorAll<HTMLElement>('.tt-word span')
      [letter]?.animate([{ opacity: 1 }, { opacity: 0.25, offset: 0.25 }, { opacity: 0.25, offset: 0.75 }, { opacity: 1 }], 170);
  }

  private renderStagingMenu(
    snap: HudSnapshot,
    summaries: SectorSummaryHud[],
    selectedId: SectorId,
    isEntering = false
  ): void {
    const selected = summaries.find((s) => s.id === selectedId) ?? summaries[0];
    // The ship and the shore are counted apart: nobody holds a sector of somebody else's ship
    const ashore = isMission(selected.id);
    const ofChapter = summaries.filter((s) => isMission(s.id) === ashore);
    const totalSectors = ofChapter.length;
    const clearedCount = ofChapter.filter((s) => s.cleared).length;
    const showcaseAll = Boolean(snap.showcaseAllSectorsUnlocked);

    const tabId = snap.mode === 'upgrades' ? 'upgrades' : snap.mode === 'lab' ? 'lab' : this.stagingTab;
    let tabContentHtml = '';
    if (tabId === 'briefing') {
      // Only where the plain shift has been held already
      const mayOrder = !ashore && (selected.cleared || showcaseAll);
      if (!mayOrder) this.orderPick = null;
      tabContentHtml = deckPlanMarkup(
        snap,
        summaries,
        selected,
        this.orderPick && ordersMarkup(snap, selected, this.orderPick, this.engine.orderPay(this.orderPick, MAP_MAP[selected.mapId]), this.pickingSecondary),
        this.pickingSecondary,
        { confirmMap: this.resetConfirmMap, notice: this.resetNotice }
      );
    } else if (tabId === 'upgrades') {
      tabContentHtml = upgradeTreeMarkup(snap, this.engine.upgrades, this.treeNode);
    } else if (tabId === 'crew') {
      tabContentHtml = crewMarkup(snap, this.crewPick ?? snap.character, this.engine.upgrades);
    } else if (tabId === 'lab') {
      tabContentHtml = labMarkup(snap);
    } else if (tabId === 'notes') {
      tabContentHtml = notesTabMarkup(this.noteOpen, snap.heard, snap.replaying);
    } else if (tabId === 'quilt') {
      tabContentHtml = quiltMarkup(this.patchPick, this.known(snap));
    } else {
      tabContentHtml = settingsMarkup(snap, this.settingsView());
    }

    const headerHtml = `
      <h1>USV Aegis-IX</h1>
      <p>${clearedCount} of ${totalSectors} ${ashore ? 'landings completed' : 'sectors cleared'} on ${difficultyName(snap)}</p>
      <div class="dh-scrap">${snap.scrap.toLocaleString('en-US')}<small>scrap</small></div>
      ${snap.runActive ? '<button type="button" class="mbtn" data-act="resume-play">Back to mission</button>' : ''}
      <button type="button" class="mbtn" data-act="exit-title">Main menu</button>
    `;

    const tab = (id: StagingTab, label: string): string =>
      `<button type="button" role="tab" aria-selected="${tabId === id}" class="${tabId === id ? 'on' : ''}" data-staging-tab="${id}">${label}</button>`;
    const tabsHtml =
      tab('briefing', 'Deck plan') +
      tab('crew', 'Watch') +
      tab('lab', 'Specimen lab') +
      tab('upgrades', `Upgrades ${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks}`) +
      tab('notes', notesTabLabel()) +
      tab('quilt', quiltTabLabel()) +
      tab('settings', 'Settings');

    // Keep the existing overlay root mounted across clicks/updates so the fade animation
    // and backdrop-filter never disappear & reappear (flicker).
    const existingOverlay = !isEntering
      ? this.contentEl.querySelector<HTMLElement>('.staging-overlay')
      : null;

    if (existingOverlay) {
      existingOverlay.classList.remove('is-entering');
      existingOverlay.classList.toggle('is-lab', tabId === 'lab');
      const headerEl = existingOverlay.querySelector<HTMLElement>('.staging-header');
      const tabsEl = existingOverlay.querySelector<HTMLElement>('.staging-tabs');
      const mainEl = existingOverlay.querySelector<HTMLElement>('.staging-main');
      if (headerEl && tabsEl && mainEl) {
        const scrollSelectors = [
          '.dp-map',
          '.dp-brief',
          '.cw-card',
          '.lb-card',
          '.ns-list',
          '.hr-list',
          '.st-body',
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
        this.sectorPlans.mount(this.contentEl);
        if (tabId === 'settings') {
          this.bindSettingsControls();
        }
        return;
      }
    }

    this.contentEl.innerHTML = `
      <div class="menu staging-overlay interactive ${tabId === 'lab' ? 'is-lab' : ''} ${isEntering ? 'is-entering' : ''}" role="region" aria-label="USV Aegis-IX Staging Console">
        <header class="staging-header">${headerHtml}</header>
        <nav class="staging-tabs" role="tablist">${tabsHtml}</nav>
        <main class="staging-main ${showcaseAll ? 'showcase-active' : ''}">
          ${tabContentHtml}
        </main>
      </div>
    `;

    this.bindActions();
    this.bindStagingControls();
    this.sectorPlans.mount(this.contentEl);
    if (tabId === 'settings') {
      this.bindSettingsControls();
    }
  }

  private bindStagingControls(): void {
    this.contentEl.querySelectorAll<HTMLElement>('[data-staging-tab]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        if (this.rebindingAction) this.cancelRebind();
        this.pickingSecondary = false;
        this.resetConfirmMap = null;
        this.resetNotice = null;
        const nextTab = el.dataset.stagingTab as StagingTab;
        this.stagingTab = nextTab;
        if (nextTab === 'lab') {
          if (this.currentSnap?.mode !== 'lab') this.engine.setMode('lab');
        } else if (this.currentSnap?.mode === 'upgrades' || this.currentSnap?.mode === 'lab') {
          this.engine.setMode('staging');
        }
        this.forceRerender();
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-node]').forEach((el) => {
      const show = (): void => {
        const id = el.dataset.node as string;
        if (id === this.treeNode) return;
        this.treeNode = id;
        this.contentEl.querySelectorAll('.ut-node.sel').forEach((n) => n.classList.remove('sel'));
        el.classList.add('sel');
        const panel = this.contentEl.querySelector<HTMLElement>('[data-ut-detail]');
        const node = ALL_UPGRADES.find((n) => n.id === id);
        if (!panel || !node || !this.currentSnap) return;
        panel.innerHTML = nodeDetailMarkup(node, this.engine.upgrades, this.currentSnap.scrap);
        this.bindActionsIn(panel);
      };
      el.onpointerenter = show;
      el.onfocus = show;
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-note]').forEach((el) => {
      el.onclick = () => {
        const radio = isRadioKey(el.dataset.note);
        const note = noteByKey(el.dataset.note ?? null);
        if (!note && !radio) return;
        this.engine.replay(null);
        this.engine.playNoteSound(note?.kind ?? 'datapad');
        this.noteOpen = el.dataset.note ?? null;
        this.forceRerender();
        this.contentEl.querySelector<HTMLElement>(`[data-note="${this.noteOpen}"]`)?.focus({ preventScroll: true });
      };
    });
    this.contentEl.querySelectorAll<HTMLElement>('[data-say]').forEach((el) => {
      el.onclick = () => {
        const beat = el.dataset.say!;
        this.engine.replay(this.currentSnap?.replaying === beat ? null : beat);
      };
    });
    this.contentEl.querySelectorAll<HTMLElement>('[data-orders], [data-order]').forEach((el) => {
      el.onclick = () => {
        this.engine.playUiClick();
        this.pickingSecondary = false;
        this.resetConfirmMap = null;
        this.resetNotice = null;
        const snap = this.currentSnap;
        const id = el.dataset.order;
        if (isOrder(id)) this.orderPick = id;
        else if (el.dataset.orders === 'open' && snap) {
          const all = this.getSectorSummaries(snap);
          this.orderPick = firstOrder(all.find((s) => s.id === this.resolveStagingSector(snap, all)) ?? all[0]);
        } else this.orderPick = null;
        this.forceRerender();
        this.contentEl.querySelector<HTMLElement>(id ? `[data-order="${id}"]` : this.orderPick ? '[data-orders="close"]' : '[data-orders="open"]')?.focus({ preventScroll: true });
      };
    });

    mountPatches(this.contentEl);
    this.contentEl.querySelectorAll<HTMLElement>('[data-pick-patch]').forEach((el) => {
      const show = (): void => {
        const id = el.dataset.pickPatch as PatchId;
        const card = this.contentEl.querySelector<HTMLElement>('.qp-card');
        if (id === this.patchPick || !card || !this.currentSnap) return;
        this.patchPick = id;
        this.contentEl.querySelectorAll('[data-pick-patch]').forEach((f) => f.setAttribute('aria-pressed', String(f === el)));
        card.innerHTML = patchCard(id, this.known(this.currentSnap));
        mountPatches(card);
      };
      el.onpointerenter = el.onfocus = el.onclick = show;
    });
    const slot = this.contentEl.querySelector<HTMLElement>('.ns-slot');
    if (slot) fitNote(slot, 64);

    this.contentEl.querySelectorAll<HTMLElement>('[data-loadout-secondary]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.pickingSecondary = !this.pickingSecondary;
        this.forceRerender();
        if (this.pickingSecondary) {
          this.contentEl.querySelector<HTMLElement>('.dp-armory')?.scrollIntoView({ block: 'nearest' });
          this.contentEl.querySelector<HTMLElement>('.dp-armory-item:not(:disabled)')?.focus({ preventScroll: true });
        } else {
          this.contentEl.querySelector<HTMLElement>('[data-loadout-secondary]')?.focus({ preventScroll: true });
        }
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-loadout-close]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.pickingSecondary = false;
        this.forceRerender();
        this.contentEl.querySelector<HTMLElement>('[data-loadout-secondary]')?.focus({ preventScroll: true });
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-pick-weapon]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        if (!this.pickingSecondary) return;
        const wId = el.dataset.pickWeapon as typeof WEAPONS[number]['id'];
        this.pickingSecondary = false;
        this.engine.setPreferredWeapon(1, wId);
        this.contentEl.querySelector<HTMLElement>('[data-loadout-secondary]')?.focus({ preventScroll: true });
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-map]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.resetConfirmMap = null;
        this.resetNotice = null;
        this.engine.chooseMap(el.dataset.map as MapId);
        // The list was drawn anew under the pointer: keep the keyboard where it was
        this.contentEl.querySelector<HTMLElement>(`[data-map="${el.dataset.map}"]`)?.focus({ preventScroll: true });
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-select-sector]').forEach((el) => {
      const selectIt = () => {
        const id = el.dataset.selectSector as SectorId;
        this.engine.playUiClick();
        this.resetConfirmMap = null;
        this.resetNotice = null;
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
  }

  private settingsView(): SettingsView {
    return { tab: this.settingsTab, rebinding: this.rebindingAction, showFps: this.showFps };
  }

  private renderPauseMenu(snap: HudSnapshot): void {
    if (this.pauseTab === 'root') {
      this.contentEl.innerHTML = pauseMarkup(snap, this.pauseResetConfirm);
      this.bindActions();
      return;
    }
    const scroll = this.contentEl.querySelector('.st-body')?.scrollTop ?? 0;
    this.contentEl.innerHTML = `
      <div class="menu interactive" role="dialog" aria-modal="true" aria-label="Settings">
        <header class="staging-header">
          <h1>Settings</h1>
          <p>Changes apply as you make them.</p>
          <button type="button" class="mbtn" data-act="pause-back-root">Back</button>
          <button type="button" class="mbtn" data-act="pause-resume">Resume</button>
        </header>
        <main class="staging-main">${settingsMarkup(snap, this.settingsView())}</main>
      </div>`;
    (this.contentEl.querySelector('.st-body') as HTMLElement).scrollTop = scroll;
    this.bindActions();
    this.bindSettingsControls();
  }

  private bindSettingsControls(): void {
    this.contentEl.querySelectorAll<HTMLElement>('[data-settings-tab]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        if (this.rebindingAction) this.cancelRebind();
        this.settingsTab = el.dataset.settingsTab as SettingsTab;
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
        } else if (key === 'voiceVolume') {
          if (readout) readout.textContent = `${Math.round(raw)}%`;
          this.engine.updateSettings({ sound: { voiceVolume: raw / 100 } });
        } else if (key === 'mouseSensitivity') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val.toFixed(2)}×`;
          this.engine.updateSettings({ mouse: { sensitivity: val } });
        } else if (key === 'controllerSpeed') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val.toFixed(2)}×`;
          this.engine.updateSettings({ controller: { speed: val } });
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
          if (readout) readout.textContent = `${val.toFixed(2)} m`;
          this.engine.updateSettings({ gameplay: { cameraHeight: val } });
        } else if (key === 'cameraLift') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val > 0 ? '+' : ''}${val.toFixed(2)} m`;
          this.engine.updateSettings({ gameplay: { cameraLift: val } });
        } else if (key === 'cameraDistance') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val.toFixed(1)} m`;
          this.engine.updateSettings({ gameplay: { cameraDistance: val } });
        } else if (key === 'cameraShoulder') {
          const val = raw / 100;
          if (readout) readout.textContent = `${val > 0 ? '+' : ''}${val.toFixed(2)} m`;
          this.engine.updateSettings({ gameplay: { cameraShoulder: val } });
        } else if (key === 'shake') {
          if (readout) readout.textContent = `${Math.round(raw)}%`;
          this.engine.updateSettings({ gameplay: { shake: raw / 100 } });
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
        } else if (key === 'padInvertY') {
          this.engine.updateSettings({ controller: { invertY: !s.controller.invertY } });
        } else if (key === 'steady' || key === 'rumble') {
          this.engine.updateSettings({ controller: { [key]: !s.controller[key] } });
        } else if (key === 'scrollWeaponSwap') {
          this.engine.updateSettings({ mouse: { scrollWeaponSwap: !s.mouse.scrollWeaponSwap } });
        } else if (key === 'bloom') {
          this.engine.updateSettings({ graphics: { bloom: !s.graphics.bloom } });
        } else if (key === 'fog') {
          this.engine.updateSettings({ graphics: { fog: !s.graphics.fog } });
        } else if (key === 'cornerShade') {
          this.engine.updateSettings({ graphics: { cornerShade: !s.graphics.cornerShade } });
        } else if (key === 'relief') {
          this.engine.updateSettings({ graphics: { relief: !s.graphics.relief } });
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

    this.contentEl.querySelectorAll<HTMLElement>('[data-resolution]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.engine.updateSettings({ graphics: { resolution: el.dataset.resolution as RenderResolution } });
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-shadow]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.engine.updateSettings({ graphics: { shadows: el.dataset.shadow as ShadowQuality } });
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-water]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.engine.updateSettings({ graphics: { water: el.dataset.water as WaterQuality } });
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

  /** Menus opened from the title show the saved run, not the backdrop skirmish */
  private loadSavedRun(): void {
    if (this.currentSnap?.mode === 'title' && this.currentSnap.savedGame) this.engine.previewSavedRun();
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
        else if (act === 'retry-wave') this.engine.retryWave();
        else if (act === 'exit-title') {
          this.engine.playUiClick();
          this.engine.exitToMainMenu();
        } else if (act === 'resume-play') this.engine.setMode('play');
        else if (act === 'pause-resume') {
          this.engine.playUiClick();
          this.pauseResetConfirm = false;
          this.engine.resumeGame();
        } else if (act === 'pause-arm-reset') {
          this.engine.playUiClick();
          this.pauseResetConfirm = true;
          this.forceRerender();
        } else if (act === 'pause-cancel-reset') {
          this.engine.playUiClick();
          this.pauseResetConfirm = false;
          this.forceRerender();
        } else if (act === 'pause-confirm-reset') {
          this.pauseResetConfirm = false;
          this.engine.resetCurrentMap();
        } else if (act === 'pause-photo') this.engine.openPhoto();
        else if (act === 'pause-open-settings') {
          this.engine.playUiClick();
          this.pauseResetConfirm = false;
          this.pauseTab = 'settings';
          this.forceRerender();
        } else if (act === 'gameplay-unlock-weapons') {
          this.engine.unlockAllWeapons();
        } else if (act === 'gameplay-unlock-towers') {
          this.engine.unlockAllTowers();
        } else if (act === 'toggle-guide') {
          this.engine.playUiClick();
          this.engine.toggleGuide();
          this.forceRerender();
        } else if (act === 'gameplay-reset-camera') {
          this.engine.playUiClick();
          this.engine.resetCameraSettings();
          this.forceRerender();
        } else if (act === 'pause-back-root') {
          this.engine.playUiClick();
          if (this.rebindingAction) this.cancelRebind();
          this.pauseTab = 'root';
          this.forceRerender();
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
        } else if (act === 'open-tree') {
          this.loadSavedRun();
          this.engine.setMode('upgrades');
        }
        else if (act === 'open-lab') {
          this.stagingTab = 'lab';
          this.loadSavedRun();
          this.engine.setMode('lab');
        }
        else if (act === 'open-staging') {
          this.engine.playUiClick();
          this.stagingTab = 'briefing';
          this.resetConfirmMap = null;
          this.resetNotice = null;
          this.pauseResetConfirm = false;
          this.loadSavedRun();
          if (this.campaignHooks.openStagingMenu) this.campaignHooks.openStagingMenu();
          else this.engine.setMode('staging');
        } else if (act === 'deploy-selected') {
          this.engine.playUiClick();
          this.pickingSecondary = false;
          this.resetConfirmMap = null;
          this.resetNotice = null;
          const snap = this.currentSnap;
          if (snap) {
            const targetId = this.resolveStagingSector(snap, this.getSectorSummaries(snap));
            if (this.campaignHooks.deployToSector) this.campaignHooks.deployToSector(targetId);
            else this.engine.startFreshGame();
          }
        } else if (act === 'deploy-endless') {
          this.engine.playUiClick();
          this.pickingSecondary = false;
          this.resetConfirmMap = null;
          this.resetNotice = null;
          const snap = this.currentSnap;
          if (snap) this.engine.deployToSector(this.resolveStagingSector(snap, this.getSectorSummaries(snap)), true);
        } else if (act === 'deploy-order') {
          this.engine.playUiClick();
          this.pickingSecondary = false;
          this.resetConfirmMap = null;
          this.resetNotice = null;
          const snap = this.currentSnap;
          if (snap && this.orderPick) this.engine.deployToSector(this.resolveStagingSector(snap, this.getSectorSummaries(snap)), false, this.orderPick);
        } else if (act === 'arm-reset-map') {
          this.engine.playUiClick();
          const snap = this.currentSnap;
          if (snap) {
            const summaries = this.getSectorSummaries(snap);
            const sel = summaries.find((s) => s.id === this.resolveStagingSector(snap, summaries));
            if (sel) {
              this.resetConfirmMap = sel.mapId;
              this.resetNotice = null;
              this.forceRerender();
            }
          }
        } else if (act === 'cancel-reset-map') {
          this.engine.playUiClick();
          this.resetConfirmMap = null;
          this.forceRerender();
        } else if (act === 'confirm-reset-map') {
          const snap = this.currentSnap;
          if (snap) {
            const summaries = this.getSectorSummaries(snap);
            const sel = summaries.find((s) => s.id === this.resolveStagingSector(snap, summaries));
            if (sel) {
              this.resetConfirmMap = null;
              const res = this.engine.resetMap(sel.mapId);
              const defLabel = res.clearedTowers === 1 ? '1 defense' : `${res.clearedTowers} defenses`;
              this.resetNotice = {
                mapId: sel.mapId,
                text:
                  res.clearedTowers > 0
                    ? `Cleared ${defLabel}${res.refundedScrap > 0 ? ` (+${res.refundedScrap.toLocaleString('en-US')} scrap)` : ''}. Ready from the start.`
                    : 'Map reset. Ready from the start.',
              };
              this.forceRerender();
            }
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

    container.querySelectorAll<HTMLElement>('[data-crew]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.playUiClick();
        this.crewPick = el.dataset.crew as CharacterId;
        this.forceRerender();
      };
    });

    container.querySelectorAll<HTMLElement>('[data-shift]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.chooseCharacter(el.dataset.shift as CharacterId);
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
