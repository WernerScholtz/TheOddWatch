import { voiceKey } from '../game/voiceKey';
import INDEX from './voiceIndex.json';

/**
 * The voices of the watch. Every line is a small file of its own in `public/voices`, recorded beforehand by
 * `tools/voices` (see `planning/voices.md`); `voiceIndex.json` says which there are and how many seconds each lasts.
 * A line without a recording is only read, so a changed text never breaks anything.
 */
const SECONDS: Record<string, number> = INDEX;

export interface Spoken {
  /** One of the radio, or anybody in the old camera recordings */
  speaker: string;
  text: string;
  /** Said in front of one of the old cameras: the same people, in another room */
  where?: 'reel';
}

const keyOf = (line: Spoken): string => voiceKey(line.speaker, line.text, line.where);

/** 0: there is no recording of it */
export const voiceSeconds = (line: Spoken): number => SECONDS[keyOf(line)] ?? 0;

/** A voice that is not at hand after this long comes too late */
const TOO_LATE = 1500;
/** So many clips are kept unpacked: an exchange or two */
const AT_HAND = 14;

interface Talk {
  key: string;
  asked: number;
  delay: number;
  src: AudioBufferSourceNode | null;
  gain: GainNode | null;
  /** Clock of the sound when it began, less what had been said before a pause */
  since: number;
}

export class Voice {
  private ctx: AudioContext | null = null;
  private out: AudioNode | null = null;
  private readonly files = new Map<string, Promise<ArrayBuffer | null>>();
  private readonly clips = new Map<string, AudioBuffer | null>();
  private readonly opening = new Set<string>();
  private now: Talk | null = null;
  private held = false;

  /** `onTalk`: somebody begins or stops talking, so that the rest can make room */
  constructor(private readonly onTalk: (on: boolean) => void) {}

  attach(ctx: AudioContext, out: AudioNode): void {
    this.ctx = ctx;
    this.out = out;
  }

  detach(): void {
    this.stop();
    this.ctx = this.out = null;
    this.clips.clear();
  }

  get talking(): boolean {
    return this.now !== null;
  }

  /** Fetches them, so that they are there when their time comes */
  fetch(lines: Spoken[]): void {
    for (const line of lines) if (voiceSeconds(line) > 0) void this.file(keyOf(line));
  }

  /** Unpacks them as well */
  prepare(lines: Spoken[]): void {
    for (const line of lines) if (voiceSeconds(line) > 0) void this.open(keyOf(line));
  }

  /** True as well when there is nothing to wait for */
  ready(line: Spoken): boolean {
    const key = keyOf(line);
    if (!this.ctx || voiceSeconds(line) === 0 || this.clips.has(key)) return true;
    void this.open(key);
    return false;
  }

  /** Whoever was talking stops. `delay` in seconds */
  say(line: Spoken, delay = 0): boolean {
    this.stop();
    if (!this.ctx || voiceSeconds(line) === 0) return false;
    const key = keyOf(line);
    const talk: Talk = { key, asked: performance.now(), delay, src: null, gain: null, since: 0 };
    this.now = talk;
    this.onTalk(true);
    if (this.clips.has(key)) this.begin(talk, 0);
    else {
      void this.open(key).then(() => {
        if (this.now !== talk) return;
        if (performance.now() - talk.asked > TOO_LATE) this.stop();
        else this.begin(talk, 0);
      });
    }
    return true;
  }

  stop(): void {
    const { now } = this;
    if (!now) return;
    this.now = null;
    this.cut(now);
    this.onTalk(false);
  }

  /** The game stands still, and so does whoever is talking */
  hold(on: boolean): void {
    if (this.held === on) return;
    this.held = on;
    const { now, ctx } = this;
    if (!now || !ctx) return;
    if (on) {
      if (!now.src) return;
      now.since = ctx.currentTime - now.since;
      this.cut(now);
    } else this.begin(now, Math.max(0, now.since - 0.06));
  }

  private begin(talk: Talk, from: number): void {
    const { ctx, out } = this;
    const clip = this.clips.get(talk.key);
    if (!ctx || !out || !clip) return this.stop();
    if (this.held) {
      talk.since = from;
      return;
    }
    const at = ctx.currentTime + (from > 0 ? 0 : talk.delay);
    const src = ctx.createBufferSource();
    src.buffer = clip;
    const gain = ctx.createGain();
    src.connect(gain);
    gain.connect(out);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      if (this.now === talk && talk.src === src) {
        this.now = null;
        this.onTalk(false);
      }
    };
    src.start(at, from);
    talk.src = src;
    talk.gain = gain;
    talk.since = at - from;
  }

  /** Without a click */
  private cut(talk: Talk): void {
    const { src, gain } = talk;
    talk.src = talk.gain = null;
    if (!src || !gain || !this.ctx) return;
    const t = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0, t, 0.012);
    try {
      src.stop(t + 0.06);
    } catch {
      // It was over already
    }
  }

  private file(key: string): Promise<ArrayBuffer | null> {
    let f = this.files.get(key);
    if (!f) {
      f = fetch(`${import.meta.env.BASE_URL}voices/${key}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null);
      this.files.set(key, f);
    }
    return f;
  }

  private async open(key: string): Promise<void> {
    if (!this.ctx || this.clips.has(key) || this.opening.has(key)) return this.opened(key);
    this.opening.add(key);
    const bytes = await this.file(key);
    // Unpacking takes the bytes away, and they may be wanted again
    const clip = bytes && this.ctx ? await this.ctx.decodeAudioData(bytes.slice(0)).catch(() => null) : null;
    this.opening.delete(key);
    this.clips.set(key, clip);
    if (this.clips.size > AT_HAND) for (const k of [...this.clips.keys()].slice(0, this.clips.size - AT_HAND)) if (k !== this.now?.key) this.clips.delete(k);
  }

  /** Somebody else is opening it already */
  private async opened(key: string): Promise<void> {
    while (this.opening.has(key)) await new Promise((r) => setTimeout(r, 15));
  }
}
