import { TOWER_MAP } from './data';
import { actionCap, padCap, padInHand } from './pad/caps';
import { type KeyBindAction, type KeyBindings, formatKeyCode } from './settings';

/**
 * Patch's list for whoever is new on the watch: what to press, on a slip of paper. Lines are ticked off as they are
 * done, in any order. The first page is for before the first wave, the second for after it. Once a line is done it is
 * done for good, on every run; the switch in the settings starts the list over.
 */
export type GuideTask = 'walk' | 'fire' | 'sentry' | 'spikes' | 'start' | 'dash' | 'ability' | 'fill' | 'tree' | 'better';

const PAGES: Array<{ title: string; tasks: GuideTask[]; bye: string }> = [
  { title: 'For whoever is new here', tasks: ['walk', 'fire', 'sentry', 'spikes', 'start'], bye: 'You are hired.' },
  { title: 'And when it gets busy', tasks: ['dash', 'ability', 'fill', 'tree', 'better'], bye: 'That is all I know.' },
];

/** What a line says. Keys go in square brackets */
const say = (task: GuideTask, kb: KeyBindings, ability: string): string => {
  const key = (action: KeyBindAction): string => `[${actionCap(kb, action)}]`;
  const wasd = [kb.moveForward, kb.moveLeft, kb.moveBack, kb.moveRight].map((c) => `[${formatKeyCode(c)}]`).join('');
  const pad = padInHand() !== null;
  const pick = `[${padCap('left')}][${padCap('right')}]`;
  switch (task) {
    case 'walk':
      return pad ? 'Left stick. Walk about a bit' : `${wasd} Walk about a bit`;
    case 'fire':
      return pad ? `[${padCap('rt')}] shoots. Loud` : 'Left mouse button shoots. Loud';
    case 'sentry':
      return pad ? `${pick} Find the sentry, [${padCap('rt')}] sets it down` : `[${TOWER_MAP.sentry.slotKey}] and click on the floor: a sentry`;
    case 'spikes':
      return `${pad ? pick : `[${TOWER_MAP.spikes.slotKey}]`} Spikes, where they have to walk`;
    case 'start':
      return `${key('sendWave')} lets them in. Not before you are ready`;
    case 'dash':
      return `${key('dash')} gets you out of the way`;
    case 'ability':
      return `${key('grenade')} ${ability}, when there are many`;
    case 'fill':
      return `Stand at a sentry, ${key('interact')} fills it up`;
    case 'tree':
      return `${key('upgradeTree')} Buy an upgrade, any upgrade`;
    case 'better':
      return `Aim at a sentry, ${key('upgrade')} makes it better`;
  }
};

export interface GuideView {
  title: string;
  lines: Array<{ text: string; done: boolean }>;
  /** Signed, once everything is ticked off */
  bye: string | null;
}

const STORE = 'odd-watch-list';
/** Seconds a finished page stays up */
const LINGER = 5;

export class Guide {
  private readonly done: Set<GuideTask>;
  private page = 0;
  private leaving = 0;
  private walked = 0;
  private fired = 0;
  private last: [number, number] | null = null;

  constructor() {
    let kept: unknown = [];
    try {
      kept = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    } catch {
      // Nobody has written on it yet
    }
    this.done = new Set(Array.isArray(kept) ? (kept as GuideTask[]) : []);
    this.page = PAGES.findIndex((p) => !this.over(p.tasks));
  }

  private over(tasks: GuideTask[]): boolean {
    return tasks.every((t) => this.done.has(t));
  }

  /** There is something left on the list */
  get on(): boolean {
    return this.page >= 0;
  }

  did(task: GuideTask): void {
    if (this.done.has(task)) return;
    this.done.add(task);
    this.keep();
    if (this.on && this.over(PAGES[this.page].tasks)) this.leaving = LINGER;
  }

  /** On: from the first line. Off: everybody knows everything */
  set(on: boolean): void {
    this.done.clear();
    if (!on) for (const p of PAGES) for (const t of p.tasks) this.done.add(t);
    this.page = on ? 0 : -1;
    this.leaving = 0;
    this.walked = 0;
    this.fired = 0;
    this.keep();
  }

  private keep(): void {
    try {
      localStorage.setItem(STORE, JSON.stringify([...this.done]));
    } catch {
      // Private window: it is forgotten with the tab
    }
  }

  update(dt: number, x: number, z: number, firing: boolean): void {
    if (!this.on) return;
    if (this.last) {
      const d = Math.hypot(x - this.last[0], z - this.last[1]);
      // Further than that in a frame is not walking
      if (d < 1) this.walked += d;
    }
    this.last = [x, z];
    if (firing) this.fired += dt;
    if (this.walked > 7) this.did('walk');
    if (this.fired > 0.3) this.did('fire');
    if (this.leaving > 0 && (this.leaving -= dt) <= 0) this.page = PAGES.findIndex((p) => !this.over(p.tasks));
  }

  /** The second page waits for the first wave to be over */
  view(kb: KeyBindings, ability: string, wave: number): GuideView | null {
    if (!this.on || (this.page > 0 && wave < 2)) return null;
    const p = PAGES[this.page];
    return { title: p.title, lines: p.tasks.map((t) => ({ text: say(t, kb, ability), done: this.done.has(t) })), bye: this.over(p.tasks) ? p.bye : null };
  }
}
