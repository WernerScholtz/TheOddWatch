import type { WeaponId } from '../types';
import { MusicEngine, type MusicScene, type MusicStinger } from './music';

export interface AudioPos {
  x: number;
  y?: number;
  z: number;
}

interface SpatialParams {
  gain: number;
  pan: number;
  cutoff: number;
  wet: number;
  skip: boolean;
}

interface LaserRig {
  bus: GainNode;
  coreGain: GainNode;
  sizzleGain: GainNode;
  hitGain: GainNode;
  sizzleFilter: BiquadFilterNode;
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  osc3: OscillatorNode;
  lfo1: OscillatorNode;
  lfo2: OscillatorNode;
  airSrc: AudioBufferSourceNode;
  hitSrc: AudioBufferSourceNode;
  active: boolean;
}

function makeDriveCurve(amount: number, samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const norm = Math.tanh(amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * amount) / norm;
  }
  return curve;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private mixBus: GainNode | null = null;
  private gameplayGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private music: MusicEngine | null = null;
  private musicScene: MusicScene = 'off';
  private sfxDryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSrc: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;
  private sceneGain: GainNode | null = null;

  private masterVolume = 0.75;
  private musicVolume = 0.6;
  private gameplayVolume = 0.85;
  private paused = false;
  private currentSceneMode: 'title' | 'play' | 'staging' | 'upgrades' | 'lab' = 'title';

  private whiteBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private softDriveCurve: Float32Array<ArrayBuffer> = makeDriveCurve(2.2);
  private hardDriveCurve: Float32Array<ArrayBuffer> = makeDriveCurve(4.6);

  private laserRig: LaserRig | null = null;
  private ambientStarted = false;
  private sceneMixTarget = 1.0;
  private ambientLevelTarget = 0.01;
  private activeVoices = 0;
  private readonly maxVoices = 30;
  private cooldowns = new Map<string, number>();

  // Listener basis updated once per frame from camera
  private listenerX = 0;
  private listenerZ = 0;
  private rightX = 1;
  private rightZ = 0;

  public muted = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master chain: mixBus -> sceneGain -> DC/sub-rumble highpass -> limiter -> masterGain -> destination
    const mixBus = ctx.createGain();
    mixBus.gain.value = 1.0;

    const sceneGain = ctx.createGain();
    sceneGain.gain.value = this.sceneMixTarget;

    const subGuard = ctx.createBiquadFilter();
    subGuard.type = 'highpass';
    subGuard.frequency.value = 34;
    subGuard.Q.value = 0.707;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : 0.82 * this.masterVolume;

    const gameplayGain = ctx.createGain();
    gameplayGain.gain.value = this.gameplayVolume;
    gameplayGain.connect(mixBus);

    // Dedicated music bus (ready for soundtrack sources; respects Main Volume, Mute, and pause ducking)
    const musicGain = ctx.createGain();
    musicGain.gain.value = this.musicVolume * (this.paused ? 0.35 : 1.0);
    musicGain.connect(subGuard);

    mixBus.connect(sceneGain);
    sceneGain.connect(subGuard);
    subGuard.connect(limiter);
    limiter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Dry SFX bus + subtle metallic atrium convolution reverb bus
    const sfxDryBus = ctx.createGain();
    sfxDryBus.gain.value = 1.0;
    sfxDryBus.connect(gameplayGain);

    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.52;

    const reverbNode = ctx.createConvolver();
    reverbNode.buffer = this.buildAtriumImpulse(ctx);

    const wetHighpass = ctx.createBiquadFilter();
    wetHighpass.type = 'highpass';
    wetHighpass.frequency.value = 260;

    const wetLowpass = ctx.createBiquadFilter();
    wetLowpass.type = 'lowpass';
    wetLowpass.frequency.value = 3400;

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.55;

    reverbSend.connect(reverbNode);
    reverbNode.connect(wetHighpass);
    wetHighpass.connect(wetLowpass);
    wetLowpass.connect(reverbReturn);
    reverbReturn.connect(gameplayGain);

    // Clean UI / comms bus (bypasses scene attenuation so radio & buttons stay clear)
    const uiBus = ctx.createGain();
    uiBus.gain.value = 0.9;
    uiBus.connect(subGuard);

    this.mixBus = mixBus;
    this.gameplayGain = gameplayGain;
    this.musicGain = musicGain;
    this.sfxDryBus = sfxDryBus;
    this.reverbSend = reverbSend;
    this.uiBus = uiBus;
    this.sceneGain = sceneGain;
    this.masterGain = masterGain;

    this.buildNoiseBuffers(ctx);
    this.startAmbient();
    this.music = new MusicEngine(ctx, musicGain);
    this.music.start();
    this.music.setScene(this.musicScene);
  }

  public dispose(): void {
    this.stopLaserInternal(true);
    this.music?.stop();
    this.music = null;
    if (this.ambientSrc) {
      try {
        this.ambientSrc.stop();
      } catch {
        // already stopped
      }
      this.ambientSrc = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.mixBus = null;
    this.gameplayGain = null;
    this.musicGain = null;
    this.sfxDryBus = null;
    this.reverbSend = null;
    this.uiBus = null;
    this.ambientGain = null;
    this.masterGain = null;
    this.sceneGain = null;
    this.laserRig = null;
    this.ambientStarted = false;
  }

  /** What the score should be playing; remembered until the browser lets audio start */
  public setMusic(scene: MusicScene, intensity = 0): void {
    this.musicScene = scene;
    this.music?.setScene(scene);
    this.music?.setIntensity(intensity);
  }

  public musicStinger(name: MusicStinger): void {
    this.music?.stinger(name);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.updatePlayerLaser(false, false, 1);
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.82 * this.masterVolume, this.ctx.currentTime, 0.035);
    }
  }

  public setVolumes(volumes: { masterVolume: number; musicVolume: number; gameplayVolume: number }): void {
    this.masterVolume = clamp(volumes.masterVolume, 0, 1);
    this.musicVolume = clamp(volumes.musicVolume, 0, 1);
    this.gameplayVolume = clamp(volumes.gameplayVolume, 0, 1);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.82 * this.masterVolume, now, 0.03);
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * (this.paused ? 0.35 : 1.0), now, 0.04);
    }
    if (this.gameplayGain) {
      this.gameplayGain.gain.setTargetAtTime(this.gameplayVolume, now, 0.03);
    }
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.updatePlayerLaser(false, false, 1);
    }
    this.setSceneMix(this.currentSceneMode);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * (paused ? 0.35 : 1.0), this.ctx.currentTime, 0.12);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setListener(x: number, z: number, rightX: number, rightZ: number): void {
    this.listenerX = x;
    this.listenerZ = z;
    const len = Math.hypot(rightX, rightZ) || 1;
    this.rightX = rightX / len;
    this.rightZ = rightZ / len;
  }

  public setSceneMix(mode: 'title' | 'play' | 'staging' | 'upgrades' | 'lab'): void {
    this.currentSceneMode = mode;
    let targetMix = 1.0;
    let targetAmb = 0.011;
    if (mode === 'title') {
      targetMix = 0.42;
      targetAmb = 0.008;
    } else if (mode === 'staging') {
      targetMix = 0.36;
      targetAmb = 0.007;
    } else if (mode === 'upgrades') {
      targetMix = 0.3;
      targetAmb = 0.005;
    } else if (mode === 'lab') {
      targetMix = 0.35;
      targetAmb = 0.006;
    }
    if (this.paused) {
      targetMix = Math.min(targetMix, 0.14);
      targetAmb = Math.min(targetAmb, 0.003);
    }

    this.sceneMixTarget = targetMix;
    this.ambientLevelTarget = targetAmb;

    if (mode !== 'play' || this.paused) {
      this.updatePlayerLaser(false, false, 1);
    }

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sceneGain) {
      this.holdParam(this.sceneGain.gain, now);
      this.sceneGain.gain.setTargetAtTime(targetMix, now, 0.14);
    }
    if (this.ambientGain) {
      this.holdParam(this.ambientGain.gain, now);
      this.ambientGain.gain.setTargetAtTime(targetAmb, now, 0.35);
    }
  }

  private holdParam(param: AudioParam, now: number): void {
    const withHold = param as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
    if (typeof withHold.cancelAndHoldAtTime === 'function') {
      withHold.cancelAndHoldAtTime(now);
    } else {
      const val = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(val, now);
    }
  }

  private buildNoiseBuffers(ctx: AudioContext): void {
    const sr = ctx.sampleRate;

    // White noise (2.0s)
    const wLen = Math.floor(sr * 2.0);
    const white = ctx.createBuffer(1, wLen, sr);
    const wd = white.getChannelData(0);
    for (let i = 0; i < wLen; i++) {
      wd[i] = Math.random() * 2 - 1;
    }
    this.whiteBuffer = white;

    // Pink noise (2.5s, Paul Kellet filter): warm & natural for gunshots, flame, cryo, wind
    const pLen = Math.floor(sr * 2.5);
    const pink = ctx.createBuffer(1, pLen, sr);
    const pd = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let pPeak = 0.001;
    for (let i = 0; i < pLen; i++) {
      const wn = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362;
      b6 = wn * 0.115926;
      pd[i] = sample;
      const a = Math.abs(sample);
      if (a > pPeak) pPeak = a;
    }
    const pNorm = 0.9 / pPeak;
    for (let i = 0; i < pLen; i++) pd[i] *= pNorm;
    this.pinkBuffer = pink;

    // Brown noise (2.0s): deep body for heavy blasts, hydraulics, roaring flame
    const bLen = Math.floor(sr * 2.0);
    const brown = ctx.createBuffer(1, bLen, sr);
    const bd = brown.getChannelData(0);
    let last = 0;
    let bPeak = 0.001;
    for (let i = 0; i < bLen; i++) {
      const wn = Math.random() * 2 - 1;
      last = (last + 0.045 * wn) / 1.045;
      bd[i] = last;
      const a = Math.abs(last);
      if (a > bPeak) bPeak = a;
    }
    const bNorm = 0.88 / bPeak;
    for (let i = 0; i < bLen; i++) bd[i] *= bNorm;
    this.brownBuffer = brown;
  }

  private buildAtriumImpulse(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const duration = 0.92;
    const len = Math.floor(sr * duration);
    const ir = ctx.createBuffer(2, len, sr);
    const left = ir.getChannelData(0);
    const right = ir.getChannelData(1);

    // Subtle early reflections off steel walls/gantries (decorrelated L/R)
    const taps: Array<[number, number, number]> = [
      [0.011, 0.48, 0.18],
      [0.019, 0.14, 0.44],
      [0.031, -0.34, 0.25],
      [0.047, 0.21, -0.30],
      [0.068, -0.22, -0.19],
      [0.094, 0.15, 0.17],
    ];
    for (const [sec, gl, gr] of taps) {
      const idx = Math.floor(sec * sr);
      if (idx < len) {
        left[idx] += gl;
        right[idx] += gr;
      }
    }

    // Damped diffuse tail (one-pole darkening so it sounds like real deck air, not tinny ring)
    let lpL = 0;
    let lpR = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, 2.8) * (1 - Math.exp(-i / (sr * 0.008)));
      const coeff = 0.14 + 0.36 * (1 - t);
      lpL += ((Math.random() * 2 - 1) - lpL) * coeff;
      lpR += ((Math.random() * 2 - 1) - lpR) * coeff;
      left[i] += lpL * env * 0.28;
      right[i] += lpR * env * 0.28;
    }

    return ir;
  }

  /**
   * Whisper-quiet, non-tonal filtered air circulation bed (zero oscillators,
   * zero low-frequency hum/drone, zero beating).
   */
  private startAmbient(): void {
    if (!this.ctx || !this.mixBus || !this.pinkBuffer || this.ambientStarted) return;
    this.ambientStarted = true;

    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 340;
    hp.Q.value = 0.6;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 920;
    lp.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, this.ambientLevelTarget), ctx.currentTime + 1.8);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(this.gameplayGain ?? this.mixBus);
    src.start();

    this.ambientSrc = src;
    this.ambientGain = gain;
  }

  private getSpatial(pos: AudioPos | undefined, baseWet: number, refDist = 11, maxDist = 66): SpatialParams {
    if (!pos) {
      return { gain: 1.0, pan: 0, cutoff: 18500, wet: baseWet, skip: false };
    }
    const dx = pos.x - this.listenerX;
    const dz = pos.z - this.listenerZ;
    const dist = Math.hypot(dx, dz);
    if (dist >= maxDist) {
      return { gain: 0, pan: 0, cutoff: 1200, wet: 0, skip: true };
    }
    const falloff = 1 / (1 + Math.pow(Math.max(0, dist - 5) / refDist, 1.3));
    const edgeFade = dist > maxDist - 12 ? (maxDist - dist) / 12 : 1;
    const gain = falloff * edgeFade;
    if (gain < 0.04) {
      return { gain: 0, pan: 0, cutoff: 1200, wet: 0, skip: true };
    }
    const pan = clamp((dx * this.rightX + dz * this.rightZ) / Math.max(9, dist), -0.82, 0.82);
    const distT = clamp((dist - 7) / 48, 0, 1);
    const cutoff = 18000 - distT * 15800; // air absorption darkening
    const wet = clamp(baseWet + distT * 0.28, 0, 0.72);
    return { gain, pan, cutoff, wet, skip: false };
  }

  private canPlay(key: string, minIntervalMs: number, priority = false): boolean {
    if (!this.ctx || !this.sfxDryBus || this.muted) return false;
    if (!priority && this.activeVoices >= this.maxVoices) return false;
    const now = performance.now();
    const prev = this.cooldowns.get(key);
    if (prev !== undefined && now - prev < minIntervalMs) return false;
    this.cooldowns.set(key, now);
    return true;
  }

  private createVoiceOutput(
    sp: SpatialParams,
    lifeSec: number,
    options?: { ui?: boolean; drive?: 'none' | 'soft' | 'hard' }
  ): { in: AudioNode; dry: GainNode } | null {
    const ctx = this.ctx;
    if (!ctx || !this.sfxDryBus || !this.reverbSend || !this.uiBus) return null;

    const dry = ctx.createGain();
    dry.gain.value = sp.gain;

    let entry: AudioNode = dry;
    const cleanupNodes: AudioNode[] = [dry];

    if (options?.drive && options.drive !== 'none') {
      const shaper = ctx.createWaveShaper();
      shaper.curve = options.drive === 'hard' ? this.hardDriveCurve : this.softDriveCurve;
      shaper.oversample = '2x';
      shaper.connect(entry);
      entry = shaper;
      cleanupNodes.push(shaper);
    }

    if (!options?.ui && sp.cutoff < 17000) {
      const airLp = ctx.createBiquadFilter();
      airLp.type = 'lowpass';
      airLp.frequency.value = sp.cutoff;
      airLp.Q.value = 0.55;
      airLp.connect(entry);
      entry = airLp;
      cleanupNodes.push(airLp);
    }

    if (options?.ui) {
      dry.connect(this.uiBus);
    } else if (Math.abs(sp.pan) > 0.03 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = sp.pan;
      dry.connect(panner);
      panner.connect(this.sfxDryBus);
      cleanupNodes.push(panner);
      if (sp.wet > 0.01) {
        const wetGain = ctx.createGain();
        wetGain.gain.value = sp.wet;
        panner.connect(wetGain);
        wetGain.connect(this.reverbSend);
        cleanupNodes.push(wetGain);
      }
      this.trackVoiceCleanup(lifeSec, cleanupNodes);
      return { in: entry, dry };
    } else {
      dry.connect(this.sfxDryBus);
      if (sp.wet > 0.01) {
        const wetGain = ctx.createGain();
        wetGain.gain.value = sp.wet;
        dry.connect(wetGain);
        wetGain.connect(this.reverbSend);
        cleanupNodes.push(wetGain);
      }
    }

    this.trackVoiceCleanup(lifeSec, cleanupNodes);
    return { in: entry, dry };
  }

  private trackVoiceCleanup(lifeSec: number, nodesToDisconnect: AudioNode[]): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.activeVoices++;
    const ms = Math.max(80, Math.ceil((lifeSec + 0.08) * 1000));
    window.setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      for (const n of nodesToDisconnect) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    }, ms);
  }

  private noiseAt(
    dest: AudioNode,
    kind: 'white' | 'pink' | 'brown',
    delay: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    q: number,
    type: BiquadFilterType,
    vol: number,
    attack = 0.004,
    offset?: number
  ): void {
    const ctx = this.ctx;
    const buf =
      kind === 'pink' ? this.pinkBuffer : kind === 'brown' ? this.brownBuffer : this.whiteBuffer;
    if (!ctx || !buf) return;

    const t0 = ctx.currentTime + delay;
    const safeAtk = Math.min(attack, duration * 0.42);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(30, freqStart), t0);
    if (Math.abs(freqEnd - freqStart) > 1) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + duration);
    }
    filter.Q.value = q;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + safeAtk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);

    const startOffset = offset !== undefined ? offset % buf.duration : Math.random() * buf.duration;
    src.start(t0, startOffset);
    src.stop(t0 + duration + 0.03);
  }

  private oscAt(
    dest: AudioNode,
    delay: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    wave: OscillatorType,
    vol: number,
    attack = 0.004,
    filterLp?: number
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const t0 = ctx.currentTime + delay;
    const safeAtk = Math.min(attack, duration * 0.42);
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (Math.abs(freqEnd - freqStart) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + safeAtk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    if (filterLp) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(filterLp, t0);
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);

    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  private fmAt(
    dest: AudioNode,
    delay: number,
    carrierStart: number,
    carrierEnd: number,
    modFreq: number,
    modIndexStart: number,
    modIndexEnd: number,
    duration: number,
    vol: number,
    attack = 0.003,
    lpCutoff = 2800
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const t0 = ctx.currentTime + delay;
    const safeAtk = Math.min(attack, duration * 0.42);

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(Math.max(20, carrierStart), t0);
    if (Math.abs(carrierEnd - carrierStart) > 0.5) {
      carrier.frequency.exponentialRampToValueAtTime(Math.max(20, carrierEnd), t0 + duration);
    }

    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(Math.max(10, modFreq), t0);

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(Math.max(0.1, modIndexStart), t0);
    modGain.gain.exponentialRampToValueAtTime(Math.max(0.1, modIndexEnd), t0 + duration * 0.85);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lpCutoff;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + safeAtk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(lp);
    lp.connect(g);
    g.connect(dest);

    mod.start(t0);
    carrier.start(t0);
    mod.stop(t0 + duration + 0.03);
    carrier.stop(t0 + duration + 0.03);
  }

  private metallicPing(
    dest: AudioNode,
    delay: number,
    baseFreq: number,
    vol: number,
    duration: number
  ): void {
    // Inharmonic bell/steel plate partials
    const ratios = [1.0, 1.58, 2.34, 3.11];
    const weights = [0.45, 0.28, 0.17, 0.1];
    for (let i = 0; i < ratios.length; i++) {
      this.oscAt(
        dest,
        delay,
        baseFreq * ratios[i],
        baseFreq * ratios[i] * 0.992,
        duration * (1 - i * 0.14),
        'sine',
        vol * weights[i],
        0.002
      );
    }
  }

  // ===================== CONTINUOUS PLAYER LASER BEAM =====================

  private ensureLaserRig(): LaserRig | null {
    if (this.laserRig) return this.laserRig;
    const ctx = this.ctx;
    if (!ctx || !this.sfxDryBus || !this.reverbSend || !this.pinkBuffer) return null;

    const bus = ctx.createGain();
    bus.gain.value = 0.0001;

    const wetSend = ctx.createGain();
    wetSend.gain.value = 0.14;
    bus.connect(this.sfxDryBus);
    bus.connect(wetSend);
    wetSend.connect(this.reverbSend);

    // Coherent harmonic beam core (clean sine/soft-triangle stack, NO sawtooth machine-gunning)
    const coreGain = ctx.createGain();
    coreGain.gain.value = 0.42;

    const coreLp = ctx.createBiquadFilter();
    coreLp.type = 'lowpass';
    coreLp.frequency.value = 1350;
    coreLp.Q.value = 0.9;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 185;

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 371.4; // subtle warm octave chorus

    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.value = 555;
    const o3g = ctx.createGain();
    o3g.gain.value = 0.18;

    const o2g = ctx.createGain();
    o2g.gain.value = 0.34;

    // Gentle living energy shimmer (slow LFO drift, NOT rapid clicking modulation)
    const lfo1 = ctx.createOscillator();
    lfo1.type = 'sine';
    lfo1.frequency.value = 4.6;
    const lfo1g = ctx.createGain();
    lfo1g.gain.value = 3.2;

    const lfo2 = ctx.createOscillator();
    lfo2.type = 'sine';
    lfo2.frequency.value = 11.4;
    const lfo2g = ctx.createGain();
    lfo2g.gain.value = 1.8;

    lfo1.connect(lfo1g);
    lfo1g.connect(osc1.frequency);
    lfo1g.connect(osc2.frequency);
    lfo2.connect(lfo2g);
    lfo2g.connect(osc3.frequency);

    osc1.connect(coreLp);
    osc2.connect(o2g);
    o2g.connect(coreLp);
    osc3.connect(o3g);
    o3g.connect(coreLp);
    coreLp.connect(coreGain);
    coreGain.connect(bus);

    // Ionized air sizzle along the focused lance
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.pinkBuffer;
    airSrc.loop = true;

    const sizzleFilter = ctx.createBiquadFilter();
    sizzleFilter.type = 'bandpass';
    sizzleFilter.frequency.value = 2800;
    sizzleFilter.Q.value = 2.6;

    const sizzleGain = ctx.createGain();
    sizzleGain.gain.value = 0.16;

    airSrc.connect(sizzleFilter);
    sizzleFilter.connect(sizzleGain);
    sizzleGain.connect(bus);

    // Contact plasma-sear hiss when beam is actively burning target/surface
    const hitSrc = ctx.createBufferSource();
    hitSrc.buffer = this.pinkBuffer;
    hitSrc.loop = true;

    const hitFilter = ctx.createBiquadFilter();
    hitFilter.type = 'bandpass';
    hitFilter.frequency.value = 3900;
    hitFilter.Q.value = 1.4;

    const hitGain = ctx.createGain();
    hitGain.gain.value = 0.0001;

    hitSrc.connect(hitFilter);
    hitFilter.connect(hitGain);
    hitGain.connect(bus);

    osc1.start();
    osc2.start();
    osc3.start();
    lfo1.start();
    lfo2.start();
    airSrc.start();
    hitSrc.start(ctx.currentTime, 0.7);

    this.laserRig = {
      bus,
      coreGain,
      sizzleGain,
      hitGain,
      sizzleFilter,
      osc1,
      osc2,
      osc3,
      lfo1,
      lfo2,
      airSrc,
      hitSrc,
      active: false,
    };
    return this.laserRig;
  }

  private stopLaserInternal(immediate: boolean): void {
    const rig = this.laserRig;
    if (!rig || !this.ctx) return;
    const now = this.ctx.currentTime;
    rig.active = false;
    this.holdParam(rig.bus.gain, now);
    this.holdParam(rig.hitGain.gain, now);
    if (immediate) {
      rig.bus.gain.setValueAtTime(0.0001, now);
      rig.hitGain.gain.setValueAtTime(0.0001, now);
      return;
    }
    rig.bus.gain.setTargetAtTime(0.0001, now, 0.035);
    rig.hitGain.gain.setTargetAtTime(0.0001, now, 0.025);
  }

  public updatePlayerLaser(active: boolean, hitting: boolean, widthMult = 1): void {
    if (!active || this.muted || !this.ctx || !this.sfxDryBus) {
      if (this.laserRig?.active) {
        this.stopLaserInternal(this.muted);
        if (!this.muted) this.playLaserShutdown();
      }
      return;
    }

    const rig = this.ensureLaserRig();
    if (!rig) return;
    const now = this.ctx.currentTime;
    const power = clamp(0.88 + (widthMult - 1) * 0.16, 0.85, 1.25);

    if (!rig.active) {
      rig.active = true;
      // Smooth optical ignition transient (plays ONCE when beam turns on)
      this.playLaserIgnition();
      rig.osc1.frequency.setTargetAtTime(192 * Math.min(1.12, power), now, 0.04);
      rig.osc2.frequency.setTargetAtTime(385.5 * Math.min(1.12, power), now, 0.04);
      rig.osc3.frequency.setTargetAtTime(576 * Math.min(1.12, power), now, 0.04);
    }

    rig.bus.gain.setTargetAtTime(0.29 * power, now, 0.028);
    rig.sizzleFilter.frequency.setTargetAtTime(hitting ? 3200 : 2550, now, 0.05);
    rig.sizzleGain.gain.setTargetAtTime(hitting ? 0.34 : 0.22, now, 0.04);
    rig.hitGain.gain.setTargetAtTime(hitting ? 0.32 : 0.0001, now, 0.035);
  }

  private playLaserIgnition(): void {
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.22), 0.22);
    if (!out) return;
    this.oscAt(out.in, 0, 1480, 420, 0.085, 'sine', 0.16, 0.003);
    this.oscAt(out.in, 0, 110, 198, 0.09, 'triangle', 0.16, 0.005, 700);
    this.noiseAt(out.in, 'pink', 0, 0.11, 5200, 2100, 1.8, 'bandpass', 0.22, 0.003);
  }

  private playLaserShutdown(): void {
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.2), 0.22);
    if (!out) return;
    this.oscAt(out.in, 0, 390, 96, 0.15, 'sine', 0.1, 0.004);
    this.noiseAt(out.in, 'pink', 0, 0.14, 2400, 680, 1.5, 'bandpass', 0.12, 0.005);
  }

  // ===================== PLAYER WEAPONS =====================

  public playWeapon(weapon: WeaponId): void {
    if (weapon === 'laser') {
      // Sustained laser is driven via updatePlayerLaser(); avoid machine-gun pulses
      this.updatePlayerLaser(true, false, 1);
      return;
    }
    if (!this.canPlay(`w_${weapon}`, weapon === 'plasma' ? 45 : 35, true)) return;

    const pitch = randRange(0.95, 1.05);

    switch (weapon) {
      case 'pistol': {
        // Tight kinetic/magnetic handgun crack + slide click
        const out = this.createVoiceOutput(this.getSpatial(undefined, 0.18), 0.28, { drive: 'soft' });
        if (!out) return;
        this.noiseAt(out.in, 'white', 0, 0.022, 3400 * pitch, 1400, 0.9, 'highpass', 0.34, 0.0015);
        this.noiseAt(out.in, 'pink', 0, 0.088, 2200 * pitch, 420, 1.1, 'bandpass', 0.42, 0.002);
        this.oscAt(out.in, 0, 210 * pitch, 56, 0.072, 'sine', 0.44, 0.002);
        this.oscAt(out.in, 0, 740 * pitch, 240, 0.038, 'triangle', 0.14, 0.002, 1800);
        // Subtle slide bolt clack
        this.noiseAt(out.in, 'white', 0.032, 0.024, 3800, 2100, 2.8, 'bandpass', 0.11, 0.001);
        break;
      }

      case 'shotgun': {
        // Heavy M41 breach cannon + visceral room tail + metallic pump-rack!
        const out = this.createVoiceOutput(this.getSpatial(undefined, 0.34), 0.65, { drive: 'hard' });
        if (!out) return;
        this.noiseAt(out.in, 'white', 0, 0.028, 2400 * pitch, 800, 0.7, 'highpass', 0.36, 0.0015);
        this.noiseAt(out.in, 'pink', 0, 0.26, 2800 * pitch, 240, 0.85, 'lowpass', 0.56, 0.002);
        this.noiseAt(out.in, 'brown', 0, 0.34, 680 * pitch, 110, 0.9, 'lowpass', 0.52, 0.003);
        this.oscAt(out.in, 0, 142 * pitch, 30, 0.22, 'sine', 0.64, 0.0025);
        // Iconic mechanical pump rack
        this.noiseAt(out.in, 'white', 0.21, 0.032, 2900, 1600, 3.2, 'bandpass', 0.16, 0.002);
        this.oscAt(out.in, 0.21, 620, 410, 0.036, 'triangle', 0.075, 0.002, 1400);
        this.noiseAt(out.in, 'white', 0.29, 0.038, 2100, 3100, 3.0, 'bandpass', 0.18, 0.002);
        this.oscAt(out.in, 0.29, 440, 720, 0.038, 'triangle', 0.085, 0.002, 1800);
        break;
      }

      case 'plasma': {
        // Superheated magnetic plasma carbine (heavy thwip/chug, NOT square beep!)
        const out = this.createVoiceOutput(this.getSpatial(undefined, 0.22), 0.28, { drive: 'soft' });
        if (!out) return;
        this.fmAt(out.in, 0, 380 * pitch, 98, 720 * pitch, 460, 45, 0.115, 0.34, 0.0025, 2200);
        this.noiseAt(out.in, 'pink', 0, 0.095, 3200 * pitch, 640, 1.5, 'bandpass', 0.28, 0.002);
        this.oscAt(out.in, 0, 155 * pitch, 52, 0.082, 'sine', 0.32, 0.002);
        this.noiseAt(out.in, 'white', 0.002, 0.022, 4600, 1900, 1.4, 'highpass', 0.14, 0.0015);
        break;
      }

      case 'cryo': {
        // Pressurized liquid-nitrogen canister launcher
        const out = this.createVoiceOutput(this.getSpatial(undefined, 0.26), 0.48);
        if (!out) return;
        this.oscAt(out.in, 0, 165 * pitch, 48, 0.14, 'sine', 0.36, 0.004);
        this.noiseAt(out.in, 'pink', 0, 0.28, 4200 * pitch, 1150, 1.8, 'bandpass', 0.34, 0.006);
        this.noiseAt(out.in, 'white', 0.02, 0.22, 5400, 2600, 1.0, 'highpass', 0.13, 0.008);
        // Valve clink
        this.oscAt(out.in, 0.004, 1680 * pitch, 1260, 0.045, 'sine', 0.07, 0.002);
        break;
      }

      case 'singularity': {
        // Deep graviton heavy ordnance cannon launch
        const out = this.createVoiceOutput(this.getSpatial(undefined, 0.38), 0.85, { drive: 'soft' });
        if (!out) return;
        this.oscAt(out.in, 0, 165 * pitch, 34, 0.56, 'sine', 0.56, 0.01);
        this.fmAt(out.in, 0, 260 * pitch, 48, 124, 340, 28, 0.52, 0.26, 0.008, 1200);
        this.noiseAt(out.in, 'brown', 0, 0.48, 620, 95, 1.2, 'lowpass', 0.44, 0.008);
        this.noiseAt(out.in, 'pink', 0.02, 0.26, 2600, 460, 2.2, 'bandpass', 0.22, 0.005);
        this.metallicPing(out.in, 0.01, 290 * pitch, 0.11, 0.38);
        break;
      }
    }
  }

  public playCryoDetonate(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.28, 12, 64);
    if (sp.skip || !this.canPlay('cryo_det', 85)) return;
    const out = this.createVoiceOutput(sp, 0.58);
    if (!out) return;
    const p = randRange(0.92, 1.08);
    this.noiseAt(out.in, 'white', 0, 0.04, 4800, 1800, 1.6, 'highpass', 0.26, 0.002);
    this.noiseAt(out.in, 'pink', 0, 0.44, 3600 * p, 620, 1.1, 'bandpass', 0.34, 0.005);
    this.oscAt(out.in, 0, 150 * p, 44, 0.18, 'sine', 0.28, 0.003);
    // Crisp shattering ice crystals
    const ice = [2240, 2890, 3560, 4310];
    for (let i = 0; i < ice.length; i++) {
      this.oscAt(out.in, 0.01 + i * 0.022, ice[i] * p, ice[i] * 0.96, 0.11, 'sine', 0.042, 0.002);
    }
  }

  public playVortexSpawn(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.42, 14, 72);
    if (sp.skip || !this.canPlay('vortex_spawn', 180, true)) return;
    const out = this.createVoiceOutput(sp, 1.35);
    if (!out) return;
    // Reverse-feeling dark gravitational suction swell
    this.noiseAt(out.in, 'pink', 0, 1.18, 180, 1650, 2.8, 'bandpass', 0.28, 0.85);
    this.oscAt(out.in, 0, 118, 46, 1.18, 'sine', 0.36, 0.42);
    this.fmAt(out.in, 0, 180, 74, 62, 40, 260, 1.15, 0.14, 0.7, 900);
  }

  public playVortexCollapse(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.48, 16, 78);
    if (sp.skip || !this.canPlay('vortex_boom', 120, true)) return;
    const out = this.createVoiceOutput(sp, 1.1, { drive: 'hard' });
    if (!out) return;
    this.oscAt(out.in, 0, 188, 24, 0.68, 'sine', 0.72, 0.004);
    this.noiseAt(out.in, 'brown', 0, 0.82, 920, 68, 0.9, 'lowpass', 0.62, 0.004);
    this.noiseAt(out.in, 'pink', 0, 0.46, 2600, 220, 1.1, 'bandpass', 0.38, 0.003);
    this.metallicPing(out.in, 0.015, 162, 0.16, 0.56);
  }

  /** A portal tearing open at the core: a crack, lightning finding it, then a long indrawn breath as the cloud goes */
  public playCorePortal(pos: AudioPos, heavy: boolean): void {
    const sp = this.getSpatial(pos, 0.6, 16, 90);
    if (sp.skip || !this.canPlay('core_portal', 140, true)) return;
    const out = this.createVoiceOutput(sp, 2.2, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.92, 1.08) * (heavy ? 0.72 : 1);
    this.noiseAt(out.in, 'white', 0, 0.1, 5200, 900, 1.2, 'bandpass', 0.26, 0.001);
    this.oscAt(out.in, 0, 190 * p, 44 * p, 0.4, 'sine', 0.4, 0.004);
    for (let i = 0; i < 7; i++) {
      const at = 0.06 + i * 0.09 + Math.random() * 0.05;
      this.noiseAt(out.in, 'white', at, randRange(0.025, 0.06), randRange(3800, 6800), 2200, 2.4, 'bandpass', randRange(0.1, 0.2), 0.001);
    }
    this.noiseAt(out.in, 'pink', 0.5, 1.35, 240 * p, 2900 * p, 2.2, 'bandpass', 0.34, 1.0);
    this.oscAt(out.in, 0.5, 50 * p, 160 * p, 1.35, 'sine', 0.32, 0.7);
  }

  /** The gulp as the last of an alien goes through and the portal snaps shut behind it */
  public playCoreGulp(pos: AudioPos, heavy: boolean): void {
    const sp = this.getSpatial(pos, 0.6, 16, 90);
    if (sp.skip || !this.canPlay('core_gulp', 90, true)) return;
    const out = this.createVoiceOutput(sp, 0.9, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.92, 1.08) * (heavy ? 0.75 : 1);
    this.oscAt(out.in, 0, 320 * p, 38 * p, 0.32, 'sine', 0.6, 0.004);
    this.noiseAt(out.in, 'pink', 0, 0.24, 2800, 260, 1.3, 'bandpass', 0.3, 0.003);
    this.metallicPing(out.in, 0.06, 236 * p, 0.12, 0.6);
  }

  /** Pieces of the core's rings snapping off and ringing on the plinth a moment later */
  public playCoreBreak(pos: AudioPos, pieces: number): void {
    const sp = this.getSpatial(pos, 0.55, 16, 90);
    if (sp.skip || !this.canPlay('core_break', 220, true)) return;
    const out = this.createVoiceOutput(sp, 2.1, { drive: 'soft' });
    if (!out) return;
    this.noiseAt(out.in, 'white', 0, 0.09, 6200, 2400, 1.4, 'bandpass', 0.3, 0.001);
    this.metallicPing(out.in, 0, randRange(640, 820), 0.16, 0.5);
    for (let i = 0; i < Math.min(4, pieces); i++) {
      const at = 0.78 + i * 0.13 + Math.random() * 0.06;
      this.metallicPing(out.in, at, randRange(300, 520), 0.15, 0.42);
      this.metallicPing(out.in, at + 0.3, randRange(420, 640), 0.06, 0.25);
      this.noiseAt(out.in, 'brown', at, 0.12, 700, 160, 0.9, 'lowpass', 0.26, 0.002);
    }
  }

  // ===================== TOWERS & TRAPS =====================

  /** Authentic rotary autocannon bark (was previously silent!). */
  public playSentryShot(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.16, 11, 56);
    if (sp.skip || !this.canPlay('sentry', 68)) return;
    const out = this.createVoiceOutput(sp, 0.18, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.92, 1.09);
    const vScale = tier === 3 ? 1.12 : tier === 2 ? 1.02 : 0.92;
    if (tier >= 3) {
      // Vulcan plasma-tipped heavy rotary burst
      this.fmAt(out.in, 0, 290 * p, 82, 540 * p, 340, 32, 0.085, 0.24 * vScale, 0.002, 1900);
    } else {
      this.oscAt(out.in, 0, 192 * p, 64, 0.056, 'sine', 0.28 * vScale, 0.0018);
    }
    this.noiseAt(out.in, 'white', 0, 0.018, 2800 * p, 1100, 0.9, 'highpass', 0.22 * vScale, 0.001);
    this.noiseAt(out.in, 'pink', 0, 0.068, 1750 * p, 340, 1.2, 'bandpass', 0.32 * vScale, 0.0018);
    // Tiny breech clink
    this.oscAt(out.in, 0.022, 1420 * p, 920, 0.018, 'triangle', 0.04, 0.001);
  }

  /** High-voltage electrical Tesla arc snap (no arcade sawtooth zap!). */
  public playArc(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.24, 12, 62);
    if (sp.skip || !this.canPlay('arc', 95)) return;
    const out = this.createVoiceOutput(sp, 0.32, { drive: 'hard' });
    if (!out) return;
    const p = randRange(0.9, 1.12);
    const bursts = Math.min(5, 2 + tier);
    for (let i = 0; i < bursts; i++) {
      const dt = i * randRange(0.018, 0.032);
      this.noiseAt(out.in, 'white', dt, 0.016, randRange(2800, 5600) * p, 1400, 3.2, 'bandpass', 0.28 - i * 0.035, 0.001);
      this.oscAt(out.in, dt, randRange(130, 220) * p, 95, 0.024, 'triangle', 0.14 - i * 0.015, 0.001, 900);
    }
    // Brief dying transformer discharge thump
    this.oscAt(out.in, 0, 120 * p, 58, 0.14, 'sine', 0.22, 0.003);
    this.noiseAt(out.in, 'pink', 0, 0.15, 2600, 820, 1.4, 'highpass', 0.12, 0.002);
  }

  /** Electric fence snap for upgraded barricade thorns. */
  public playBarricadeZap(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.16, 10, 46);
    if (sp.skip || !this.canPlay('bar_zap', 150)) return;
    const out = this.createVoiceOutput(sp, 0.16, { drive: 'hard' });
    if (!out) return;
    this.noiseAt(out.in, 'white', 0, 0.028, 4200, 1600, 3.6, 'bandpass', 0.24, 0.001);
    this.oscAt(out.in, 0, 180, 72, 0.055, 'triangle', 0.14, 0.002, 850);
  }

  /** Pressurized liquid-nitrogen floor vent (was previously silent!). */
  public playCryoVent(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.22, 11, 52);
    if (sp.skip || !this.canPlay('cryo_vent', 190)) return;
    const out = this.createVoiceOutput(sp, 0.72);
    if (!out) return;
    const p = randRange(0.92, 1.08);
    // Solenoid valve clack + rushing liquid-N2 mist
    this.noiseAt(out.in, 'white', 0, 0.02, 2600, 1200, 3.0, 'bandpass', 0.18, 0.001);
    this.noiseAt(out.in, 'pink', 0.01, 0.56, 3800 * p, 920, 1.4, 'bandpass', 0.26 + tier * 0.02, 0.03);
    this.noiseAt(out.in, 'white', 0.02, 0.42, 5200, 2400, 0.9, 'highpass', 0.08, 0.04);
    this.oscAt(out.in, 0.06, 2860 * p, 2620, 0.22, 'sine', 0.024, 0.02);
  }

  /** Heavy electromagnetic hypervelocity siege railgun. */
  public playRail(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.42, 16, 80);
    if (sp.skip || !this.canPlay('rail', 110, true)) return;
    const out = this.createVoiceOutput(sp, 0.92, { drive: 'hard' });
    if (!out) return;
    const p = randRange(0.95, 1.05);
    const punch = tier >= 3 ? 1.15 : 1.0;

    // Brief tight coil capacitor lead-in
    this.oscAt(out.in, 0, 460 * p, 1420 * p, 0.036, 'sine', 0.11, 0.008);
    // Supersonic ballistic crack
    const crack = 0.032;
    this.noiseAt(out.in, 'white', crack, 0.035, 3200 * p, 900, 0.7, 'highpass', 0.46 * punch, 0.0012);
    this.noiseAt(out.in, 'pink', crack, 0.34, 2400 * p, 180, 0.85, 'lowpass', 0.52 * punch, 0.002);
    this.noiseAt(out.in, 'brown', crack, 0.58, 520 * p, 78, 0.9, 'lowpass', 0.58 * punch, 0.003);
    // Sub punch
    this.oscAt(out.in, crack, 154 * p, 28, 0.36, 'sine', 0.66 * punch, 0.002);
    // Hollow steel barrel rail resonance
    this.metallicPing(out.in, crack + 0.005, 420 * p, 0.16, 0.42);
  }

  /** Heavy industrial pneumatic spike impale grate. */
  public playSpikes(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.22, 10, 48);
    if (sp.skip || !this.canPlay('spikes', 90)) return;
    const out = this.createVoiceOutput(sp, 0.38, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.93, 1.08);
    // Pneumatic piston rush
    this.noiseAt(out.in, 'pink', 0, 0.085, 2900 * p, 1100, 1.6, 'bandpass', 0.28, 0.004);
    // Heavy steel impale thud + grate clang
    const slam = 0.038;
    this.oscAt(out.in, slam, 138 * p, 42, 0.14, 'sine', 0.38 + tier * 0.03, 0.002);
    this.noiseAt(out.in, 'white', slam, 0.035, 3600, 1300, 2.2, 'bandpass', 0.22, 0.0015);
    this.metallicPing(out.in, slam, 315 * p, 0.14, 0.22);
  }

  /** High-RPM tungsten sawblade launcher (replaces wrong spike sound!). */
  public playSawLaunch(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.24, 11, 56);
    if (sp.skip || !this.canPlay('saw_launch', 95)) return;
    const out = this.createVoiceOutput(sp, 0.45, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.94, 1.07);
    // Pneumatic eject chunk
    this.oscAt(out.in, 0, 175 * p, 62, 0.08, 'sine', 0.3, 0.002);
    this.noiseAt(out.in, 'pink', 0, 0.11, 2100 * p, 720, 1.5, 'bandpass', 0.28, 0.002);
    // Spinning steel disc metallic zhing!
    this.fmAt(out.in, 0.015, 760 * p, 1380 * p, 240, 220, 65, 0.22 + tier * 0.02, 0.14, 0.008, 4200);
    this.metallicPing(out.in, 0.012, 920 * p, 0.1, 0.26);
    this.noiseAt(out.in, 'white', 0.02, 0.18, 4600 * p, 2400, 2.6, 'bandpass', 0.11, 0.01);
  }

  /** Crisp metallic bite when a sawblade shreds armor or hits stone/steel. */
  public playSawHit(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.18, 10, 48);
    if (sp.skip || !this.canPlay('saw_hit', 75)) return;
    const out = this.createVoiceOutput(sp, 0.22);
    if (!out) return;
    const p = randRange(0.88, 1.16);
    this.metallicPing(out.in, 0, 1280 * p, 0.1, 0.14);
    this.noiseAt(out.in, 'white', 0, 0.055, 3800 * p, 1900, 3.2, 'bandpass', 0.18, 0.002);
  }

  /** Real roaring industrial flamethrower (replaces wrong cryo sound!). */
  public playFlamethrower(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.28, 12, 56);
    if (sp.skip || !this.canPlay('flame', 180)) return;
    const out = this.createVoiceOutput(sp, 0.78, { drive: 'soft' });
    if (!out) return;
    const ctx = this.ctx;
    if (!ctx || !this.pinkBuffer || !this.brownBuffer) return;
    const p = randRange(0.92, 1.08);
    const vol = 0.42 + tier * 0.04;

    // Pilot igniter *whump*
    this.oscAt(out.in, 0, 118 * p, 42, 0.16, 'sine', 0.28, 0.01);

    // Turbulent combustion roar (brown + pink noise with slow flame-flutter filter modulation)
    const now = ctx.currentTime;
    const dur = 0.66;
    const flameSrc = ctx.createBufferSource();
    flameSrc.buffer = this.brownBuffer;
    flameSrc.loop = true;

    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.pinkBuffer;
    airSrc.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(240 * p, now);
    bp.frequency.linearRampToValueAtTime(580 * p, now + 0.12);
    bp.frequency.exponentialRampToValueAtTime(220 * p, now + dur);
    bp.Q.value = 1.1;

    const flutter = ctx.createOscillator();
    flutter.type = 'sine';
    flutter.frequency.value = randRange(13, 19);
    const flutterDepth = ctx.createGain();
    flutterDepth.gain.value = 95;
    flutter.connect(flutterDepth);
    flutterDepth.connect(bp.frequency);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.055);
    g.gain.setValueAtTime(vol * 0.85, now + 0.28);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const airGain = ctx.createGain();
    airGain.gain.value = 0.46;

    flameSrc.connect(bp);
    airSrc.connect(airGain);
    airGain.connect(bp);
    bp.connect(g);
    g.connect(out.in);

    flameSrc.start(now, Math.random() * 1.5);
    airSrc.start(now, Math.random() * 2.0);
    flutter.start(now);
    flameSrc.stop(now + dur + 0.04);
    airSrc.stop(now + dur + 0.04);
    flutter.stop(now + dur + 0.04);
  }

  /** Clean focused industrial cutting-laser pulse (NO machine-gun sawtooth!). */
  public playCeilLaser(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.26, 12, 62);
    if (sp.skip || !this.canPlay('ceil_laser', 105)) return;
    const out = this.createVoiceOutput(sp, 0.34);
    if (!out) return;
    const p = randRange(0.94, 1.07) * (tier === 3 ? 0.9 : 1.0);
    // Clean coherent harmonic beam sweep
    this.oscAt(out.in, 0, 1260 * p, 420 * p, 0.21, 'sine', 0.14, 0.006);
    this.oscAt(out.in, 0, 630 * p, 240 * p, 0.22, 'triangle', 0.09, 0.008, 1600);
    // Crisp focused air-ionization hiss
    this.noiseAt(out.in, 'pink', 0, 0.21, 3600 * p, 1900, 2.4, 'bandpass', 0.18, 0.005);
    // Subtle thermal sear pop
    this.noiseAt(out.in, 'white', 0, 0.025, 4400, 2200, 1.8, 'highpass', 0.09, 0.002);
  }

  /** Hydraulic release & air rush as a ceiling crusher starts falling. */
  public playCrusherDrop(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.28, 12, 68);
    if (sp.skip || !this.canPlay('crusher_drop', 140, true)) return;
    const out = this.createVoiceOutput(sp, 0.42);
    if (!out) return;
    const p = randRange(0.94, 1.06);
    this.oscAt(out.in, 0, 260 * p, 92, 0.14, 'triangle', 0.12, 0.006, 900);
    this.noiseAt(out.in, 'pink', 0.01, 0.28, 2200, 420, 1.4, 'bandpass', 0.24, 0.012);
  }

  /** Colossal hydraulic ceiling slam timed to exact deck impact. */
  public playCrusher(pos?: AudioPos, tier = 1): void {
    const sp = this.getSpatial(pos, 0.44, 15, 74);
    if (sp.skip || !this.canPlay('crusher', 140, true)) return;
    const out = this.createVoiceOutput(sp, 0.95, { drive: 'hard' });
    if (!out) return;
    const p = randRange(0.94, 1.05);
    const heavy = 1 + (tier - 1) * 0.09;

    // Seismic steel-on-deck KA-THOOM right on impact
    const slam = 0.006;
    this.oscAt(out.in, slam, 96 * p, 22, 0.56, 'sine', 0.72 * heavy, 0.003);
    this.noiseAt(out.in, 'brown', slam, 0.62, 640 * p, 82, 0.9, 'lowpass', 0.62 * heavy, 0.003);
    this.noiseAt(out.in, 'pink', slam, 0.28, 1650, 290, 1.4, 'bandpass', 0.34, 0.002);
    // Heavy steel crush-plate clang
    this.metallicPing(out.in, slam, 188 * p, 0.22, 0.48);
  }

  // ===================== COMBAT IMPACTS & ENEMIES =====================

  public playExplosion(pos?: AudioPos, size = 1): void {
    const sp = this.getSpatial(pos, 0.6, 20, 95);
    if (sp.skip || !this.canPlay('explosion', 70, true)) return;
    const out = this.createVoiceOutput(sp, 1.9, { drive: 'hard' });
    if (!out) return;
    const p = randRange(0.88, 1.08) / (0.7 + size * 0.3);
    this.noiseAt(out.in, 'white', 0, 0.05, 5200, 1400, 0.7, 'lowpass', 0.5, 0.001);
    this.oscAt(out.in, 0.004, 118 * p, 24, 0.75, 'sine', 0.85 * size, 0.003);
    this.noiseAt(out.in, 'brown', 0.004, 1.1, 1500 * p, 60, 0.6, 'lowpass', 0.8 * size, 0.004);
    this.noiseAt(out.in, 'pink', 0.05, 1.6, 480, 110, 0.5, 'lowpass', 0.3 * size, 0.06);
    for (let i = 0; i < 4; i++) this.metallicPing(out.in, 0.25 + i * 0.17 + Math.random() * 0.1, randRange(700, 2100), 0.035, 0.12);
  }

  public playIgnite(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.4);
    if (sp.skip || !this.canPlay('ignite', 120)) return;
    const out = this.createVoiceOutput(sp, 1.4);
    if (!out) return;
    this.noiseAt(out.in, 'brown', 0, 0.55, 180, 1500, 0.8, 'lowpass', 0.6, 0.14);
    this.noiseAt(out.in, 'pink', 0.3, 1.0, 900, 260, 0.6, 'lowpass', 0.28, 0.12);
  }

  public playMagLaunch(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.42, 14, 74);
    if (sp.skip || !this.canPlay('mag', 90, true)) return;
    const out = this.createVoiceOutput(sp, 0.9, { drive: 'soft' });
    if (!out) return;
    this.oscAt(out.in, 0, 70, 420, 0.13, 'sawtooth', 0.3, 0.01, 1400);
    this.oscAt(out.in, 0.05, 150, 38, 0.32, 'sine', 0.7, 0.003);
    this.noiseAt(out.in, 'pink', 0.05, 0.3, 2400, 420, 1.0, 'bandpass', 0.42, 0.002);
    this.metallicPing(out.in, 0.055, 240, 0.2, 0.55);
  }

  public playRam(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.44, 14, 74);
    if (sp.skip || !this.canPlay('ram', 90, true)) return;
    const out = this.createVoiceOutput(sp, 1.1, { drive: 'hard' });
    if (!out) return;
    this.noiseAt(out.in, 'white', 0, 0.09, 1800, 4200, 1.2, 'bandpass', 0.26, 0.01);
    this.oscAt(out.in, 0.045, 124, 30, 0.4, 'sine', 0.75, 0.002);
    this.noiseAt(out.in, 'brown', 0.045, 0.36, 900, 120, 0.8, 'lowpass', 0.55, 0.002);
    this.metallicPing(out.in, 0.05, 156, 0.2, 0.5);
    this.noiseAt(out.in, 'white', 0.36, 0.55, 3600, 1500, 0.9, 'bandpass', 0.1, 0.05);
  }

  public playBodySlam(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.36);
    if (sp.skip || !this.canPlay('slam', 60)) return;
    const out = this.createVoiceOutput(sp, 0.5);
    if (!out) return;
    const p = randRange(0.85, 1.15);
    this.oscAt(out.in, 0, 130 * p, 42, 0.17, 'sine', 0.5, 0.002);
    this.noiseAt(out.in, 'brown', 0, 0.2, 760 * p, 150, 0.9, 'lowpass', 0.45, 0.002);
    this.noiseAt(out.in, 'pink', 0.015, 0.14, 1900 * p, 700, 2.4, 'bandpass', 0.2, 0.004);
  }

  /** A screech that drops away down a shaft */
  public playAlienFall(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.75, 16, 80);
    if (sp.skip || !this.canPlay('fall', 90)) return;
    const out = this.createVoiceOutput(sp, 1.6, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.85, 1.2);
    this.fmAt(out.in, 0, 980 * p, 190 * p, 73, 420, 90, 1.25, 0.34, 0.02, 2600);
    this.noiseAt(out.in, 'pink', 0, 1.1, 2600, 400, 1.6, 'bandpass', 0.16, 0.03);
  }

  /** Big, slow, non-positional hits for cinematics */
  /** A heavy body goes into water: slap, hollow gulp as the hole closes, then spray raining back */
  public playWaterSplash(pos: AudioPos, size: number): void {
    const sp = this.getSpatial(pos, 0.5, 15, 78);
    if (sp.skip || !this.canPlay('water_splash', 70, true)) return;
    const out = this.createVoiceOutput(sp, 2.1, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.9, 1.12) / (0.6 + size * 0.4);
    const v = Math.min(1.25, 0.65 + size * 0.35);
    this.noiseAt(out.in, 'white', 0, 0.09, 5200, 1500, 0.7, 'lowpass', 0.4 * v, 0.001);
    this.oscAt(out.in, 0, 150 * p, 46 * p, 0.2, 'sine', 0.55 * v, 0.002);
    this.noiseAt(out.in, 'pink', 0.012, 0.62, 2600 * p, 620 * p, 0.7, 'lowpass', 0.5 * v, 0.03);
    this.noiseAt(out.in, 'white', 0.05, 0.85, 3300, 5600, 0.8, 'bandpass', 0.2 * v, 0.2);
    // The hole closes over and the jet comes up
    this.oscAt(out.in, 0.2 + 0.08 * size, 118 * p, 290 * p, 0.17, 'sine', 0.36 * v, 0.03);
    this.noiseAt(out.in, 'pink', 0.27 + 0.08 * size, 0.38, 900 * p, 2100 * p, 1.1, 'bandpass', 0.24 * v, 0.05);
    // Drops
    const n = 7 + Math.round(size * 5);
    for (let i = 0; i < n; i++) {
      const f = randRange(520, 1500) * p;
      this.oscAt(out.in, randRange(0.6, 1.55), f, f * randRange(1.35, 1.9), randRange(0.03, 0.07), 'sine', randRange(0.02, 0.06) * v, 0.004);
    }
    this.noiseAt(out.in, 'pink', 0.6, 1.35, 3800, 1500, 0.9, 'bandpass', 0.2 * v, 0.5);
  }

  /** A body slaps into lava: a thick low plop, a whoosh of flame, then sizzle, crackle and fat bubbles */
  public playLavaPlunge(pos: AudioPos, size: number): void {
    const sp = this.getSpatial(pos, 0.48, 16, 82);
    if (sp.skip || !this.canPlay('lava_plunge', 70, true)) return;
    const out = this.createVoiceOutput(sp, 3.3, { drive: 'soft' });
    if (!out) return;
    const p = randRange(0.88, 1.1) / (0.6 + size * 0.4);
    const v = Math.min(1.25, 0.65 + size * 0.35);
    this.oscAt(out.in, 0, 108 * p, 30, 0.34, 'sine', 0.75 * v, 0.004);
    this.noiseAt(out.in, 'brown', 0, 0.42, 900 * p, 130, 0.9, 'lowpass', 0.62 * v, 0.004);
    this.noiseAt(out.in, 'pink', 0.02, 0.3, 720 * p, 260, 2.2, 'bandpass', 0.34 * v, 0.02);
    // Catches fire
    this.noiseAt(out.in, 'brown', 0.05, 1.15, 260, 1900, 0.7, 'lowpass', 0.62 * v, 0.2);
    this.noiseAt(out.in, 'pink', 0.3, 2.4, 1100, 320, 0.6, 'lowpass', 0.34 * v, 0.8);
    // Sizzle
    this.noiseAt(out.in, 'white', 0.03, 1.6, 7200, 3800, 1.3, 'bandpass', 0.2 * v, 0.06);
    this.noiseAt(out.in, 'white', 0.35, 2.7, 5600, 3000, 1.1, 'bandpass', 0.24 * v, 1.0);
    for (let i = 0; i < 9; i++) {
      this.noiseAt(out.in, 'white', randRange(0.25, 2.6), randRange(0.012, 0.035), randRange(1800, 5200), 1200, 3, 'bandpass', randRange(0.08, 0.22) * v, 0.001);
    }
    // Slow bubbles
    for (let i = 0; i < 4; i++) {
      const f = randRange(58, 105) * p;
      this.oscAt(out.in, 0.55 + i * 0.5 + randRange(0, 0.2), f, f * 2.1, 0.13, 'sine', randRange(0.16, 0.28) * v, 0.03);
    }
  }

  public playCineSting(name: 'boom' | 'riser' | 'ping' | 'power' | 'roar' | 'title' | 'glitch' | 'rumble', heavy = false): void {
    if (!this.canPlay('cine-' + name, 120, true)) return;
    const out = this.createVoiceOutput({ gain: 1, pan: 0, cutoff: 20000, wet: 0.7, skip: false }, 9, { drive: name === 'roar' ? 'soft' : 'none' });
    if (!out) return;
    const o = out.in;
    switch (name) {
      case 'boom':
        this.oscAt(o, 0, 74, 25, 1.9, 'sine', heavy ? 0.9 : 0.6, 0.004);
        this.noiseAt(o, 'brown', 0, 1.5, 420, 50, 0.7, 'lowpass', heavy ? 0.7 : 0.4, 0.005);
        this.metallicPing(o, 0.02, 92, 0.16, 2.6);
        this.metallicPing(o, 0.05, 137, 0.08, 3.2);
        break;
      case 'riser':
        this.oscAt(o, 0, 80, 460, 3.6, 'sawtooth', 0.09, 1.4, 1200);
        this.oscAt(o, 0, 84.6, 492, 3.6, 'sawtooth', 0.08, 1.4, 1200);
        this.noiseAt(o, 'pink', 0, 3.7, 300, 3800, 1.6, 'bandpass', 0.22, 1.5);
        break;
      case 'ping':
        this.oscAt(o, 0, 1180, 1170, 0.5, 'sine', 0.2, 0.002);
        break;
      case 'power':
        this.oscAt(o, 0, 42, 120, 1.4, 'sawtooth', 0.16, 0.2, 700);
        this.noiseAt(o, 'white', 0.02, 0.05, 3000, 1500, 2, 'bandpass', 0.3, 0.001);
        this.metallicPing(o, 0.03, 310, 0.14, 0.7);
        [659, 988].forEach((f, i) => this.oscAt(o, 0.7 + i * 0.13, f, f, 0.24, 'triangle', 0.12, 0.005));
        break;
      case 'roar': {
        const k = heavy ? 0.55 : 1;
        this.fmAt(o, 0, 420 * k, 130 * k, 61 * k, 380, 120, heavy ? 2.6 : 1.5, 0.5, 0.06, 2200);
        this.fmAt(o, 0.08, 940 * k, 260 * k, 113 * k, 620, 90, heavy ? 2.2 : 1.2, 0.3, 0.05, 3200);
        this.noiseAt(o, 'pink', 0, heavy ? 2.6 : 1.5, 1900 * k, 420 * k, 1.1, 'bandpass', 0.42, 0.08);
        this.oscAt(o, 0, 66, 30, 1.8, 'sine', 0.6, 0.02);
        break;
      }
      case 'title':
        this.oscAt(o, 0, 55, 54, 6.8, 'sine', 0.5, 1.6);
        [110, 164.8, 220, 233.1, 440].forEach((f, i) => this.oscAt(o, i * 0.5, f, f * 0.997, 6.4 - i * 0.4, 'triangle', 0.075 - i * 0.008, 2.2));
        this.noiseAt(o, 'pink', 0, 6, 600, 220, 0.8, 'lowpass', 0.09, 2);
        break;
      case 'glitch':
        for (let i = 0; i < 6; i++) this.oscAt(o, i * 0.04, 200 + Math.random() * 2400, 90, 0.035, 'square', 0.08, 0.002);
        break;
      case 'rumble':
        this.noiseAt(o, 'brown', 0, 8, 90, 70, 0.6, 'lowpass', 0.85, 2.2);
        this.oscAt(o, 0, 38, 37, 7.6, 'sine', 0.4, 2);
        break;
    }
  }

  public playGrenadeThrow(): void {
    if (!this.canPlay('nade', 100)) return;
    const out = this.createVoiceOutput({ gain: 0.8, pan: 0.1, cutoff: 18000, wet: 0.15, skip: false }, 0.5);
    if (!out) return;
    this.oscAt(out.in, 0, 220, 70, 0.12, 'triangle', 0.4, 0.002);
    this.noiseAt(out.in, 'pink', 0, 0.16, 900, 2600, 1.1, 'bandpass', 0.25, 0.01);
    this.metallicPing(out.in, 0.02, 1240, 0.05, 0.1);
  }

  public playCasing(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.22, 5, 26);
    if (sp.skip || !this.canPlay('casing', 48)) return;
    const out = this.createVoiceOutput(sp, 0.25);
    if (!out) return;
    this.metallicPing(out.in, 0, randRange(2900, 4300), 0.06, 0.11);
  }

  public playSentryDry(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.3, 16, 80);
    if (sp.skip || !this.canPlay('dry', 200)) return;
    const out = this.createVoiceOutput(sp, 0.9);
    if (!out) return;
    for (let i = 0; i < 3; i++) this.noiseAt(out.in, 'white', i * 0.09, 0.025, 3200, 1800, 2, 'bandpass', 0.3, 0.001);
    this.oscAt(out.in, 0.3, 880, 880, 0.09, 'square', 0.07, 0.004, 2400);
    this.oscAt(out.in, 0.44, 660, 660, 0.14, 'square', 0.07, 0.004, 2400);
  }

  public playSentryReload(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.3, 14, 70);
    if (sp.skip || !this.canPlay('reload', 90)) return;
    const out = this.createVoiceOutput(sp, 0.9);
    if (!out) return;
    this.noiseAt(out.in, 'white', 0, 0.05, 2600, 1300, 1.8, 'bandpass', 0.35, 0.002);
    this.metallicPing(out.in, 0.01, 520, 0.12, 0.12);
    this.noiseAt(out.in, 'pink', 0.18, 0.14, 1200, 2600, 1.6, 'bandpass', 0.22, 0.05);
    this.noiseAt(out.in, 'white', 0.36, 0.05, 3400, 1500, 1.8, 'bandpass', 0.42, 0.001);
    this.metallicPing(out.in, 0.365, 760, 0.14, 0.16);
    this.oscAt(out.in, 0.5, 620, 1240, 0.12, 'sine', 0.12, 0.01);
  }

  public playComboSting(level: number): void {
    if (!this.canPlay('combo', 160)) return;
    const out = this.createVoiceOutput({ gain: 1, pan: 0, cutoff: 20000, wet: 0, skip: false }, 0.9, { ui: true });
    if (!out) return;
    const base = 392 * Math.pow(2, Math.min(4, level) / 12);
    [0, 4, 7, 12].slice(0, 2 + Math.min(2, level)).forEach((st, i) => {
      const f = base * Math.pow(2, st / 12);
      this.oscAt(out.in, i * 0.055, f, f, 0.26, 'triangle', 0.13, 0.004);
      this.oscAt(out.in, i * 0.055, f * 2, f * 2, 0.16, 'sine', 0.05, 0.004);
    });
  }

  /** The hull settling, pipes knocking, valves letting go: never the same twice */
  public playHullNoise(pos: AudioPos): void {
    if (!this.canPlay('hull', 1200)) return;
    const out = this.createVoiceOutput(this.getSpatial(pos, 0.85, 16), 4);
    if (!out) return;
    const o = out.in;
    const r = Math.random();
    if (r < 0.4) {
      // Long groan of bending plate
      const f = randRange(58, 96);
      this.fmAt(o, 0, f, f * randRange(0.7, 1.25), f * 0.52, 90, 30, randRange(1.4, 2.6), 0.16, 0.5, 620);
      this.noiseAt(o, 'brown', 0.1, 1.8, 420, 160, 2.4, 'bandpass', 0.12, 0.5);
    } else if (r < 0.7) {
      const n = 2 + Math.floor(Math.random() * 4);
      let t = 0;
      for (let i = 0; i < n; i++) {
        this.metallicPing(o, t, randRange(150, 260), 0.1 * Math.pow(0.8, i), 0.5);
        t += randRange(0.12, 0.5);
      }
    } else {
      this.noiseAt(o, 'white', 0, randRange(0.5, 1.3), 5200, 2600, 0.8, 'bandpass', 0.1, 0.03);
      this.noiseAt(o, 'pink', 0, 0.25, 900, 500, 1.2, 'bandpass', 0.08, 0.01);
    }
  }

  /** A hull plate section groans, tears and is thrown into the room, with something wet behind it */
  public playBreachOpen(pos: AudioPos): void {
    if (!this.canPlay('breach', 0, true)) return;
    // Heard all over the sector: it tells the player where to look
    const sp = this.getSpatial(pos, 0.8, 34, 400);
    if (sp.skip) return;
    const out = this.createVoiceOutput(sp, 4, { drive: 'soft' });
    if (!out) return;
    const o = out.in;
    this.fmAt(o, 0, 62, 118, 41, 60, 220, 0.62, 0.32, 0.12, 900);
    for (let i = 0; i < 6; i++) this.metallicPing(o, i * 0.09, randRange(170, 420), 0.07, 0.2);
    const t = 0.55;
    this.noiseAt(o, 'white', t, 0.09, 6200, 1500, 0.7, 'lowpass', 0.6, 0.001);
    this.oscAt(o, t, 96, 22, 1.1, 'sine', 0.95, 0.003);
    this.noiseAt(o, 'brown', t, 1.6, 1700, 70, 0.6, 'lowpass', 0.85, 0.004);
    // Skin ripping, then plates landing
    for (let i = 0; i < 5; i++) this.noiseAt(o, 'pink', t + 0.05 + i * 0.075, 0.1, randRange(1500, 2600), 500, 2.6, 'bandpass', 0.28, 0.004);
    for (let i = 0; i < 8; i++) this.metallicPing(o, t + 0.5 + i * 0.14 + Math.random() * 0.12, randRange(130, 520), 0.12 * Math.pow(0.84, i), 0.45);
    this.fmAt(o, t + 0.25, 340, 150, 47, 260, 60, 1.5, 0.2, 0.1, 1800);
  }

  /** Something calling to something else, a few rooms away */
  public playFarCall(pos: AudioPos): void {
    if (!this.canPlay('farcall', 2500)) return;
    const sp = this.getSpatial(pos, 1, 24, 120);
    if (sp.skip) return;
    const out = this.createVoiceOutput({ ...sp, cutoff: Math.min(sp.cutoff, 2400), wet: 1 }, 3.4);
    if (!out) return;
    const f = randRange(520, 860);
    this.fmAt(out.in, 0, f, f * 0.45, f * 0.13, 260, 60, 0.9, 0.16, 0.08, 2200);
    if (Math.random() < 0.6) this.fmAt(out.in, 0.75, f * 1.18, f * 0.4, f * 0.17, 300, 50, 1.1, 0.14, 0.05, 2200);
  }

  /** PATCH walks on two small rubber feet with very audible servos */
  public playFootstep(left: boolean, weight: number): void {
    if (!this.canPlay('step', 55)) return;
    const out = this.createVoiceOutput({ gain: 1, pan: left ? -0.08 : 0.08, cutoff: 9000, wet: 0.22, skip: false }, 0.3);
    if (!out) return;
    // He runs on quick short steps, so each one is quieter than a single stomp
    const v = 0.25 + 0.55 * Math.min(1.2, weight);
    this.oscAt(out.in, 0, randRange(118, 138), 58, 0.07, 'sine', 0.13 * v, 0.002);
    this.noiseAt(out.in, 'pink', 0, 0.045, 1500, 600, 1, 'bandpass', 0.075 * v, 0.002);
    this.metallicPing(out.in, 0.004, left ? 286 : 318, 0.012 * v, 0.12);
    this.oscAt(out.in, 0.05, 620, left ? 780 : 720, 0.07, 'triangle', 0.007 * v, 0.02, 1800);
  }

  /** Two-tone deck klaxon, for when the core is in real trouble */
  public playKlaxon(): void {
    if (!this.canPlay('klaxon', 1500, true)) return;
    const out = this.createVoiceOutput({ gain: 1, pan: 0, cutoff: 5200, wet: 0.5, skip: false }, 1.4);
    if (!out) return;
    this.oscAt(out.in, 0, 466, 466, 0.34, 'square', 0.05, 0.01, 1500);
    this.oscAt(out.in, 0.38, 349, 349, 0.42, 'square', 0.05, 0.01, 1300);
  }

  public playPlayerClaw(): void {
    if (!this.canPlay('claw', 120, true)) return;
    const out = this.createVoiceOutput({ gain: 1, pan: 0, cutoff: 18000, wet: 0.2, skip: false }, 0.5, { drive: 'soft' });
    if (!out) return;
    for (let i = 0; i < 3; i++) this.noiseAt(out.in, 'white', i * 0.028, 0.07, 4200 - i * 700, 1700, 2.2, 'bandpass', 0.3, 0.002);
    this.metallicPing(out.in, 0.01, 330, 0.16, 0.2);
    this.oscAt(out.in, 0, 140, 50, 0.14, 'sine', 0.4, 0.002);
  }

  public playPlayerDown(): void {
    const out = this.createVoiceOutput({ gain: 1, pan: 0, cutoff: 18000, wet: 0.3, skip: false }, 2.4);
    if (!out) return;
    this.oscAt(out.in, 0, 540, 38, 1.5, 'sawtooth', 0.22, 0.01, 1300);
    this.oscAt(out.in, 0.02, 320, 24, 1.8, 'square', 0.1, 0.01, 700);
    this.noiseAt(out.in, 'pink', 0, 0.5, 3000, 300, 0.8, 'bandpass', 0.25, 0.005);
  }

  public playPlayerReboot(): void {
    const out = this.createVoiceOutput({ gain: 1, pan: 0, cutoff: 18000, wet: 0.25, skip: false }, 1.6);
    if (!out) return;
    this.oscAt(out.in, 0, 60, 480, 0.7, 'sawtooth', 0.14, 0.05, 1500);
    [523, 659, 784, 1046].forEach((f, i) => this.oscAt(out.in, 0.55 + i * 0.09, f, f, 0.2, 'triangle', 0.14, 0.004));
  }

  public playAlienHit(crit: boolean): void {
    if (!this.canPlay(crit ? 'hit_crit' : 'hit', crit ? 55 : 52)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.08), 0.16, { ui: true });
    if (!out) return;
    const p = randRange(0.92, 1.12);
    // Subtle chitin tick
    this.noiseAt(out.in, 'pink', 0, 0.032, crit ? 2800 : 1200 * p, 420, 1.6, 'bandpass', crit ? 0.14 : 0.09, 0.002);
    this.oscAt(out.in, 0, (crit ? 260 : 175) * p, 88, 0.042, 'sine', crit ? 0.1 : 0.065, 0.002);
    if (crit) {
      // Crisp non-arcade weakpoint confirm harmonic
      this.oscAt(out.in, 0, 1320 * p, 1280 * p, 0.085, 'sine', 0.085, 0.002);
    }
  }

  public playAlienDie(heavy: boolean, pos?: AudioPos): void {
    const sp = this.getSpatial(pos, heavy ? 0.34 : 0.2, 12, 60);
    if (sp.skip || !this.canPlay(heavy ? 'die_heavy' : 'die', heavy ? 90 : 58, heavy)) return;
    const out = this.createVoiceOutput(sp, heavy ? 0.72 : 0.36, { drive: heavy ? 'soft' : 'none' });
    if (!out) return;
    const p = randRange(0.88, 1.12);
    if (heavy) {
      this.oscAt(out.in, 0, 132 * p, 28, 0.52, 'sine', 0.52, 0.005);
      this.noiseAt(out.in, 'brown', 0, 0.55, 620, 95, 1.0, 'lowpass', 0.46, 0.005);
      this.noiseAt(out.in, 'pink', 0.02, 0.38, 1450 * p, 320, 1.8, 'bandpass', 0.28, 0.008);
    } else {
      // Wet organic carapace pop
      this.oscAt(out.in, 0, 220 * p, 64, 0.16, 'sine', 0.22, 0.003);
      this.noiseAt(out.in, 'pink', 0, 0.18, 1800 * p, 380, 1.8, 'bandpass', 0.22, 0.003);
    }
  }

  public playAlienLeap(pos: AudioPos, isLaunch: boolean): void {
    const sp = this.getSpatial(pos, isLaunch ? 0.18 : 0.14, 10, 48);
    if (sp.skip || !this.canPlay(isLaunch ? 'alien_leap' : 'alien_land', isLaunch ? 170 : 190)) return;
    const out = this.createVoiceOutput(sp, 0.22);
    if (!out) return;
    const p = randRange(0.9, 1.15);
    if (isLaunch) {
      this.noiseAt(out.in, 'pink', 0, 0.14, 900 * p, 2600 * p, 2.1, 'bandpass', 0.24, 0.006);
      this.oscAt(out.in, 0, 190 * p, 420 * p, 0.11, 'triangle', 0.11, 0.004);
    } else {
      this.oscAt(out.in, 0, 118 * p, 48, 0.09, 'sine', 0.18, 0.003);
      this.noiseAt(out.in, 'brown', 0, 0.08, 420, 120, 1.2, 'lowpass', 0.14, 0.002);
    }
  }

  public playAlienCharge(pos: AudioPos, windup: boolean): void {
    const sp = this.getSpatial(pos, windup ? 0.26 : 0.32, 12, 58);
    if (sp.skip || !this.canPlay(windup ? 'alien_charge_w' : 'alien_charge', 280, true)) return;
    const out = this.createVoiceOutput(sp, windup ? 0.42 : 0.56, { drive: 'soft' });
    if (!out) return;
    if (windup) {
      this.oscAt(out.in, 0, 68, 126, 0.42, 'sawtooth', 0.18, 0.04);
      this.noiseAt(out.in, 'brown', 0, 0.4, 240, 520, 1.1, 'bandpass', 0.28, 0.05);
    } else {
      this.oscAt(out.in, 0, 110, 42, 0.36, 'sine', 0.45, 0.008);
      this.noiseAt(out.in, 'brown', 0, 0.38, 680, 140, 0.9, 'lowpass', 0.38, 0.006);
    }
  }

  public playAlienRally(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.38, 15, 72);
    if (sp.skip || !this.canPlay('alien_rally', 500, true)) return;
    const out = this.createVoiceOutput(sp, 0.72, { drive: 'soft' });
    if (!out) return;
    this.oscAt(out.in, 0, 290, 155, 0.68, 'sawtooth', 0.24, 0.04);
    this.oscAt(out.in, 0, 435, 228, 0.62, 'triangle', 0.18, 0.05);
    this.noiseAt(out.in, 'pink', 0, 0.65, 1600, 520, 2.4, 'bandpass', 0.26, 0.05);
  }

  public playAlienDrift(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.16, 10, 48);
    if (sp.skip || !this.canPlay('alien_drift', 200)) return;
    const out = this.createVoiceOutput(sp, 0.24);
    if (!out) return;
    const p = randRange(0.92, 1.14);
    this.oscAt(out.in, 0, 520 * p, 980 * p, 0.18, 'sine', 0.12, 0.01);
    this.noiseAt(out.in, 'white', 0, 0.16, 2200 * p, 4200 * p, 3.0, 'bandpass', 0.12, 0.01);
  }

  public playTowerHit(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.22, 11, 52);
    if (sp.skip || !this.canPlay('tower_hit', 140)) return;
    const out = this.createVoiceOutput(sp, 0.24);
    if (!out) return;
    const p = randRange(0.9, 1.12);
    this.metallicPing(out.in, 0, 340 * p, 0.12, 0.16);
    this.noiseAt(out.in, 'pink', 0, 0.075, 1400 * p, 380, 1.5, 'bandpass', 0.18, 0.002);
  }

  public playTowerDestroy(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.4, 14, 72);
    if (sp.skip || !this.canPlay('tower_destroy', 120, true)) return;
    const out = this.createVoiceOutput(sp, 0.85, { drive: 'hard' });
    if (!out) return;
    this.oscAt(out.in, 0, 140, 26, 0.48, 'sine', 0.62, 0.004);
    this.noiseAt(out.in, 'brown', 0, 0.62, 860, 88, 0.9, 'lowpass', 0.56, 0.003);
    this.noiseAt(out.in, 'pink', 0.01, 0.36, 2200, 340, 1.2, 'bandpass', 0.32, 0.004);
    this.metallicPing(out.in, 0.01, 240, 0.18, 0.45);
    this.metallicPing(out.in, 0.07, 520, 0.1, 0.3);
  }

  // ===================== UI, MOVEMENT, WAVE & STORY =====================

  public playBuild(): void {
    if (!this.canPlay('build', 60, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.16), 0.34, { ui: true });
    if (!out) return;
    // Heavy steel deck lock-down + servo confirm
    this.oscAt(out.in, 0, 145, 58, 0.12, 'sine', 0.28, 0.003);
    this.noiseAt(out.in, 'pink', 0, 0.065, 1600, 480, 1.8, 'bandpass', 0.16, 0.002);
    this.metallicPing(out.in, 0.01, 380, 0.06, 0.16);
    this.oscAt(out.in, 0.065, 540, 680, 0.09, 'sine', 0.085, 0.006);
  }

  public playSalvage(): void {
    if (!this.canPlay('build', 60, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.16), 0.34, { ui: true });
    if (!out) return;
    // Hydraulic unlock + metallic clink + scrap credit chime
    this.oscAt(out.in, 0, 320, 110, 0.13, 'triangle', 0.2, 0.003);
    this.noiseAt(out.in, 'pink', 0.01, 0.09, 1900, 520, 1.6, 'bandpass', 0.14, 0.002);
    this.metallicPing(out.in, 0.02, 520, 0.08, 0.14);
    this.oscAt(out.in, 0.075, 680, 880, 0.1, 'sine', 0.09, 0.005);
  }

  public playUpgrade(): void {
    if (!this.canPlay('upgrade', 70, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.18), 0.48, { ui: true });
    if (!out) return;
    // Sample-accurate scheduling (no setTimeout!)
    this.noiseAt(out.in, 'pink', 0, 0.055, 2200, 900, 2.0, 'bandpass', 0.1, 0.003);
    this.oscAt(out.in, 0, 392, 392, 0.16, 'sine', 0.11, 0.006);
    this.oscAt(out.in, 0.075, 587.33, 587.33, 0.22, 'sine', 0.12, 0.008);
    this.oscAt(out.in, 0.145, 783.99, 783.99, 0.32, 'sine', 0.1, 0.008);
  }

  public playWaveHorn(): void {
    if (!this.canPlay('wave_horn', 400, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.56), 1.7);
    if (!out) return;
    // Deep industrial shipboard brass horn (filtered smoothly, no raw sawtooth fizz)
    this.oscAt(out.in, 0, 73.42, 69.3, 1.35, 'sawtooth', 0.19, 0.14, 340);
    this.oscAt(out.in, 0, 110.0, 103.83, 1.35, 'triangle', 0.15, 0.16, 460);
    this.oscAt(out.in, 0, 146.83, 138.59, 1.25, 'sine', 0.1, 0.18);
    this.noiseAt(out.in, 'brown', 0, 1.45, 220, 88, 1.1, 'lowpass', 0.16, 0.16);
  }

  public playDash(): void {
    if (!this.canPlay('dash', 80, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.16), 0.28);
    if (!out) return;
    this.noiseAt(out.in, 'pink', 0, 0.2, 2200, 480, 1.4, 'bandpass', 0.28, 0.008);
    this.oscAt(out.in, 0, 180, 58, 0.13, 'sine', 0.2, 0.006);
  }

  public playDoubleJump(): void {
    if (!this.canPlay('double_jump', 70, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.16), 0.26);
    if (!out) return;
    this.noiseAt(out.in, 'pink', 0, 0.18, 1600, 3200, 1.6, 'bandpass', 0.24, 0.008);
    this.oscAt(out.in, 0, 240, 560, 0.12, 'triangle', 0.16, 0.005, 1100);
    this.oscAt(out.in, 0.02, 160, 92, 0.11, 'sine', 0.16, 0.005);
  }

  public playError(): void {
    if (!this.canPlay('error', 90, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.05), 0.24, { ui: true });
    if (!out) return;
    this.oscAt(out.in, 0, 210, 185, 0.075, 'triangle', 0.12, 0.004, 620);
    this.oscAt(out.in, 0.09, 168, 148, 0.1, 'triangle', 0.12, 0.004, 520);
  }

  public playUiClick(): void {
    if (!this.canPlay('ui_click', 45, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.02), 0.09, { ui: true });
    if (!out) return;
    this.oscAt(out.in, 0, 720, 520, 0.045, 'sine', 0.075, 0.002);
    this.noiseAt(out.in, 'pink', 0, 0.025, 3200, 1800, 2.2, 'bandpass', 0.045, 0.001);
  }

  public playDroneHatch(pos?: AudioPos): void {
    if (!this.canPlay('drone_hatch', 650, false)) return;
    const out = this.createVoiceOutput(this.getSpatial(pos, 0.24), 0.42);
    if (!out) return;
    this.noiseAt(out.in, 'pink', 0, 0.34, 620, 1180, 1.8, 'bandpass', 0.14, 0.03);
    this.oscAt(out.in, 0, 128, 182, 0.28, 'triangle', 0.08, 0.02, 540);
  }

  public playDronePickup(pos?: AudioPos): void {
    if (!this.canPlay('drone_pickup', 220, false)) return;
    const out = this.createVoiceOutput(this.getSpatial(pos, 0.18), 0.5);
    if (!out) return;
    // Four steel fingers close, then the winch takes the weight
    this.noiseAt(out.in, 'pink', 0, 0.05, 2200, 700, 1.4, 'bandpass', 0.16, 0.002);
    this.metallicPing(out.in, 0.004, 236, 0.09, 0.2);
    this.oscAt(out.in, 0, 118, 62, 0.1, 'sine', 0.16, 0.003);
    this.oscAt(out.in, 0.09, 74, 132, 0.34, 'sawtooth', 0.05, 0.05, 520);
  }

  public playDroneDeposit(pos?: AudioPos): void {
    if (!this.canPlay('drone_deposit', 240, false)) return;
    const out = this.createVoiceOutput(this.getSpatial(pos, 0.16), 0.36);
    if (!out) return;
    // The grapple springs open and the load goes down the chute
    this.metallicPing(out.in, 0, 310, 0.07, 0.16);
    this.oscAt(out.in, 0.03, 104, 48, 0.16, 'sine', 0.16, 0.005);
    this.noiseAt(out.in, 'pink', 0.02, 0.26, 1100, 320, 1.8, 'bandpass', 0.09, 0.01);
  }

  /** A carried body knocks against something, or grates along it. `force` runs from 0 to 1. */
  public playCarcassBump(pos: AudioPos | undefined, force: number): void {
    if (!this.canPlay('carcass_bump', 110, false)) return;
    const out = this.createVoiceOutput(this.getSpatial(pos, 0.16), 0.16 + force * 0.26);
    if (!out) return;
    this.oscAt(out.in, 0, 92 + force * 40, 46, 0.13, 'sine', 0.2, 0.004);
    this.noiseAt(out.in, 'pink', 0, 0.1 + force * 0.1, 900 + force * 700, 300, 1.6, 'bandpass', 0.12, 0.005);
  }

  // ===================== PATCH & RADIO COMMS =====================

  private dualChirp(
    dest: AudioNode,
    delay: number,
    f1Start: number,
    f1End: number,
    duration: number,
    ratio: number,
    vol: number
  ): void {
    this.oscAt(dest, delay, f1Start, f1End, duration, 'sine', vol, 0.006);
    this.oscAt(dest, delay + 0.004, f1Start * ratio, f1End * ratio, duration * 0.88, 'triangle', vol * 0.36, 0.006, 2800);
  }

  public playPatchChirp(mood: 'happy' | 'curious' | 'alert' | 'hurt'): void {
    if (!this.canPlay(`patch_${mood}`, mood === 'hurt' ? 220 : 140, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.08), 0.52, { ui: true });
    if (!out) return;

    switch (mood) {
      case 'happy':
        this.dualChirp(out.in, 0.0, 560, 680, 0.09, 1.5, 0.11);
        this.dualChirp(out.in, 0.085, 740, 880, 0.09, 1.5, 0.12);
        this.dualChirp(out.in, 0.165, 980, 1300, 0.15, 1.25, 0.13);
        break;
      case 'curious':
        this.dualChirp(out.in, 0.0, 520, 470, 0.08, 1.49, 0.1);
        this.dualChirp(out.in, 0.09, 660, 1140, 0.18, 1.5, 0.12);
        break;
      case 'alert':
        this.dualChirp(out.in, 0.0, 1040, 1120, 0.065, 1.5, 0.11);
        this.dualChirp(out.in, 0.1, 1220, 1290, 0.072, 1.5, 0.12);
        break;
      case 'hurt': {
        const ctx = this.ctx;
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const g = ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(620, now);
        osc1.frequency.exponentialRampToValueAtTime(215, now + 0.36);
        osc2.frequency.setValueAtTime(930, now);
        osc2.frequency.exponentialRampToValueAtTime(322, now + 0.36);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(14, now);
        lfoGain.gain.setValueAtTime(22, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);
        lfoGain.connect(osc2.frequency);

        const g2 = ctx.createGain();
        g2.gain.value = 0.28;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.12, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

        osc1.connect(g);
        osc2.connect(g2);
        g2.connect(g);
        g.connect(out.in);

        osc1.start(now);
        osc2.start(now);
        lfo.start(now);
        osc1.stop(now + 0.4);
        osc2.stop(now + 0.4);
        lfo.stop(now + 0.4);
        break;
      }
    }
  }

  public playRadioPing(speaker: 'patch' | 'solaris'): void {
    if (!this.canPlay(`radio_${speaker}`, 120, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.06), 0.3, { ui: true });
    if (!out) return;
    if (speaker === 'patch') {
      this.noiseAt(out.in, 'pink', 0.0, 0.022, 2400, 1400, 2.5, 'bandpass', 0.05, 0.002);
      this.oscAt(out.in, 0.008, 690, 910, 0.062, 'sine', 0.065, 0.005);
      this.oscAt(out.in, 0.012, 1035, 1365, 0.048, 'triangle', 0.02, 0.005, 2200);
    } else {
      this.oscAt(out.in, 0.0, 880, 880, 0.1, 'sine', 0.052, 0.008);
      this.oscAt(out.in, 0.065, 1318.5, 1318.5, 0.15, 'sine', 0.044, 0.008);
    }
  }

  // ===================== INTERACTIVE SHIP PROPS =====================

  public playBulkheadUnlock(): void {
    if (!this.canPlay('bulkhead', 300, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.42), 1.9, { drive: 'soft' });
    if (!out) return;
    this.oscAt(out.in, 0.0, 62, 28, 1.5, 'sine', 0.32, 0.08);
    this.noiseAt(out.in, 'brown', 0.0, 1.65, 240, 84, 1.1, 'lowpass', 0.36, 0.1);
    this.noiseAt(out.in, 'pink', 0.16, 1.15, 2800, 960, 1.8, 'bandpass', 0.24, 0.03);
    this.metallicPing(out.in, 0.08, 260, 0.14, 0.3);
    this.oscAt(out.in, 1.32, 92, 32, 0.36, 'sine', 0.28, 0.006);
    this.metallicPing(out.in, 1.32, 195, 0.12, 0.28);
  }

  public playAirlockVent(): void {
    if (!this.canPlay('airlock_vent', 300, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.36), 1.9);
    if (!out) return;
    this.noiseAt(out.in, 'pink', 0.0, 1.65, 3400, 260, 1.1, 'bandpass', 0.42, 0.05);
    this.noiseAt(out.in, 'brown', 0.06, 1.72, 320, 68, 1.3, 'lowpass', 0.38, 0.08);
    this.oscAt(out.in, 0.0, 210, 42, 1.25, 'sine', 0.18, 0.04);
    this.oscAt(out.in, 1.48, 128, 42, 0.22, 'sine', 0.22, 0.005);
    this.metallicPing(out.in, 1.48, 260, 0.09, 0.2);
  }

  public playCargoDrop(): void {
    if (!this.canPlay('cargo_drop', 300, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.44), 1.0, { drive: 'hard' });
    if (!out) return;
    // Cable snap
    this.oscAt(out.in, 0.0, 1620, 220, 0.09, 'triangle', 0.12, 0.002, 2400);
    this.noiseAt(out.in, 'white', 0.0, 0.08, 4400, 1200, 2.4, 'bandpass', 0.2, 0.002);
    // Heavy cargo container crash
    const impact = 0.16;
    this.oscAt(out.in, impact, 118, 26, 0.58, 'sine', 0.62, 0.004);
    this.noiseAt(out.in, 'brown', impact, 0.62, 1400, 160, 1.1, 'lowpass', 0.56, 0.004);
    this.noiseAt(out.in, 'pink', impact, 0.3, 2400, 620, 2.0, 'bandpass', 0.28, 0.003);
    this.metallicPing(out.in, impact, 218, 0.2, 0.44);
  }

  /** Cable release snap when the cargo crate begins falling. */
  public playCargoSnap(): void {
    if (!this.canPlay('cargo_snap', 200, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.32), 0.45);
    if (!out) return;
    this.oscAt(out.in, 0.0, 1620, 220, 0.09, 'triangle', 0.14, 0.002, 2400);
    this.noiseAt(out.in, 'white', 0.0, 0.08, 4400, 1200, 2.4, 'bandpass', 0.22, 0.002);
    this.noiseAt(out.in, 'pink', 0.03, 0.36, 1800, 340, 1.3, 'bandpass', 0.18, 0.02);
  }

  /** Heavy 8-ton cargo container slam timed to exact deck impact. */
  public playCargoImpact(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.46, 16, 80);
    if (sp.skip || !this.canPlay('cargo_impact', 200, true)) return;
    const out = this.createVoiceOutput(sp, 0.9, { drive: 'hard' });
    if (!out) return;
    const impact = 0.006;
    this.oscAt(out.in, impact, 118, 26, 0.58, 'sine', 0.68, 0.004);
    this.noiseAt(out.in, 'brown', impact, 0.62, 1400, 160, 1.1, 'lowpass', 0.6, 0.004);
    this.noiseAt(out.in, 'pink', impact, 0.3, 2400, 620, 2.0, 'bandpass', 0.3, 0.003);
    this.metallicPing(out.in, impact, 218, 0.2, 0.46);
  }

  public playCryoBurst(): void {
    if (!this.canPlay('cryo_burst', 300, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.34), 1.35);
    if (!out) return;
    this.noiseAt(out.in, 'pink', 0.0, 0.6, 4800, 1650, 2.8, 'bandpass', 0.34, 0.01);
    this.noiseAt(out.in, 'white', 0.0, 0.28, 3600, 1100, 1.2, 'highpass', 0.2, 0.006);
    this.noiseAt(out.in, 'pink', 0.2, 1.0, 5200, 2100, 1.4, 'highpass', 0.12, 0.05);
    const shimmer = [2349, 2793, 3136, 3520, 4186];
    for (let i = 0; i < shimmer.length; i++) {
      this.oscAt(out.in, 0.18 + i * 0.075, shimmer[i], shimmer[i] * 0.96, 0.3, 'sine', 0.035, 0.015);
    }
  }

  public playHoloDecoy(): void {
    if (!this.canPlay('holo_decoy', 300, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.2), 0.72, { ui: true });
    if (!out) return;
    this.oscAt(out.in, 0.0, 1480, 1480, 0.05, 'sine', 0.09, 0.004);
    this.noiseAt(out.in, 'pink', 0.0, 0.05, 2600, 2100, 3.0, 'bandpass', 0.05, 0.004);
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      const t = 0.055 + i * 0.068;
      const dur = i === notes.length - 1 ? 0.3 : 0.14;
      this.oscAt(out.in, t, notes[i], notes[i] * 1.004, dur, 'sine', 0.1, 0.006);
      this.oscAt(out.in, t + 0.004, notes[i] * 2, notes[i] * 2.004, dur * 0.68, 'sine', 0.036, 0.006);
    }
  }

  public playShutterSlam(): void {
    if (!this.canPlay('shutter_slam', 300, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.4), 0.9, { drive: 'hard' });
    if (!out) return;
    // Softened industrial alert double-beep
    this.oscAt(out.in, 0.0, 840, 820, 0.068, 'triangle', 0.075, 0.005, 1600);
    this.oscAt(out.in, 0.105, 840, 820, 0.068, 'triangle', 0.075, 0.005, 1600);
    this.noiseAt(out.in, 'pink', 0.06, 0.24, 1600, 420, 1.8, 'bandpass', 0.22, 0.01);
    const slam = 0.24;
    this.oscAt(out.in, slam, 96, 24, 0.5, 'sine', 0.56, 0.004);
    this.noiseAt(out.in, 'brown', slam, 0.42, 920, 140, 1.2, 'lowpass', 0.44, 0.004);
    this.metallicPing(out.in, slam, 212, 0.18, 0.36);
  }

  public playOvercharge(): void {
    if (!this.canPlay('overcharge', 300, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.28), 1.55, { ui: true });
    if (!out) return;
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33];
    for (let i = 0; i < chord.length; i++) {
      const f = chord[i];
      this.oscAt(out.in, i * 0.025, f * 0.992, f, 1.1, 'sine', 0.06, 0.18);
      this.oscAt(out.in, i * 0.025, f * 1.004, f, 1.18, 'triangle', 0.026, 0.2, 1200);
    }
    this.noiseAt(out.in, 'pink', 0.04, 0.68, 1200, 4200, 2.6, 'bandpass', 0.09, 0.08);
  }

  public playAcidSplash(kind: 'damage' | 'slow' | 'both', pos?: AudioPos): void {
    if (!this.canPlay(`acid_splash_${kind}`, 90, false)) return;
    const out = this.createVoiceOutput(this.getSpatial(pos, kind === 'both' ? 0.34 : 0.24), 0.52);
    if (!out) return;
    if (kind === 'slow') {
      // Thick viscous bio-gel splat
      this.oscAt(out.in, 0.0, 240, 88, 0.18, 'sine', 0.26, 0.008);
      this.oscAt(out.in, 0.05, 165, 310, 0.14, 'triangle', 0.09, 0.02, 720);
      this.noiseAt(out.in, 'pink', 0.0, 0.26, 950, 260, 1.6, 'lowpass', 0.24, 0.006);
    } else if (kind === 'both') {
      // Heavy apex bile impact + caustic sizzle
      this.oscAt(out.in, 0.0, 190, 56, 0.24, 'sine', 0.34, 0.006);
      this.noiseAt(out.in, 'white', 0.02, 0.42, 3400, 1200, 1.8, 'bandpass', 0.22, 0.01);
      this.noiseAt(out.in, 'pink', 0.0, 0.32, 1200, 320, 1.2, 'lowpass', 0.26, 0.006);
    } else {
      // Corrosive acid splash + hiss
      this.oscAt(out.in, 0.0, 290, 108, 0.14, 'triangle', 0.16, 0.006, 900);
      this.noiseAt(out.in, 'white', 0.0, 0.34, 4200, 1750, 2.2, 'bandpass', 0.24, 0.008);
    }
  }

  public playSectorDeploy(): void {
    if (!this.canPlay('sector_deploy', 350, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.2), 1.4, { ui: true });
    if (!out) return;
    const notes = [196.0, 261.63, 329.63, 392.0];
    for (let i = 0; i < notes.length; i++) {
      this.oscAt(out.in, i * 0.075, notes[i], notes[i] * 1.006, 0.75, 'triangle', 0.075, 0.03, 1800);
    }
    this.noiseAt(out.in, 'brown', 0.0, 0.6, 520, 120, 1.1, 'lowpass', 0.18, 0.04);
  }
}
