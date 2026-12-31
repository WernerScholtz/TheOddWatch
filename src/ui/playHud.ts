import type { GuideView } from '../game/guide';
import type { HudSnapshot, MinimapMovers, PatchMood, TowerType, WeaponId, WeaponSpec } from '../types';
import { ALIEN_SPECIES, TOWERS, TOWER_MAP, WEAPON_MAP } from '../game/data';
import { CHARACTER_MAP } from '../game/characters/roster';
import { SECTORS } from '../game/sectors';
import { hudZoom } from '../game/overview';
import { actionCap, awayCap, mainCap, padCap } from '../game/pad/caps';
import type { XenocryptEngine } from '../game/engine';
import { ICONS } from '../graphics/iconStudio';
import { abilityGlyph } from './abilityGlyphs';
import type { Minimap } from './minimap';
import type { MissionHud } from '../game/missions/types';
import { mapLegendMarkup } from './defenseMarks';
import { findNote } from '../game/notes';
import { ORDER_MAP } from '../game/orders';
import { jobMarkup } from './jobSheet';
import { fitNote, noteMarkup } from './noteSheet';
import { mountPatches, patchImg } from './quiltPage';
import { renderSpeaker, speakerName } from './portraits';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

export const iconImg = (id: string, cls = ''): string => `<img class="${cls}" data-icon="${id}" src="${ICONS.get(id) ?? ''}" alt="" draggable="false">`;

const PLACES: Record<string, string> = { floor: 'Floor', wall: 'Wall', ceiling: 'Ceiling' };
const MAX_GUNS = 6;

/** Everything on screen while a sector is being played. Nodes are created once and patched. */
export class PlayHud {
  private readonly root: HTMLDivElement;
  private readonly cache = new Map<string, string>();
  private readonly els = new Map<string, HTMLElement>();
  private readonly combos = new Map<number, HTMLElement>();
  private readonly guns: HTMLElement[] = [];
  private scrapShown = -1;
  private lastHp = -1;
  private rack: WeaponSpec[] = [];

  constructor(
    host: HTMLElement,
    private readonly engine: XenocryptEngine,
    /** Outlives this HUD: its floor plan takes 40 ms to draw, which would be felt after every pause */
    private readonly minimap: Minimap,
    private readonly bind: (el: HTMLElement) => void
  ) {
    this.root = document.createElement('div');
    this.root.className = 'ph';
    this.root.innerHTML = `
      <div class="ph-tint" data-r="hurt"></div>
      <div class="ph-tint slime" data-r="slime"></div>
      <div class="ph-tint acid" data-r="acid"></div>
      <div class="ph-cross" data-r="cross"><i></i><i></i><i></i><i></i><b data-r="hit"></b></div>

      <section class="ph-core" aria-label="Core">
        <div class="ph-core-head"><span data-r="sector"></span><b data-r="order"></b></div>
        <div class="ph-core-row"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 20 12l-8 10.5L4 12z"/></svg><span class="ph-core-num" data-r="coreNum"></span></div>
        <div class="ph-bar core"><i data-r="coreFill"></i><u data-r="shieldFill"></u></div>
        <div class="ph-tools interactive" data-r="tools">
          <button data-act="open-tree">Upgrades</button>
          <button data-act="open-staging">Deck plan</button>
          <button data-act="toggle-cam" data-r="mapBtn">Map</button>
          <button data-act="open-lab">Specimens</button>
          <button data-act="spawn-all" data-r="allBtn">All species</button>
          <button data-act="spawn-boss" data-r="bossBtn">Boss</button>
          <button data-act="toggle-mute" data-r="muteBtn"></button>
        </div>
      </section>

      <section class="ph-wave" aria-label="Wave">
        <div class="ph-pips" data-r="pips"></div>
        <div class="ph-wave-line" data-r="waveLine"></div>
        <div class="ph-next" data-r="next"></div>
        <div class="ph-from" data-r="from"></div>
        <button class="ph-go interactive" data-act="send-wave" data-r="go"></button>
        <div class="ph-bar horde" data-r="hordeBar"><i data-r="hordeFill"></i></div>
        <div class="ph-boss" data-r="boss"><span data-r="bossName"></span><div class="ph-bar"><i data-r="bossFill"></i></div></div>
      </section>

      <section class="ph-right">
        <div data-r="map"></div>
        <div class="ph-guns" data-r="guns"><div class="ph-guns-head"><span>Sentry link</span><span data-r="gunsNote"></span></div></div>
      </section>

      <div class="ph-list" data-r="list"></div>
      <div class="ph-legend" data-r="legend" aria-label="Map key"></div>
      <div class="ph-banner" data-r="banner"></div>
      <div class="ph-feed" data-r="feed"></div>
      <div class="ph-streak" data-r="streak"><span data-r="streakNum"></span><div class="ph-bar"><i data-r="streakFill"></i></div></div>

      <div class="ph-note" data-r="note"></div>
      <div class="ph-prompt" data-r="prompt"></div>
      <div class="ph-warn" data-r="warn"></div>
      <div class="ph-radio" data-r="radio"></div>
      <div class="ph-tower" data-r="tower"></div>

      <section class="ph-patch" aria-label="You">
        <div class="ph-vitals">
          <div class="ph-face" data-r="face"></div>
          <div class="ph-hp"><div class="ph-bar hp"><i data-r="hpFill"></i></div><span data-r="hpNum"></span></div>
          <div class="ph-skills">
            <div class="ph-skill" data-r="skAbility"><span data-r="picAbility"></span><b data-r="numAbility"></b><kbd data-r="kAbility"></kbd></div>
            <div class="ph-skill" data-r="skDash"><span data-r="picDash"></span><b data-r="numDash"></b><kbd data-r="kDash"></kbd></div>
            <div class="ph-skill" data-r="skJump" title="Double jump">${abilityGlyph('jump')}<kbd data-r="kJump"></kbd></div>
            <span class="ph-status" data-r="status"></span>
          </div>
        </div>
      </section>

      <section class="ph-build">
        <div class="ph-build-head"><div class="ph-scrap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10l5 6-3 12-9 2-7-6L2 8z"/></svg><span data-r="scrap"></span><em data-r="scrapGain"></em></div><div class="ph-pick" data-r="pick"></div></div>
        <div class="ph-slots interactive" data-r="slots"></div>
      </section>

      <section class="ph-weapon interactive">
        <div class="ph-gun-name" data-r="gunName"></div>
        <div class="ph-gun-pic" data-r="gunPic"></div>
        <div class="ph-gun-list" data-r="gunList"></div>
      </section>

      <div class="ph-down" data-r="down"><strong data-r="downTitle"></strong><div class="ph-bar"><i data-r="downFill"></i></div><span data-r="downText"></span></div>
      <div data-r="end"></div>`;
    host.replaceChildren(this.root);
    this.root.querySelectorAll<HTMLElement>('[data-r]').forEach((el) => this.els.set(el.dataset.r as string, el));
    this.el('map').replaceWith(this.minimap.el);
    this.el('slots').innerHTML =
      TOWERS.map(
        (t) => `<button class="ph-slot" data-build="${t.type}"><kbd>${t.slotKey}</kbd>${iconImg(t.type)}<span class="ph-cost"></span></button>`
      ).join('') + `<button class="ph-slot sell" data-act="toggle-remove" title="Sell a defense for 72% of its price"><kbd data-r="kSell"></kbd><svg viewBox="0 0 24 24"><path d="M4 6h16v3H4zM6 10h12l-1 11H7zM9 3h6v2H9z"/></svg><span class="ph-cost">72%</span></button>`;
    this.els.set('kSell', this.root.querySelector('[data-r="kSell"]') as HTMLElement);
    this.bind(this.root);
    this.fit();
    window.addEventListener('resize', this.fit);
  }

  /** The layout is drawn for 1600 x 900 and scaled as one piece */
  private readonly fit = (): void => {
    if (!this.root.isConnected && this.cache.size > 0) {
      window.removeEventListener('resize', this.fit);
      return;
    }
    const z = hudZoom(window.innerWidth, window.innerHeight);
    this.root.style.zoom = String(z);
    this.root.style.width = `${window.innerWidth / z}px`;
    this.root.style.height = `${window.innerHeight / z}px`;
  };

  private el(name: string): HTMLElement {
    return this.els.get(name) as HTMLElement;
  }

  /** Runs `apply` only when the value behind `key` changed */
  private set(key: string, value: string, apply: (v: string) => void): void {
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    apply(value);
  }

  private text(name: string, v: string): void {
    this.set('t:' + name, v, () => (this.el(name).textContent = v));
  }

  private html(name: string, v: string): void {
    this.set('h:' + name, v, () => (this.el(name).innerHTML = v));
  }

  private fill(name: string, k: number): void {
    const v = Math.max(0, Math.min(1, k)).toFixed(3);
    this.set('f:' + name, v, () => (this.el(name).style.transform = `scaleX(${v})`));
  }

  private show(name: string, on: boolean): void {
    this.set('s:' + name, on ? '1' : '', () => this.el(name).classList.toggle('on', on));
  }

  private css(name: string, prop: string, v: string): void {
    this.set(`c:${name}:${prop}`, v, () => this.el(name).style.setProperty(prop, v));
  }

  /** Between two updates only the marks on the minimap move */
  public moveMinimap(movers: MinimapMovers): void {
    this.minimap.move(movers);
  }

  public update(s: HudSnapshot): void {
    const kb = s.settings.keyboard;
    const over = s.gameOver || s.victory;
    this.set('mode', `${over ? 'over ' : ''}${s.mouseAway ? 'hands-on ' : ''}${s.waveActive ? 'fight ' : 'prep '}${s.tacticalCam ? 'tactical ' : ''}${s.selectedBuild ? 'building ' : ''}${s.playerDown > 0 ? 'downed' : ''}`, (v) => (this.root.className = `ph ${v}`));

    this.updateScreen(s);
    this.updateCore(s);
    this.updateWave(s);
    if (s.minimap) this.minimap.update(s.minimap);
    this.updateGuns(s);
    this.updateFeed(s);
    this.updatePatch(s);
    this.updateBuild(s);
    this.updateWeapon(s);
    this.updatePrompts(s);
    this.updateTower(s);
    this.updateList(s.guide);
    this.text('mapBtn', s.pad ? `Map (${actionCap(kb, 'tacticalCam')})` : `Map ${actionCap(kb, 'tacticalCam')}`);
    this.text('muteBtn', s.muted ? 'Sound off' : 'Sound on');
    this.show('down', s.playerDown > 0 && !over);
    if (s.playerDown > 0) {
      this.fill('downFill', 1 - s.playerDown / 4.5);
      const { downText } = CHARACTER_MAP[s.character];
      this.text('downText', s.mission ? downText.replace('the core', 'the bucket') : downText);
    }
    this.updateEnd(s);
  }

  private updateScreen(s: HudSnapshot): void {
    const hp = s.playerMaxHp > 0 ? s.playerHp / s.playerMaxHp : 1;
    const low = hp < 0.35 && s.playerDown <= 0 ? (0.35 - hp) * 1.6 : 0;
    this.css('hurt', 'opacity', Math.min(1, Math.max(s.damageFlash, low)).toFixed(2));
    this.css('slime', 'opacity', Math.min(0.8, s.slowFlash).toFixed(2));
    this.css('slime', '--c', s.playerSlowColor || '#40f6ff');
    this.css('acid', 'opacity', Math.min(0.8, s.corrodeFlash).toFixed(2));
    this.set('hit', s.hitMarker > 0.25 ? (s.hitMarkerCrit ? 'crit' : 'on') : '', (v) => (this.el('hit').className = v));
    this.set('cross', s.removeMode ? 'sell' : s.selectedBuild ? 'build' : s.activeWeapon, (v) => (this.el('cross').dataset.kind = v));
    this.set('line', s.lineWould ?? '', (v) => (this.el('cross').dataset.line = v));
    this.css('cross', '--drawn', s.drawn.toFixed(2));
  }

  private updateCore(s: HudSnapshot): void {
    this.text('order', s.order ? ORDER_MAP[s.order].title : '');
    const place = s.placeName ?? s.playerZone;
    // On a siege the act says more than the sector
    this.text('sector', s.mission ? `Crumb, ${place}` : s.siege ? `${place.split(': ').pop()}. ${s.siege.title}` : place);
    this.text('coreNum', num(s.coreHp));
    const k = s.coreHp / Math.max(1, s.coreMaxHp);
    this.fill('coreFill', k);
    this.fill('shieldFill', s.coreMaxShield > 0 ? s.coreShield / s.coreMaxShield : 0);
    this.set('coreState', k < 0.3 ? 'bad' : (s.coreDamageFlash ?? 0) > 0.05 ? 'hit' : '', (v) => (this.el('coreNum').parentElement as HTMLElement).setAttribute('data-state', v));
  }

  /** Off the ship: the stage, what there is to do in it, and how far that is */
  private updateMission(s: HudSnapshot, m: MissionHud): void {
    const prep = !s.waveActive && !s.gameOver && !s.victory;
    this.set('pips', `m${m.stage}/${m.stages}/${s.waveActive}`, () => {
      this.el('pips').innerHTML = Array.from({ length: m.stages }, (_, i) => `<i class="${i + 1 < m.stage ? 'done' : i + 1 === m.stage ? (s.waveActive ? 'now' : 'next') : ''}"></i>`).join('');
    });
    // The big bar says who it is
    this.html('waveLine', prep ? `Next: ${esc(m.title)}` : s.bossInfo ? '' : esc(m.title));
    this.set('urgent', '', () => this.el('waveLine').classList.remove('urgent'));
    this.set('next', '', () => (this.el('next').innerHTML = ''));
    const steps = m.total > 1 || m.goal === 'nests' ? `${m.step} ${m.done} of ${m.total}` : m.step;
    const aunt = m.auntie ? `<b class="ph-aunt${m.auntie.has ? ' has' : ''}">${m.auntie.has ? `Auntie has the bucket. ${Math.ceil(m.auntie.far)} m to her nest` : 'Auntie is coming for the bucket'}</b>` : '';
    const pack = m.call ? `<b class="ph-aunt">${m.call.open ? 'The hive is calling. Nests are wide open' : `${m.call.left} of the pack left, ${Math.ceil(m.call.far)} m from Crumb`}</b>` : '';
    this.html('from', prep && m.moving ? 'Crumb is on his way to the next camp' : `<span class="ph-task">${esc(m.task)}</span>${s.waveActive && !s.bossInfo ? `<b class="ph-steps">${esc(steps)}</b>` : ''}${pack}${aunt}`);
    this.show('go', prep && !m.moving);
    this.html('go', `<kbd>${actionCap(s.settings.keyboard, 'sendWave')}</kbd> Go in`);
    const bar = s.waveActive && !s.bossInfo && m.goal !== 'nests' && m.progress > 0;
    this.show('hordeBar', bar);
    if (bar) this.fill('hordeFill', m.progress);
    this.updateBoss(s);
  }

  private updateBoss(s: HudSnapshot): void {
    this.show('boss', s.bossInfo !== null);
    if (!s.bossInfo) return;
    this.text('bossName', s.bossInfo.name);
    this.fill('bossFill', s.bossInfo.hp / s.bossInfo.maxHp);
  }

  private updateWave(s: HudSnapshot): void {
    this.set('legendKind', s.mission ? 'mission' : `ship${s.minimap?.job ? ' job' : ''}${s.minimap?.reel ? ' reel' : ''}`, (v) => (this.el('legend').innerHTML = mapLegendMarkup(v === 'mission', v.includes('job'), v.includes('reel'))));
    const leaving = s.siege?.leaving ?? null;
    this.set('horde', s.mission || leaving ? 'task' : '', (v) => this.el('hordeBar').classList.toggle('task', v === 'task'));
    this.set('showcase', s.mission ? '' : 'yes', (v) => ['allBtn', 'bossBtn'].forEach((b) => (this.el(b).hidden = v === '')));
    if (s.mission) return this.updateMission(s, s.mission);
    const prep = !s.waveActive && !s.gameOver && !s.victory;
    this.set('pips', s.endless ? 'endless' : `${s.wave}/${s.maxWaves}/${s.waveActive}`, () => {
      this.el('pips').innerHTML = s.endless
        ? ''
        : Array.from({ length: s.maxWaves }, (_, i) => `<i class="${i + 1 < s.wave ? 'done' : i + 1 === s.wave ? (s.waveActive ? 'now' : 'next') : ''}${i + 1 === s.maxWaves ? ' last' : ''}"></i>`).join('');
    });
    const left = Math.ceil(s.wavePrepRemaining);
    const title = s.nextWave?.title ?? '';
    const best = s.endless && s.endlessBest > 0 ? ` <small>best ${s.endlessBest}</small>` : '';
    this.html(
      'waveLine',
      leaving
        ? esc(leaving.title)
        : prep
        ? s.wavePrepRemaining > 0
          ? `<b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b> until wave ${s.wave}${best}`
          : `Wave ${s.wave} is waiting${best}`
        : `Wave ${s.wave}: ${esc(title)}${best}`
    );
    this.set('urgent', prep && left <= 5 && left > 0 ? '1' : '', (v) => this.el('waveLine').classList.toggle('urgent', v === '1'));
    this.set('next', prep && s.nextWave ? JSON.stringify(s.nextWave) : '', (v) => {
      this.el('next').innerHTML = v ? (s.nextWave?.entries ?? []).map((e) => `<span title="${esc(ALIEN_SPECIES[e.species].name)}">${iconImg(e.species)}<b>${e.count}</b></span>`).join('') : '';
    });
    const from = s.nextWave?.gates ?? [];
    const breaches = prep && from.length > 0 ? `From breach ${from.length > 1 ? `${from.slice(0, -1).join(', ')} and ` : ''}${from[from.length - 1]}` : '';
    this.html('from', leaving ? (leaving.task ? `<span class="ph-task">${esc(leaving.task)}</span><b class="ph-steps">${esc(leaving.step)}</b>` : '') : s.allOut ? `<span class="ph-task">${s.enemiesAlive} left, nobody else is coming</span>` : breaches);
    this.show('go', prep);
    this.html('go', `<kbd>${actionCap(s.settings.keyboard, 'sendWave')}</kbd> Start now`);
    const total = s.enemiesAlive + s.enemiesRemainingToSpawn;
    if (s.waveActive) {
      const peak = Math.max(total, Number(this.cache.get('peak') ?? 0));
      this.cache.set('peak', String(peak));
      this.fill('hordeFill', leaving ? leaving.progress : total / Math.max(1, peak));
    } else this.cache.set('peak', '0');
    this.show('hordeBar', s.waveActive && !s.bossInfo && (!leaving || leaving.progress > 0));
    this.updateBoss(s);
  }

  /** Remote read-out of every sentry's magazine */
  private updateGuns(s: HudSnapshot): void {
    const list = s.sentries;
    this.show('guns', list.length > 0 && !s.tacticalCam);
    // Whoever is about to run dry goes first once there are more guns than rows
    const rows = list.length <= MAX_GUNS ? list : [...list].sort((a, b) => a.ammo / a.max - b.ammo / b.max).slice(0, MAX_GUNS).sort((a, b) => a.id - b.id);
    this.text('gunsNote', list.length > MAX_GUNS ? `${MAX_GUNS} of ${list.length}` : '');
    while (this.guns.length < rows.length) {
      const el = document.createElement('div');
      el.className = 'ph-gunrow';
      el.innerHTML = '<span></span><div class="ph-ammo"><i></i></div><b></b>';
      this.el('guns').appendChild(el);
      this.guns.push(el);
    }
    this.guns.forEach((el, i) => {
      const g = rows[i];
      this.set('gr' + i, g ? '1' : '', (v) => (el.style.display = v ? '' : 'none'));
      if (!g) return;
      const loading = g.reload > 0;
      const k = loading ? 1 - g.reload : g.ammo / g.max;
      this.set(`g${i}n`, String(list.indexOf(g) + 1), (v) => (el.children[0].textContent = `UA ${v.padStart(2, '0')}`));
      this.set(`g${i}k`, k.toFixed(2), (v) => ((el.children[1].firstElementChild as HTMLElement).style.transform = `scaleX(${v})`));
      this.set(`g${i}a`, loading ? 'LOAD' : String(g.ammo).padStart(3, '0'), (v) => (el.children[2].textContent = v));
      this.set(`g${i}c`, loading ? 'load' : k < 0.22 ? 'low' : g.firing ? 'fire' : '', (v) => (el.className = `ph-gunrow ${v}`));
    });
  }

  private updateFeed(s: HudSnapshot): void {
    const banner = s.bannerText ?? '';
    this.set('banner', banner + '|' + s.bannerColor, () => {
      const el = this.el('banner');
      el.classList.remove('on');
      el.textContent = banner;
      el.style.setProperty('--c', s.bannerColor);
      if (banner) {
        void el.offsetWidth;
        el.classList.add('on');
      }
    });
    const live = new Set<number>();
    for (const c of s.comboFeed) {
      live.add(c.id);
      if (this.combos.has(c.id)) continue;
      const el = document.createElement('div');
      el.className = 'ph-combo';
      el.style.setProperty('--c', c.color);
      const says = `<strong>${esc(c.title)}</strong><span>${c.patch ? 'Sewn on the quilt' : esc(c.detail)}${c.scrap > 0 ? ` <b>+${c.scrap}</b>` : ''}</span>`;
      el.innerHTML = c.patch ? `${patchImg(c.patch)}<div>${says}</div>` : says;
      if (c.patch) {
        el.classList.add('patch');
        mountPatches(el);
      }
      this.el('feed').prepend(el);
      this.combos.set(c.id, el);
    }
    for (const [id, el] of this.combos) {
      if (live.has(id)) continue;
      this.combos.delete(id);
      el.classList.add('gone');
      window.setTimeout(() => el.remove(), 350);
    }
    this.show('streak', s.combo > 2 && s.waveActive);
    this.set('streakNum', String(s.combo), (v) => {
      const el = this.el('streakNum');
      el.textContent = `${v} kills`;
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    });
    this.fill('streakFill', s.comboLeft);
  }

  private updatePatch(s: HudSnapshot): void {
    const k = s.playerMaxHp > 0 ? s.playerHp / s.playerMaxHp : 0;
    this.fill('hpFill', k);
    this.text('hpNum', String(s.playerHp));
    const mood: PatchMood = s.playerDown > 0 ? 'hit' : s.patchMood ?? 'idle';
    this.set('who', s.character, () => this.meet(s.character));
    // Only Patch wears his heart on a screen
    this.set('face', s.character === 'patch' ? mood : s.character, () => (this.el('face').innerHTML = renderSpeaker(s.character, mood)));
    this.set('hpState', s.playerCorroding ? 'acid' : k < 0.35 ? 'bad' : '', (v) => (this.el('hpFill').dataset.state = v));
    if (this.lastHp >= 0 && s.playerHp < this.lastHp - 1) {
      const f = this.el('face');
      f.classList.remove('jolt');
      void f.offsetWidth;
      f.classList.add('jolt');
    }
    this.lastHp = s.playerHp;
    const kb = s.settings.keyboard;
    this.text('kAbility', actionCap(kb, 'grenade'));
    this.text('kDash', actionCap(kb, 'dash').replace(/left|right/i, '').trim());
    this.text('kJump', actionCap(kb, 'jump'));
    const skill = (name: string, ready: number): void => {
      this.css(name, '--k', ready.toFixed(2));
      this.set('r:' + name, ready >= 0.999 ? '1' : '', (v) => this.el(name).classList.toggle('ready', v === '1'));
    };
    for (const [name, x] of [['Ability', s.ability], ['Dash', s.dash]] as const) {
      skill(`sk${name}`, x.charges > 0 ? 1 : x.progress);
      this.text(`num${name}`, x.max > 1 ? String(x.charges) : '');
    }
    skill('skJump', s.doubleJumpUnlocked ? (s.doubleJumpReady ? 1 : 0.35) : 0);
    this.set('jumpLock', s.doubleJumpUnlocked ? '1' : '', (v) => (this.el('skJump').style.display = v ? '' : 'none'));
    const st = s.playerCorroding ? 'Corroding' : s.playerSlowRemaining > 0 && s.playerSlowPct > 0 ? `Slowed ${s.playerSlowPct}%` : '';
    this.text('status', st);
  }

  /** Pictures and words of whoever is on shift */
  private meet(who: HudSnapshot['character']): void {
    const c = CHARACTER_MAP[who];
    this.el('picAbility').innerHTML = abilityGlyph(c.ability.id);
    this.el('skAbility').title = `${c.ability.name}. ${c.ability.does}`;
    this.el('picDash').innerHTML = abilityGlyph(c.dash.kind);
    this.el('skDash').title = `${c.dash.name}. ${c.dash.does}`;
    this.text('downTitle', c.downTitle);
  }

  private updateBuild(s: HudSnapshot): void {
    if (s.scrap !== this.scrapShown) {
      const gain = s.scrap - this.scrapShown;
      if (this.scrapShown >= 0 && gain >= 5) {
        const el = this.el('scrapGain');
        el.textContent = `+${num(gain)}`;
        el.classList.remove('on');
        void el.offsetWidth;
        el.classList.add('on');
      }
      this.scrapShown = s.scrap;
      this.text('scrap', num(s.scrap));
    }
    const have = new Set<TowerType>(s.unlockedTowers ?? []);
    const fresh = new Set<TowerType>(s.newlyUnlockedTowers ?? []);
    const slots = this.el('slots');
    TOWERS.forEach((t, i) => {
      const btn = slots.children[i] as HTMLElement;
      const cost = this.engine.buildPrice(t.type);
      this.set('b' + i, `${have.has(t.type) ? 'have' : 'none'} ${s.selectedBuild === t.type ? 'on' : ''} ${fresh.has(t.type) ? 'fresh' : ''} ${s.scrap < cost ? 'poor' : ''}`, (v) => (btn.className = `ph-slot ${v}`));
      this.set('bc' + i, String(cost), (v) => {
        (btn.querySelector('.ph-cost') as HTMLElement).textContent = v;
        btn.title = `${t.name}. ${t.description}`;
      });
    });
    this.set('sell', s.removeMode ? 'on' : '', (v) => (slots.lastElementChild as HTMLElement).className = `ph-slot sell have ${v}`);
    this.text('kSell', actionCap(s.settings.keyboard, 'salvage'));
    const pick = s.selectedBuild ? TOWER_MAP[s.selectedBuild] : null;
    this.html(
      'pick',
      pick
        ? `<strong>${esc(pick.name)}</strong><span>${PLACES[pick.mount]}</span><kbd>${actionCap(s.settings.keyboard, 'rotate')}</kbd> turn <kbd>${mainCap()}</kbd> place <kbd>${awayCap()}</kbd> put away`
        : s.removeMode
          ? `<strong>Sell</strong><span>Aim at a defense</span><kbd>${mainCap()}</kbd> sell <kbd>${actionCap(s.settings.keyboard, 'salvage')}</kbd> done`
          : s.pad
            ? `<kbd>${padCap('left')}</kbd><kbd>${padCap('right')}</kbd> build <kbd>${padCap('down')}</kbd> sell`
            : ''
    );
  }

  private updateWeapon(s: HudSnapshot): void {
    const [prim, sec] = s.lockedLoadout;
    const slotOf = (id: WeaponId): string => (id === prim ? 'Primary' : id === sec ? 'Secondary' : 'Found here');
    this.set('rack', s.carried.join('|'), () => {
      this.rack = s.carried.map((id) => WEAPON_MAP[id]);
      const list = this.el('gunList');
      list.innerHTML = this.rack
        .map(
          (x, i) =>
            `<button class="ph-gun have" data-weapon="${x.id}" title="${esc(x.name)}"><kbd>${i === 0 ? 1 : 2}</kbd>${iconImg('w:' + x.id)}<span class="ph-gun-meta"><em class="${i === 0 ? 'p' : 's'}">${slotOf(x.id)}</em><b>${esc(x.shortName)}</b></span></button>`
        )
        .join('');
      this.rack.forEach((_, i) => this.cache.delete(`w${i}`));
      this.bind(list);
    });

    const w = WEAPON_MAP[s.activeWeapon];
    const slotLabel = s.carried.includes(s.activeWeapon) ? slotOf(s.activeWeapon) : '';
    this.set('gun', s.unarmed ? 'locker' : `${s.activeWeapon}|${slotLabel}`, () => {
      this.el('gunPic').hidden = this.el('gunList').hidden = s.unarmed;
      if (s.unarmed) {
        this.el('gunName').innerHTML = '<strong>In the locker</strong><span>Quiet hours</span>';
        return;
      }
      this.el('gunName').innerHTML = `<strong>${esc(w.name)}</strong><span>${slotLabel ? `<i class="ph-gun-slot ${s.activeWeapon === prim ? 'p' : 's'}">${slotLabel}</i> ` : ''}${esc(w.role)}</span>`;
      this.el('gunPic').innerHTML = iconImg('hero:' + w.id);
    });
    this.rack.forEach((x, i) => {
      const btn = this.el('gunList').children[i] as HTMLElement | undefined;
      if (!btn) return;
      this.set('w' + i, `${x.id === s.activeWeapon ? 'on' : ''} ${x.id === s.newlyUnlockedWeapon ? 'fresh' : ''}`, (v) => (btn.className = `ph-gun have ${v}`));
    });
    this.show('gunList', !s.unarmed);
  }

  private updatePrompts(s: HudSnapshot): void {
    const key = actionCap(s.settings.keyboard, 'interact');
    const to = s.interact;
    const line = (cap: string, label: string): string => `<span class="small"><kbd>${cap}</kbd> ${esc(label)}</span>`;
    const lines: string[] = [];
    if (to?.kind === 'sentry') lines.push(line(key, to.label));
    else if (to) lines.push(to.ready ? `<span><kbd>${key}</kbd> ${esc(to.label)}</span>` : `<span class="wait">${esc(to.label)} ${esc(to.wait ?? '')}</span>`);
    // Show the upgrade prompt under the crosshair for any aimed defense that can be upgraded;
    // when another interactable is also shown, name the defense so both lines stay unambiguous.
    const tower = s.aimedTowerInfo;
    const canUpgrade = tower !== null && tower.upgradeCost !== null && !tower.lockedByTree && s.scrap >= tower.upgradeCost;
    if (canUpgrade && !s.openNote && !s.openJob && !s.removeMode) {
      const sameTower = to?.towerId === tower.id;
      const towerLabel = TOWER_MAP[tower.type].tierNames[tower.tier - 1];
      const label = to && !sameTower ? `Upgrade ${towerLabel}` : 'Upgrade';
      lines.push(line(actionCap(s.settings.keyboard, 'upgrade'), label));
    }
    this.html('prompt', lines.join(''));
    const job = s.openJob;
    this.set('note', s.openNote ? `${s.openNote.map}/${s.openNote.id}/${key}` : job ? `${job.map}|${job.wait}|${Math.floor(s.scrap)}|${key}` : '', () => this.showNote(s, key));

    let warn = '';
    let tone = '';
    if (s.removeMode && s.hoveredRemoveTower) {
      warn = `Sell ${s.hoveredRemoveTower.name} for ${s.hoveredRemoveTower.sellValue}`;
      tone = 'bad';
    } else if (s.selectedBuild && s.buildWarning) {
      warn = s.buildWarning;
      tone = s.buildValid ? 'warn' : warn.startsWith('Aim at') ? 'info' : 'bad';
    }
    this.set('warn', warn + tone, () => {
      this.el('warn').textContent = warn;
      this.el('warn').className = `ph-warn ${tone}`;
    });

    const r = s.activeRadio;
    const mood: PatchMood = r?.mood ?? s.patchMood ?? 'idle';
    this.set('radio', r ? `${r.id}|${r.speaker === 'patch' ? mood : ''}` : '', () => {
      const el = this.el('radio');
      if (!r) {
        el.innerHTML = '';
        return;
      }
      el.innerHTML = `<button class="ph-call ${r.speaker} interactive" data-act="dismiss-radio" title="Dismiss">${renderSpeaker(r.speaker, mood)}<span><strong>${speakerName(r.speaker)}</strong>${esc(r.text)}</span></button>`;
      this.bind(el);
    });
  }

  /** What to press, on paper. A line that has just been done is crossed out in front of whoever did it */
  private updateList(g: GuideView | null): void {
    this.set('list', g ? JSON.stringify(g) : '', () => {
      const el = this.el('list');
      if (!g) {
        el.innerHTML = '';
        return;
      }
      const known = new Set([...el.querySelectorAll<HTMLElement>('li.done')].map((li) => li.dataset.text));
      const lines = g.lines.map(({ text, done }) => {
        const words = esc(text).replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>');
        return `<li class="${done ? (known.has(text) ? 'done' : 'done new') : ''}" data-text="${esc(text)}"><span>${words}</span></li>`;
      });
      const here = el.firstElementChild ? '' : ' in';
      el.innerHTML = `<div class="ph-list-paper${here}"><h3>${esc(g.title)}</h3><ul>${lines.join('')}</ul>${g.bye ? `<footer>${esc(g.bye)} Patch</footer>` : ''}</div>`;
    });
  }

  private showNote(s: HudSnapshot, key: string): void {
    const el = this.el('note');
    const note = s.openNote && findNote(s.openNote.map, s.openNote.id);
    const job = s.openJob;
    this.root.classList.toggle('reading', Boolean(note || job));
    const back = `<span class="ph-note-key"><kbd>${key}</kbd> Put it back</span>`;
    if (job) {
      const does = job.wait ? `<span class="ph-note-key wait">${esc(job.wait)}</span>` : `<span class="ph-note-key"><kbd>${actionCap(s.settings.keyboard, 'upgrade')}</kbd> Have it mended</span>`;
      el.innerHTML = `${jobMarkup(job.map, s.scrap)}<div class="ph-note-keys">${does}${back}</div>`;
    } else el.innerHTML = note ? `${noteMarkup(note)}${back}` : '';
    fitNote(el);
  }

  private updateTower(s: HudSnapshot): void {
    const t = s.aimedTowerInfo;
    this.set('tower', t ? [t.id, t.tier, t.kills, t.damageDealt, t.upgradeCost, t.sellValue, t.lockedByTree, s.scrap >= (t.upgradeCost ?? 0)].join('|') : '', (v) => {
      const el = this.el('tower');
      if (!v || !t) {
        el.innerHTML = '';
        return;
      }
      const up = actionCap(s.settings.keyboard, 'upgrade');
      const canPay = t.upgradeCost !== null && s.scrap >= t.upgradeCost;
      el.innerHTML = `
        ${iconImg(t.type)}
        <div class="ph-tower-body">
          <strong>${esc(t.name)}</strong>
          <span class="ph-tier">${[1, 2, 3].map((i) => `<i class="${i <= t.tier ? 'on' : ''}"></i>`).join('')}</span>
          <p>${num(t.kills)} kills, ${num(t.damageDealt)} damage</p>
          <div>
            ${
              t.upgradeCost === null
                ? '<em>Fully upgraded</em>'
                : t.lockedByTree
                  ? `<span><kbd>${actionCap(s.settings.keyboard, 'upgradeTree')}</kbd> Unlock the next tier</span>`
                  : `<span class="${canPay ? '' : 'poor'}"><kbd>${up}</kbd> Upgrade <b>${num(t.upgradeCost)}</b></span>`
            }
            <span>Sells for <b>${num(t.sellValue)}</b></span>
          </div>
        </div>`;
    });
  }

  private updateEnd(s: HudSnapshot): void {
    this.set('end', s.gameOver || s.victory ? (s.victory ? 'V' : 'D') : '', (v) => {
      const el = this.el('end');
      if (!v) {
        el.innerHTML = '';
        return;
      }
      const won = v === 'V';
      const stats = [
        ['Aliens removed', num(s.kills)],
        ['Score', num(s.score)],
        won ? ['Sectors held', String(s.clearedSectors?.length ?? SECTORS.length)] : [s.mission ? 'Stage reached' : 'Wave reached', s.endless ? String(s.wave) : `${s.wave} of ${s.maxWaves}`],
      ];
      el.innerHTML = `
        <div class="ph-end interactive ${won ? 'won' : 'lost'}">
          <h2>${won ? 'The ark sails on' : s.mission ? 'They took Crumb' : 'Core lost'}</h2>
          <p>${won ? 'Forty thousand people will wake up and never know your name. Patch is fine with that.' : s.mission ? 'They carried him off very carefully. He bit two of them and is already on his way back.' : 'The sleepers have backup power for a few hours. That is enough for another try.'}</p>
          <dl>${stats.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
          <div class="ph-end-acts">
            ${won ? '' : s.retryWave !== null ? `<button class="big" data-act="retry-wave">Try ${s.mission ? 'this stage' : `wave ${s.retryWave}`} again</button>` : ''}
            <button class="${won ? 'big' : ''}" data-act="open-staging">Deck plan</button>
            <button data-act="exit-title">Main menu</button>
          </div>
        </div>`;
      this.bind(el);
    });
  }
}
