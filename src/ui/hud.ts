import type { AlienAnimState, HudSnapshot, UpgradeBranch } from '../types';
import {
  ALIEN_SPECIES,
  ALIEN_SPECIES_ORDER,
  TOWERS,
  UPGRADE_TREE,
  WEAPONS,
} from '../game/data';
import type { XenocryptEngine } from '../game/engine';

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

export class HudRenderer {
  private root: HTMLElement;
  private engine: XenocryptEngine;
  private lastKey = '';

  constructor(root: HTMLElement, engine: XenocryptEngine) {
    this.root = root;
    this.engine = engine;
  }

  public render(snap: HudSnapshot): void {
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
      snap.gameOver,
      snap.victory,
    ]);
    if (key === this.lastKey) return;
    this.lastKey = key;

    if (snap.mode === 'title') {
      this.renderTitle(snap);
    } else if (snap.mode === 'upgrades') {
      this.renderUpgradeTree(snap);
    } else if (snap.mode === 'lab') {
      this.renderSpecimenLab(snap);
    } else {
      this.renderPlayHud(snap);
    }
  }

  private renderTitle(snap: HudSnapshot): void {
    this.root.innerHTML = `
      <div class="title-screen">
        <div class="title-kicker">SUBTERRANEAN CONTAINMENT BREACH // SHOWCASE BUILD</div>
        <h1 class="title-logo">XENOCRYPT</h1>
        <p class="title-sub">
          3D third-person dungeon tower defense. Funnel hyper-realistic xenomorph hunters, mind-squids,
          and apex brood bosses through electrified barricades, arc pylons, cryo vents, and spike traps
          while unleashing six escalating weapons.
        </p>
        <div class="title-actions">
          <button class="btn btn-primary" data-act="start-play">Enter Combat</button>
          <button class="btn" data-act="open-tree">Upgrade Tree (${snap.totalUpgradeRanks}/${snap.maxUpgradeRanks})</button>
          <button class="btn" data-act="open-lab">Specimen Lab (6 Aliens)</button>
        </div>
        <div class="title-badges">
          <span class="pill-tag">4 THEMED ROOMS & 6 BRIDGES</span>
          <span class="pill-tag">6 WEAPONS • 1–6</span>
          <span class="pill-tag">FLOOR, WALL & CEILING TRAPS</span>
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

    this.root.innerHTML = `
      ${snap.damageFlash > 0.12 ? `<div class="damage-flash" style="opacity:${snap.damageFlash}"></div>` : ''}
      ${!snap.tacticalCam ? `<div class="crosshair ${snap.selectedBuild ? 'build-mode' : ''}" style="${snap.selectedBuild ? `--xhair-color:${TOWERS.find((t) => t.type === snap.selectedBuild)?.accentColor ?? '#4effce'}` : ''}"></div><div class="hit-marker" style="${hitMarkerStyle}"></div>` : ''}

      <div class="hud-top">
        <div class="hud-cluster interactive">
          <div class="stat-card">
            <div>
              <div class="stat-label">SECTOR 09 ZONE</div>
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

        <div class="hud-cluster interactive">
          ${
            !snap.waveActive && !snap.gameOver
              ? `<button class="btn btn-sm btn-primary" data-act="send-wave">Send Wave [G]</button>`
              : ''
          }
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
      ${inspectorHtml}

      <div class="controls-hint">
        Mouse Turn & Aim &nbsp;•&nbsp; WASD Move &nbsp;•&nbsp; Click Fire / Place &nbsp;•&nbsp; R / Wheel Rotate &nbsp;•&nbsp; Right-Click Select / Cancel &nbsp;•&nbsp; 1–6 Weapons &nbsp;•&nbsp; Z–0 All Defenses Free &nbsp;•&nbsp; T Overview &nbsp;•&nbsp; U Tree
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

    this.root.innerHTML = `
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

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="stat-card interactive">
          <div>
            <div class="stat-label">QUARANTINE TURNTABLE // DRAG TO ORBIT • SCROLL TO ZOOM</div>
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
    this.root.querySelectorAll<HTMLElement>('[data-act]').forEach((el) => {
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
      };
    });

    this.root.querySelectorAll<HTMLElement>('[data-weapon]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.selectWeapon(el.dataset.weapon as typeof WEAPONS[number]['id']);
      };
    });

    this.root.querySelectorAll<HTMLElement>('[data-build]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.selectBuild(el.dataset.build as typeof TOWERS[number]['type']);
      };
    });

    this.root.querySelectorAll<HTMLElement>('[data-upgrade]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.purchaseUpgrade(el.dataset.upgrade!);
      };
    });

    this.root.querySelectorAll<HTMLElement>('[data-species]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabSpecies(el.dataset.species as typeof ALIEN_SPECIES_ORDER[number]);
      };
    });

    this.root.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabAnim(el.dataset.anim as AlienAnimState);
      };
    });

    this.root.querySelectorAll<HTMLElement>('[data-light]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        this.engine.setLabLighting(el.dataset.light as 'biolab' | 'dungeon' | 'noir');
      };
    });
  }
}
