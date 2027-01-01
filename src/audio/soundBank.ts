import { SOUND_NAMES, renderSound, type SoundName } from './gunfire';

/** Takes kept of each sound, so a gun firing fast never repeats itself. One is enough where not listed */
const TAKES: Partial<Record<SoundName, number>> = {
  pistol: 4,
  rifle: 5,
  shotgun: 3,
  frost_gun: 3,
  howitzer: 2,
  singularity: 3,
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
  crumb_sneeze: 2,
  crumb_hum: 2,
  auntie_hum: 4,
  life_wings: 4,
  life_coo: 4,
  life_chirp: 5,
  life_squeak: 4,
  life_click: 4,
  shutter: 2,
  boost: 4,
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
  hit_water: 5,
  hit_steam: 3,
  hit_lava: 3,
  bell_great: 2,
  bell_ship: 2,
  bell_small: 2,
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

/** What almost every sound card runs at. Another rate starts the work over as soon as it is known. */
const USUAL_RATE = 48000;

/** One take, finished: samples per channel */
export interface CookedTake {
  key: string;
  channels: Float32Array<ArrayBuffer>[];
}
export interface TakeOrder {
  rate: number;
  jobs: Array<[SoundName, number]>;
}

const keyOf = (name: SoundName, take: number): string => `${name}:${take}`;

/**
 * Renders every take in a worker, beginning when the page loads. One take is 5 to 100 ms of work: on the page itself
 * that was a stutter every few frames for the first quarter of a minute of play.
 */
class SoundKitchen {
  private readonly ready = new Map<string, CookedTake['channels']>();
  private worker: Worker | null = null;
  private rate = 0;

  public start(rate: number): void {
    if (this.rate === rate) return;
    this.stop();
    this.ready.clear();
    this.rate = rate;
    // First takes of everything before second takes of anything
    const jobs: Array<[SoundName, number]> = [];
    for (let take = 0; take < 5; take++) {
      for (const name of SOUND_NAMES) if (take < (TAKES[name] ?? 1)) jobs.push([name, take]);
    }
    try {
      this.worker = new Worker(new URL('./soundBank.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      // Then every sound is rendered when it is first asked for
      return;
    }
    let left = jobs.length;
    this.worker.onmessage = (e: MessageEvent<CookedTake>) => {
      this.ready.set(e.data.key, e.data.channels);
      if (--left === 0) this.stop();
    };
    this.worker.onerror = () => this.stop();
    this.worker.postMessage({ rate, jobs } satisfies TakeOrder);
  }

  /** Hands a finished take over, once */
  public serve(key: string): CookedTake['channels'] | undefined {
    const channels = this.ready.get(key);
    this.ready.delete(key);
    return channels;
  }

  private stop(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}

const kitchen = new SoundKitchen();

/** Call as early as possible: the sounds should be done before anybody clicks */
export function cookSounds(): void {
  kitchen.start(USUAL_RATE);
}

/** Hands out a different take of a sound each time */
export class SoundBank {
  private readonly takes = new Map<string, AudioBuffer>();
  private readonly last = new Map<SoundName, number>();

  constructor(private readonly ctx: BaseAudioContext) {
    kitchen.start(ctx.sampleRate);
  }

  public dispose(): void {
    this.takes.clear();
  }

  public get(name: SoundName): AudioBuffer {
    const count = TAKES[name] ?? 1;
    if (count === 1) return this.finished(name, 0) ?? this.render(name, 0);
    const prev = this.last.get(name) ?? 0;
    const step = 1 + Math.floor(Math.random() * (count - 1));
    // Any other take will do while the one whose turn it is has not come out of the worker yet
    for (let i = 0; i < count; i++) {
      const take = (prev + step + i) % count;
      const buf = this.finished(name, take);
      if (!buf) continue;
      this.last.set(name, take);
      return buf;
    }
    this.last.set(name, 0);
    return this.render(name, 0);
  }

  private finished(name: SoundName, take: number): AudioBuffer | null {
    const key = keyOf(name, take);
    const buf = this.takes.get(key);
    if (buf) return buf;
    const channels = kitchen.serve(key);
    return channels ? this.keep(key, channels) : null;
  }

  /** A sound asked for before its turn is rendered on the spot */
  private render(name: SoundName, take: number): AudioBuffer {
    return this.keep(keyOf(name, take), renderSound(name, take, this.ctx.sampleRate).channels as CookedTake['channels']);
  }

  private keep(key: string, channels: CookedTake['channels']): AudioBuffer {
    const buf = this.ctx.createBuffer(channels.length, channels[0].length, this.ctx.sampleRate);
    channels.forEach((d, i) => buf.copyToChannel(d, i));
    this.takes.set(key, buf);
    return buf;
  }
}
