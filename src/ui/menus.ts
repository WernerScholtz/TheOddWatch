import type { AlienAnimState, ComputedModifiers, HudSnapshot, UpgradeBranch, UpgradeNodeDef } from '../types';
import { CHARACTER_MAP, heroStats, type PersonalNode } from '../game/characters/roster';
import { ALIEN_SPECIES, ALIEN_SPECIES_ORDER, ROOTED_ORDER, UPGRADE_TREE, loadout } from '../game/data';
import { SECTORS } from '../game/sectors';
import { PATCH_FIELD_NOTES } from '../game/story';
import { STRAINS } from '../game/strains';
import { ALL_UPGRADES, modifiersFor, type UpgradeState } from '../game/upgrades';
import { iconImg } from './playHud';
import { renderPatchPortrait } from './portraits';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/* ---------------- Upgrade tree ---------------- */

const BRANCHES: Array<[UpgradeBranch, string, string, string]> = [
  ['arsenal', 'Arsenal', 'What you carry', '#ff9a5c'],
  ['fortress', 'Fortress', 'What you build', '#ffcf5a'],
  ['command', 'Command', 'What the ship does', '#86ffb2'],
];

/** Stamped pictograms, 24 x 24, drawn as strokes */
const GLYPHS: Record<string, string> = {
  crosshair: 'M12 2v6M12 16v6M2 12h6M16 12h6M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14',
  arrow: 'M3 21 19 5M12 4h8v8M4 13l7 7',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  beam: 'M2 9h6l3-4M2 15h6l3 4M8 9v6M11 12h11M14 8l7-1M14 16l7 1',
  blast: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.5 5.5l3 3M15.5 15.5l3 3M18.5 5.5l-3 3M8.5 15.5l-3 3M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  nova: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M3 12c0-6 5-9 9-9M21 12c0 6-5 9-9 9M7 17c-3-3-3-8 0-11M17 7c3 3 3 8 0 11',
  shield: 'M12 2 4 5v7c0 5 4 8 8 10 4-2 8-5 8-10V5zM8 11h8M12 7v9',
  bolt: 'M13 2 5 13h6l-1 9 9-12h-6z',
  frost: 'M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5',
  spikes: 'M2 21h20M4 21l3-14 3 14M10 21l2-18 2 18M14 21l3-14 3 14',
  radar: 'M12 12 19 5M12 3a9 9 0 1 0 9 9M12 7.5a4.5 4.5 0 1 0 4.5 4.5',
  swivel: 'M20 12a8 8 0 1 1-2.3-5.6M18 2v5h-5M12 12l5 3M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  gatling: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 5.5v3M12 15.5v3M6.5 9l2.5 1.5M15 13.5l2.5 1.5M17.5 9 15 10.5M9 13.5 6.5 15',
  crown: 'M3 19h18M3 16 2 6l6 5 4-8 4 8 6-5-1 10z',
  scrap: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  core: 'M12 8 8 12l4 4 4-4zM12 2 2 12l10 10 10-10z',
  dash: 'M9 5l7 7-7 7M15 5l7 7-7 7M2 9h5M1 12h7M2 15h5',
  wrench: 'M14 7a5 5 0 0 1 7-3l-3.5 3.5 2 2L23 6a5 5 0 0 1-7 6L7 21l-4-4 9-9',
  spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  skull: 'M5 14V10a7 7 0 0 1 14 0v4l-2 2v4H7v-4zM9 10.5v2M15 10.5v2M10 20v-3M14 20v-3',
};

const glyph = (id: string): string => `<svg class="ut-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPHS[id] ?? GLYPHS.core}"/></svg>`;

const COL_X = [22, 50, 78];
const TIER_Y = [7, 29, 51, 70, 90];

type Stat = [label: string, value: (m: ComputedModifiers) => string];

const more = (mult: number): string => `+${Math.round((mult - 1) * 100)}%`;
const less = (mult: number): string => `${mult < 1 ? '−' : ''}${Math.round((1 - mult) * 100)}%`;
const share = (part: number): string => `${Math.round(part * 100)}%`;
const secs = (s: number): string => `+${s.toFixed(1)} s`;

/** What each upgrade changes, read off the modifiers the game itself fights with */
const NODE_STATS: Record<string, Stat[]> = {
  ars_base: [['Weapon damage', (m) => more(m.weaponDamageMult)], ['Fire rate', (m) => more(m.weaponFireRateMult)]],
  ars_pierce: [['Extra aliens pierced', (m) => `+${m.pierceBonus}`]],
  ars_crit: [['Critical chance', (m) => share(m.critChance)], ['Critical damage', (m) => share(m.critMult)]],
  ars_thermal: [['Weapon damage', (m) => more(m.weaponDamageMult)], ['Laser width', (m) => more(m.laserWidthMult)]],
  ars_blast: [['Blast radius', (m) => more(m.aoeMult)], ['Vortex pull', (m) => more(m.singularityPullMult)]],
  ars_apex: [['Weapon damage', (m) => more(m.weaponDamageMult)], ['Fire rate', (m) => more(m.weaponFireRateMult)]],
  fort_base: [
    ['Defense damage', (m) => more(m.towerDamageMult)],
    ['Barricade strength', (m) => more(m.barricadeHpMult)],
    ['Tier 2 defenses', (m) => (m.maxTowerTier >= 2 ? 'Open' : 'Locked')],
  ],
  fort_arc: [['Extra arc targets', (m) => `+${m.arcChainBonus}`], ['Stun time', (m) => secs(m.arcStunBonus)]],
  fort_cryo: [['Slow strength', (m) => `+${share(m.cryoSlowBonus)}`], ['Chill time', (m) => secs(m.cryoDurationBonus)]],
  fort_spikes: [
    ['Spike and crusher wait', (m) => less(m.spikeCooldownMult)],
    ['Barricade thorns', (m) => `${m.barricadeThorns}`],
    ['Barricade strength', (m) => more(m.barricadeHpMult)],
  ],
  fort_range: [['Defense range', (m) => more(m.towerRangeMult)], ['Defense fire rate', (m) => more(m.towerFireRateMult)]],
  fort_servo: [['Sentry turn speed', (m) => more(m.sentryTurnMult)]],
  fort_rotary: [['Sentry barrels', (m) => `${m.sentryBarrelCount}`], ['Sentry fire rate', (m) => more(m.sentryFireRateMult)]],
  fort_apex: [['Defense damage', (m) => more(m.towerDamageMult)], ['Tier 3 defenses', (m) => (m.maxTowerTier >= 3 ? 'Open' : 'Locked')]],
  cmd_base: [['Scrap per kill', (m) => more(m.scrapMult)], ['Scrap a second', (m) => `+${m.passiveScrapPerSec}`]],
  cmd_aegis: [['Core shield', (m) => `${m.coreMaxShield}`], ['Recharge a second', (m) => `${m.coreRegenPerSec}`]],
  cmd_exo: [['Move speed', (m) => more(m.playerMoveSpeedMult)], ['Dash wait', (m) => less(m.playerDashCooldownMult)]],
  cmd_discount: [['Build and upgrade costs', (m) => less(1 - m.buildDiscount)]],
  cmd_combo: [['Your hits on held aliens', (m) => more(m.weakpointStunBonus)], ['Defense hits on held aliens', (m) => more(m.thermalShockMult)]],
  cmd_apex: [
    ['Your hits on held aliens', (m) => more(m.weakpointStunBonus)],
    ['Defense hits on held aliens', (m) => more(m.thermalShockMult)],
    ['Scrap per kill', (m) => more(m.scrapMult)],
  ],
};

/** Running total of one upgrade's ranks, beside what the next rank would make it */
function statTable(node: UpgradeNodeDef, rank: number, upgrades: UpgradeState): string {
  const next = rank < node.maxRank;
  const row = (label: string, now: string, then: string): string => `<tr><th scope="row">${label}</th><td>${now}</td>${next ? `<td>${then}</td>` : ''}</tr>`;
  let rows: string;
  if (node.branch === 'personal') {
    const own = node as PersonalNode;
    const at = (r: number) => heroStats(own.who, (id) => (id === node.id ? r : upgrades.getRank(id)));
    rows = own.stats.map(([label, value]) => row(label, value(at(rank)), value(at(Math.min(node.maxRank, rank + 1))))).join('');
  } else {
    const now = modifiersFor(node.id, rank);
    const then = modifiersFor(node.id, Math.min(node.maxRank, rank + 1));
    rows = (NODE_STATS[node.id] ?? []).map(([label, value]) => row(label, value(now), value(then))).join('');
  }
  return `<table class="ut-stats"><thead><tr><td></td><th scope="col">Now</th>${next ? '<th scope="col">Next rank</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>`;
}

export function nodeDetailMarkup(node: UpgradeNodeDef, upgrades: UpgradeState, scrap: number): string {
  const rank = upgrades.getRank(node.id);
  const cost = upgrades.getNodeCost(node, rank);
  const open = upgrades.isUnlocked(node);
  const missing = node.requires.filter((r) => upgrades.getRank(r) === 0).map((r) => ALL_UPGRADES.find((n) => n.id === r)?.name ?? r);
  const foot =
    rank >= node.maxRank
      ? '<p class="ut-state done">Fully installed</p>'
      : !open
        ? `<p class="ut-state">Needs ${missing.join(' and ')}</p>`
        : scrap >= cost
          ? `<button class="mbtn big" data-upgrade="${node.id}">Install for ${num(cost)} scrap</button>`
          : `<p class="ut-state short">Costs ${num(cost)} scrap. You are ${num(cost - scrap)} short.</p>`;
  return `
    <div class="ut-plate">${glyph(node.icon)}</div>
    <h2>${esc(node.name)}</h2>
    <p class="ut-rank">Rank ${rank} of ${node.maxRank}</p>
    <p class="ut-what">${esc(node.shortDesc)}</p>
    ${statTable(node, rank, upgrades)}
    <p class="ut-why">${esc(node.detail)}</p>
    ${foot}`;
}

export function upgradeTreeMarkup(snap: HudSnapshot, upgrades: UpgradeState, selected: string): string {
  const me = CHARACTER_MAP[snap.character];
  const branches: typeof BRANCHES = [...BRANCHES, ['personal', me.shortName, 'What only they can do', me.color]];
  const cols = branches.map(([branch, title, sub, color]) => {
    const nodes = ALL_UPGRADES.filter((n) => n.branch === branch && (branch !== 'personal' || (n as PersonalNode).who === me.id));
    const lines = nodes
      .flatMap((n) =>
        n.requires.map((id) => {
          const from = nodes.find((x) => x.id === id);
          if (!from) return '';
          const live = upgrades.getRank(id) > 0;
          const lit = live && upgrades.getRank(n.id) > 0;
          return `<line x1="${COL_X[from.col]}" y1="${TIER_Y[from.tier]}" x2="${COL_X[n.col]}" y2="${TIER_Y[n.tier]}" class="${lit ? 'lit' : live ? 'live' : ''}"/>`;
        })
      )
      .join('');
    const plates = nodes
      .map((n) => {
        const rank = upgrades.getRank(n.id);
        const state = rank >= n.maxRank ? 'max' : upgrades.canPurchase(n, snap.scrap) ? 'can' : upgrades.isUnlocked(n) ? 'poor' : 'shut';
        // Rank pips run down the left of the plate, then the right, leaving the wires clear above and below
        const pips = Array.from({ length: n.maxRank }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`);
        const half = Math.ceil(n.maxRank / 2);
        const ranks = n.maxRank > 1 ? `<span class="ut-pips"><span>${pips.slice(0, half).join('')}</span><span>${pips.slice(half).join('')}</span></span>` : '';
        return `<button class="ut-node ${state}${n.tier === 4 ? ' cap' : ''}${n.id === selected ? ' sel' : ''}" style="left:${COL_X[n.col]}%;top:${TIER_Y[n.tier]}%" data-upgrade="${n.id}" data-node="${n.id}" aria-label="${esc(n.name)}, rank ${rank} of ${n.maxRank}">
          <span class="ut-plate">${glyph(n.icon)}</span>${ranks}</button>`;
      })
      .join('');
    const got = nodes.reduce((s, n) => s + upgrades.getRank(n.id), 0);
    const all = nodes.reduce((s, n) => s + n.maxRank, 0);
    return `<section class="ut-branch" style="--c:${color}">
      <header><h2>${title}</h2><p>${sub}</p><span>${got}/${all}</span></header>
      <div class="ut-wires"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${plates}</div>
    </section>`;
  }).join('');

  const have = new Set(snap.unlockedWeapons && snap.unlockedWeapons.length > 0 ? snap.unlockedWeapons : [me.weapon]);
  const [, sec] = snap.preferredLoadout;
  const rack = loadout(me.weapon).map((w) => {
    const got = have.has(w.id);
    const from = SECTORS.find((s) => s.unlocksWeaponsOnEnter.includes(w.id));
    const dmg = Math.round(w.damage * upgrades.computeModifiers().weaponDamageMult);
    const slotTag = w.id === me.weapon ? '<i class="ut-slot p">Primary</i>' : w.id === sec ? '<i class="ut-slot s">Secondary</i>' : '';
    const line = got ? `${dmg}${w.pellets > 1 ? ` × ${w.pellets}` : ''} damage${w.isContinuous ? ' a second' : ''}` : from ? `Found in ${from.shortName}` : 'Not found yet';
    return `<li class="${got ? '' : 'shut'}">${iconImg('w:' + w.id)}<b>${esc(w.name)}${slotTag}</b><small>${esc(line)}</small></li>`;
  }).join('');

  const picked = ALL_UPGRADES.find((n) => n.id === selected);
  // Somebody else's upgrades are not on the board
  const node = picked && (picked.branch !== 'personal' || (picked as PersonalNode).who === me.id) ? picked : UPGRADE_TREE[0];
  return `
    <div class="ut">
      <div class="ut-tree four">${cols}</div>
      <aside class="ut-side">
        <div class="ut-detail" data-ut-detail>${nodeDetailMarkup(node, upgrades, snap.scrap)}</div>
        <div class="ut-tools">
          <button class="mbtn" data-act="unlock-all" title="Every upgrade, weapon and trap, for looking around">Unlock all (showcase)</button>
          <button class="mbtn" data-act="reset-tree">Reset tree</button>
        </div>
      </aside>
      <ul class="ut-rack">${rack}</ul>
    </div>`;
}

/* ---------------- Specimen lab ---------------- */

const ANIMS: Array<[AlienAnimState, string]> = [
  ['idle', 'Idle'],
  ['walk', 'Walk'],
  ['attack', 'Attack'],
  ['hit', 'Hurt'],
  ['stun', 'Stunned'],
  ['die', 'Die'],
];
const LIGHTS: Array<['biolab' | 'dungeon' | 'noir', string]> = [
  ['biolab', 'Lab lamps'],
  ['dungeon', 'Ship lamps'],
  ['noir', 'Backlight'],
];

export function labMarkup(snap: HudSnapshot): string {
  const spec = ALIEN_SPECIES[snap.labSpecies];
  const bar = (label: string, share: number, text: string): string =>
    `<li><span>${label}</span><i style="--v:${Math.max(0.03, Math.min(1, share)).toFixed(3)}"></i><b>${text}</b></li>`;
  const strains = [
    ...(spec.id === 'drone' ? [STRAINS.volatile] : []),
    ...(spec.id === 'stalker' ? [STRAINS.ghost] : []),
    ...(spec.id !== 'matriarch' && !spec.rooted ? [STRAINS.alpha] : []),
  ];
  return `
    <div class="lb">
      <header class="lb-top">
        <h1>Specimen lab</h1>
        <p>${spec.id === 'mother' ? 'This one is a model. Patch made it from memory and soap.' : spec.id === 'auntie' ? 'She is not dead. She let herself in, and she would like a cup of tea.' : 'Everything here is dead. Patch checked twice.'}</p>
        <button class="mbtn" data-act="open-staging">Deck plan</button>
        <button class="mbtn" data-act="${snap.runActive ? 'resume-play' : 'exit-title'}">${snap.runActive ? 'Back to the fight' : 'Main menu'}</button>
      </header>
      <nav class="lb-list${snap.labHasRooted ? ' many' : ''}">${[...ALIEN_SPECIES_ORDER, ...(snap.labHasRooted ? ROOTED_ORDER : [])].map(
        (id) => `<button class="${id === spec.id ? 'on' : ''}" data-species="${id}">${iconImg(id)}<b>${esc(ALIEN_SPECIES[id].name)}</b><small>${esc(ALIEN_SPECIES[id].subtitle)}</small></button>`
      ).join('')}</nav>
      <aside class="lb-card">
        <h2>${esc(spec.name)}</h2>
        <p>${esc(spec.description)}</p>
        <ul class="lb-bars">
          ${bar('Toughness', Math.sqrt(spec.hp / 6000), num(spec.hp))}
          ${bar('Speed', spec.speed / 7, `${spec.speed} m/s`)}
          ${bar('Armor', spec.armor * 1.6, `${Math.round(spec.armor * 100)}%`)}
          ${bar('Bounty', Math.sqrt(spec.bounty / 400), `${spec.bounty} scrap`)}
        </ul>
        <p class="lb-traits">${spec.traits.map(esc).join(', ')}</p>
        ${strains.map((s) => `<div class="lb-strain" style="--c:#${s.tint.toString(16).padStart(6, '0')}"><b>${s.name}</b><p>${esc(s.note)} ${esc(s.weakness)}</p></div>`).join('')}
        <div class="lb-note">${renderPatchPortrait('idle')}<p>${esc(PATCH_FIELD_NOTES[spec.id])}</p></div>
      </aside>
      <footer class="lb-ctl">
        <div class="st-pick">${ANIMS.map(([id, l]) => [id, id === 'walk' && spec.rooted ? 'Awake' : id === 'die' && spec.id === 'mother' ? 'Listen' : id === 'die' && spec.id === 'auntie' ? 'Go home' : l]).map(([id, l]) => `<button class="${snap.labAnim === id ? 'on' : ''}" data-anim="${id}">${l}</button>`).join('')}</div>
        <div class="st-pick">${LIGHTS.map(([id, l]) => `<button class="${snap.labLighting === id ? 'on' : ''}" data-light="${id}">${l}</button>`).join('')}</div>
        <span class="lb-drag">Drag to turn, scroll to zoom</span>
      </footer>
    </div>`;
}

/* ---------------- Pause ---------------- */

export function pauseMarkup(snap: HudSnapshot, confirmingReset = false): string {
  const count = snap.activeTowerCount;
  const refund = snap.activeTowerScrap;
  const startLabel = snap.mission ? 'stage 1' : 'wave 1';
  const resetDetail =
    count > 0
      ? `Clears ${count} ${count === 1 ? 'defense' : 'defenses'}${refund > 0 ? ` (+${num(refund)} scrap)` : ''} and restarts from ${startLabel}.`
      : `Restarts this map from ${startLabel}.`;
  return `
    <div class="tt pm interactive" role="dialog" aria-modal="true" aria-label="Paused">
      <h1>Paused</h1>
      <p class="pm-where">${esc(snap.placeName ?? snap.playerZone)}, ${snap.mission ? 'stage' : 'wave'} ${snap.wave} of ${snap.maxWaves}. ${snap.mission ? 'Crumb' : 'Core'} at ${Math.round((snap.coreHp / Math.max(1, snap.coreMaxHp)) * 100)}%.</p>
      ${
        confirmingReset
          ? `<div class="pm-confirm">
              <p>${resetDetail}</p>
              <nav class="tt-menu">
                <button class="danger" data-act="pause-confirm-reset">Reset map</button>
                <button data-act="pause-cancel-reset">Cancel</button>
              </nav>
            </div>`
          : `<nav class="tt-menu">
              <button class="lead" data-act="pause-resume">Resume</button>
              <button data-act="pause-arm-reset">Reset map</button>
              <button data-act="pause-photo">Take a photo</button>
              <button data-act="pause-open-settings">Settings</button>
              <button data-act="open-staging">Deck plan</button>
              <button data-act="exit-title">Save and leave</button>
            </nav>`
      }
    </div>`;
}
