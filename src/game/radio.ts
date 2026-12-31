import type { RadioMessage } from '../types';
import { STORY_BEATS } from './story';

/**
 * Who may talk when.
 * - `story`: the plot. Waits its turn, is never cut off, and comes back if a film got in the way.
 * - `urgent`: about what is happening right now. Comes next, and cuts small talk short, but never the story.
 * - `talk`: hints and company. Waits its turn.
 * - `aside`: a remark in passing. Only when nobody else is talking, otherwise it is not made.
 */
export type Weight = 'story' | 'urgent' | 'talk' | 'aside';

/** What the radio has to know about voices */
export interface Voices {
  /** How long a line stays on the air */
  seconds(line: RadioMessage): number;
  /** These come next: have them at hand */
  prepare(lines: RadioMessage[]): void;
  ready(line: RadioMessage): boolean;
}

interface Exchange {
  beat: string;
  weight: Weight;
  lines: RadioMessage[];
  /** Broken off by something urgent: it does not count as heard */
  cut?: boolean;
}

/** About the fight and not about the story: may be said again whenever a map is started afresh */
const PASSING = /^(prop|map|shift)_|^(boss_spawn|sentry_dry|cryo_unlock|unlock_cryo_cannon|defeat|victory)$|_down(_away)?$|^sector_[a-z]+_(intro|w[^3])|_in_[a-z]+$|_siege_|_auntie_|_call$|_s\d$|_won_\d$/;

/** Between two exchanges */
const BREATH = 0.8;
/** Nobody waits longer than this for a voice to be loaded */
const PATIENCE = 1.2;
/** More small talk than this is not waiting for its turn, it is late */
const CROWD = 4;

/** Everything that is said on the radio, one line at a time. A beat counts as heard once its last line is on the air. */
export class Radio {
  private on: Exchange | null = null;
  private index = 0;
  private left = 0;
  private waited = 0;
  private started = false;
  private rest = 0;
  private queue: Exchange[] = [];
  private done = new Set<string>();
  /** Beats in the order in which they were first heard, for reading again */
  private heard: string[] = [];

  constructor(private readonly voices: Voices) {}

  /** The line on the air */
  get current(): RadioMessage | null {
    return this.on && this.started ? this.on.lines[this.index] : null;
  }

  /** The first line of an exchange is on the air */
  get opening(): boolean {
    return this.index === 0;
  }

  get log(): readonly string[] {
    return this.heard;
  }

  /** False: said before, about to be said, or there is no room for it now */
  say(beat: string, weight: Weight = 'talk'): boolean {
    const lines = STORY_BEATS[beat];
    if (!lines?.length || this.done.has(beat) || this.on?.beat === beat || this.queue.some((e) => e.beat === beat)) return false;
    if (weight === 'aside' && (this.on || this.queue.length > 0)) return false;
    const next: Exchange = { beat, weight, lines };
    if (weight === 'urgent') {
      const { on } = this;
      if (on && on.weight !== 'story' && on.weight !== 'urgent' && this.index < on.lines.length - 1) {
        this.on = { ...on, lines: on.lines.slice(0, this.index + 1), cut: true };
      }
      const at = this.queue.findIndex((e) => e.weight !== 'urgent');
      this.queue.splice(at < 0 ? this.queue.length : at, 0, next);
    } else {
      this.queue.push(next);
      const small = this.queue.filter((e) => e.weight === 'talk' || e.weight === 'aside');
      if (small.length > CROWD) this.queue.splice(this.queue.indexOf(small[0]), 1);
    }
    this.voices.prepare(lines);
    return true;
  }

  /** Says it now, whatever else was going on and however often it was heard: for the console */
  force(beat: string): void {
    this.clear();
    this.done.delete(beat);
    this.say(beat, 'story');
  }

  update(dt: number): RadioMessage | null {
    if (!this.on) {
      this.rest = Math.max(0, this.rest - dt);
      if (this.rest > 0 || this.queue.length === 0) return null;
      this.on = this.queue.shift()!;
      this.index = 0;
      this.started = false;
      this.waited = 0;
    }
    const { on } = this;
    const line = on.lines[this.index];
    if (!this.started) {
      this.waited += dt;
      if (!this.voices.ready(line) && this.waited < PATIENCE) return null;
      this.started = true;
      this.left = this.voices.seconds(line);
      if (this.index === on.lines.length - 1 && !on.cut) this.remember(on.beat);
      return line;
    }
    this.left -= Math.max(0, dt);
    if (this.left <= 0) this.skip();
    return this.current;
  }

  /** On to the next line */
  skip(): void {
    if (!this.on) return;
    this.started = false;
    this.waited = 0;
    if (++this.index < this.on.lines.length) return;
    this.on = null;
    this.rest = BREATH;
  }

  /** Something got in the way: the line that was on the air is said again from its beginning */
  rewind(): void {
    this.started = false;
    this.waited = 0;
  }

  /** A film begins that has nothing to do with it. Only the story is worth picking up again afterwards. */
  hush(): void {
    const { on } = this;
    this.queue = this.queue.filter((e) => e.weight === 'story');
    if (on?.weight === 'story' && !this.done.has(on.beat)) this.queue.unshift(on);
    this.on = null;
    this.started = false;
    this.rest = 0;
  }

  clear(): void {
    this.queue = [];
    this.on = null;
    this.started = false;
    this.rest = 0;
  }

  /** Written down, but not said on the radio: what was said in a film */
  remember(beat: string): void {
    this.done.add(beat);
    if (!this.heard.includes(beat)) this.heard.push(beat);
  }

  /** A run begins or goes on, with what was heard in it before */
  restore(heard: readonly string[]): void {
    this.clear();
    this.heard = [...heard];
    this.done = new Set(heard);
  }

  /** A map is started afresh, so its hints are worth something again. The story is not told twice. */
  visit(): void {
    for (const beat of this.done) if (PASSING.test(beat)) this.done.delete(beat);
  }
}
