import { SOUND_NAMES, renderSound, type SoundName } from './gunfire';

/** Takes kept of each sound, so a gun firing fast never repeats itself. One is enough where not listed */
const TAKES: Partial<Record<SoundName, number>> = {
  pistol: 4,
  rifle: 5,
  shotgun: 3,
  frost_gun: 3,
  howitzer: 2,
  sentry_1: 5,
  sentry_3: 5,
  sentry_6: 5,
  sentry_tail: 2,
  casing: 4,
  explosion: 3,
  railgun: 2,
  tesla: 4,
  zap: 3,
  frost_burst: 2,
  frost_vent: 2,
  spikes: 3,
  saw_launch: 2,
  saw_bite: 3,
  flame: 3,
  cutter: 3,
  mag_launch: 2,
  hit: 5,
  hit_crit: 3,
  paper: 3,
  rivet: 4,
  thornbow: 3,
  thorn_draw: 2,
  thorn_hit: 3,
  tin_bite: 4,
  deck_slam: 2,
  nest_open: 3,
  nest_shut: 2,
  birth: 4,
  spit: 3,
  lash_raise: 2,
  lash_slam: 3,
  harp: 2,
  crumb_cry: 4,
  auntie_hum: 4,
  life_wings: 4,
  life_coo: 4,
  life_chirp: 5,
  life_squeak: 4,
  life_click: 4,
  shutter: 2,
  hit_metal: 5,
  hit_wood: 4,
  hit_stone: 4,
  hit_china: 3,
  hit_plastic: 3,
  hit_soft: 3,
  hit_balloon: 3,
  hit_paper: 3,
  hit_leaf: 3,
  hit_flesh: 4,
  hit_glass: 4,
  knock_tin: 4,
  knock_cup: 3,
  knock_glass: 3,
  knock_box: 3,
  knock_plastic: 3,
  knock_ball: 4,
  knock_wood: 5,
  knock_duck: 3,
  knock_soft: 3,
};

/** Renders the weapon sounds in small steps once audio is allowed, and hands out a different take each time */
export class SoundBank {
  private readonly takes = new Map<string, AudioBuffer>();
  private readonly last = new Map<SoundName, number>();
  private timer = 0;

  constructor(private readonly ctx: BaseAudioContext) {
    // First takes of everything before second takes of anything
    const queue: Array<[SoundName, number]> = [];
    for (let take = 0; take < 5; take++) {
      for (const name of SOUND_NAMES) if (take < (TAKES[name] ?? 1)) queue.push([name, take]);
    }
    const next = (): void => {
      const job = queue.shift();
      if (!job) return;
      this.take(...job);
      this.timer = window.setTimeout(next, 24);
    };
    this.timer = window.setTimeout(next, 0);
  }

  public dispose(): void {
    window.clearTimeout(this.timer);
    this.takes.clear();
  }

  public get(name: SoundName): AudioBuffer {
    const count = TAKES[name] ?? 1;
    let take = 0;
    if (count > 1) {
      const prev = this.last.get(name) ?? 0;
      take = (prev + 1 + Math.floor(Math.random() * (count - 1))) % count;
      this.last.set(name, take);
    }
    return this.take(name, take);
  }

  /** Waits for nobody: a sound asked for before its turn is rendered on the spot, in a few milliseconds */
  private take(name: SoundName, take: number): AudioBuffer {
    const key = `${name}:${take}`;
    let buf = this.takes.get(key);
    if (!buf) {
      const { channels } = renderSound(name, take, this.ctx.sampleRate);
      buf = this.ctx.createBuffer(channels.length, channels[0].length, this.ctx.sampleRate);
      channels.forEach((d, i) => buf!.copyToChannel(d, i));
      this.takes.set(key, buf);
    }
    return buf;
  }
}
