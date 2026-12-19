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
}
