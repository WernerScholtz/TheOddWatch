import { type Spoken, Voice, voiceSeconds } from './voice';
import type { Stuff } from '../world/drawnSurfaces';
import type { SmallSound } from '../world/smallLife';
import type { Knock } from '../world/props/looseKinds';
import type { NoteKind } from '../game/notes';
import type { CharacterId } from '../game/characters/roster';
import type { RadioSpeaker, WeaponId } from '../types';
import type { StageHum } from '../world/stage/stage';
import { Ambience } from './ambience';
import type { SoundName } from './gunfire';
import { MusicEngine, type MusicScene, type MusicStinger } from './music';
import { SoundBank } from './soundBank';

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

type BeamKind = 'laser' | 'welder';

/** How loud a small animal is, right next to one's ear */
/** A bullet arriving, by what it arrives at. Cloth and soil share one: what they have in common is that nothing rings */
const HIT: Record<Stuff, [SoundName, number]> = {
  metal: ['hit_metal', 0.3],
  wood: ['hit_wood', 0.36],
  stone: ['hit_stone', 0.32],
  china: ['hit_china', 0.3],
  plastic: ['hit_plastic', 0.3],
  cloth: ['hit_soft', 0.34],
  soil: ['hit_soft', 0.34],
  paper: ['hit_paper', 0.26],
  leaf: ['hit_leaf', 0.22],
  flesh: ['hit_flesh', 0.36],
  glass: ['hit_glass', 0.34],
};
const SMALL_LEVEL: Record<SmallSound, number> = { wings: 0.42, coo: 0.2, chirp: 0.13, squeak: 0.07, click: 0.1 };

interface LaserRig {
  bus: GainNode;
  biteGain: GainNode;
  arcSrc: AudioBufferSourceNode;
  biteSrc: AudioBufferSourceNode;
  active: boolean;
}

/** Where one sentry is heard from. Every round it fires is a sound of its own that goes through here */
interface SentryVoice {
  pos: AudioPos;
  barrels: 1 | 3 | 6;
  pitch: number;
  air: BiquadFilterNode;
  level: GainNode;
  pan: StereoPannerNode | null;
  wet: GainNode;
  /** Context time after which it has stopped firing, unless another round comes first */
  until: number;
  /** Context time at which the last round has rung out */
  rings: number;
}

/** How loud a round is. Those of a cluster run into each other, so each of them is a little quieter */
const SENTRY_LEVEL = { 1: 0.6, 3: 0.5, 6: 0.4 } as const;

/** Transparent up to 0.8, then bends over, so gunfire over gunfire never breaks up. Spans inputs of -2 to 2 */
function makeCeilingCurve(samples = 4097): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 4 - 2;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19));
  }
  return curve;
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

/** Against guns and claws, when the slider is all the way up */
const VOICE_LEVEL = 1.5;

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

  /** Whoever is talking has a way of their own to the loudspeaker, and the rest makes room */
  private voiceGain: GainNode | null = null;
  private musicRoom: GainNode | null = null;
  private readonly speech = new Voice((on) => this.makeRoom(on));

  private masterVolume = 0.75;
  private voiceVolume = 0.9;
  private musicVolume = 0.6;
  private gameplayVolume = 0.85;
  private paused = false;
  private currentSceneMode: 'title' | 'play' | 'staging' | 'upgrades' | 'lab' = 'title';

  private whiteBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private softDriveCurve: Float32Array<ArrayBuffer> = makeDriveCurve(2.2);
  private hardDriveCurve: Float32Array<ArrayBuffer> = makeDriveCurve(4.6);

  private readonly beams = new Map<BeamKind, LaserRig>();
  private bank: SoundBank | null = null;
  private sentryBus: GainNode | null = null;
  private ambience: Ambience | null = null;
  private hums: StageHum[] = [];
  private readonly sentries = new Map<number, SentryVoice>();
  private ambientStarted = false;
  private sceneMixTarget = 1.0;
  private ambientLevelTarget = 0.01;
  private activeVoices = 0;
  private readonly maxVoices = 44;
  private cooldowns = new Map<string, number>();

  // Listener basis updated once per frame from camera
  private listenerX = 0;
  private listenerZ = 0;
  private rightX = 1;
  private rightZ = 0;

  public muted = false;
  private wokenAt = 0;

  /**
   * False while the browser holds the sound back (no click yet, no loudspeaker). Its clock stands still then, and
   * everything scheduled piles up: a few minutes of that and each frame takes a tenth of a second. A clock that was
   * only just woken gets the benefit of the doubt.
   */
  private get running(): boolean {
    return this.ctx !== null && (this.ctx.state === 'running' || performance.now() - this.wokenAt < 1200);
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        // Asked for on every shot: only the first of a row counts as waking it
        if (performance.now() - this.wokenAt > 60000) this.wokenAt = performance.now();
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
    this.wokenAt = performance.now();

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
    const musicRoom = ctx.createGain();
    musicGain.connect(musicRoom);
    musicRoom.connect(subGuard);

    // Voices go past the scene and its echo: they are on the radio, not in the room
    const voiceGain = ctx.createGain();
    voiceGain.gain.value = VOICE_LEVEL * this.voiceVolume;
    voiceGain.connect(subGuard);

    mixBus.connect(sceneGain);
    sceneGain.connect(subGuard);
    subGuard.connect(limiter);
    limiter.connect(masterGain);
    const intoCeiling = ctx.createGain();
    intoCeiling.gain.value = 0.5;
    const ceiling = ctx.createWaveShaper();
    ceiling.curve = makeCeilingCurve();
    masterGain.connect(intoCeiling);
    intoCeiling.connect(ceiling);
    ceiling.connect(ctx.destination);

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
    this.musicRoom = musicRoom;
    this.voiceGain = voiceGain;
    this.sfxDryBus = sfxDryBus;
    this.reverbSend = reverbSend;
    this.uiBus = uiBus;
    this.sceneGain = sceneGain;
    this.masterGain = masterGain;
    this.speech.attach(ctx, voiceGain);

    this.sentryBus = ctx.createGain();
    this.sentryBus.connect(sfxDryBus);
    this.ambience = new Ambience(ctx, gameplayGain);
    this.ambience.setHums(this.hums);

    this.buildNoiseBuffers(ctx);
    this.bank = new SoundBank(ctx);
    this.startAmbient();
    this.music = new MusicEngine(ctx, musicGain);
    this.music.start();
    this.music.setScene(this.musicScene);
  }

  public dispose(): void {
    this.stopLaserInternal(true);
    this.stopSentries();
    this.bank?.dispose();
    this.bank = null;
    this.sentryBus = null;
    this.speech.detach();
    this.ambience?.dispose();
    this.ambience = null;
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
    this.musicRoom = null;
    this.voiceGain = null;
    this.sfxDryBus = null;
    this.reverbSend = null;
    this.uiBus = null;
    this.ambientGain = null;
    this.masterGain = null;
    this.sceneGain = null;
    this.beams.clear();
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
      this.stopSentries();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.82 * this.masterVolume, this.ctx.currentTime, 0.035);
    }
  }

  public setVolumes(volumes: { masterVolume: number; musicVolume: number; gameplayVolume: number; voiceVolume: number }): void {
    this.masterVolume = clamp(volumes.masterVolume, 0, 1);
    this.musicVolume = clamp(volumes.musicVolume, 0, 1);
    this.gameplayVolume = clamp(volumes.gameplayVolume, 0, 1);
    this.voiceVolume = clamp(volumes.voiceVolume, 0, 1);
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
    this.voiceGain?.gain.setTargetAtTime(VOICE_LEVEL * this.voiceVolume, now, 0.03);
  }

  // ===================== VOICES =====================

  /** Voices can be heard now. If not, everything they say is only read */
  public get voicesOn(): boolean {
    return this.running && !this.muted && this.voiceVolume > 0.01;
  }

  /** Seconds the recording of a line lasts; 0 if it can only be read */
  public voiceSeconds(line: Spoken): number {
    return this.voicesOn ? voiceSeconds(line) : 0;
  }

  /** `soon`: they are next, otherwise they are only fetched */
  public prepareVoices(lines: Spoken[], soon = true): void {
    if (this.voiceVolume <= 0.01) return;
    if (soon) this.speech.prepare(lines);
    else this.speech.fetch(lines);
  }

  public voiceReady(line: Spoken): boolean {
    return !this.voicesOn || this.speech.ready(line);
  }

  public say(line: Spoken, delay = 0): boolean {
    return this.voicesOn && this.speech.say(line, delay);
  }

  public stopVoice(): void {
    this.speech.stop();
  }

  public get voiceTalking(): boolean {
    return this.speech.talking;
  }

  /** The fight goes on, but one can follow what is said over it */
  private makeRoom(on: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.mixBus?.gain.setTargetAtTime(on ? 0.5 : 1, now, on ? 0.07 : 0.35);
    this.musicRoom?.gain.setTargetAtTime(on ? 0.55 : 1, now, on ? 0.12 : 0.6);
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.speech.hold(paused);
    if (paused) {
      this.updatePlayerLaser(false, false, 1);
      this.stopSentries();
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
    this.updateSentries();
    this.ambience?.update(x, z, this.rightX, this.rightZ);
  }

  /** What hums, drips and plays on this map; remembered until the browser lets audio start */
  public setHums(hums: StageHum[]): void {
    this.hums = hums;
    this.ambience?.setHums(hums);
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
    if (!this.ctx || !this.sfxDryBus || this.muted || !this.running) return false;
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

  // ===================== RECORDED WEAPON SOUNDS =====================

  /** Plays one take from the bank through a voice of its own, a touch faster or slower every time */
  private playTake(name: SoundName, sp: SpatialParams, gain: number, options?: { rate?: number; delay?: number; ui?: boolean; exact?: boolean }): void {
    const ctx = this.ctx;
    if (!ctx || !this.bank || !this.running) return;
    const buffer = this.bank.get(name);
    const rate = (options?.rate ?? 1) * (options?.exact ? 1 : randRange(0.965, 1.035));
    const delay = options?.delay ?? 0;
    const out = this.createVoiceOutput({ ...sp, gain: sp.gain * gain }, delay + buffer.duration / rate, { ui: options?.ui });
    if (!out) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(out.in);
    src.start(ctx.currentTime + delay);
  }

  // ===================== SENTRY FIRE =====================

  /**
   * One round from a sentry: one bang, at the moment it leaves the gun, so the ear counts what the game
   * counts. `interval` is the wait until the next one, and says when the gun has stopped.
   */
  public fireSentry(id: number, pos: AudioPos, barrels: 1 | 3 | 6, interval: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.bank || !this.sentryBus || !this.reverbSend || this.muted || this.paused || !this.running) return;
    const now = ctx.currentTime;

    let v = this.sentries.get(id);
    if (!v) {
      if (this.sentries.size >= 8 || this.getSpatial(pos, 0, 15, 78).skip) return;
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.Q.value = 0.55;
      const level = ctx.createGain();
      const wet = ctx.createGain();
      const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      air.connect(level);
      const last: AudioNode = pan ?? level;
      if (pan) level.connect(pan);
      last.connect(this.sentryBus);
      last.connect(wet);
      wet.connect(this.reverbSend);
      // No two guns have quite the same bark
      const pitch = 0.95 + ((id * 0.618034) % 1) * 0.1;
      v = { pos: { ...pos }, barrels, pitch, air, level, pan, wet, until: now, rings: now };
      this.placeSentry(v, true);
      this.sentries.set(id, v);
      this.balanceSentries();
    }
    v.barrels = barrels;

    const src = ctx.createBufferSource();
    src.buffer = this.bank.get(barrels === 6 ? 'sentry_6' : barrels === 3 ? 'sentry_3' : 'sentry_1');
    src.playbackRate.value = v.pitch * randRange(0.98, 1.02);
    src.connect(v.air);
    src.onended = () => src.disconnect();
    src.start(now);
    // Frames do not land exactly on the shot, so it waits a little past the next one
    v.until = now + interval + 0.075;
    v.rings = now + src.buffer.duration / src.playbackRate.value;
  }

  /** Keeps each running gun where it stands as the camera turns, and lets go of those that have stopped */
  private updateSentries(): void {
    if (!this.ctx || this.sentries.size === 0 || !this.running) return;
    const now = this.ctx.currentTime;
    for (const [id, v] of this.sentries) {
      if (now >= v.until) this.endSentry(id, v, now < v.until + 0.2);
      else this.placeSentry(v, false);
    }
  }

  private placeSentry(v: SentryVoice, atOnce: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sp = this.getSpatial(v.pos, 0.07, 15, 78);
    const set = (p: AudioParam, value: number): void => {
      if (atOnce) p.setValueAtTime(value, now);
      else p.setTargetAtTime(value, now, 0.03);
    };
    set(v.level.gain, sp.gain * SENTRY_LEVEL[v.barrels]);
    set(v.air.frequency, sp.cutoff);
    set(v.wet.gain, sp.wet);
    if (v.pan) set(v.pan.pan, sp.pan);
  }

  /** Takes the gun off the list and lets its last round ring out. `coast`: the barrels are heard running down */
  private endSentry(id: number, v: SentryVoice, coast: boolean): void {
    this.sentries.delete(id);
    this.balanceSentries();
    this.releaseSentry(v, v.rings - (this.ctx?.currentTime ?? 0));
    if (!coast || v.barrels === 1) return;
    const sp = this.getSpatial(v.pos, 0.1, 15, 78);
    if (!sp.skip && this.canPlay('sentry_tail', 45)) this.playTake('sentry_tail', sp, 0.05);
  }

  private releaseSentry(v: SentryVoice, seconds: number): void {
    window.setTimeout(() => {
      for (const n of [v.air, v.level, v.pan, v.wet]) n?.disconnect();
    }, Math.max(0, seconds) * 1000 + 150);
  }

  /** A battery is louder than one gun, but not eight times louder */
  private balanceSentries(): void {
    if (!this.ctx || !this.sentryBus) return;
    this.sentryBus.gain.setTargetAtTime(Math.pow(Math.max(1, this.sentries.size), -0.55), this.ctx.currentTime, 0.04);
  }

  private stopSentries(): void {
    const now = this.ctx?.currentTime ?? 0;
    for (const v of this.sentries.values()) {
      v.level.gain.cancelScheduledValues(now);
      v.level.gain.setTargetAtTime(0, now, 0.02);
      this.releaseSentry(v, 0.1);
    }
    this.sentries.clear();
    this.balanceSentries();
  }

  // ===================== CONTINUOUS PLAYER LASER BEAM =====================

  /** The Helion is a cutting torch the size of a rifle: a hard electric arc, and burning steel where it lands */
  private ensureLaserRig(kind: BeamKind): LaserRig | null {
    const made = this.beams.get(kind);
    if (made) return made;
    const ctx = this.ctx;
    if (!ctx || !this.bank || !this.sfxDryBus || !this.reverbSend) return null;

    const bus = ctx.createGain();
    bus.gain.value = 0;
    const wetSend = ctx.createGain();
    wetSend.gain.value = 0.16;
    bus.connect(this.sfxDryBus);
    bus.connect(wetSend);
    wetSend.connect(this.reverbSend);

    const arcSrc = ctx.createBufferSource();
    arcSrc.buffer = this.bank.get(kind === 'welder' ? 'weld_loop' : 'beam_loop');
    arcSrc.loop = true;
    arcSrc.connect(bus);

    const biteGain = ctx.createGain();
    biteGain.gain.value = 0;
    const biteSrc = ctx.createBufferSource();
    biteSrc.buffer = this.bank.get('beam_bite');
    biteSrc.loop = true;
    biteSrc.connect(biteGain);
    biteGain.connect(bus);

    arcSrc.start();
    biteSrc.start();
    const rig: LaserRig = { bus, biteGain, arcSrc, biteSrc, active: false };
    this.beams.set(kind, rig);
    return rig;
  }

  private stopLaserInternal(immediate: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const rig of this.beams.values()) {
      if (!rig.active) continue;
      rig.active = false;
      this.holdParam(rig.bus.gain, now);
      if (immediate) rig.bus.gain.setValueAtTime(0, now);
      else rig.bus.gain.setTargetAtTime(0, now, 0.014);
    }
  }

  public updatePlayerLaser(active: boolean, hitting: boolean, widthMult = 1, kind: BeamKind = 'laser'): void {
    if (!active || this.muted || !this.ctx || !this.sfxDryBus || !this.running) {
      if ([...this.beams.values()].some((b) => b.active)) {
        this.stopLaserInternal(this.muted);
        if (!this.muted) this.playTake('beam_cut', this.getSpatial(undefined, 0.12), 0.42);
      }
      return;
    }

    const rig = this.ensureLaserRig(kind);
    if (!rig) return;
    const now = this.ctx.currentTime;
    const power = clamp(0.92 + (widthMult - 1) * 0.16, 0.88, 1.2);

    if (!rig.active) {
      rig.active = true;
      this.playTake('beam_strike', this.getSpatial(undefined, 0.1), 0.6);
      // A wider beam draws more and burns lower
      rig.arcSrc.playbackRate.setValueAtTime(1.04 - (power - 0.92) * 0.6, now);
      this.holdParam(rig.bus.gain, now);
    }

    rig.bus.gain.setTargetAtTime(0.27 * power, now, 0.012);
    rig.biteGain.gain.setTargetAtTime(hitting ? 0.85 : 0, now, 0.03);
  }

  // ===================== PLAYER WEAPONS =====================

  public playWeapon(weapon: WeaponId): void {
    if (weapon === 'laser') {
      // The sustained beam is driven by updatePlayerLaser()
      this.updatePlayerLaser(true, false, 1);
      return;
    }
    if (!this.canPlay(`w_${weapon}`, 35, true)) return;
    const here = this.getSpatial(undefined, 0.05);
    if (weapon === 'pistol') this.playTake('pistol', here, 1);
    else if (weapon === 'shotgun') this.playTake('shotgun', here, 1.3);
    else if (weapon === 'plasma') this.playTake('rifle', here, 0.92);
    else if (weapon === 'cryo') this.playTake('frost_gun', here, 1);
    else if (weapon === 'singularity') this.playTake('singularity', here, 1.3);
    else if (weapon === 'rivet') this.playTake('rivet', here, 1.1);
    else if (weapon === 'thornbow') this.playTake('thornbow', here, 0.95);
  }

  // ===================== THE OTHERS ON SHIFT =====================

  public playRivetSet(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.1, 14, 70);
    if (sp.skip || !this.canPlay('rivet_set', 60)) return;
    this.playTake('rivet_set', sp, 0.6);
  }

  public playDeckSlam(): void {
    if (!this.canPlay('deck_slam', 200, true)) return;
    this.playTake('deck_slam', this.getSpatial(undefined, 0.12), 1.25);
  }

  public playRamCharge(): void {
    if (!this.canPlay('ram_charge', 200, true)) return;
    this.playTake('ram_charge', this.getSpatial(undefined, 0.1), 0.75);
  }

  public playThornDraw(seconds: number): void {
    if (!this.canPlay('thorn_draw', 120, true)) return;
    this.playTake('thorn_draw', this.getSpatial(undefined, 0.03), 0.26, { rate: clamp(0.74 / seconds, 0.7, 1.7) });
  }

  public playThornHit(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.08, 14, 70);
    if (sp.skip || !this.canPlay('thorn_hit', 45)) return;
    this.playTake('thorn_hit', sp, 0.55);
  }

  public playHookShot(): void {
    if (!this.canPlay('hook_shot', 120, true)) return;
    this.playTake('hook_shot', this.getSpatial(undefined, 0.08), 0.8);
  }

  public playTinBite(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.08, 10, 48);
    if (sp.skip || !this.canPlay('tin_bite', 70)) return;
    this.playTake('tin_bite', sp, 0.34);
  }

  /** Something small meets something hard at `speed` metres a second */
  public playKnock(kind: Knock, pos: AudioPos, speed: number): void {
    const sp = this.getSpatial(pos, 0.12, 9, 44);
    if (sp.skip || !this.canPlay(`knock_${kind}`, 60)) return;
    this.playTake(`knock_${kind}`, sp, 0.42 * Math.min(1, 0.12 + speed / 9), { rate: 0.94 + Math.min(0.12, speed * 0.012) });
  }

  public playHit(stuff: Stuff, pos: AudioPos): void {
    const [name, level] = HIT[stuff];
    const sp = this.getSpatial(pos, 0.16, 10, 42);
    if (sp.skip || !this.canPlay(name, 55)) return;
    this.playTake(name, sp, level, { rate: 0.92 + Math.random() * 0.16 });
  }

  /** A shot into something one can drown in */
  public playLiquidHit(what: 'water' | 'steam' | 'lava', pos: AudioPos, force: number): void {
    const sp = this.getSpatial(pos, 0.22, 13, 58);
    if (sp.skip || !this.canPlay(`hit_${what}`, what === 'steam' ? 110 : 45)) return;
    this.playTake(`hit_${what}`, sp, (what === 'steam' ? 0.2 : 0.46) * Math.min(1.3, 0.5 + force * 0.5), { rate: (1.14 - Math.min(0.3, force * 0.14)) * (0.92 + Math.random() * 0.16) });
  }

  /** A shot into something full of air */
  public playBalloon(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.18, 14, 70);
    if (sp.skip || !this.canPlay('hit_balloon', 70)) return;
    this.playTake('hit_balloon', sp, 0.42, { rate: 0.88 + Math.random() * 0.2 });
  }

  /** Pigeons, sparrows, mice and what lives in the resin */
  public playSmall(kind: SmallSound, pos: AudioPos, level: number): void {
    const sp = this.getSpatial(pos, 0.14, 8, 40);
    if (sp.skip || !this.canPlay(`life_${kind}`, 140)) return;
    this.playTake(`life_${kind}`, sp, SMALL_LEVEL[kind] * level, { rate: 0.94 + Math.random() * 0.12 });
  }

  public playWindUp(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.06, 10, 48);
    if (sp.skip || !this.canPlay('wind_up', 90)) return;
    this.playTake('wind_up', sp, 0.4);
  }

  /** Air closing behind somebody who is no longer there */
  public playStep(): void {
    if (!this.canPlay('step_away', 60, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.14), 0.3);
    if (!out) return;
    this.noiseAt(out.in, 'pink', 0, 0.05, 900, 5200, 1.1, 'bandpass', 0.34, 0.004);
    this.noiseAt(out.in, 'white', 0.045, 0.14, 6200, 1500, 1.2, 'bandpass', 0.16, 0.006);
  }

  public playCryoDetonate(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.1, 14, 70);
    if (sp.skip || !this.canPlay('cryo_det', 85)) return;
    this.playTake('frost_burst', sp, 0.6);
  }

  /** Air being dragged into a hole: wind and rumble building, no note in it */
  public playVortexSpawn(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.3, 14, 72);
    if (sp.skip || !this.canPlay('vortex_spawn', 180, true)) return;
    const out = this.createVoiceOutput(sp, 1.35);
    if (!out) return;
    this.noiseAt(out.in, 'pink', 0, 1.2, 320, 3400, 0.8, 'bandpass', 0.5, 1.0);
    this.noiseAt(out.in, 'brown', 0, 1.2, 190, 620, 0.7, 'lowpass', 0.62, 0.8);
    this.noiseAt(out.in, 'white', 0.35, 0.85, 2600, 8200, 0.9, 'bandpass', 0.12, 0.7);
  }

  public playVortexCollapse(pos?: AudioPos): void {
    const sp = this.getSpatial(pos, 0.12, 20, 92);
    if (sp.skip || !this.canPlay('vortex_boom', 120, true)) return;
    this.playTake('explosion', sp, 1, { rate: 0.76 });
    this.playTake('railgun', sp, 0.5, { rate: 0.8 });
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

  /** Most defenses: one take, heard from where the thing stands */
  private playDefense(name: SoundName, key: string, gapMs: number, pos: AudioPos | undefined, gain: number, reach: [number, number], heavy = false, rate = 1): void {
    const sp = this.getSpatial(pos, 0.08, ...reach);
    if (sp.skip || !this.canPlay(key, gapMs, heavy)) return;
    this.playTake(name, sp, gain, { rate });
  }

  public playArc(pos?: AudioPos, tier = 1): void {
    this.playDefense('tesla', 'arc', 95, pos, 0.56 + tier * 0.05, [13, 66], false, 1.06 - tier * 0.05);
  }

  public playBarricadeZap(pos?: AudioPos): void {
    this.playDefense('zap', 'bar_zap', 150, pos, 0.36, [10, 46]);
  }

  public playCryoVent(pos?: AudioPos, tier = 1): void {
    this.playDefense('frost_vent', 'cryo_vent', 190, pos, 0.46 + tier * 0.04, [11, 52]);
  }

  public playRail(pos?: AudioPos, tier = 1): void {
    this.playDefense('railgun', 'rail', 110, pos, 0.82 + tier * 0.05, [19, 92], true, 1.05 - tier * 0.04);
  }

  public playSpikes(pos?: AudioPos, tier = 1): void {
    this.playDefense('spikes', 'spikes', 90, pos, 0.5 + tier * 0.04, [11, 52]);
  }

  public playSawLaunch(pos?: AudioPos, tier = 1): void {
    this.playDefense('saw_launch', 'saw_launch', 95, pos, 0.48 + tier * 0.04, [12, 58]);
  }

  public playSawHit(pos?: AudioPos): void {
    this.playDefense('saw_bite', 'saw_hit', 75, pos, 0.3, [10, 48]);
  }

  public playFlamethrower(pos?: AudioPos, tier = 1): void {
    this.playDefense('flame', 'flame', 180, pos, 0.44 + tier * 0.05, [12, 58], false, 1.04 - tier * 0.04);
  }

  public playCeilLaser(pos?: AudioPos, tier = 1): void {
    this.playDefense('cutter', 'ceil_laser', 105, pos, 0.34 + tier * 0.03, [12, 62], false, tier === 3 ? 0.9 : 1);
  }

  /** The latch goes and tons of plate start to fall */
  public playCrusherDrop(pos?: AudioPos): void {
    this.playDefense('crusher_release', 'crusher_drop', 140, pos, 0.55, [12, 68], true);
  }

  /** Timed to the moment the slab meets the deck */
  public playCrusher(pos?: AudioPos, tier = 1): void {
    this.playDefense('crusher_slam', 'crusher', 140, pos, 0.88 + tier * 0.04, [17, 82], true, 1.04 - tier * 0.04);
  }

  // ===================== COMBAT IMPACTS & ENEMIES =====================

  public playExplosion(pos?: AudioPos, size = 1): void {
    this.playDefense('explosion', 'explosion', 70, pos, 0.8 + size * 0.4, [22, 105], true, 1 / (0.76 + size * 0.24));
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
    this.playDefense('mag_launch', 'mag', 90, pos, 0.78, [15, 76], true);
  }

  public playRam(pos?: AudioPos): void {
    this.playDefense('ram', 'ram', 90, pos, 0.85, [16, 80], true);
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
    this.playTake('grenade_throw', this.getSpatial(undefined, 0.06), 0.4);
  }

  public playCasing(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.16, 5, 26);
    if (sp.skip || !this.canPlay('casing', 48)) return;
    this.playTake('casing', sp, 0.13);
  }

  /** Hammers on empty chambers, then the gun's own two-tone warning */
  public playSentryDry(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.2, 16, 80);
    if (sp.skip || !this.canPlay('dry', 200)) return;
    this.playTake('dry_fire', sp, 0.6);
    const out = this.createVoiceOutput(sp, 0.9);
    if (!out) return;
    this.oscAt(out.in, 0.3, 880, 880, 0.09, 'square', 0.07, 0.004, 2400);
    this.oscAt(out.in, 0.44, 660, 660, 0.14, 'square', 0.07, 0.004, 2400);
  }

  public playSentryReload(pos?: AudioPos): void {
    this.playDefense('reload', 'reload', 90, pos, 0.8, [14, 70]);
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

  // ===================== CHAPTER TWO =====================

  /** Heard from further off than a gun: these are what one is looking for */
  private playHive(name: SoundName, pos: AudioPos, gain: number, gap: number, options?: { near?: number; far?: number; rate?: number; delay?: number; exact?: boolean }): void {
    if (!this.canPlay(name, gap)) return;
    const sp = this.getSpatial(pos, 0.8, options?.near ?? 16, options?.far ?? 90);
    if (!sp.skip) this.playTake(name, sp, gain, options);
  }

  public playNestOpen(pos: AudioPos): void {
    this.playHive('nest_open', pos, 0.95, 120);
  }

  public playNestShut(pos: AudioPos): void {
    this.playHive('nest_shut', pos, 0.6, 120);
  }

  public playBirth(pos: AudioPos): void {
    this.playHive('birth', pos, 0.5, 70);
  }

  public playSpit(pos: AudioPos): void {
    this.playHive('spit', pos, 0.75, 120, { near: 20 });
  }

  public playLashRaise(pos: AudioPos): void {
    this.playHive('lash_raise', pos, 0.8, 60);
  }

  public playLashSlam(pos: AudioPos): void {
    this.playHive('lash_slam', pos, 1.15, 60, { near: 18 });
  }

  public playMotherCall(pos: AudioPos, calm: boolean): void {
    this.playHive(calm ? 'mother_calm' : 'mother_call', pos, 1.5, 500, { near: 50, far: 240 });
  }

  /** All over the place, wherever one stands: only the direction of the nearest nest is in it */
  public playHiveCall(pos: AudioPos): void {
    this.playHive('hive_call', pos, 1.25, 4000, { near: 70, far: 400 });
  }

  public playDoorTear(pos: AudioPos): void {
    this.playHive('door_tear', pos, 1.1, 0, { near: 40, far: 200 });
  }

  public playHeartbeat(pos: AudioPos, strength: number): void {
    this.playHive('heartbeat', pos, 1.2 * strength, 200, { near: 40, far: 220 });
  }

  public playCrumbCry(pos: AudioPos): void {
    this.playHive('crumb_cry', pos, 0.55, 700, { near: 26, far: 120 });
  }

  public playCrumbSneeze(pos: AudioPos): void {
    this.playHive('crumb_sneeze', pos, 0.7, 300, { near: 26, far: 120 });
  }

  /** One line of the lullaby */
  public playCrumbHum(pos: AudioPos): void {
    this.playHive('crumb_hum', pos, 0.34, 1500, { near: 26, far: 120, exact: true });
  }

  /** Heard long before she is seen */
  public playAuntieHum(pos: AudioPos): void {
    this.playHive('auntie_hum', pos, 0.8, 1500, { near: 26, far: 130, exact: true });
  }

  /** The fuse of a charge: one hard little beep */
  public playFuse(pos: AudioPos): void {
    if (!this.canPlay('fuse', 50)) return;
    const sp = this.getSpatial(pos, 0.5, 14, 60);
    if (sp.skip) return;
    const out = this.createVoiceOutput(sp, 0.2);
    if (out) this.oscAt(out.in, 0, 2350, 2350, 0.05, 'square', 0.07, 0.001);
  }

  /** One string of a harp; how far it is off its note follows from how much is left to tune */
  public playHarp(pos: AudioPos, tuned: number): void {
    const notes = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
    const wrong = (1 - tuned) * randRange(-0.055, 0.055);
    this.playHive('harp', pos, 0.7, 60, { near: 24, far: 160, exact: true, rate: notes[Math.floor(Math.random() * notes.length)] * (1 + wrong) });
  }

  /** All nine, one after the other, and every one of them right */
  public playHarpInTune(pos: AudioPos): void {
    const sp = this.getSpatial(pos, 0.9, 40, 240);
    if (sp.skip) return;
    [0.75, 1, 1.125, 1.25, 1.5, 1.6667, 2, 2.25, 2.5].forEach((rate, i) => this.playTake('harp', sp, 0.6, { rate, delay: i * 0.13, exact: true }));
  }

  /** PATCH walks on two small rubber feet with very audible servos */
  public playFootstep(left: boolean, weight: number, who: CharacterId = 'patch'): void {
    if (!this.canPlay('step', 55)) return;
    const out = this.createVoiceOutput({ gain: 1, pan: left ? -0.08 : 0.08, cutoff: 9000, wet: 0.22, skip: false }, who === 'mags' ? 0.7 : 0.3);
    if (!out) return;
    if (who === 'mags') {
      // Half a ton of foot: plate, hydraulics letting go, and something loose in the cab
      const v = 0.4 + 0.6 * Math.min(1.2, weight);
      this.noiseAt(out.in, 'brown', 0, 0.16, 210, 80, 1, 'lowpass', 0.5 * v, 0.003);
      this.noiseAt(out.in, 'pink', 0, 0.06, 1300, 420, 1, 'bandpass', 0.2 * v, 0.002);
      this.metallicPing(out.in, 0.002, left ? 148 : 161, 0.05 * v, 0.24);
      this.noiseAt(out.in, 'white', 0.05, 0.16, 3600, 2200, 1.4, 'bandpass', 0.022 * v, 0.03);
      this.metallicPing(out.in, 0.05, left ? 1180 : 1340, 0.006 * v, 0.1);
      return;
    }
    if (who === 'oona') {
      // Rubber soles, and a belt full of tools
      const v = 0.3 + 0.6 * Math.min(1.2, weight);
      this.noiseAt(out.in, 'brown', 0, 0.07, 420, 160, 0.9, 'lowpass', 0.24 * v, 0.003);
      this.noiseAt(out.in, 'pink', 0.004, 0.04, 2300, 1300, 1, 'bandpass', 0.05 * v, 0.004);
      this.metallicPing(out.in, 0.03, left ? 2350 : 2780, 0.005 * v, 0.07);
      return;
    }
    if (who === 'hunter') {
      // Three claws, one after the other, and next to nothing behind them
      const v = 0.25 + 0.5 * Math.min(1.2, weight);
      for (let i = 0; i < 3; i++) this.noiseAt(out.in, 'pink', i * 0.011, 0.014, 2900 - i * 420, 2100, 5, 'bandpass', 0.085 * v, 0.001);
      this.noiseAt(out.in, 'brown', 0.012, 0.05, 330, 150, 0.9, 'lowpass', 0.12 * v, 0.004);
      return;
    }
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

  /** A round going into chitin. Always close and quiet: it tells the player the shot landed */
  public playAlienHit(crit: boolean): void {
    if (!this.canPlay(crit ? 'hit_crit' : 'hit', crit ? 55 : 52)) return;
    this.playTake(crit ? 'hit_crit' : 'hit', this.getSpatial(undefined, 0), crit ? 0.3 : 0.17, { ui: true });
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
    const sp = this.getSpatial(pos, 0.1, 17, 80);
    if (sp.skip || !this.canPlay('tower_destroy', 120, true)) return;
    this.playTake('explosion', sp, 0.6, { rate: 1.18 });
    this.playTake('crusher_slam', sp, 0.42, { rate: 1.25 });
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

  public playShutter(): void {
    this.playTake('shutter', this.getSpatial(undefined, 0), 0.5, { ui: true });
  }

  public playUiClick(): void {
    if (!this.canPlay('ui_click', 45, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.02), 0.09, { ui: true });
    if (!out) return;
    this.oscAt(out.in, 0, 720, 520, 0.045, 'sine', 0.075, 0.002);
    this.noiseAt(out.in, 'pink', 0, 0.025, 3200, 1800, 2.2, 'bandpass', 0.045, 0.001);
  }

  /** Patch picks up something to read, or puts it back */
  public playNote(kind: NoteKind, open: boolean): void {
    if (!this.canPlay('note', 60, true)) return;
    const [name, gain, rate]: [SoundName, number, number] =
      kind === 'datapad' ? ['datapad', 0.24, 1] : kind === 'recording' ? ['cassette', 0.34, 1] : ['paper', 0.3, kind === 'sticky' ? 1.22 : kind === 'printout' ? 0.86 : 1];
    this.playTake(name, this.getSpatial(undefined, 0.04), open ? gain : gain * 0.6, { rate: open ? rate : rate * 1.12, ui: true });
  }

  /** A patch goes on the quilt */
  public playSewing(): void {
    if (!this.canPlay('sewing', 900, true)) return;
    this.playTake('sewing', this.getSpatial(undefined, 0.04), 0.34, { rate: 1, ui: true });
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

  /** Whose body is hit and frightened: only Patch chirps, and a forklift clanks */
  public voice: 'patch' | 'mags' | 'oona' | 'hunter' = 'patch';

  public playPatchChirp(mood: 'happy' | 'curious' | 'alert' | 'hurt'): void {
    if (this.voice !== 'patch' && (mood === 'hurt' || mood === 'alert')) {
      if (this.voice === 'mags' && mood === 'hurt' && this.canPlay('duchess_dent', 220, true)) this.playTake('rivet_set', this.getSpatial(undefined, 0.2), 0.8);
      return;
    }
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

  public playRadioPing(speaker: RadioSpeaker): void {
    if (!this.canPlay(`radio_${speaker}`, 120, true)) return;
    const out = this.createVoiceOutput(this.getSpatial(undefined, 0.06), 0.3, { ui: true });
    if (!out) return;
    if (speaker === 'patch') {
      this.noiseAt(out.in, 'pink', 0.0, 0.022, 2400, 1400, 2.5, 'bandpass', 0.05, 0.002);
      this.oscAt(out.in, 0.008, 690, 910, 0.062, 'sine', 0.065, 0.005);
      this.oscAt(out.in, 0.012, 1035, 1365, 0.048, 'triangle', 0.02, 0.005, 2200);
    } else if (speaker === 'mags') {
      // The horn button of a forklift, held down with an elbow
      this.oscAt(out.in, 0.0, 392, 392, 0.07, 'square', 0.022, 0.004, 1500);
      this.oscAt(out.in, 0.0, 494, 494, 0.07, 'square', 0.02, 0.004, 1500);
      this.oscAt(out.in, 0.1, 392, 392, 0.1, 'square', 0.024, 0.004, 1500);
      this.oscAt(out.in, 0.1, 494, 494, 0.1, 'square', 0.021, 0.004, 1500);
    } else if (speaker === 'oona') {
      // An arc struck and dropped
      this.noiseAt(out.in, 'white', 0.0, 0.03, 5200, 3600, 1.4, 'bandpass', 0.045, 0.001);
      this.noiseAt(out.in, 'white', 0.05, 0.05, 6400, 4200, 1.4, 'bandpass', 0.035, 0.001);
      this.metallicPing(out.in, 0.1, 1240, 0.035, 0.16);
    } else if (speaker === 'hunter') {
      // Two bones knocked together
      this.noiseAt(out.in, 'pink', 0.0, 0.02, 1500, 1100, 7, 'bandpass', 0.16, 0.001);
      this.noiseAt(out.in, 'pink', 0.085, 0.024, 1180, 900, 7, 'bandpass', 0.18, 0.001);
      this.noiseAt(out.in, 'pink', 0.24, 0.03, 900, 700, 6, 'bandpass', 0.12, 0.001);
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

  /** Hanging hive acid sac rupturing and splashing caustic acid onto the deck */
  public playAcidPodBurst(pos?: AudioPos): void {
    if (!this.canPlay('acid_pod_burst', 65, false)) return;
    const out = this.createVoiceOutput(this.getSpatial(pos, 0.42), 0.72);
    if (!out) return;
    // Wet organic membrane pop
    this.noiseAt(out.in, 'pink', 0.0, 0.06, 1800, 520, 1.4, 'bandpass', 0.34, 0.002);
    this.oscAt(out.in, 0.0, 320, 72, 0.14, 'triangle', 0.24, 0.003, 950);
    // Heavy liquid splatter + prolonged caustic acid hiss
    this.noiseAt(out.in, 'pink', 0.03, 0.34, 1250, 340, 1.2, 'lowpass', 0.28, 0.01);
    this.noiseAt(out.in, 'white', 0.05, 0.58, 5200, 1900, 2.4, 'bandpass', 0.24, 0.02);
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
