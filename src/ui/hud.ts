import type { AlienAnimState, HudSnapshot, PatchMood, UpgradeBranch, WingId } from '../types';
import {
  ALIEN_SPECIES,
  ALIEN_SPECIES_ORDER,
  TOWERS,
  UPGRADE_TREE,
  WEAPONS,
} from '../game/data';
import { SHIP_WINGS, SHIP_WING_ORDER } from '../game/shipLayout';
import { PATCH_FIELD_NOTES, STORY_ACTS } from '../game/story';
import type { XenocryptEngine } from '../game/engine';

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

interface OptionalEngineHooks {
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

function nodePosPercent(tier: number, col: number): { x: number; y: number } {
  const xMap = [26, 50, 74];
  const yMap: Record<number, number> = {
    0: 11,
    1: 34,
    2: 60,
    3: 75,
    4: 87,
  };
  return { x: xMap[col] ?? 50, y: yMap[tier] ?? 50 };
}

const FPS_STORAGE_KEY = 'xenocrypt.showFps';

export class HudRenderer {
  private root: HTMLElement;
  private contentEl: HTMLDivElement;
  private fpsWrap: HTMLDivElement;
  private fpsBtn: HTMLButtonElement;
  private fpsNumEl: HTMLSpanElement;
  private showFps = false;
  private lastFps = -1;
  private lastFpsTier = '';
  private engine: XenocryptEngine;
  private lastKey = '';

  constructor(root: HTMLElement, engine: XenocryptEngine) {
    this.root = root;
    this.engine = engine;
    this.showFps = this.loadShowFps();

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
    this.root.appendChild(this.fpsWrap);

    window.addEventListener('keydown', this.handleFpsKeyDown);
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

  private handleFpsKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'F3' && !e.repeat) {
      e.preventDefault();
      this.toggleFps();
    }
  };

  public toggleFps(): void {
    this.showFps = !this.showFps;
    this.saveShowFps();
    this.applyFpsToggleState();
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
    this.updateFpsDisplay(snap.fps);

    // Keep title screen DOM stable during the background demo skirmish so buttons never swap mid-click
    if (snap.mode === 'title') {
      const titleKey = JSON.stringify(['title', snap.totalUpgradeRanks, snap.maxUpgradeRanks]);
      if (titleKey === this.lastKey) return;
      this.lastKey = titleKey;
      this.renderTitle(snap);
      return;
    }
    // Lightweight signature to avoid unnecessary DOM thrashing while keeping hover clicks snappy
    const key = JSON.stringify([
      snap.mode,
      snap.wave,
      snap.waveActive,
      snap.enemiesAlive,
      snap.enemiesRemainingToSpawn,
      snap.coreHp,
      snap.coreShield,
      snap.coreMaxShield,
      snap.scrap,
      snap.kills,
      snap.combo,
      snap.playerZone,
      snap.activeWeapon,
      snap.selectedBuild,
      snap.selectedTowerInfo?.id,
      snap.selectedTowerInfo?.tier,
      snap.selectedTowerInfo?.kills,
      snap.selectedTowerInfo?.lockedByTree,
      snap.tacticalCam,
      snap.pointerLocked,
      snap.muted,
      snap.bossInfo?.hp,
      snap.bannerText,
      snap.buildWarning,
      snap.buildValid,
      snap.buildRotationDeg,
      snap.hitMarker > 0.25 ? (snap.hitMarkerCrit ? 2 : 1) : 0,
      snap.damageFlash > 0.12 ? Math.round(snap.damageFlash * 5) : 0,
      snap.labSpecies,
      snap.labAnim,
      snap.labLighting,
      snap.totalUpgradeRanks,
      snap.allUpgradesUnlocked,
      snap.gameOver,
      snap.victory,
      snap.storyAct,
      snap.storyTitle,
      snap.cryoWingUnlocked,
      snap.unlockedWings?.join(','),
      snap.activeRadio?.id,
      snap.activeRadio?.mood,
      snap.nearbyProp?.id,
      snap.nearbyProp?.ready,
      Math.ceil(snap.nearbyProp?.cooldownRemaining ?? 0),
      Math.ceil(snap.nearbyProp?.activeRemaining ?? 0),
      snap.patchMood,
      snap.shutterClosed,
    ]);
    if (key === this.lastKey) return;
    this.lastKey = key;

    if (snap.mode === 'upgrades') {
      this.renderUpgradeTree(snap);
    } else if (snap.mode === 'lab') {
      this.renderSpecimenLab(snap);
    } else {
      this.renderPlayHud(snap);
    }
  }

  private renderTitle(snap: HudSnapshot): void {
    this.contentEl.innerHTML = `
      <div class="title-screen">
        <div class="title-kicker">USV AEGIS-IX // XENOCRYPT: THE LAST CUSTODIAN</div>
        <h1 class="title-logo">XENOCRYPT</h1>
        <div class="title-edition">THE LAST CUSTODIAN</div>
        <p class="title-sub">
          Guide <strong>M-08 &ldquo;PATCH&rdquo;</strong> and ship AI <strong>SOLARIS</strong> across an expanding
          3-wing ark carrying 40,000 cryo-sleeping colonists. Defend the vaulted Grand Aegis Atrium with
          persistent traps, interactive room devices, and six escalating weapons.
        </p>
        <div class="title-actions">
          <button class="btn btn-primary" data-act="start-play">Enter Combat</button>
          <button class="btn" data-act="open-tree">Upgrade Tree (${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks})</button>
          <button class="btn" data-act="open-lab">Specimen Lab (6 Aliens)</button>
        </div>
        <div class="title-badges">
          <span class="pill-tag">3-WING EXPANDING SHIP</span>
          <span class="pill-tag">M-08 &ldquo;PATCH&rdquo; &amp; SOLARIS</span>
          <span class="pill-tag">INTERACTIVE PROPS [F]</span>
          <span class="pill-tag">6 WEAPONS • 1–6</span>
          <span class="pill-tag">6 ALIEN SPECIES</span>
          <span class="pill-tag">18-NODE UPGRADE TREE</span>
        </div>
      </div>
    `;
    this.bindActions();
  }

  private renderPlayHud(snap: HudSnapshot): void {
    const corePct = Math.max(0, Math.min(100, (snap.coreHp / snap.coreMaxHp) * 100));
    const shieldPct = snap.coreMaxShield > 0 ? Math.max(0, Math.min(100, (snap.coreShield / snap.coreMaxShield) * 100)) : 0;

    const weaponSlots = WEAPONS.map((w) => {
      const active = snap.activeWeapon === w.id ? 'active' : '';
      return `
        <button class="slot-btn ${active}" style="--slot-color:${w.color}" data-weapon="${w.id}">
          <div class="slot-stripe"></div>
          <div class="slot-top"><span>[${w.index}]</span><span>T${w.tier}</span></div>
          <div class="slot-name">${w.shortName}</div>
          <div class="slot-meta">${w.role.split(' ')[0]}</div>
        </button>
      `;
    }).join('');

    const buildSlots = TOWERS.map((t) => {
      const cost = Math.round(t.cost * (1 - this.engine.mods.buildDiscount));
      const active = snap.selectedBuild === t.type ? 'active' : '';
      const tag = t.mount === 'wall' ? 'WALL' : t.mount === 'ceiling' ? 'CEIL' : t.isFloorTrap ? 'Trap' : t.type === 'barricade' ? 'Reroute' : 'Tower';
      return `
        <button class="slot-btn ${active}" style="--slot-color:${t.accentColor}" data-build="${t.type}">
          <div class="slot-stripe"></div>
          <div class="slot-top"><span>[${t.slotKey}]</span><span>${cost}◆</span></div>
          <div class="slot-name">${t.shortName}</div>
          <div class="slot-meta">${tag}</div>
        </button>
      `;
    }).join('');

    const ti = snap.selectedTowerInfo;
    const inspectorHtml = ti
      ? `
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
      </div>`
      : '';

    const bossHtml = snap.bossInfo
      ? `
      <div class="boss-bar">
        <div class="boss-bar-head">
          <span>${snap.bossInfo.name}</span>
          <span>${snap.bossInfo.hp} / ${snap.bossInfo.maxHp}</span>
        </div>
        <div class="boss-track">
          <div class="boss-fill" style="width:${(snap.bossInfo.hp / snap.bossInfo.maxHp) * 100}%"></div>
        </div>
      </div>`
      : '';

    const hitMarkerStyle =
      snap.hitMarker > 0.25
        ? `border-color:${snap.hitMarkerCrit ? '#ffd166' : '#ffffff'};opacity:0.95;`
        : `opacity:0;`;

    const endHtml =
      snap.gameOver || snap.victory
        ? `
      <div class="end-modal">
        <div class="end-card">
          <div class="modal-sub" style="color:${snap.victory ? '#ffd166' : '#ff4468'}">
            ${snap.victory ? 'SECTOR SECURED' : 'CONTAINMENT LOST'}
          </div>
          <h2 class="modal-title" style="margin-top:6px">${snap.victory ? 'SHOWCASE COMPLETE' : 'CORE BREACHED'}</h2>
          <p style="margin:12px 0 20px;color:#b8cfe5;font-family:var(--font-mono);font-size:12px">
            KILLS: ${snap.kills} &nbsp;|&nbsp; SCORE: ${snap.score}
          </p>
          <div style="display:flex;gap:10px;justify-content:center">
            <button class="btn btn-primary" data-act="restart">Deploy Again</button>
            <button class="btn" data-act="open-lab">Specimen Lab</button>
          </div>
        </div>
      </div>`
        : '';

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

    const wingPillsHtml = SHIP_WING_ORDER.map((id) => {
      const def = SHIP_WINGS[id];
      const open = unlockedSet.has(id);
      const shortLabel = id === 'airlock' ? 'AIRLOCK' : id === 'atrium' ? 'ATRIUM' : open ? 'CRYO OPEN' : 'CRYO LOCKED';
      return `<span class="wing-pill ${open ? 'open' : 'locked'}" style="--wing-color:${def.accentColor}">
        <span class="wing-dot"></span>${shortLabel}
      </span>`;
    }).join('');

    const radio = snap.activeRadio;
    const radioHtml = radio
      ? (() => {
          const isPatch = radio.speaker === 'patch';
          const mood: PatchMood = radio.mood ?? snap.patchMood ?? 'idle';
          const speakerTag = isPatch ? 'M-08 &ldquo;PATCH&rdquo;' : 'SOLARIS // SHIP AI';
          const speakerClass = isPatch ? 'speaker-patch' : 'speaker-solaris';
          return `
            <button type="button" class="radio-comms-card ${speakerClass} interactive" data-act="dismiss-radio" title="Click to dismiss transmission">
              ${isPatch ? renderPatchPortrait(mood) : renderSolarisPortrait()}
              <div class="radio-body">
                <div class="radio-head">
                  <span class="radio-speaker">${speakerTag}</span>
                  <span class="radio-meta">${isPatch ? mood.toUpperCase() : 'LIVE COMMS'} &nbsp;×</span>
                </div>
                <div class="radio-text">${escapeHtml(radio.text)}</div>
              </div>
              <div class="radio-signal-bar"></div>
            </button>
          `;
        })()
      : '';

    const prop = snap.nearbyProp;
    const propPromptHtml = prop
      ? (() => {
          const wingDef = SHIP_WINGS[prop.wing];
          const cdTotal = Math.max(0.01, prop.cooldownDuration);
          const cdRem = Math.max(0, prop.cooldownRemaining);
          const activeRem = Math.max(0, prop.activeRemaining);
          const cdPct = prop.ready ? 100 : Math.max(0, Math.min(100, ((cdTotal - cdRem) / cdTotal) * 100));
          const statusText = prop.ready
            ? 'READY'
            : activeRem > 0.05
            ? `ACTIVE • ${Math.ceil(activeRem)}s`
            : `COOLING • ${Math.ceil(cdRem)}s`;
          return `
            <div class="prop-prompt-card ${prop.ready ? 'ready' : activeRem > 0.05 ? 'active' : 'cooling'}" style="--prop-accent:${wingDef.accentColor}">
              <div class="prop-keycap">${escapeHtml(prop.key || 'F')}</div>
              <div class="prop-prompt-info">
                <div class="prop-prompt-top">
                  <span class="prop-label">${escapeHtml(prop.label)}</span>
                  <span class="prop-wing-tag">${escapeHtml(wingDef.shortName.toUpperCase())}</span>
                </div>
                <div class="prop-prompt-status">${statusText}</div>
                <div class="prop-cd-track">
                  <div class="prop-cd-fill" style="width:${cdPct}%"></div>
                </div>
              </div>
            </div>
          `;
        })()
      : '';

    this.contentEl.innerHTML = `
      ${snap.damageFlash > 0.12 ? `<div class="damage-flash" style="opacity:${snap.damageFlash}"></div>` : ''}
      ${!snap.tacticalCam ? `<div class="crosshair ${snap.selectedBuild ? 'build-mode' : ''}" style="${snap.selectedBuild ? `--xhair-color:${TOWERS.find((t) => t.type === snap.selectedBuild)?.accentColor ?? '#4effce'}` : ''}"></div><div class="hit-marker" style="${hitMarkerStyle}"></div>` : ''}

      <div class="hud-top">
        <div class="hud-left-stack">
          <div class="hud-cluster interactive">
            <div class="stat-card">
              <div>
                <div class="stat-label">USV AEGIS-IX ZONE</div>
                <div class="stat-val" style="color:var(--accent-cyan);font-size:12px">${snap.playerZone}</div>
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label">WAVE</div>
                <div class="stat-val" style="color:var(--accent-amber)">${snap.wave}/${snap.maxWaves}</div>
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label">AEGIS CORE ${snap.coreHp}/${snap.coreMaxHp}</div>
                <div class="core-bar-wrap"><div class="core-bar-fill" style="width:${corePct}%"></div></div>
                ${
                  snap.coreMaxShield > 0
                    ? `<div class="core-bar-wrap" style="height:4px"><div class="shield-bar-fill" style="width:${shieldPct}%"></div></div>`
                    : ''
                }
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label">SCRAP</div>
                <div class="stat-val" style="color:var(--accent)">${snap.scrap}◆</div>
              </div>
            </div>
            <div class="stat-card">
              <div>
                <div class="stat-label">HOSTILES</div>
                <div class="stat-val">${snap.enemiesAlive + snap.enemiesRemainingToSpawn}</div>
              </div>
            </div>
            ${
              snap.combo > 1
                ? `<div class="stat-card"><div class="stat-val" style="color:#ffd166;font-size:14px">${snap.combo}x COMBO</div></div>`
                : ''
            }
          </div>

          <div class="story-wing-bar">
            <div class="story-act-badge">
              <span class="story-act-kicker">ACT ${toRoman(actNum)}</span>
              <span class="story-act-title">${escapeHtml(actTitle)}</span>
            </div>
            <div class="wing-status-pills">${wingPillsHtml}</div>
            ${
              snap.shutterClosed
                ? `<span class="wing-pill shutter-alert"><span class="wing-dot"></span>SOUTH SHUTTER</span>`
                : ''
            }
          </div>
        </div>

        <div class="hud-cluster interactive">
          ${
            !snap.waveActive && !snap.gameOver
              ? `<button class="btn btn-sm btn-primary" data-act="send-wave">Send Wave [G]</button>`
              : ''
          }
          <button class="btn btn-sm ${cryoOpen ? 'btn-active' : 'btn-amber'}" data-act="toggle-cryo-wing">${
            cryoOpen ? 'Cryo Open' : 'Unlock Cryo Wing'
          }</button>
          <button class="btn btn-sm btn-amber" data-act="spawn-all">All Species</button>
          <button class="btn btn-sm" style="border-color:rgba(208,91,255,0.55);color:#e5abff" data-act="spawn-boss">Boss</button>
          <button class="btn btn-sm" data-act="open-tree">Tree [U]</button>
          <button class="btn btn-sm" data-act="open-lab">Lab</button>
          <button class="btn btn-sm ${snap.tacticalCam ? 'btn-active' : ''}" data-act="toggle-cam">Cam [T]</button>
          <button class="btn btn-sm ${snap.pointerLocked ? 'btn-active' : ''}" data-act="lock-aim">Aim [L]</button>
          <button class="btn btn-sm" data-act="toggle-mute">${snap.muted ? 'Muted' : 'SFX'}</button>
        </div>
      </div>

      ${bossHtml}
      ${snap.bannerText ? `<div class="event-banner" style="color:${snap.bannerColor}">${snap.bannerText}</div>` : ''}
      ${propPromptHtml}
      ${
        snap.selectedBuild && snap.buildWarning
          ? `<div class="build-warning" style="${
              snap.buildValid && snap.buildWarning.includes('BREACH')
                ? 'color:#ffd166;background:rgba(36,24,6,0.9);border-color:rgba(255,184,77,0.75);'
                : snap.buildValid
                ? 'color:#6bffd2;background:rgba(6,28,26,0.9);border-color:rgba(78,255,184,0.72);'
                : snap.buildWarning.startsWith('AIM AT')
                ? 'color:#7ef2ff;background:rgba(8,24,38,0.9);border-color:rgba(78,224,255,0.65);'
                : ''
            }">${snap.buildWarning}</div>`
          : ''
      }
      ${radioHtml}
      ${inspectorHtml}

      <div class="controls-hint">
        Mouse Turn & Aim &nbsp;•&nbsp; WASD Move &nbsp;•&nbsp; Click Fire / Place &nbsp;•&nbsp; F Prop &nbsp;•&nbsp; E Upgrade &nbsp;•&nbsp; R / Wheel Rotate &nbsp;•&nbsp; 1–6 Weapons &nbsp;•&nbsp; T Overview &nbsp;•&nbsp; U Tree
      </div>

      <div class="hud-bottom">
        <div class="dock">${weaponSlots}</div>
        <div class="dock">${buildSlots}</div>
      </div>
      ${endHtml}
    `;
    this.bindActions();
  }

  private renderUpgradeTree(snap: HudSnapshot): void {
    const branches: UpgradeBranch[] = ['arsenal', 'fortress', 'command'];

    const colsHtml = branches
      .map((branch) => {
        const meta = BRANCH_META[branch];
        const nodes = UPGRADE_TREE.filter((n) => n.branch === branch);
        const byId = new Map(nodes.map((n) => [n.id, n]));

        // Draw SVG connector lines between prerequisite nodes
        const linesSvg = nodes
          .flatMap((n) => {
            const p2 = nodePosPercent(n.tier, n.col);
            return n.requires.map((reqId) => {
              const req = byId.get(reqId);
              if (!req) return '';
              const p1 = nodePosPercent(req.tier, req.col);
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
            const canBuy = this.engine.upgrades.canPurchase(n, snap.scrap);
            const p = nodePosPercent(n.tier, n.col);
            const cls = [
              'tree-node',
              n.tier === 4 ? 'capstone' : '',
              maxed ? 'maxed' : canBuy ? 'available' : !unlocked ? 'locked' : '',
            ].join(' ');
            return `
              <button class="${cls}" style="left:${p.x}%;top:${p.y}%;--node-color:${n.accentColor}" data-upgrade="${n.id}">
                <div class="tn-top">
                  <span>${n.tier === 4 ? 'CAPSTONE' : `TIER ${n.tier + 1}`}</span>
                  <span>${rank}/${n.maxRank}</span>
                </div>
                <div class="tn-name">${n.name}</div>
                <div class="tn-stat">${n.statLabel}</div>
                <div class="tn-desc">${n.shortDesc}</div>
                <div class="tn-foot">
                  <span style="color:${maxed ? meta.color : canBuy ? '#ffd166' : '#8094ac'}">
                    ${maxed ? 'MAXED' : `${n.cost}◆`}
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

    const weaponStrip = WEAPONS.map((w) => {
      const dmg = Math.round(w.damage * this.engine.mods.weaponDamageMult);
      return `
        <div class="ws-card" style="border-top:2px solid ${w.color}">
          <div class="tn-top"><span>WEAPON ${w.index} • T${w.tier}</span><span style="color:${w.color}">UNLOCKED</span></div>
          <div class="tn-name">${w.name}</div>
          <div class="tn-stat" style="color:${w.color}">${w.isContinuous ? `${dmg} DPS` : `${dmg}${w.pellets > 1 ? `×${w.pellets}` : ''} DMG`} • ${w.role}</div>
        </div>
      `;
    }).join('');

    this.contentEl.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-header">
          <div>
            <div class="modal-sub">XENOCRYPT // FULL SHOWCASE TECH TREE (${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks} RANKS)</div>
            <div class="modal-title">BASTION UPGRADE MATRIX</div>
          </div>
          <div class="hud-cluster">
            <div class="stat-card">
              <div>
                <div class="stat-label">AVAILABLE SCRAP</div>
                <div class="stat-val" style="color:var(--accent)">${snap.scrap}◆</div>
              </div>
            </div>
            <button class="btn btn-sm btn-amber" data-act="unlock-all">Unlock All Showcase</button>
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

  private bindActions(): void {
    this.contentEl.querySelectorAll<HTMLElement>('[data-act]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        const act = el.dataset.act;
        if (act === 'start-play' || act === 'restart') this.engine.startFreshGame();
        else if (act === 'resume-play') this.engine.setMode('play');
        else if (act === 'open-tree') this.engine.setMode('upgrades');
        else if (act === 'open-lab') this.engine.setMode('lab');
        else if (act === 'send-wave') this.engine.startWave();
        else if (act === 'spawn-all') this.engine.spawnAllSpeciesShowcase();
        else if (act === 'spawn-boss') this.engine.spawnBossNow();
        else if (act === 'toggle-cam') this.engine.toggleTacticalCam();
        else if (act === 'lock-aim') this.engine.requestPointerLock();
        else if (act === 'toggle-mute') this.engine.toggleMute();
        else if (act === 'upgrade-tower') this.engine.upgradeSelectedTower();
        else if (act === 'sell-tower') this.engine.sellSelectedTower();
        else if (act === 'unlock-all') this.engine.unlockAllUpgrades();
        else if (act === 'reset-tree') this.engine.resetUpgrades();
        else if (act === 'toggle-cryo-wing') (this.engine as unknown as OptionalEngineHooks).toggleCryoWing?.();
        else if (act === 'dismiss-radio') (this.engine as unknown as OptionalEngineHooks).dismissRadio?.();
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-weapon]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.selectWeapon(el.dataset.weapon as typeof WEAPONS[number]['id']);
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-build]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.selectBuild(el.dataset.build as typeof TOWERS[number]['type']);
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-upgrade]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.purchaseUpgrade(el.dataset.upgrade!);
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-species]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabSpecies(el.dataset.species as typeof ALIEN_SPECIES_ORDER[number]);
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabAnim(el.dataset.anim as AlienAnimState);
      };
    });

    this.contentEl.querySelectorAll<HTMLElement>('[data-light]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabLighting(el.dataset.light as 'biolab' | 'dungeon' | 'noir');
      };
    });
  }
}
