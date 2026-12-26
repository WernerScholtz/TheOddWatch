/** Skill rewards: mix different defenses on one alien, or chain kills fast */

const WINDOW = 7;

export interface ComboAward {
  title: string;
  detail: string;
  color: string;
  scrap: number;
}

const LABELS: Record<string, string> = {
  grenade: 'Concussion',
  soap: 'Soap',
  forks: 'Forks',
  ram_duchess: 'Duchess',
  rivet: 'Rivets',
  welder: 'Arc welder',
  scrapling: 'Scrapling',
  harpoon: 'Harpoon',
  sentry: 'Sentry',
  arc: 'Arc',
  cryo: 'Cryo',
  rail: 'Rail',
  spikes: 'Spikes',
  barricade: 'Barricade',
  wall_blades: 'Blades',
  wall_flame: 'Incinerator',
  ceil_laser: 'Beam',
  ceil_crusher: 'Crusher',
  mag_plate: 'Launch',
  tar: 'Sealant',
  mine: 'Charge',
  wall_ram: 'Ram',
  slam: 'Wall',
  pit: 'Long drop',
  acid_pod: 'Acid pod',
};

/** Named pairs, most impressive first; `last` must deal the killing blow */
const SYNERGIES: Array<{ needs: string[]; last?: string; title: string; mult: number }> = [
  { needs: ['mag_plate', 'pit'], title: 'Return to sender', mult: 0.6 },
  { needs: ['wall_ram', 'pit'], title: 'Mind the gap', mult: 0.6 },
  { needs: ['grenade', 'pit'], title: 'Man overboard', mult: 0.6 },
  { needs: ['forks', 'pit'], title: 'Gutter ball', mult: 0.6 },
  { needs: ['ram_duchess', 'pit'], title: 'Signed for and shipped', mult: 0.6 },
  { needs: ['harpoon', 'pit'], title: 'Threw it back', mult: 0.6 },
  { needs: ['soap', 'pit'], title: 'Caution, wet floor', mult: 0.6 },
  { needs: ['rivet', 'ceil_crusher'], last: 'ceil_crusher', title: 'Hold still', mult: 0.5 },
  { needs: ['harpoon', 'spikes'], title: 'Special delivery', mult: 0.4 },
  { needs: ['scrapling', 'wall_flame'], title: 'Good dog', mult: 0.4 },
  { needs: ['mine', 'pit'], title: 'Express exit', mult: 0.6 },
  { needs: ['cryo', 'ceil_crusher'], last: 'ceil_crusher', title: 'Crushed ice', mult: 0.5 },
  { needs: ['cryo', 'wall_ram'], last: 'wall_ram', title: 'Shattered', mult: 0.5 },
  { needs: ['cryo', 'slam'], last: 'slam', title: 'Shattered', mult: 0.5 },
  { needs: ['cryo', 'rail'], last: 'rail', title: 'Shattered', mult: 0.5 },
  { needs: ['tar', 'wall_flame'], title: 'Slow roast', mult: 0.45 },
  { needs: ['arc', 'spikes'], title: 'Well grounded', mult: 0.35 },
  { needs: ['mag_plate', 'slam'], last: 'slam', title: 'Wall art', mult: 0.35 },
  { needs: ['wall_blades', 'wall_flame'], title: 'Sliced and seared', mult: 0.35 },
  { needs: ['spikes', 'ceil_crusher'], title: 'Hole punched', mult: 0.35 },
  { needs: ['arc', 'acid_pod'], title: 'Acid bath', mult: 0.4 },
  { needs: ['cryo', 'acid_pod'], title: 'Cold burn', mult: 0.4 },
  { needs: ['mag_plate', 'acid_pod'], title: 'Drop in the bucket', mult: 0.45 },
];

const COUNT_TITLES = ['', '', 'Double trouble', 'Triple duty', 'Quad feed', 'Full housekeeping'];
const STREAKS: Array<[number, string]> = [
  [100, 'The last custodian'],
  [60, 'Deep clean'],
  [35, 'Exterminator'],
  [20, 'Pest control'],
  [10, 'Tidy work'],
];

export function markHit(ledger: Map<string, number>, key: string, now: number): void {
  ledger.set(key, now);
}

/** Everything that has had a go at it in the last few seconds */
export const hitBy = (ledger: Map<string, number>, now: number): string[] => [...ledger].filter(([k, t]) => now - t <= WINDOW && (k === 'gun' || LABELS[k])).map(([k]) => k);

/** Reward for one kill, or null for a plain one */
export function scoreKill(
  ledger: Map<string, number>,
  last: string,
  airborne: boolean,
  bounty: number,
  now: number,
  /** Who holds the gun */
  shooter: string
): ComboAward | null {
  const used: string[] = [];
  const label = (k: string): string | undefined => (k === 'gun' ? shooter : LABELS[k]);
  for (const [k, t] of ledger) if (now - t <= WINDOW && label(k)) used.push(k);
  const n = used.length;
  const syn = SYNERGIES.find((s) => s.needs.every((k) => used.includes(k)) && (!s.last || s.last === last));
  const skeet = airborne && last !== 'pit' && last !== 'slam';
  if (!syn && !skeet && n < 3 && !(n === 2 && last === 'pit')) return null;
  const mult = Math.max(0, n - 1) * 0.06 + (syn?.mult ?? 0) * 0.7 + (skeet ? 0.3 : 0);
  return {
    title: syn?.title ?? (skeet ? 'Skeet shot' : COUNT_TITLES[Math.min(n, COUNT_TITLES.length - 1)]),
    detail: used.map(label).join(' + '),
    color: syn ? '#ffd166' : skeet ? '#8ef2ff' : '#ff9d5c',
    scrap: Math.max(2, Math.round(bounty * mult)),
  };
}

export function streakAt(count: number): ComboAward | null {
  const s = STREAKS.find(([n]) => n === count);
  return s ? { title: s[1], detail: `${count} kill streak`, color: '#ff5c72', scrap: Math.round(count * 1.5) } : null;
}
