import type { WeaponId } from '../types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientStarted = false;
  public muted = false;
  private lastShotSound = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.36;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.5s white noise buffer
    const len = Math.floor(this.ctx.sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.startAmbient();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private startAmbient(): void {
    if (!this.ctx || !this.masterGain || this.ambientStarted) return;
    this.ambientStarted = true;

    const drone = this.ctx.createOscillator();
    const drone2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    drone.type = 'sawtooth';
    drone.frequency.value = 38;
    drone2.type = 'triangle';
    drone2.frequency.value = 57.2;
    filter.type = 'lowpass';
    filter.frequency.value = 110;
    gain.gain.value = 0.08;
    drone.connect(filter);
    drone2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    drone.start();
    drone2.start();
  }

  private noiseBurst(duration: number, filterFreq: number, type: BiquadFilterType, vol: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    wave: OscillatorType,
    vol: number
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  private toneAt(
    delay: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    wave: OscillatorType,
    vol: number,
    attack = 0.008
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const safeAttack = Math.min(attack, duration * 0.45);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.001, vol), t0 + safeAttack);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noiseSweep(
    delay: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    q: number,
    type: BiquadFilterType,
    vol: number,
    attack = 0.012
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const safeAttack = Math.min(attack, duration * 0.45);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(30, freqStart), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + duration);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.001, vol), t0 + safeAttack);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t0);
    src.stop(t0 + duration + 0.03);
  }

  private dualChirp(
    delay: number,
    f1Start: number,
    f1End: number,
    duration: number,
    ratio: number,
    vol: number
  ): void {
    this.toneAt(delay, f1Start, f1End, duration, 'sine', vol, 0.006);
    this.toneAt(delay + 0.004, f1Start * ratio, f1End * ratio, duration * 0.9, 'triangle', vol * 0.42, 0.006);
  }

  public playWeapon(weapon: WeaponId): void {
    if (!this.ctx || this.muted) return;
    const t = performance.now();
    if (weapon === 'laser' && t - this.lastShotSound < 70) return;
    this.lastShotSound = t;

    switch (weapon) {
      case 'pistol':
        this.tone(420, 90, 0.09, 'sawtooth', 0.22);
        this.noiseBurst(0.07, 1600, 'bandpass', 0.16);
        break;
      case 'shotgun':
        this.tone(180, 42, 0.22, 'sawtooth', 0.34);
        this.noiseBurst(0.24, 900, 'lowpass', 0.36);
        break;
      case 'plasma':
        this.tone(860, 190, 0.14, 'square', 0.16);
        this.tone(1280, 340, 0.09, 'sine', 0.12);
        break;
      case 'laser':
        this.tone(310, 420, 0.08, 'sawtooth', 0.08);
        this.noiseBurst(0.06, 2600, 'bandpass', 0.05);
        break;
      case 'cryo':
        this.noiseBurst(0.22, 3200, 'highpass', 0.22);
        this.tone(680, 220, 0.18, 'triangle', 0.14);
        break;
      case 'singularity':
        this.tone(240, 34, 0.55, 'sawtooth', 0.34);
        this.tone(520, 62, 0.42, 'sine', 0.24);
        this.noiseBurst(0.32, 600, 'lowpass', 0.22);
        break;
    }
  }

  public playArc(): void {
    this.noiseBurst(0.11, 3600, 'bandpass', 0.11);
    this.tone(920, 220, 0.09, 'sawtooth', 0.06);
  }

  public playRail(): void {
    this.tone(220, 46, 0.28, 'sawtooth', 0.22);
    this.noiseBurst(0.18, 1200, 'bandpass', 0.18);
  }

  public playSpikes(): void {
    this.noiseBurst(0.12, 2200, 'highpass', 0.18);
    this.tone(190, 60, 0.14, 'triangle', 0.16);
  }

  public playAlienHit(crit: boolean): void {
    if (crit) {
      this.tone(1120, 560, 0.08, 'triangle', 0.14);
    } else {
      this.tone(240, 120, 0.05, 'triangle', 0.06);
    }
  }

  public playAlienDie(heavy: boolean): void {
    if (heavy) {
      this.tone(160, 38, 0.45, 'sawtooth', 0.24);
      this.noiseBurst(0.36, 540, 'lowpass', 0.24);
    } else {
      this.tone(520, 110, 0.18, 'sawtooth', 0.12);
      this.noiseBurst(0.14, 1500, 'bandpass', 0.12);
    }
  }

  public playBuild(): void {
    this.tone(190, 320, 0.12, 'triangle', 0.18);
    this.tone(420, 580, 0.14, 'sine', 0.12);
  }

  public playUpgrade(): void {
    this.tone(360, 720, 0.18, 'triangle', 0.18);
    setTimeout(() => this.tone(540, 1080, 0.22, 'sine', 0.16), 70);
  }

  public playWaveHorn(): void {
    this.tone(86, 62, 1.05, 'sawtooth', 0.24);
    this.tone(129, 93, 1.05, 'triangle', 0.18);
  }

  public playDash(): void {
    this.noiseBurst(0.16, 1800, 'bandpass', 0.2);
    this.tone(320, 90, 0.14, 'sine', 0.12);
  }

  public playError(): void {
    this.tone(160, 120, 0.14, 'square', 0.14);
  }

  public playPatchChirp(mood: 'happy' | 'curious' | 'alert' | 'hurt'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    switch (mood) {
      case 'happy':
        // Upbeat ascending 3-note warm chirp
        this.dualChirp(0.0, 560, 680, 0.095, 1.5, 0.16);
        this.dualChirp(0.085, 740, 880, 0.095, 1.5, 0.17);
        this.dualChirp(0.17, 980, 1320, 0.16, 1.25, 0.18);
        break;
      case 'curious':
        // Playful rising two-tone inquisitive blip
        this.dualChirp(0.0, 520, 470, 0.08, 1.49, 0.14);
        this.dualChirp(0.09, 660, 1180, 0.19, 1.5, 0.16);
        break;
      case 'alert':
        // Crisp staccato double-beep
        this.dualChirp(0.0, 1080, 1140, 0.068, 1.5, 0.16);
        this.dualChirp(0.105, 1240, 1310, 0.075, 1.5, 0.18);
        break;
      case 'hurt': {
        // Soft descending warble/wobble using LFO pitch modulation
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const g = this.ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(640, now);
        osc1.frequency.exponentialRampToValueAtTime(215, now + 0.38);
        osc2.frequency.setValueAtTime(960, now);
        osc2.frequency.exponentialRampToValueAtTime(322, now + 0.38);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(14, now);
        lfoGain.gain.setValueAtTime(26, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);
        lfoGain.connect(osc2.frequency);

        const g2 = this.ctx.createGain();
        g2.gain.value = 0.35;
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(0.15, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.4);

        osc1.connect(g);
        osc2.connect(g2);
        g2.connect(g);
        g.connect(this.masterGain);

        osc1.start(now);
        osc2.start(now);
        lfo.start(now);
        osc1.stop(now + 0.42);
        osc2.stop(now + 0.42);
        lfo.stop(now + 0.42);
        break;
      }
    }
  }

  public playBulkheadUnlock(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Deep sub-bass rumble as massive bulkhead slides open
    this.toneAt(0.0, 56, 28, 1.55, 'sawtooth', 0.22, 0.08);
    this.toneAt(0.0, 42, 24, 1.75, 'triangle', 0.26, 0.1);
    this.noiseSweep(0.0, 1.65, 190, 95, 1.2, 'lowpass', 0.26, 0.12);

    // Pressurized pneumatic air hiss release
    this.noiseSweep(0.16, 1.15, 2900, 1100, 2.1, 'bandpass', 0.24, 0.025);
    this.noiseSweep(0.2, 0.9, 4400, 2200, 1.4, 'highpass', 0.12, 0.02);

    // Heavy metallic latch clank
    this.toneAt(0.08, 280, 98, 0.24, 'square', 0.14, 0.004);
    this.toneAt(0.08, 520, 175, 0.19, 'triangle', 0.16, 0.004);
    this.noiseSweep(0.075, 0.16, 1400, 420, 3.0, 'bandpass', 0.24, 0.003);

    // Secondary end-stop lock thud
    this.toneAt(1.32, 92, 34, 0.36, 'triangle', 0.24, 0.006);
    this.toneAt(1.32, 310, 130, 0.18, 'square', 0.09, 0.004);
    this.noiseSweep(1.32, 0.22, 900, 260, 2.2, 'bandpass', 0.2, 0.005);
  }

  public playAirlockVent(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Roaring filtered decompression vacuum whoosh / suction sweep
    this.noiseSweep(0.0, 1.65, 3600, 280, 1.1, 'bandpass', 0.36, 0.04);
    this.noiseSweep(0.02, 1.35, 5200, 900, 0.9, 'highpass', 0.2, 0.03);
    this.noiseSweep(0.08, 1.75, 280, 65, 1.4, 'lowpass', 0.3, 0.08);
    // Falling hull pressure whine
    this.toneAt(0.0, 380, 48, 1.2, 'sawtooth', 0.11, 0.03);
    this.toneAt(0.02, 120, 32, 1.45, 'sine', 0.22, 0.04);
    // Seal snap at end of vent
    this.toneAt(1.5, 140, 48, 0.22, 'triangle', 0.18, 0.005);
  }

  public playCargoDrop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Brief high-tension cable snap
    this.toneAt(0.0, 1850, 240, 0.1, 'sawtooth', 0.18, 0.002);
    this.toneAt(0.015, 920, 190, 0.11, 'triangle', 0.14, 0.002);
    this.noiseSweep(0.0, 0.09, 4800, 1200, 2.8, 'bandpass', 0.22, 0.002);

    // Heavy metallic crash + low thud boom after short drop
    const impact = 0.16;
    this.toneAt(impact, 124, 28, 0.56, 'sine', 0.38, 0.004);
    this.toneAt(impact, 190, 42, 0.42, 'sawtooth', 0.22, 0.003);
    this.toneAt(impact, 430, 165, 0.34, 'square', 0.13, 0.003);
    this.toneAt(impact + 0.01, 612, 238, 0.38, 'triangle', 0.14, 0.003);
    this.noiseSweep(impact, 0.55, 1800, 240, 1.5, 'lowpass', 0.36, 0.004);
    this.noiseSweep(impact, 0.3, 2800, 900, 3.2, 'bandpass', 0.2, 0.003);
  }

  public playCryoBurst(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Sharp pressurized liquid-nitrogen pipe shriek
    this.noiseSweep(0.0, 0.52, 5400, 2400, 4.2, 'bandpass', 0.28, 0.008);
    this.toneAt(0.0, 1980, 620, 0.36, 'sawtooth', 0.09, 0.006);
    this.noiseSweep(0.0, 0.25, 3200, 900, 1.4, 'highpass', 0.24, 0.005);

    // Fading crystalline shimmer hiss
    this.noiseSweep(0.18, 1.05, 6200, 3100, 1.6, 'highpass', 0.15, 0.05);
    const shimmer = [2349, 2793, 3136, 3520, 4186];
    for (let i = 0; i < shimmer.length; i++) {
      this.toneAt(0.18 + i * 0.075, shimmer[i], shimmer[i] * 0.96, 0.34, 'sine', 0.045, 0.015);
    }
  }

  public playHoloDecoy(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Subtle radio carrier ping + tiny static blip
    this.toneAt(0.0, 1480, 1480, 0.055, 'sine', 0.11, 0.004);
    this.noiseSweep(0.0, 0.06, 2600, 2100, 3.0, 'bandpass', 0.07, 0.004);

    // Playful cheerful retro "free coffee in Sector B!" chime arpeggio
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      const t = 0.055 + i * 0.068;
      const dur = i === notes.length - 1 ? 0.32 : 0.15;
      this.toneAt(t, notes[i], notes[i] * 1.008, dur, 'triangle', 0.13, 0.006);
      this.toneAt(t + 0.004, notes[i] * 2, notes[i] * 2.008, dur * 0.72, 'sine', 0.055, 0.006);
    }
  }

  public playShutterSlam(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Brief warning beep right as gate drops
    this.toneAt(0.0, 880, 860, 0.075, 'square', 0.09, 0.004);
    this.toneAt(0.11, 880, 860, 0.075, 'square', 0.09, 0.004);

    // Hydraulic drop hiss
    this.noiseSweep(0.06, 0.28, 1600, 420, 1.8, 'bandpass', 0.22, 0.01);

    // Heavy hydraulic gate slam + metallic clang
    const slam = 0.24;
    this.toneAt(slam, 108, 30, 0.44, 'sawtooth', 0.28, 0.004);
    this.toneAt(slam, 84, 24, 0.52, 'sine', 0.34, 0.004);
    this.toneAt(slam, 390, 148, 0.28, 'square', 0.13, 0.003);
    this.toneAt(slam + 0.008, 725, 290, 0.24, 'triangle', 0.14, 0.003);
    this.noiseSweep(slam, 0.34, 1200, 220, 1.6, 'lowpass', 0.32, 0.004);
  }

  public playOvercharge(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Warm uplifting golden chord swell (Cmaj9)
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33];
    for (let i = 0; i < chord.length; i++) {
      const f = chord[i];
      this.toneAt(i * 0.025, f * 0.99, f, 1.15, 'triangle', 0.075, 0.18);
      this.toneAt(i * 0.025, f * 1.005, f * 1.002, 1.25, 'sine', 0.065, 0.2);
    }

    // Crisp electrical turret-boost hum + harmonic rise
    this.toneAt(0.05, 130, 520, 0.65, 'sawtooth', 0.075, 0.08);
    this.toneAt(0.1, 260, 1040, 0.55, 'sine', 0.065, 0.08);
    this.noiseSweep(0.04, 0.72, 1400, 4600, 3.0, 'bandpass', 0.11, 0.06);
  }

  public playRadioPing(speaker: 'patch' | 'solaris'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (speaker === 'patch') {
      // Gentle warm mechanical click-chirp
      this.noiseSweep(0.0, 0.024, 2400, 1400, 2.5, 'bandpass', 0.05, 0.002);
      this.toneAt(0.008, 690, 920, 0.065, 'sine', 0.075, 0.005);
      this.toneAt(0.012, 1035, 1380, 0.05, 'triangle', 0.028, 0.005);
    } else {
      // Calm crystalline two-note AI chime
      this.toneAt(0.0, 880, 880, 0.11, 'sine', 0.06, 0.008);
      this.toneAt(0.065, 1318.5, 1318.5, 0.16, 'sine', 0.05, 0.008);
      this.toneAt(0.065, 1975.5, 1975.5, 0.12, 'triangle', 0.018, 0.01);
    }
  }
}
