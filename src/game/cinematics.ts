import * as THREE from 'three';
import type { AlienSpeciesId, AlienStrain, CineCaption, CineState, RadioSpeaker } from '../types';
import type { SectorTerrain } from '../world/terrain';
import { ALIEN_SPECIES } from './data';
import { FILM_TALK } from './filmTalk';
import { placeName } from './maps';
import type { MendDef } from './mending';
import { nameOf } from './recordings';
import type { Reel } from './recordings/reel';
import { SECTORS, sectorGridToWorld, type SectorDef } from './sectors';
import type { RadioLine } from './characters/lines';
import { STRAINS } from './strains';
import type { ArrivalShot } from './missions/types';
import type { Spoken } from '../audio/voice';

export interface Shot {
  dur: number;
  /** Which world the camera is in */
  set?: 'sector' | 'exterior' | 'cupboard';
  /** Places the camera; `k` runs 0..1 over the shot, `t` is seconds */
  cam: (k: number, t: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov?: number };
  caption?: Omit<CineCaption, 'id'>;
  /** What is heard with it, if the caption alone does not say */
  voice?: Spoken;
  enter?: () => void;
  tick?: (k: number, t: number, dt: number) => void;
  fadeIn?: number;
  fadeOut?: number;
  /** Overrides the scene's world speed */
  sim?: number;
  /** Stands on a tripod instead of on somebody's shoulder */
  tripod?: boolean;
}

export interface Cutscene {
  id: string;
  shots: Shot[];
  /** Speed of the world while it plays */
  simScale: number;
  skippable: boolean;
  /** The beat with everything that is said in it, for reading again */
  talk?: string;
  /** Nobody talks in it, so whoever is on the radio goes on talking */
  overRadio?: boolean;
  onEnd?: () => void;
}

export interface SubjectView {
  pos: THREE.Vector3;
  yaw: number;
}

export interface CineHost {
  terrain(): SectorTerrain;
  setFade(v: number): void;
  setGlitch(v: number): void;
  /** Work light multiplier: 0 = blackout */
  setPower(v: number): void;
  /** Somebody in the film says this, now */
  say(line: Spoken): void;
  /** How long that takes; 0 if it is only written */
  seconds(line: Spoken): number;
  /** What will be said in the film that begins */
  prepare(lines: Spoken[]): void;
  /** Can be read again from now on */
  remember(beat: string): void;
  /** All that Patch could say in year twelve */
  beep(): void;
  /** Nobody talks any more: a film begins, or was left before it was over */
  silence(): void;
  sting(name: 'boom' | 'riser' | 'ping' | 'power' | 'roar' | 'title' | 'glitch' | 'rumble', heavy?: boolean): void;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ease = (k: number): number => k * k * (3 - 2 * k);
const mix = (a: THREE.Vector3, b: THREE.Vector3, k: number): THREE.Vector3 => a.clone().lerp(b, k);

/** After the last word, before the picture changes */
const SAID = 0.75;

const spokenIn = ({ caption, voice }: Shot): Spoken | null => voice ?? (caption?.kind === 'line' && caption.speaker && caption.lines?.[0] ? { speaker: caption.speaker, text: caption.lines[0] } : null);

/** Plays one cutscene at a time: camera, fades and captions */
export class Director {
  private scene: Cutscene | null = null;
  private index = 0;
  private time = 0;
  private serial = 0;
  /** Seconds of the shot that runs: nobody is cut off in the middle of a sentence */
  private dur = 0;
  /** Seconds the operator has been breathing, and 0..1 how much one sees of it */
  private breath = 0;
  private held = 1;

  constructor(private readonly host: CineHost) {}

  public get active(): boolean {
    return this.scene !== null;
  }

  public get id(): string | null {
    return this.scene?.id ?? null;
  }

  public get simScale(): number {
    return this.scene?.shots[this.index]?.sim ?? this.scene?.simScale ?? 1;
  }

  /** Which world the camera is in */
  public get set(): NonNullable<Shot['set']> {
    return this.scene?.shots[this.index]?.set ?? 'sector';
  }

  public get exterior(): boolean {
    return this.set === 'exterior';
  }

  public get overRadio(): boolean {
    return this.scene?.overRadio ?? false;
  }

  public play(scene: Cutscene): void {
    if (this.scene) this.finish();
    this.scene = scene;
    this.index = 0;
    this.time = 0;
    this.serial++;
    if (scene.talk) this.host.remember(scene.talk);
    if (!scene.overRadio) {
      this.host.silence();
      this.host.prepare(scene.shots.flatMap((s) => spokenIn(s) ?? []));
    }
    this.begin();
  }

  public skip(): boolean {
    if (!this.scene?.skippable || (this.index === 0 && this.time < 0.35)) return false;
    this.finish();
    return true;
  }

  /** Drops the scene without running its ending, for leaving to the menu */
  public abort(): void {
    if (this.scene && !this.scene.overRadio) this.host.silence();
    this.scene = null;
    this.reset();
  }

  private begin(): void {
    const shots = this.scene!.shots;
    const shot = shots[this.index];
    const line = spokenIn(shot);
    // The same words under the next shot are the same sentence
    const again = line !== null && this.index > 0 && spokenIn(shots[this.index - 1])?.text === line.text;
    this.dur = line && !again ? Math.max(shot.dur, this.host.seconds(line) + SAID) : shot.dur;
    shot.enter?.();
    if (line && !again) this.host.say(line);
  }

  private reset(): void {
    this.host.setFade(0);
    this.host.setGlitch(0);
    this.host.setPower(1);
  }

  private finish(): void {
    const s = this.scene;
    if (s && !s.overRadio) this.host.silence();
    this.scene = null;
    this.reset();
    s?.onEnd?.();
  }

  public update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.scene) return;
    this.time += dt;
    let shot = this.scene.shots[this.index];
    while (this.time >= this.dur) {
      this.time -= this.dur;
      this.index++;
      if (this.index >= this.scene.shots.length) {
        this.finish();
        return;
      }
      shot = this.scene.shots[this.index];
      this.host.setGlitch(0);
      this.begin();
    }
    const t = this.time;
    const k = t / this.dur;
    shot.tick?.(k, t, dt);
    if (!this.scene) return;
    const c = shot.cam(k, t);
    // A little operator breathing keeps the shot alive. It goes on from one shot to the next
    this.breath += dt;
    this.held = shot.tripod ? 0 : Math.min(1, this.held + dt * 0.7);
    const b = this.breath;
    const sway = shot.set === 'exterior' ? 0 : 0.035 * this.held;
    camera.position.set(c.pos.x + Math.sin(b * 0.9) * sway, c.pos.y + Math.sin(b * 1.3 + 1) * sway, c.pos.z + Math.cos(b * 0.7) * sway);
    camera.lookAt(c.look);
    const fov = c.fov ?? 48;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const fi = shot.fadeIn ? 1 - Math.min(1, t / shot.fadeIn) : 0;
    const fo = shot.fadeOut ? Math.max(0, 1 - (this.dur - t) / shot.fadeOut) : 0;
    this.host.setFade(Math.max(fi, fo));
  }

  public state(): CineState | null {
    if (!this.scene) return null;
    const cap = this.scene.shots[this.index].caption;
    return {
      id: this.scene.id,
      skippable: this.scene.skippable,
      caption: cap ? { ...cap, id: `${this.serial}:${this.index}` } : null,
    };
  }
}

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

function line(speaker: RadioSpeaker, text: string): Omit<CineCaption, 'id'> {
  return { kind: 'line', speaker, lines: [text] };
}

export const says = ([speaker, text]: RadioLine): Omit<CineCaption, 'id'> => line(speaker, text);

/** Pulls a camera spot back toward its subject until nothing blocks the view */
export function clearSpot(terrain: SectorTerrain, subject: THREE.Vector3, want: THREE.Vector3): THREE.Vector3 {
  const d = want.clone().sub(subject);
  const len = d.length() || 1;
  d.divideScalar(len);
  const hit = terrain.raycast(subject.x, subject.y, subject.z, d.x, d.y, d.z, len + 0.5);
  // Furniture counts as well: nobody wants to meet somebody from inside a tram
  const prop = terrain.raycastProps(subject.x, subject.y, subject.z, d.x, d.y, d.z, len + 0.5, false);
  const near = Math.min(hit?.dist ?? Infinity, prop?.dist ?? Infinity);
  const safe = near < Infinity ? Math.max(0.8, near - 0.5) : len;
  const p = subject.clone().addScaledVector(d, Math.min(len, safe));
  const floor = terrain.kindAt(p.x, p.z) === 'solid' ? p.y : terrain.heightAt(p.x, p.z) + 0.35;
  p.y = Math.max(p.y, floor);
  return p;
}

export interface IntroStage {
  patch: SubjectView;
  breach: THREE.Vector3;
  /** Unit vector from the breach into the room */
  into: THREE.Vector3;
  /** The hull gives way */
  openBreach(): void;
  /** `ahead`: metres between them, on their way out of the breach */
  spawnCrawlers(n: number, ahead: number): void;
  clearCrawlers(): void;
  alarm(on: boolean): void;
  done(): void;
}

/** Cold open: the ark in deep space, then the wrong kind of knock on the hull */
export function introScene(host: CineHost, s: IntroStage): Cutscene {
  const head = s.patch.pos.clone().add(V(0, 1.45, 0));
  const f = V(Math.sin(s.patch.yaw), 0, Math.cos(s.patch.yaw));
  const r = V(f.z, 0, -f.x);
  const breachEye = s.breach.clone().add(V(0, 2.4, 0));
  let more = 0;
  return {
    id: 'intro',
    talk: 'film_intro',
    simScale: 1,
    skippable: true,
    shots: [
      {
        dur: 8.5,
        set: 'exterior',
        fadeIn: 2.4,
        enter: () => host.sting('rumble'),
        cam: (k) => ({ pos: mix(V(350, 26, 150), V(262, 14, 118), ease(k)), look: mix(V(130, 0, -30), V(20, -6, -10), k), fov: 42 }),
        caption: { kind: 'crawl', lines: ['USV AEGIS-IX', 'COLONY ARK, 40,000 SLEEPERS', 'YEAR 212 OF 340', 'CREW ON DUTY: 1 (JANITORIAL)'] },
      },
      {
        dur: 7,
        set: 'exterior',
        fadeOut: 0.9,
        enter: () => host.sting('title'),
        // Under the shaded belly, so the title reads against dark hull
        cam: (k) => ({ pos: mix(V(258, -50, 56), V(186, -60, 86), k), look: mix(V(66, 11, 0), V(46, 5, 0), k), fov: 50 }),
        caption: { kind: 'title', title: 'THE ODD WATCH', kicker: 'Clear the decks' },
      },
      {
        dur: 5,
        fadeIn: 0.5,
        enter: () => {
          host.sting('boom', true);
          s.openBreach();
        },
        tick: (k, t) => {
          host.setPower(t < 0.5 ? 1 : Math.random() < 0.3 ? 0.05 : 0.28 + 0.1 * Math.sin(t * 30));
          host.setGlitch(t < 0.35 ? 0.5 : k > 0.93 ? 0.4 : 0);
        },
        cam: (k) => {
          const from = clearSpot(host.terrain(), breachEye, breachEye.clone().addScaledVector(s.into, 15).add(V(0, 1.2, 0)));
          const to = clearSpot(host.terrain(), breachEye, breachEye.clone().addScaledVector(s.into, 8.5));
          return { pos: mix(from, to, ease(k)), look: breachEye, fov: 44 };
        },
        caption: says(FILM_TALK.intro[0]),
      },
      {
        dur: 4.6,
        enter: () => {
          host.sting('power');
          host.setPower(0.5);
        },
        cam: (k) => {
          const pos = clearSpot(host.terrain(), head, head.clone().addScaledVector(f, 2.5 - k * 0.5).addScaledVector(r, 1.0 - k * 1.5).add(V(0, -0.25 + k * 0.15, 0)));
          return { pos, look: head.clone().add(V(0, -0.12, 0)), fov: 40 };
        },
        caption: says(FILM_TALK.intro[1]),
      },
      {
        dur: 3.9,
        sim: 0.5,
        fadeOut: 0.35,
        enter: () => {
          more = 0;
          s.spawnCrawlers(6, 0.7);
          s.alarm(true);
          host.sting('riser');
        },
        tick: (k) => {
          host.setPower(0.35);
          // They keep coming until the picture goes dark
          while (more < Math.floor(k * 14)) {
            more++;
            s.spawnCrawlers(1, 0);
          }
          if (k > 0.9) host.setGlitch((k - 0.9) * 9);
        },
        cam: (k) => {
          const want = s.breach.clone().addScaledVector(s.into, 13.5 - k * 1.2).add(V(0, 0.75, 0));
          return { pos: clearSpot(host.terrain(), breachEye, want), look: breachEye.clone().add(V(0, -1.1 + k * 0.3, 0)), fov: 52 };
        },
        caption: says(FILM_TALK.intro[2]),
      },
    ],
    onEnd: () => {
      s.clearCrawlers();
      s.done();
    },
  };
}

/** Arrival: a look at the breach, then the ride along the path the swarm will take */
export function arrivalScene(host: CineHost, sector: SectorDef, route: THREE.Vector3[], breach: THREE.Vector3, into: THREE.Vector3, home: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }, onEnd: () => void): Cutscene {
  const eye = breach.clone().add(V(0, 2.6, 0));
  const curve = new THREE.CatmullRomCurve3(route.length >= 2 ? route : [breach, home.pos]);
  const terrain = host.terrain();
  const lift = (p: THREE.Vector3, k: number): THREE.Vector3 => {
    const roof = terrain.ceilingAt(p.x, p.z);
    const hop = 3.2 + Math.sin(k * Math.PI) * 5;
    return V(p.x, Math.min(roof - 1.1, p.y + hop), p.z);
  };
  const start = clearSpot(terrain, eye, eye.clone().addScaledVector(into, 10).add(V(0, 1, 0)));
  return {
    id: 'arrival',
    simScale: 1,
    skippable: true,
    shots: [
      {
        dur: 3.4,
        fadeIn: 0.7,
        enter: () => host.sting('boom'),
        cam: (k) => ({ pos: mix(start, clearSpot(terrain, eye, eye.clone().addScaledVector(into, 7)), ease(k)), look: eye, fov: 46 }),
        caption: { kind: 'place', kicker: `Sector ${sector.index + 1} of ${SECTORS.length}`, title: sector.name, lines: [sector.subtitle.replace(/^[^/]+\/\/\s*/, '')], color: sector.accentColor },
      },
      {
        dur: Math.min(7, 3.6 + curve.getLength() / 60),
        enter: () => host.sting('rumble'),
        cam: (k) => {
          const e = ease(Math.min(1, k * 1.02));
          const p = lift(curve.getPointAt(Math.min(1, e * 0.94)), e);
          const q = curve.getPointAt(Math.min(1, e * 0.94 + 0.09)).add(V(0, 1.6, 0));
          const settle = ease(THREE.MathUtils.clamp((k - 0.76) / 0.24, 0, 1));
          return { pos: p.lerp(home.pos, settle), look: q.lerp(home.look, settle), fov: THREE.MathUtils.lerp(60, home.fov, settle) };
        },
        caption: { kind: 'place', kicker: `Sector ${sector.index + 1} of ${SECTORS.length}`, title: sector.name, lines: [`${sector.waves.length} waves. Watch the breaches.`], color: sector.accentColor },
      },
    ],
    onEnd,
  };
}

/** Arrival at a place that deserves a tour: a few looks at it, and back to whoever is on shift */
export function tourArrival(host: CineHost, sector: SectorDef, shots: ArrivalShot[], missions: number, home: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }, onEnd: () => void): Cutscene {
  const terrain = host.terrain();
  const at = ([c, r, h]: [number, number, number]): THREE.Vector3 => {
    const [x, z] = sectorGridToWorld(sector, c, r);
    return V(x, (terrain.isWalkable(x, z) ? terrain.heightAt(x, z) : 0) + h, z);
  };
  const kicker = sector.mission ? `Chapter two: Shore leave. ${sector.index - 7} of ${missions}` : `Sector ${sector.index + 1} of ${SECTORS.length}. ${sector.name}`;
  const title = sector.mission ? sector.name : sector.mapName;
  return {
    id: 'arrival',
    simScale: 1,
    skippable: true,
    shots: shots.map((s, i) => {
      const [from, to, look] = [at(s.from), at(s.to), at(s.look)];
      const last = i === shots.length - 1;
      return {
        dur: s.dur,
        fadeIn: i === 0 ? 0.9 : 0.35,
        enter: () => host.sting(i === 0 ? 'boom' : 'rumble'),
        cam: (k: number) => {
          const settle = last ? ease(THREE.MathUtils.clamp((k - 0.72) / 0.28, 0, 1)) : 0;
          return { pos: mix(from, to, ease(k)).lerp(home.pos, settle), look: look.clone().lerp(home.look, settle), fov: THREE.MathUtils.lerp(52, home.fov, settle) };
        },
        caption: { kind: 'place' as const, kicker, title, lines: [s.line], color: sector.accentColor },
      };
    }),
    onEnd,
  };
}

/** What the film of a repair needs of whoever does it, see `MendFilm` */
export interface MendWork {
  begin(tripod: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }): void;
  work(dt: number): void;
  takePhoto(): void;
  assemble(dt: number): void;
  /** How long the new thing takes to come out from under the photograph */
  seconds: number;
}

function mendEye(host: CineHost, sector: SectorDef, [c, r, h]: [number, number, number]): THREE.Vector3 {
  const terrain = host.terrain();
  const [x, z] = sectorGridToWorld(sector, c, r);
  return V(x, (terrain.isWalkable(x, z) ? terrain.heightAt(x, z) : 0) + h, z);
}

/** Where the camera of `mendedScene` starts from: the repair is filmed from the same place */
function mendTripod(host: CineHost, sector: SectorDef, { shot }: MendDef): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } {
  return { pos: mendEye(host, sector, shot.from), look: mendEye(host, sector, shot.look), fov: shot.fov ?? 50 };
}

/** The work itself, with one picture every few minutes: Patch hurries about, and the nights go by */
export function mendingScene(host: CineHost, sector: SectorDef, job: MendDef, eye: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }, work: MendWork, onEnd: () => void): Cutscene {
  const tripod = mendTripod(host, sector, job);
  const NIGHTS = 3;
  return {
    id: 'mending',
    simScale: 1,
    skippable: true,
    shots: [
      { dur: 0.4, fadeOut: 0.36, cam: () => eye },
      {
        dur: 6.4,
        // The rest of the ship hurries as well
        sim: 2.4,
        tripod: true,
        fadeIn: 0.4,
        enter: () => work.begin(tripod),
        tick: (k, _t, dt) => {
          host.setPower(1 - 0.36 * (1 - Math.cos(k * NIGHTS * Math.PI * 2)));
          work.work(dt);
        },
        cam: () => tripod,
        caption: line('patch', job.dark),
      },
      {
        dur: 0.1,
        tripod: true,
        enter: () => {
          host.setPower(1);
          work.takePhoto();
        },
        cam: () => tripod,
      },
    ],
    onEnd,
  };
}

/** One slow look at what has been put right, while somebody says something. `work`: it is still being put together */
export function mendedScene(host: CineHost, sector: SectorDef, job: MendDef, said: RadioLine[], work: MendWork | null, onEnd: () => void): Cutscene {
  const at = (spot: [number, number, number]): THREE.Vector3 => mendEye(host, sector, spot);
  const move = (shot: MendDef['shot'], parts: number) => {
    const [from, to, look] = [at(shot.from), at(shot.to), at(shot.look)];
    return (part: number) => (k: number) => ({ pos: mix(from, to, ease((part + k) / parts)), look, fov: shot.fov ?? 50 });
  };
  const cam = move(job.shot, said.length + (job.close ? 0 : 1));
  const close = job.close && move(job.close, 1);
  const tripod = mendTripod(host, sector, job);
  const last: Shot[] = work ? [{ dur: work.seconds, tripod: true, cam: () => tripod, tick: (_k, _t, dt) => work.assemble(dt), caption: { kind: 'crawl', lines: [job.later] } }] : [];
  return {
    id: 'mended',
    simScale: 1,
    skippable: true,
    shots: [
      ...last,
      {
        dur: 4.6,
        fadeIn: work ? 0 : 1.6,
        enter: () => {
          if (!work) host.setFade(1);
          host.sting('title');
        },
        cam: cam(0),
        caption: { kind: 'place', kicker: placeName(sector), title: job.name, lines: [job.gain], color: sector.accentColor },
      },
      ...said.map(([who, text], i): Shot => ({ dur: 3.2 + text.length * 0.045, cam: close && i === said.length - 1 ? close(0) : cam(i + 1), caption: line(who, text), fadeOut: i === said.length - 1 ? 0.7 : 0 })),
    ],
    onEnd,
  };
}

/** A line of an old recording, as it is looked for among the voices */
export const inReel = (who: string, text: string): Spoken => ({ speaker: who, text, where: 'reel' });

/**
 * What the camera saw: the view goes into the lens and stays there until the tape is over. The old thing still does
 * what it was made for, it follows whoever is moving or talking and draws near when the room empties.
 */
export function recordingScene(host: CineHost, reel: Reel, eye: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }, roll: () => void, onEnd: () => void): Cutscene {
  const { rec } = reel;
  const seen = (): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } => ({ pos: reel.lens.clone(), look: reel.focus.clone(), fov: reel.fov });
  // One shot per line, and one for every silence in between
  const beats: Array<{ from: number } & Pick<Shot, 'caption' | 'voice' | 'enter'>> = [{ from: 0, caption: { kind: 'place', kicker: rec.when, title: rec.title, lines: [], color: '#c9b6ff' } }];
  if (rec.lines[0][0] > 5.4) beats.push({ from: 4.8 });
  for (const [i, [at, who, text, voice = 0]] of rec.lines.entries()) {
    beats.push({ from: at, caption: { kind: 'line', who: nameOf(who), lines: [text] }, ...(who === 'patch' ? { enter: () => host.beep() } : { voice: inReel(who, text) }) });
    const over = at + Math.max(1.7 + text.length * 0.06, voice + SAID);
    if (over < (rec.lines[i + 1]?.[0] ?? rec.seconds) - 0.4) beats.push({ from: over });
  }
  const shots = beats.map(({ from, ...beat }, i): Shot => ({ dur: Math.max(0.05, (beats[i + 1]?.from ?? rec.seconds) - from), cam: seen, ...beat }));
  shots[0].enter = roll;
  shots[0].tick = (_, t) => host.setGlitch(t < 0.5 ? 0.55 * (1 - t / 0.5) : 0);
  const tail: Shot = rec.cut
    ? { dur: 1.5, cam: seen, enter: () => (host.setFade(1), host.sting('glitch')) }
    : { dur: 2.6, cam: seen, fadeOut: 1 };
  return {
    id: 'recording',
    simScale: 1,
    skippable: true,
    shots: [
      {
        dur: 1.3,
        cam: (k) => ({ pos: mix(eye.pos, reel.lens, ease(k)), look: mix(eye.look, reel.focus, ease(Math.min(1, k * 1.4))), fov: eye.fov + (reel.fov - eye.fov) * ease(k) }),
        tick: (k) => host.setGlitch(k > 0.8 ? (k - 0.8) * 2.6 : 0),
      },
      ...shots,
      tail,
    ],
    onEnd,
  };
}

/** What a scene outside needs of the living ship */
export interface GuestView {
  /** 1: holds on to the ark, 0: free */
  hold(k: number): void;
  named(yes: boolean): void;
  /** Metres from where it hung */
  drift(x: number, y: number, z: number): void;
  berth: THREE.Vector3;
  face(): THREE.Vector3;
}

/** The end of The Guest: a heart finds its rhythm, somebody lets go, and somebody gets a name */
export function guestEnding(host: CineHost, sector: SectorDef, out: GuestView, onEnd: () => void): Cutscene {
  const at = (c: number, r: number, h: number): THREE.Vector3 => {
    const [x, z] = sectorGridToWorld(sector, c, r);
    return V(x, h, z);
  };
  const b = out.berth;
  const heart = at(15.6, 43, 9.4);
  return {
    id: 'mission_end',
    talk: 'film_guest',
    simScale: 0.6,
    skippable: true,
    shots: [
      {
        dur: 7,
        fadeIn: 0.8,
        fadeOut: 0.8,
        enter: () => host.sting('rumble'),
        cam: (k) => ({ pos: mix(at(23.4, 47.4, 3.2), at(21.2, 46, 6), ease(k)), look: heart, fov: 46 }),
        caption: says(FILM_TALK.guest[0]),
      },
      {
        dur: 9,
        set: 'exterior',
        fadeIn: 0.9,
        enter: () => {
          out.named(false);
          out.hold(1);
          out.drift(0, 0, 0);
          host.sting('title');
        },
        tick: (k) => {
          const go = ease(THREE.MathUtils.clamp((k - 0.28) / 0.6, 0, 1));
          out.hold(1 - go);
          out.drift(10 * go * go, -16 * go * go, 34 * go * go);
        },
        cam: (k) => ({ pos: mix(V(b.x + 150, b.y - 26, 176), V(b.x + 176, b.y + 6, 150), ease(k)), look: V(b.x + 6, b.y + 26, 0), fov: 44 }),
        caption: says(FILM_TALK.guest[1]),
      },
      {
        dur: 8,
        set: 'exterior',
        enter: () => {
          out.named(true);
          out.hold(0);
          host.sting('ping');
        },
        tick: (k) => out.drift(14 + 10 * k, -22, 40),
        cam: (k) => {
          const f = out.face();
          return { pos: f.clone().add(mix(V(9, 3.5, 19), V(38, 9, 48), ease(k))), look: f.clone().add(mix(V(0, 0, 0), V(-6, 0, 0), ease(k))), fov: 40 };
        },
        caption: says(FILM_TALK.guest[2]),
      },
      {
        dur: 7.5,
        set: 'exterior',
        fadeOut: 1.4,
        tick: (k) => out.drift(40 + 90 * ease(k), -24 - 6 * k, 58 + 26 * k),
        cam: (k) => ({ pos: mix(V(b.x + 300, b.y + 10, 210), V(b.x + 330, b.y + 26, 236), k), look: V(b.x + 40, b.y + 24, 30), fov: 42 }),
        caption: says(FILM_TALK.guest[3]),
      },
    ],
    onEnd,
  };
}

/** The end of Low Tide: the harps play, and somebody answers */
export function shoreEnding(host: CineHost, sector: SectorDef, onEnd: () => void): Cutscene {
  const terrain = host.terrain();
  const at = (c: number, r: number, h: number): THREE.Vector3 => {
    const [x, z] = sectorGridToWorld(sector, c, r);
    return V(x, (terrain.isWalkable(x, z) ? terrain.heightAt(x, z) : 0) + h, z);
  };
  return {
    id: 'mission_end',
    talk: 'film_shore',
    simScale: 0.6,
    skippable: true,
    shots: [
      {
        dur: 7.5,
        fadeIn: 0.8,
        enter: () => host.sting('title'),
        cam: (k) => ({ pos: mix(at(75.4, 19.6, 1.4), at(77, 18.8, 5), ease(k)), look: at(78, 10.4, 12), fov: 52 }),
        caption: says(FILM_TALK.shore[0]),
      },
      {
        dur: 7.5,
        cam: (k) => ({ pos: mix(at(66, 31, 13), at(62, 34, 17), ease(k)), look: at(78, 14, 8), fov: 48 }),
        caption: says(FILM_TALK.shore[1]),
      },
      {
        dur: 8,
        fadeOut: 1.2,
        enter: () => host.sting('rumble'),
        cam: (k) => ({ pos: mix(at(80.4, 15.4, 1.2), at(79.4, 13.6, 2), k), look: at(77.4, 8.4, 5), fov: 44 }),
        caption: says(FILM_TALK.shore[2]),
      },
    ],
    onEnd,
  };
}

/** The end of The Nursery, and of the chapter: a bucket is empty */
export function nurseryEnding(host: CineHost, sector: SectorDef, crumb: () => THREE.Vector3, out: GuestView, onEnd: () => void): Cutscene {
  const at = (c: number, r: number, h: number): THREE.Vector3 => {
    const [x, z] = sectorGridToWorld(sector, c, r);
    return V(x, h, z);
  };
  const b = out.berth;
  const [mc, mr] = sector.mission!.stages[2].marks![0].at;
  return {
    id: 'mission_end',
    talk: 'film_nursery',
    simScale: 0.7,
    skippable: true,
    shots: [
      {
        dur: 7.5,
        fadeIn: 0.9,
        cam: (k) => ({ pos: mix(at(mc - 6.6, mr + 2.4, 2), at(mc - 5.4, mr + 1.8, 3), ease(k)), look: at(mc, mr, 7.2), fov: 48 }),
        caption: says(FILM_TALK.nursery[0]),
      },
      {
        dur: 7,
        cam: (k) => {
          const c = crumb();
          const away = at(mc, mr, 0).sub(c).setY(0).normalize();
          return { pos: c.clone().addScaledVector(away, mix(V(5, 0, 0), V(3.4, 0, 0), ease(k)).x).add(V(0.9, 2, 0.9)), look: c.clone().add(V(0, 1.3, 0)), fov: 42 };
        },
        caption: says(FILM_TALK.nursery[1]),
      },
      {
        dur: 7.5,
        fadeOut: 1,
        cam: (k) => ({ pos: mix(at(mc - 4.5, mr + 1.75, 3.3), at(mc - 3.85, mr + 1.3, 2.5), ease(k)), look: at(mc - 2.45, mr + 0.3, 1.55), fov: 42 }),
        caption: says(FILM_TALK.nursery[2]),
      },
      {
        dur: 8.5,
        set: 'exterior',
        fadeIn: 1.2,
        enter: () => {
          out.named(true);
          out.hold(0);
          host.sting('title');
        },
        tick: (k) => out.drift(30 + 26 * k, -20, 52),
        cam: (k) => ({ pos: mix(V(b.x + 270, b.y + 40, 230), V(b.x + 316, b.y + 60, 190), ease(k)), look: V(b.x + 30, b.y + 22, 14), fov: 44 }),
        caption: says(FILM_TALK.nursery[3]),
      },
      {
        dur: 8,
        set: 'exterior',
        fadeOut: 1.8,
        tick: (k) => out.drift(56 + 30 * k, -20 + 4 * k, 52),
        cam: (k) => ({ pos: mix(V(b.x - 330, b.y + 90, 260), V(b.x - 400, b.y + 110, 300), k), look: V(b.x + 60, b.y + 40, 0), fov: 40 }),
        caption: says(FILM_TALK.nursery[4]),
      },
    ],
    onEnd,
  };
}

const WEAKNESS: Record<AlienSpeciesId, string> = {
  drone: 'Spikes, sealant, and anything that shoots automatically.',
  stalker: 'Fragile once you pin it down. Freeze it, stun it, or knock it into a pit.',
  squid: 'Floats right over floor traps. Use sentries, lasers, and arc pylons.',
  spitter: 'Slow and soft. Pop its acid sacs before it melts your defenses.',
  juggernaut: 'Hit the glowing flank vents. Pits work on it too.',
  matriarch: 'Aim for the vents under her crest, and clear her drones before they swarm you.',
  brood: 'Focus fire when its petals open. Destroying it kills every alien it spawned.',
  stalk: 'Shoot the glowing bulb on top, or step right underneath where it cannot fire.',
  lash: 'Dodge when it rears up, then shoot it while it recovers on the floor.',
  auntie: "Keep shooting until she sets the bucket down, or destroy her nest so she has nowhere to take it.",
  mother: "She can't be killed, only forced to hold still.",
  heron: 'Move out of the shadow, then shoot the arm while it lies on the deck.',
};

/** Slow motion introduction for a creature nobody has met yet. Null where there is no room for a camera: try again later. */
export function specimenScene(host: CineHost, species: AlienSpeciesId, strain: AlienStrain | null, subject: () => SubjectView | null, note: string, onEnd: () => void): Cutscene | null {
  const spec = ALIEN_SPECIES[species];
  const def = strain ? STRAINS[strain] : null;
  const boss = species === 'matriarch' || species === 'mother';
  const scale = def?.scale ?? 1;
  const size = spec.height * scale;
  // What floats carries its body high over its middle
  const high = species === 'squid' ? 0.3 : 0;
  let last: SubjectView = subject() ?? { pos: V(0, 0, 0), yaw: 0 };
  /** Turned by this much to the side where there is room for a camera, and lifted this many bodies higher */
  let turn = 0;
  let lift = 0;
  const stand = (ang: number, dist: number, up: number, aim: number): { mid: THREE.Vector3; pos: THREE.Vector3 } => {
    const mid = last.pos.clone().add(V(0, size * (aim + high), 0));
    const a = last.yaw + ang + turn;
    const want = last.pos.clone().add(V(Math.sin(a) * dist, size * (up + lift), Math.cos(a) * dist));
    return { mid, pos: clearSpot(host.terrain(), mid, want) };
  };
  const view = (ang: number, dist: number, up: number, aim: number): { pos: THREE.Vector3; look: THREE.Vector3 } => {
    last = subject() ?? last;
    const { mid, pos } = stand(ang, dist, up, aim);
    // Frame it off centre: the caption takes the right side
    const away = mid.clone().sub(pos);
    const shift = away.length() * 0.24;
    const right = V(-away.z, 0, away.x).normalize();
    return { pos, look: mid.addScaledVector(right, shift) };
  };
  const reach = (2.2 + (size * 1.25 + spec.radius) * (scale > 1 ? 1.2 : 1)) * (1 + high * 1.6);
  const caption: Omit<CineCaption, 'id'> = {
    kind: 'species',
    kicker: def ? def.tag : boss ? 'Apex threat' : `Threat: ${spec.threatClass.toLowerCase()}`,
    title: def?.name ?? spec.name,
    lines: [def?.note ?? note, def?.weakness ?? WEAKNESS[species]],
    color: def ? '#' + def.tint.toString(16).padStart(6, '0') : spec.bioColor,
  };
  const side = Math.random() < 0.5 ? 1 : -1;
  // From the front if there is room, otherwise from wherever there is, and over the heads of a crowd if need be
  let best = -Infinity;
  let free = [0, 0];
  let most = 0;
  for (const over of [0, 0.7, 1.4]) {
    for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2, Math.PI]) {
      [turn, lift] = [t, over];
      const room = Math.min(...(boss ? [0.5, -0.35, -0.7] : [0.62, 0.37, 0.12]).map((ang) => {
        const { mid, pos } = stand(ang * side, reach, 0.5, 0.55);
        return pos.distanceTo(mid) / reach;
      }));
      const score = Math.min(1, room) - Math.abs(t) * 0.1 - over * 0.2;
      if (score > best) [best, free, most] = [score, [t, over], room];
    }
  }
  if (most < 0.78) return null;
  [turn, lift] = free;
  const shots: Shot[] = boss
    ? [
        {
          dur: 2.6,
          enter: () => host.sting('roar', true),
          tick: (k) => host.setPower(0.35 + 0.1 * Math.sin(k * 60)),
          cam: (k) => ({ ...view(0.5 * side, reach * 0.62, 0.12, 0.32 + k * 0.4), fov: 50 }),
        },
        { dur: 4.2, enter: () => host.sting('boom', true), cam: (k) => ({ ...view((-0.35 - k * 0.35) * side, reach * (1.05 + k * 0.2), 0.42, 0.55), fov: 46 }), caption },
      ]
    : [
        {
          dur: 3.9,
          enter: () => host.sting('roar', spec.hp > 600),
          cam: (k) => ({ ...view((0.62 - k * 0.5) * side, reach * (1.02 - k * 0.12), 0.5, 0.55), fov: 40 }),
          caption,
        },
      ];
  return { id: `meet:${strain ?? species}`, simScale: boss ? 0.32 : 0.14, skippable: true, overRadio: true, shots, onEnd };
}

/** The core goes: orbit it while the feed falls apart */
export function defeatScene(host: CineHost, core: THREE.Vector3, blast: () => void, onEnd: () => void, mission = false): Cutscene {
  const mid = core.clone().add(V(0, 3, 0));
  let next = 0;
  return {
    id: 'defeat',
    simScale: 0.45,
    skippable: true,
    shots: [
      {
        dur: 4.6,
        fadeOut: 1.1,
        enter: () => host.sting('riser'),
        tick: (k, t) => {
          if (t >= next) {
            next = t + 0.42;
            blast();
          }
          host.setPower(Math.random() < 0.4 ? 0.05 : 0.3);
          host.setGlitch(Math.max(0, k - 0.45) * 1.7);
        },
        cam: (k) => {
          const a = 0.6 + k * 0.7;
          return { pos: clearSpot(host.terrain(), mid, mid.clone().add(V(Math.cos(a) * 15, 3.5 + k * 2, Math.sin(a) * 15))), look: mid, fov: 50 };
        },
        caption: line('solaris', mission ? 'They have him. They are being very careful with him, which makes it worse.' : 'Core containment is gone. Patch, get to a pod.'),
      },
    ],
    onEnd,
  };
}

/** Finale: the ark sails on */
export function finaleScene(host: CineHost, onEnd: () => void): Cutscene {
  return {
    id: 'finale',
    talk: 'film_finale',
    simScale: 0.2,
    skippable: true,
    shots: [
      {
        dur: 6.5,
        set: 'exterior',
        fadeIn: 1.4,
        enter: () => host.sting('title'),
        cam: (k) => ({ pos: mix(V(-40, 40, 130), V(90, 56, 168), ease(k)), look: V(10, 0, 0), fov: 44 }),
        caption: says(FILM_TALK.finale[0]),
      },
      {
        dur: 6.5,
        set: 'exterior',
        fadeOut: 1.4,
        cam: (k) => ({ pos: mix(V(-420, 60, 190), V(-520, 90, 250), k), look: V(60, 0, -40), fov: 40 }),
        caption: says(FILM_TALK.finale[1]),
      },
    ],
    onEnd,
  };
}

/** What the film in the broom cupboard needs of the place (`CupboardSet`), in metres of the cupboard: the door is at z = 0, the corridor in front of it */
export interface CupboardView {
  /** 0 shut, 1 wide open */
  door(k: number): void;
  /** Something in there sneezes, and the door jumps */
  sneeze(): void;
  /** 1: he sits all the way down in the bucket, 0: he looks over the rim */
  shy(k: number): void;
  /** 0 to 1: he hums along */
  sing(k: number): void;
  patch(x: number, z: number, yaw: number, mood: 'idle' | 'happy' | 'hit'): void;
  /** One line of the lullaby, in a very small voice */
  hum(): void;
  at(x: number, y: number, z: number): THREE.Vector3;
}

/** After the finale, or before the first landing for whoever has not seen it: who has been living in the mop bucket, and why they came */
export function crumbScene(host: CineHost, room: CupboardView, out: GuestView, onEnd: () => void): Cutscene {
  const at = room.at;
  const b = out.berth;
  const sneezes = (...when: number[]): Shot['tick'] => (_k, t, dt) => {
    for (const w of when) if (t >= w && t - dt < w) room.sneeze();
  };
  /** From one place to another, and what it looks at */
  const move = (from: THREE.Vector3, to: THREE.Vector3, look: THREE.Vector3, fov: number): Shot['cam'] => (k) => ({ pos: mix(from, to, ease(k)), look, fov });
  return {
    id: 'crumb',
    talk: 'film_crumb',
    simScale: 0.2,
    skippable: true,
    shots: [
      {
        dur: 5,
        set: 'cupboard',
        fadeIn: 1.2,
        enter: () => {
          room.door(0);
          room.shy(1);
          room.sing(0);
          room.patch(0.5, 1.75, Math.PI + 0.25, 'idle');
        },
        tick: sneezes(1.1),
        cam: move(at(-1.7, 1.5, 3.5), at(-1.45, 1.4, 3.1), at(0.1, 1.05, 0.4), 44),
        caption: says(FILM_TALK.crumb[0]),
      },
      {
        dur: 3.6,
        set: 'cupboard',
        tick: sneezes(2.3),
        cam: move(at(-0.75, 1.25, 0.42), at(-0.6, 1.25, 0.46), at(0.42, 1.2, 1.7), 38),
        caption: says(FILM_TALK.crumb[1]),
      },
      {
        dur: 5.2,
        set: 'cupboard',
        enter: () => room.patch(0.32, 0.95, Math.PI + 0.1, 'idle'),
        tick: (k) => room.door(ease(THREE.MathUtils.clamp((k - 0.12) / 0.4, 0, 1))),
        cam: move(at(-0.6, 0.66, -1.72), at(-0.54, 0.76, -1.64), at(0.16, 0.86, 0.4), 60),
        caption: says(FILM_TALK.crumb[2]),
      },
      {
        dur: 6,
        set: 'cupboard',
        enter: () => {
          room.door(1);
          room.shy(0);
          room.hum();
        },
        tick: (k) => room.sing(ease(THREE.MathUtils.clamp((k - 0.35) / 0.2, 0, 1))),
        cam: move(at(0.34, 0.86, 0.3), at(0.22, 0.78, 0.02), at(-0.14, 0.55, -0.98), 34),
        caption: says(FILM_TALK.crumb[3]),
      },
      {
        dur: 5,
        set: 'cupboard',
        enter: () => {
          room.patch(0.3, 0.42, Math.PI + 0.35, 'happy');
          room.sing(0);
        },
        cam: move(at(0.86, 0.98, -1.72), at(0.8, 0.92, -1.64), at(-0.04, 0.82, -0.3), 54),
        caption: says(FILM_TALK.crumb[4]),
      },
      {
        dur: 6,
        set: 'cupboard',
        cam: move(at(0.06, 0.8, 0.02), at(0.0, 0.72, -0.2), at(-0.17, 0.61, -0.98), 29),
        caption: says(FILM_TALK.crumb[5]),
      },
      {
        dur: 4.8,
        set: 'cupboard',
        cam: move(at(-0.3, 0.72, -0.72), at(-0.25, 0.78, -0.66), at(0.26, 1.2, 0.36), 50),
        caption: says(FILM_TALK.crumb[6]),
      },
      {
        dur: 5.6,
        set: 'cupboard',
        enter: () => room.hum(),
        tick: (k) => room.sing(ease(THREE.MathUtils.clamp(k / 0.2, 0, 1))),
        cam: move(at(-0.55, 1.35, 2.3), at(-0.68, 1.4, 2.75), at(0.02, 0.78, -0.5), 38),
        caption: says(FILM_TALK.crumb[7]),
      },
      {
        dur: 6,
        set: 'cupboard',
        fadeOut: 0.9,
        enter: () => room.sing(0),
        cam: move(at(-0.68, 1.4, 2.75), at(-0.95, 1.5, 3.4), at(0.02, 0.85, -0.4), 42),
        caption: says(FILM_TALK.crumb[8]),
      },
      {
        dur: 7,
        set: 'exterior',
        fadeIn: 0.9,
        enter: () => {
          out.named(false);
          out.hold(1);
          out.drift(0, 0, 0);
          host.sting('rumble');
        },
        cam: (k) => ({ pos: mix(V(b.x + 196, b.y + 92, 196), V(b.x + 168, b.y - 14, 172), ease(k)), look: V(b.x + 6, b.y + 34 - 8 * ease(k), 0), fov: 44 }),
        caption: says(FILM_TALK.crumb[9]),
      },
      {
        dur: 5,
        set: 'exterior',
        fadeOut: 1.4,
        cam: (k) => ({ pos: mix(V(b.x + 168, b.y - 14, 172), V(b.x + 214, b.y - 8, 226), ease(k)), look: V(b.x + 6, b.y + 26, 0), fov: 44 }),
        caption: says(FILM_TALK.crumb[10]),
      },
    ],
    onEnd,
  };
}
