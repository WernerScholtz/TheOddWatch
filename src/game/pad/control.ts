import { PadCursor } from '../../ui/padCursor';
import type { PhotoMode } from '../photoMode';
import type { GameSettings, KeyBindAction } from '../settings';
import { HOLD_TO_START, padCap, padInHand, takeInHand } from './caps';
import { type PadButton, PadDevice, type Stick } from './device';

/** What the pad is for at the moment: a page, the fight, the large map, a film, the souvenir camera, the turntable */
export type PadScene = 'desk' | 'play' | 'map' | 'film' | 'camera' | 'lab';

/** What the crosshair is on, or next to. Angles in radians, seen from the camera */
export interface PadTarget {
  id: number;
  yaw: number;
  pitch: number;
  /** From the crosshair to its edge; below zero the crosshair is on it */
  off: number;
}

export interface PadHost {
  readonly settings: GameSettings;
  readonly photo: PhotoMode | null;
  scene(): PadScene;
  /** Changes when another page comes up */
  page(): string;
  /** A defense is in the hand, or it is about to sell one */
  handsFull(): 'build' | 'sell' | null;
  reading(): boolean;
  waiting(): boolean;
  turn(yaw: number, pitch: number): void;
  target(): PadTarget | null;
  /** On the large map: where the mark points */
  point(x: number, y: number): void;
  main(down: boolean): void;
  putAway(): void;
  pause(): void;
  weapon(step: number): void;
  build(step: number): void;
  rotate(step: number): void;
  orbit(dx: number, dy: number): void;
  zoom(d: number): void;
  /** A button counts as touching the page, and only then may it make a sound */
  wake(): void;
  /** Prompts have to be written anew */
  handsChanged(): void;
}

const STILL: Stick = { x: 0, y: 0 };
/** Radians a second with the stick all the way over */
const YAW = 2.7;
const PITCH = 1.9;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * A controller, from the title to the last wave. In the fight the buttons do what the keys do, by the same way the keys
 * take, so a rule for a key holds for its button too. On pages it moves a mark (`PadCursor`) that presses the buttons
 * that are there anyway, so no page has to know about it.
 */
export class PadControl {
  readonly device = new PadDevice();
  private readonly cursor = new PadCursor();
  private scene: PadScene | null = null;
  private page = '';
  private readonly held = new Map<PadButton, string>();
  private firing = false;
  private waveSent = false;
  /** Builds up while the stick is held right over, to turn round quickly */
  private rush = 0;
  private yaw = 0;
  private pitch = 0;
  private last: PadTarget | null = null;
  /** The mark works the panel of the souvenir camera instead of flying it */
  private onPanel = false;

  constructor(private readonly host: PadHost) {
    // Whoever touches the keyboard or the mouse has put the controller down
    const down = (e: Event): void => {
      if (e.isTrusted && !(e instanceof MouseEvent && e.type === 'mousemove' && Math.abs(e.movementX) + Math.abs(e.movementY) < 7)) this.putDown();
    };
    for (const type of ['keydown', 'mousedown', 'mousemove', 'wheel'] as const) window.addEventListener(type, down, { capture: true, passive: true });
    window.addEventListener('gamepaddisconnected', () => {
      if (!padInHand()) return;
      if (this.host.scene() === 'play') this.host.pause();
      this.putDown();
    });
  }

  /** The left stick, as far as it moves somebody */
  get move(): Stick {
    return padInHand() && (this.scene === 'play' || this.scene === 'map') ? this.device.move : STILL;
  }

  private putDown(): void {
    if (!takeInHand(null)) return;
    this.letGo();
    this.cursor.show(false);
    this.scene = null;
    this.host.handsChanged();
  }

  private letGo(): void {
    if (this.firing) this.host.main(false);
    this.firing = false;
    for (const b of [...this.held.keys()]) this.lift(b);
    this.yaw = this.pitch = this.rush = 0;
    this.last = null;
    this.host.photo?.fly(STILL, STILL, 0, 0, false, 0);
  }

  update(dt: number): void {
    const { device: d, host } = this;
    if (!d.read(dt) || !document.hasFocus()) return;
    if (d.struck) host.wake();
    if (d.touched && takeInHand(d.brand)) host.handsChanged();
    if (!padInHand()) return;
    const scene = host.scene();
    if (scene !== this.scene) this.enter(scene);
    switch (scene) {
      case 'film':
        if (d.pressed('a') || d.pressed('b') || d.pressed('menu')) this.tap('Space');
        break;
      case 'camera':
        this.camera(dt);
        break;
      case 'desk':
      case 'lab':
        this.desk(dt, scene);
        break;
      case 'map':
        this.map(dt);
        break;
      default:
        this.fight(dt);
    }
  }

  private enter(scene: PadScene): void {
    this.letGo();
    this.scene = scene;
    this.onPanel = false;
    this.page = this.host.page();
    const page = scene === 'desk' || scene === 'lab';
    this.cursor.show(page || scene === 'map');
    this.cursor.say(page ? this.hints(scene) : '');
    if (scene === 'map') this.cursor.put(window.innerWidth / 2, window.innerHeight / 2);
    else if (page) this.landSoon();
  }

  /** The page is drawn a moment after the game says it is there */
  private landSoon(): void {
    const { scene } = this;
    requestAnimationFrame(() => requestAnimationFrame(() => this.scene === scene && this.cursor.land()));
  }

  private turnPage(row: number, step: number): void {
    if (this.cursor.turnPage(row, step)) this.landSoon();
  }

  private hints(scene: PadScene): string {
    const k = (b: PadButton): string => `<kbd>${padCap(b)}</kbd>`;
    return [
      `<span>${k('a')} choose</span>`,
      `<span>${k('b')} back</span>`,
      ...(this.cursor.hasTabs ? [`<span>${k('lb')}${k('rb')} pages</span>`] : []),
      ...(scene === 'lab' ? ['<span>Right stick turns it</span>', `<span>${k('lt')}${k('rt')} closer, further</span>`] : []),
    ].join('');
  }

  /** The way a key takes: whatever listens to the keyboard hears it */
  private tap(code: string): void {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  }

  private hold(b: PadButton, action: KeyBindAction): void {
    const { device: d } = this;
    if (d.pressed(b)) {
      const code = this.host.settings.keyboard[action];
      this.held.set(b, code);
      window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
    }
    if (d.released(b)) this.lift(b);
  }

  private lift(b: PadButton): void {
    const code = this.held.get(b);
    if (!code) return;
    this.held.delete(b);
    window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  }

  private trigger(...on: PadButton[]): void {
    const { device: d } = this;
    if (on.some((b) => d.pressed(b))) {
      this.firing = true;
      this.host.main(true);
    } else if (this.firing && !on.some((b) => d.down(b))) {
      this.firing = false;
      this.host.main(false);
    }
  }

  private fight(dt: number): void {
    const { device: d, host } = this;
    if (d.pressed('menu')) {
      host.pause();
      return;
    }
    this.aim(dt);
    if (host.reading()) {
      // A note in the hand: any of these puts it back, and none of them does anything else
      if (d.pressed('a') || d.pressed('b') || d.pressed('x')) this.tap(host.settings.keyboard.interact);
      return;
    }
    this.trigger('rt');
    const full = host.handsFull();
    if (d.pressed('b') && full) host.putAway();
    else this.hold('b', 'dash');
    if (d.pressed('lt') && full) host.putAway();
    else this.hold('lt', 'grenade');
    this.hold('a', 'jump');
    this.hold('x', 'interact');
    this.hold('y', 'upgrade');
    this.hold('view', 'tacticalCam');
    this.toolbox(full);
  }

  /** What is the same in the fight and on the large map */
  private toolbox(full: 'build' | 'sell' | null): void {
    const { device: d, host } = this;
    for (const [b, step] of [['lb', -1], ['rb', 1]] as const) {
      if (full === 'build') {
        if (d.ticks(b)) host.rotate(step);
      } else if (d.pressed(b)) host.weapon(step);
    }
    if (d.ticks('left')) host.build(-1);
    if (d.ticks('right')) host.build(1);
    this.hold('down', 'salvage');
    // Up: a tap opens the upgrades, holding it lets the wave in
    const kb = host.settings.keyboard;
    if (d.pressed('up')) this.waveSent = false;
    if (d.down('up') && !this.waveSent && host.waiting() && d.heldFor('up') >= HOLD_TO_START) {
      this.waveSent = true;
      this.device.rumble(0.5, 0.12);
      this.tap(kb.sendWave);
    }
    if (d.released('up') && !this.waveSent) this.tap(kb.upgradeTree);
  }

  private aim(dt: number): void {
    const { device: d, host } = this;
    const { x, y } = d.look;
    const c = host.settings.controller;
    const m = Math.hypot(x, y);
    this.rush = m > 0.97 && Math.abs(x) > 0.9 ? Math.min(1, this.rush + dt / 0.4) : 0;
    // Fine near the middle, quick at the edge
    const curve = m === 0 ? 0 : m ** 0.9;
    let slow = 1;
    const t = c.steady ? host.target() : null;
    if (t) {
      slow = t.off <= 0 ? 0.42 : 0.42 + 0.58 * Math.min(1, t.off / 0.06);
      const same = this.last?.id === t.id ? this.last : null;
      // Leans along with what it is on, as long as the thumbs are doing something
      if (same && t.off < 0.02 && (m > 0 || d.move.x !== 0 || d.move.y !== 0)) {
        const most = 1.1 * dt;
        const lean = (now: number, was: number): number => Math.max(-most, Math.min(most, wrap(now - was) * 0.42));
        host.turn(lean(t.yaw, same.yaw), -lean(t.pitch, same.pitch));
      }
    }
    this.last = t;
    const k = 1 - Math.exp(-dt * 24);
    this.yaw += (-x * curve * YAW * (1 + 0.6 * this.rush) * c.speed * slow - this.yaw) * k;
    this.pitch += (y * curve * PITCH * c.speed * slow * (c.invertY ? -1 : 1) - this.pitch) * k;
    if (Math.abs(this.yaw) + Math.abs(this.pitch) > 1e-4) host.turn(this.yaw * dt, this.pitch * dt);
  }

  private map(dt: number): void {
    const { device: d, host, cursor } = this;
    if (d.pressed('menu')) {
      host.pause();
      return;
    }
    cursor.glide(d.look, dt);
    const button = cursor.look(true);
    host.point(cursor.at.x, cursor.at.y);
    const full = host.handsFull();
    if (button) {
      if (d.pressed('a') || d.pressed('rt')) cursor.press();
    } else this.trigger('a', 'rt');
    if (d.pressed('b')) {
      if (full) host.putAway();
      else this.tap(host.settings.keyboard.tacticalCam);
    }
    this.hold('view', 'tacticalCam');
    this.hold('y', 'upgrade');
    this.toolbox(full);
  }

  private desk(dt: number, scene: PadScene): void {
    const { device: d, host, cursor } = this;
    const page = host.page();
    if (page !== this.page) {
      this.page = page;
      this.landSoon();
    }
    cursor.look();
    cursor.glide(d.move, dt);
    for (const way of ['up', 'down', 'left', 'right'] as const) {
      if (!d.ticks(way)) continue;
      if ((way === 'left' || way === 'right') && cursor.slide(way === 'left' ? -1 : 1)) continue;
      cursor.jump(way);
    }
    if (d.pressed('a')) cursor.press();
    if (d.pressed('lb')) this.turnPage(0, -1);
    if (d.pressed('rb')) this.turnPage(0, 1);
    if (scene === 'lab') {
      if (d.look.x || d.look.y) host.orbit(d.look.x * 620 * dt, d.look.y * 420 * dt);
      const z = d.trigger('lt') - d.trigger('rt');
      if (Math.abs(z) > 0.1) host.zoom(z * 900 * dt);
    } else {
      if (d.look.y) cursor.scroll(d.look.y * Math.abs(d.look.y) * 1500 * dt);
      if (d.pressed('lt')) this.turnPage(1, -1);
      if (d.pressed('rt')) this.turnPage(1, 1);
    }
    if (d.pressed('b')) this.back();
    if (d.pressed('menu')) this.tap('Escape');
    this.cursor.say(this.hints(scene));
  }

  /** A page with a button of its own for going back uses that one */
  private back(): void {
    const button = document.querySelector<HTMLElement>('[data-act="pause-back-root"], [data-title-view="main"]');
    if (button) button.click();
    else this.tap('Escape');
  }

  private camera(dt: number): void {
    const { device: d, host, cursor } = this;
    const { photo } = host;
    if (!photo) return;
    if (d.pressed('view') || (this.onPanel && d.pressed('b'))) {
      this.onPanel = !this.onPanel;
      cursor.show(this.onPanel);
      cursor.say('');
      photo.fly(STILL, STILL, 0, 0, false, 0);
      if (this.onPanel) {
        photo.panel(true);
        cursor.land();
      }
      return;
    }
    if (this.onPanel) {
      this.desk(dt, 'camera');
      return;
    }
    const zoom = (d.down('up') ? -1 : 0) + (d.down('down') ? 1 : 0);
    photo.fly(d.move, d.look, d.trigger('rt') - d.trigger('lt'), zoom, d.down('ls'), dt);
    if (d.pressed('a')) void photo.take();
    if (d.pressed('b') || d.pressed('menu')) photo.close();
    if (d.pressed('x')) photo.rolling = true;
    if (d.released('x')) photo.rolling = false;
    if (d.pressed('y')) photo.panel();
    if (d.pressed('lb')) photo.nextFilm(-1);
    if (d.pressed('rb')) photo.nextFilm(1);
    if (d.pressed('left')) photo.nextFrame(-1);
    if (d.pressed('right')) photo.nextFrame(1);
    if (d.pressed('rs')) photo.sharpen();
  }

  /** Whatever shakes the picture shakes the hands */
  shake(force: number, seconds = 0.08 + force * 0.2): void {
    if (padInHand() && this.host.settings.controller.rumble) this.device.rumble(Math.min(1, force), seconds);
  }
}
