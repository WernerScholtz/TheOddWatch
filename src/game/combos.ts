/** Skill rewards: mix different defenses on one alien, or chain kills fast */

const WINDOW = 7;

export interface ComboAward {
  title: string;
  detail: string;
  color: string;
  scrap: number;
}

const LABELS: Record<string, string> = {
  gun: 'PATCH',
  grenade: 'Concussion',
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
};

/** Named pairs, most impressive first; `last` must deal the killing blow */
const SYNERGIES: Array<{ needs: string[]; last?: string; title: string; mult: number }> = [
  { needs: ['mag_plate', 'pit'], title: 'RETURN TO SENDER', mult: 0.6 },
  { needs: ['wall_ram', 'pit'], title: 'MIND THE GAP', mult: 0.6 },
  { needs: ['grenade', 'pit'], title: 'MAN OVERBOARD', mult: 0.6 },
  { needs: ['mine', 'pit'], title: 'EXPRESS EXIT', mult: 0.6 },
  { needs: ['cryo', 'ceil_crusher'], last: 'ceil_crusher', title: 'CRUSHED ICE', mult: 0.5 },
  { needs: ['cryo', 'wall_ram'], last: 'wall_ram', title: 'SHATTERED', mult: 0.5 },
  { needs: ['cryo', 'slam'], last: 'slam', title: 'SHATTERED', mult: 0.5 },
  { needs: ['cryo', 'rail'], last: 'rail', title: 'SHATTERED', mult: 0.5 },
  { needs: ['tar', 'wall_flame'], title: 'SLOW ROAST', mult: 0.45 },
  { needs: ['arc', 'spikes'], title: 'WELL GROUNDED', mult: 0.35 },
  { needs: ['mag_plate', 'slam'], last: 'slam', title: 'WALL ART', mult: 0.35 },
  { needs: ['wall_blades', 'wall_flame'], title: 'SLICED AND SEARED', mult: 0.35 },
  { needs: ['spikes', 'ceil_crusher'], title: 'HOLE PUNCHED', mult: 0.35 },
];

const COUNT_TITLES = ['', '', 'DOUBLE TROUBLE', 'TRIPLE DUTY', 'QUAD FEED', 'FULL HOUSEKEEPING'];
const STREAKS: Array<[number, string]> = [
  [100, 'THE LAST CUSTODIAN'],
  [60, 'DEEP CLEAN'],
  [35, 'EXTERMINATOR'],
  [20, 'PEST CONTROL'],
  [10, 'TIDY WORK'],
];

export function markHit(ledger: Map<string, number>, key: string, now: number): void {
  ledger.set(key, now);
}

/** Reward for one kill, or null for a plain one */
export function scoreKill(
  ledger: Map<string, number>,
  last: string,
  airborne: boolean,
  bounty: number,
  now: number
): ComboAward | null {
  const used: string[] = [];
  for (const [k, t] of ledger) if (now - t <= WINDOW && LABELS[k]) used.push(k);
  const n = used.length;
  const syn = SYNERGIES.find((s) => s.needs.every((k) => used.includes(k)) && (!s.last || s.last === last));
  const skeet = airborne && last !== 'pit' && last !== 'slam';
  if (!syn && !skeet && n < 3 && !(n === 2 && last === 'pit')) return null;
  const mult = Math.max(0, n - 1) * 0.12 + (syn?.mult ?? 0) + (skeet ? 0.4 : 0);
  return {
    title: syn?.title ?? (skeet ? 'SKEET SHOT' : COUNT_TITLES[Math.min(n, COUNT_TITLES.length - 1)]),
    detail: used.map((k) => LABELS[k]).join(' + '),
    color: syn ? '#ffd166' : skeet ? '#8ef2ff' : '#ff9d5c',
    scrap: Math.max(2, Math.round(bounty * mult)),
  };
}

export function streakAt(count: number): ComboAward | null {
  const s = STREAKS.find(([n]) => n === count);
  return s ? { title: s[1], detail: `${count} kill streak`, color: '#ff5c72', scrap: Math.round(count * 1.5) } : null;
}
