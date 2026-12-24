/**
 * Adaptive score, synthesised note by note.
 *
 * One transport walks through sixteenth steps; every scene has its own tempo, chords and
 * parts, and `intensity` opens filters and adds players while a fight heats up. PATCH's own
 * tune is `MOTIF`: a music box plays it between waves, horns play it on a win.
 */

export type MusicScene = 'off' | 'title' | 'calm' | 'combat' | 'boss' | 'menu' | 'exterior';
export type MusicStinger = 'wave' | 'clear' | 'victory' | 'defeat' | 'boss';

type Layer = 'pad' | 'bass' | 'drums' | 'strings' | 'bells' | 'lead';

interface Score {
  bpm: number;
  /** Midi notes per chord; the lowest is the bass root */
  chords: number[][];
  barsPerChord: number;
  levels: Record<Layer, number>;
}

const NOTE = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

const SCORES: Record<Exclude<MusicScene, 'off'>, Score> = {
  // Dm – Bb – F – C – Gm – Dm – A: lonely, but it wants to go home
  title: {
    bpm: 72,
    barsPerChord: 2,
    chords: [
      [38, 50, 57, 62, 65],
      [34, 50, 58, 62, 65],
      [41, 48, 57, 60, 65],
      [36, 48, 55, 60, 64],
      [31, 50, 55, 58, 62],
      [38, 50, 57, 62, 65],
      [33, 49, 52, 57, 64],
      [33, 49, 55, 57, 61],
    ],
    levels: { pad: 0.9, bass: 0, drums: 0.35, strings: 0, bells: 0.7, lead: 0.75 },
  },
  exterior: {
    bpm: 60,
    barsPerChord: 2,
    chords: [
      [26, 38, 45, 50, 53],
      [26, 38, 46, 51, 55],
      [26, 38, 45, 50, 57],
      [25, 37, 44, 49, 56],
    ],
    levels: { pad: 1, bass: 0, drums: 0.3, strings: 0, bells: 0.35, lead: 0 },
  },
  menu: {
    bpm: 80,
    barsPerChord: 2,
    chords: [
      [38, 50, 57, 60, 64],
      [34, 50, 57, 62, 65],
      [31, 50, 55, 58, 62],
      [33, 49, 55, 57, 64],
    ],
    levels: { pad: 0.7, bass: 0.25, drums: 0.25, strings: 0, bells: 0.4, lead: 0 },
  },
  calm: {
    bpm: 84,
    barsPerChord: 2,
    chords: [
      [38, 50, 57, 62, 64],
      [36, 50, 57, 62, 65],
      [34, 50, 57, 62, 65],
      [31, 46, 55, 58, 64],
    ],
    levels: { pad: 0.62, bass: 0.32, drums: 0.3, strings: 0, bells: 0.5, lead: 0 },
  },
  // Pedal D with the flat second leaning on it
  combat: {
    bpm: 126,
    barsPerChord: 2,
    chords: [
      [38, 50, 57, 62],
      [38, 50, 57, 62],
      [39, 51, 58, 63],
      [38, 50, 56, 62],
      [38, 50, 57, 65],
      [34, 50, 58, 62],
      [36, 48, 55, 60],
      [33, 49, 57, 61],
    ],
    levels: { pad: 0.5, bass: 0.8, drums: 0.9, strings: 0.6, bells: 0, lead: 0 },
  },
  boss: {
    bpm: 138,
    barsPerChord: 1,
    chords: [
      [26, 38, 50, 57],
      [26, 38, 50, 57],
      [32, 44, 50, 56],
      [32, 44, 51, 56],
      [27, 39, 51, 58],
      [27, 39, 51, 55],
      [25, 37, 49, 56],
      [33, 45, 49, 55],
    ],
    levels: { pad: 0.7, bass: 0.9, drums: 1, strings: 0.8, bells: 0, lead: 0.55 },
  },
};

/** [step, midi, length in steps] over four bars */
const MOTIF: Array<[number, number, number]> = [
  [0, 74, 6],
  [6, 77, 2],
  [8, 76, 8],
  [16, 69, 6],
  [22, 72, 2],
  [24, 70, 8],
  [32, 69, 4],
  [36, 67, 4],
  [40, 65, 6],
  [46, 67, 2],
  [48, 69, 14],
];

const BASS_COMBAT = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1];
const BASS_BOSS = [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1];
const LAYERS: Layer[] = ['pad', 'bass', 'drums', 'strings', 'bells', 'lead'];

export class MusicEngine {
  private readonly layers = {} as Record<Layer, GainNode>;
  private readonly bus: GainNode;
  private readonly wet: GainNode;
  private readonly noise: AudioBuffer;
  private scene: MusicScene = 'off';
  private pending: MusicScene | null = null;
  private intensity = 0;
  private playedIntensity = -1;
  private step = 0;
  private nextTime = 0;
  private timer = 0;
  private duckUntil = 0;

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.82;
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -20;
    glue.ratio.value = 3;
    glue.attack.value = 0.012;
    glue.release.value = 0.22;
    this.bus.connect(glue);
    glue.connect(out);

    this.wet = ctx.createGain();
    this.wet.gain.value = 0.55;
    const room = ctx.createConvolver();
    room.buffer = this.hall(3.6);
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 3400;
    this.wet.connect(room);
    room.connect(damp);
    damp.connect(this.bus);

    const n = Math.floor(ctx.sampleRate * 1.5);
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    const send: Record<Layer, number> = { pad: 0.5, bass: 0.05, drums: 0.22, strings: 0.3, bells: 0.8, lead: 0.7 };
    for (const l of LAYERS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.bus);
      const s = ctx.createGain();
      s.gain.value = send[l];
      g.connect(s);
      s.connect(this.wet);
      this.layers[l] = g;
    }
  }

  private hall(sec: number): AudioBuffer {
    const n = Math.floor(this.ctx.sampleRate * sec);
    const buf = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const x = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.6);
        // The tail gets darker as it dies
        lp += (x - lp) * (0.75 - 0.6 * k);
        d[i] = lp * 0.5;
      }
    }
    return buf;
  }

  public start(): void {
    if (this.timer) return;
    this.timer = window.setInterval(() => this.pump(), 60);
  }

  public stop(): void {
    window.clearInterval(this.timer);
    this.timer = 0;
  }

  public setScene(scene: MusicScene): void {
    if (scene === (this.pending ?? this.scene)) return;
    this.pending = scene;
    if (this.scene === 'off') this.switchTo(scene, this.ctx.currentTime + 0.05);
  }

  /** 0 = a few stragglers, 1 = everything at once */
  public setIntensity(v: number): void {
    this.intensity += (Math.max(0, Math.min(1, v)) - this.intensity) * 0.2;
    // Called every frame: only a change that can be heard is worth another entry in the schedule
    if (this.scene === 'combat' && Math.abs(this.intensity - this.playedIntensity) > 0.03) {
      this.applyLevels(this.ctx.currentTime, 0.8);
    }
  }

  private applyLevels(t: number, tau: number): void {
    const score = this.scene === 'off' ? null : SCORES[this.scene];
    const x = this.scene === 'combat' ? this.intensity : 1;
    this.playedIntensity = this.intensity;
    for (const l of LAYERS) {
      let v = score ? score.levels[l] : 0;
      if (this.scene === 'combat') {
        if (l === 'drums') v *= 0.55 + 0.45 * x;
        if (l === 'strings') v *= Math.max(0, x * 1.5 - 0.4);
        if (l === 'bass') v *= 0.7 + 0.3 * x;
      }
      this.layers[l].gain.setTargetAtTime(v, t, tau);
    }
  }

  private switchTo(scene: MusicScene, at: number): void {
    const quick = scene === 'combat' || scene === 'boss';
    this.scene = scene;
    this.pending = null;
    this.step = 0;
    this.nextTime = at;
    this.applyLevels(at, quick ? 0.25 : 0.9);
  }

  private pump(): void {
    this.scheduleUntil(this.ctx.currentTime + 0.3);
  }

  /** Also used to render the score offline */
  public scheduleUntil(until: number): void {
    if (this.scene === 'off') return;
    const now = this.ctx.currentTime;
    // After a sleeping tab, pick up from here instead of cramming the missed bars in
    if (this.nextTime < now - 0.1) this.nextTime = now + 0.05;
    while (this.nextTime < until) {
      if (this.pending && this.step % 4 === 0) {
        const next: MusicScene = this.pending;
        this.switchTo(next, this.nextTime);
        if (next === 'off') return;
      }
      const score = SCORES[this.scene];
      const sixteenth = 60 / score.bpm / 4;
      if (this.nextTime >= this.duckUntil) this.play(score, this.step, this.nextTime, sixteenth);
      this.step++;
      this.nextTime += sixteenth;
    }
  }

  private play(score: Score, step: number, t: number, s: number): void {
    const bar = Math.floor(step / 16);
    const inBar = step % 16;
    const chordIx = Math.floor(bar / score.barsPerChord) % score.chords.length;
    const chord = score.chords[chordIx];
    const chordStart = inBar === 0 && bar % score.barsPerChord === 0;
    const len = score.barsPerChord * 16 * s;
    const scene = this.scene;
    const x = scene === 'combat' ? this.intensity : scene === 'boss' ? 1 : 0.3;

    if (chordStart) this.pad(chord, t, len, scene === 'boss' ? 900 : scene === 'combat' ? 520 + 500 * x : 700);

    if (scene === 'combat' || scene === 'boss') {
      const pat = scene === 'boss' ? BASS_BOSS : BASS_COMBAT;
      if (pat[inBar]) {
        const lift = inBar === 13 || inBar === 6 ? 12 : inBar === 15 ? 1 : 0;
        this.bass(chord[0] + (chord[0] < 30 ? 12 : 0) + lift, t, s * 0.95, 240 + 1500 * x * (inBar % 4 === 0 ? 1 : 0.55), inBar % 4 === 0 ? 1 : 0.7);
      }
      this.fightDrums(inBar, bar, t, s, x, scene === 'boss');
      this.spiccato(chord, inBar, bar, t, s, scene === 'boss');
      if (scene === 'boss' && chordStart && bar % 4 === 0) {
        this.horn(chord[1] + 12, t, s * 14, 0.8);
        this.horn(chord[2], t, s * 14, 0.6);
      }
      return;
    }

    // Quiet scenes: heartbeat, far-off metal, and the music box
    if (scene === 'title' || scene === 'exterior') {
      if (inBar === 0 || inBar === 3) this.boom(t, inBar === 0 ? 0.8 : 0.45, 46);
      if (scene === 'title') {
        const phrase = Math.floor(bar / 4) % 4;
        const at = step % 64;
        for (const [st, n, l] of MOTIF) {
          if (st !== at) continue;
          if (phrase === 1) this.bell(n, t, 0.8);
          if (phrase === 2 || phrase === 3) this.horn(n - 12, t, l * s, 0.75);
          if (phrase === 3) this.bell(n + 12, t, 0.35);
        }
      } else if (inBar === 8 && bar % 2 === 1) this.bell(chord[4] + 12, t, 0.5);
      return;
    }
    if (inBar === 0) this.boom(t, 0.55, 44);
    if (inBar === 10 && bar % 2 === 1) this.boom(t, 0.35, 44);
    if (inBar % 4 === 2 && (bar + inBar) % 3 !== 0) this.tick(t, 0.25, 6500);
    if (inBar === 12 && bar % 4 === 3) this.clank(t, 0.3);
    if (inBar === 0 || inBar === 6 || inBar === 11) this.bass(chord[0] < 34 ? chord[0] + 12 : chord[0], t, s * 1.8, 260, 0.7);
    const phrase = Math.floor(bar / 4) % 4;
    const at = step % 64;
    if (scene === 'calm' && phrase === 1) {
      for (const [st, n] of MOTIF) if (st === at) this.bell(n, t, 0.7);
    } else if ([3, 9, 14].includes(inBar) && (bar * 7 + inBar) % 5 < 2) {
      this.bell(chord[1 + ((bar + inBar) % (chord.length - 1))] + 12, t, 0.4);
    }
  }

  private env(g: AudioParam, t: number, peak: number, a: number, d: number): void {
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  /** Low string section: slow bows, slightly out of tune with each other */
  private pad(chord: number[], t: number, len: number, bright: number): void {
    const ctx = this.ctx;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0.4;
    f.frequency.setValueAtTime(bright * 0.6, t);
    f.frequency.linearRampToValueAtTime(bright, t + len * 0.5);
    f.frequency.linearRampToValueAtTime(bright * 0.6, t + len);
    const g = ctx.createGain();
    const a = Math.min(1.6, len * 0.3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.085, t + a);
    g.gain.setValueAtTime(0.085, t + len - 0.1);
    g.gain.linearRampToValueAtTime(0, t + len + a * 0.8);
    f.connect(g);
    g.connect(this.layers.pad);
    const end = t + len + a;
    chord.forEach((n, i) => {
      for (const side of [-1, 1]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = NOTE(n);
        o.detune.value = side * (5 + i * 1.7);
        const p = ctx.createStereoPanner();
        p.pan.value = side * (0.15 + i * 0.16);
        const v = ctx.createGain();
        v.gain.value = i === 0 ? 0.9 : 0.55;
        o.connect(v);
        v.connect(p);
        p.connect(f);
        o.start(t);
        o.stop(end);
      }
    });
  }

  private bass(n: number, t: number, len: number, cut: number, vel: number): void {
    const ctx = this.ctx;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 7;
    f.frequency.setValueAtTime(cut, t);
    f.frequency.exponentialRampToValueAtTime(130, t + len);
    const g = ctx.createGain();
    this.env(g.gain, t, 0.2 * vel, 0.004, len);
    f.connect(g);
    g.connect(this.layers.bass);
    for (const [type, det] of [['sawtooth', -6], ['square', 6]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = NOTE(n);
      o.detune.value = det;
      o.connect(f);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }

  private fightDrums(i: number, bar: number, t: number, s: number, x: number, boss: boolean): void {
    const fill = bar % 4 === 3 && i >= 12;
    if (i === 0 || i === 6 || (i === 10 && x > 0.35)) this.boom(t, i === 0 ? 1 : 0.75, 52);
    if (boss && (i === 3 || i === 13)) this.boom(t, 0.7, 60);
    if (i === 4 || i === 12) this.slab(t, 0.55 + 0.35 * x);
    if (fill && x > 0.2) this.tom(t, 0.7, 110 - (i - 12) * 14);
    if (x > 0.25 && i % 2 === 0) this.tick(t, i % 4 === 2 ? 0.55 : 0.25, 8200);
    if (x > 0.6 && i % 2 === 1) this.tick(t + s * 0.06, 0.18, 9600);
    if (i === 8 && bar % 2 === 1) this.clank(t, 0.35 + 0.4 * x);
  }

  private boom(t: number, vel: number, hz: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(hz * 2.6, t);
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.07);
    const g = ctx.createGain();
    this.env(g.gain, t, 0.75 * vel, 0.003, 0.42);
    o.connect(g);
    g.connect(this.layers.drums);
    o.start(t);
    o.stop(t + 0.5);
    this.hiss(t, 0.16 * vel, 0.05, 'lowpass', 900, 0.7);
  }

  private tom(t: number, vel: number, hz: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(hz * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.05);
    const g = ctx.createGain();
    this.env(g.gain, t, 0.5 * vel, 0.002, 0.24);
    o.connect(g);
    g.connect(this.layers.drums);
    o.start(t);
    o.stop(t + 0.3);
  }

  /** Steel door for a snare */
  private slab(t: number, vel: number): void {
    this.hiss(t, 0.32 * vel, 0.16, 'bandpass', 1500, 0.8);
    this.hiss(t + 0.012, 0.16 * vel, 0.3, 'bandpass', 480, 1.4);
    this.tom(t, 0.55 * vel, 150);
  }

  private tick(t: number, vel: number, hz: number): void {
    this.hiss(t, 0.22 * vel, 0.04, 'highpass', hz, 0.7);
  }

  private hiss(t: number, peak: number, d: number, type: BiquadFilterType, hz: number, q: number): void {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g.gain, t, peak, 0.002, d);
    src.connect(f);
    f.connect(g);
    g.connect(this.layers.drums);
    src.start(t, Math.random() * 0.9, d + 0.05);
  }

  /** A pipe hit two decks down */
  private clank(t: number, vel: number): void {
    const ctx = this.ctx;
    const g = ctx.createGain();
    this.env(g.gain, t, 0.12 * vel, 0.002, 0.9);
    g.connect(this.layers.drums);
    const base = 310 + Math.random() * 60;
    for (const r of [1, 1.48, 2.09, 2.83, 4.1]) {
      const o = ctx.createOscillator();
      o.frequency.value = base * r;
      const v = ctx.createGain();
      v.gain.value = 1 / (r * 1.4);
      o.connect(v);
      v.connect(g);
      o.start(t);
      o.stop(t + 1);
    }
  }

  private spiccato(chord: number[], i: number, bar: number, t: number, s: number, boss: boolean): void {
    const order = boss ? [1, 2, 3, 2, 1, 3, 2, 3] : [1, 1, 3, 1, 2, 1, 3, 2];
    const k = order[(i + (bar % 2) * 3) % 8];
    const n = chord[Math.min(chord.length - 1, k)] + 12;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = NOTE(n);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = NOTE(n) * 4.2;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    this.env(g.gain, t, i % 4 === 0 ? 0.27 : 0.17, 0.006, s * 0.8);
    const p = ctx.createStereoPanner();
    p.pan.value = i % 2 ? 0.35 : -0.35;
    o.connect(f);
    f.connect(g);
    g.connect(p);
    p.connect(this.layers.strings);
    o.start(t);
    o.stop(t + s);
  }

  /** PATCH's music box */
  private bell(n: number, t: number, vel: number): void {
    const ctx = this.ctx;
    const f0 = NOTE(n);
    for (const [r, a, d] of [[1, 0.13, 1.9], [2.0, 0.05, 1.1], [3.01, 0.035, 0.5], [6.2, 0.014, 0.16]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f0 * r;
      const g = ctx.createGain();
      this.env(g.gain, t, a * vel, 0.003, d);
      o.connect(g);
      g.connect(this.layers.bells);
      o.start(t);
      o.stop(t + d + 0.05);
    }
  }

  private horn(n: number, t: number, len: number, vel: number, out: AudioNode = this.layers.lead): void {
    const ctx = this.ctx;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(260, t);
    f.frequency.linearRampToValueAtTime(700 + 1100 * vel, t + 0.14);
    f.frequency.linearRampToValueAtTime(560, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.13 * vel, t + 0.09);
    g.gain.setValueAtTime(0.115 * vel, t + Math.max(0.1, len - 0.08));
    g.gain.linearRampToValueAtTime(0, t + len + 0.35);
    f.connect(g);
    g.connect(out);
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.8;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(7, t + Math.min(0.8, len));
    vib.connect(vg);
    for (const det of [-7, 0, 8]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = NOTE(n);
      o.detune.value = det;
      vg.connect(o.detune);
      o.connect(f);
      o.start(t);
      o.stop(t + len + 0.4);
    }
    vib.start(t);
    vib.stop(t + len + 0.4);
  }

  /** Short written phrases on top of, or instead of, the running score */
  public stinger(name: MusicStinger): void {
    const t = this.ctx.currentTime + 0.04;
    const out = this.ctx.createGain();
    out.gain.value = name === 'wave' ? 0.7 : 1;
    out.connect(this.bus);
    const send = this.ctx.createGain();
    send.gain.value = 0.6;
    out.connect(send);
    send.connect(this.wet);
    const h = (n: number, at: number, len: number, v = 1): void => this.horn(n, t + at, len, v, out);
    if (name === 'wave') {
      for (const n of [26, 38, 45]) h(n, 0, 1.5, 1);
      h(50, 0.02, 1.4, 0.7);
      h(51, 0.75, 0.9, 0.7);
    } else if (name === 'boss') {
      for (const n of [26, 32, 38]) h(n, 0, 2.6, 1);
      for (const n of [44, 51]) h(n, 0.9, 1.9, 0.9);
    } else if (name === 'clear') {
      const s = 0.16;
      [[50, 0], [53, 1], [57, 2], [62, 3]].forEach(([n, i]) => h(n, i * s, 0.2, 0.8));
      for (const n of [38, 53, 57, 65]) h(n, 4 * s, 1.5, 0.75);
    } else if (name === 'victory') {
      const s = 0.13;
      this.duckUntil = t + 6;
      for (const [st, n, l] of MOTIF.slice(0, 6)) h(n - 12, st * s * 0.9, l * s, 1);
      for (const n of [34, 50, 58, 62]) h(n, 0, 16 * s, 0.6);
      for (const n of [36, 48, 55, 64]) h(n, 16 * s, 13 * s, 0.6);
      for (const n of [38, 50, 57, 62, 66, 74]) h(n, 30 * s, 2.4, 0.8);
    } else {
      this.duckUntil = t + 5;
      [[62, 0], [61, 0.7], [58, 1.4], [57, 2.1]].forEach(([n, at]) => h(n, at, 0.75, 0.7));
      for (const n of [26, 38, 45, 50]) h(n, 2.1, 2.8, 0.7);
    }
  }
}
