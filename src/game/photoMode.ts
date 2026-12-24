import * as THREE from 'three';
import { keepPicture } from './album';
import { FILMS, type FilmName } from '../graphics/films';
import { FRAMES, type FrameName, drawFrame } from '../ui/photoFrames';
import { PhotoView } from '../ui/photoView';
import type { KeyBindings } from './settings';

/**
 * The souvenir camera. The world holds its breath, the camera leaves the player's shoulder, and whatever is in the
 * picture can be saved. Nothing here changes the game: what it moves is put back when it closes.
 */

export interface PhotoLook {
  /** Degrees from top to bottom */
  zoom: number;
  /** Degrees */
  tilt: number;
  light: number;
  /** 0 = sharp all over, 1 = only what is in focus */
  blur: number;
  film: FilmName;
  frame: FrameName;
  caption: string;
  /** Whoever is on shift turns to the camera */
  faces: boolean;
  shown: boolean;
}

export interface PhotoHost {
  /** One more picture */
  taken: () => void;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  keys: KeyBindings;
  /** Who is on shift, and where the picture is taken */
  who: string;
  place: string;
  subject(): THREE.Vector3;
  /** Whether the lens fits there */
  clear(p: THREE.Vector3): boolean;
  /** Draws one frame, `scale` times as large as on the screen */
  draw(scale: number): void;
  click(): void;
  shutter(): void;
  closed(): void;
}

const LEASH = 17;
const f = new THREE.Vector3();
const r = new THREE.Vector3();
const to = new THREE.Vector3();
const e = new THREE.Euler();

export class PhotoMode {
  readonly look: PhotoLook;
  /** Where the lens is focused, 0 to 1 from the lower left */
  readonly focus = new THREE.Vector2(0.5, 0.5);
  /** Held down: the world goes on, slowly */
  rolling = false;
  private readonly start: { pos: THREE.Vector3; quat: THREE.Quaternion; fov: number };
  private readonly pos: THREE.Vector3;
  private readonly speed = new THREE.Vector3();
  private readonly held = new Set<string>();
  /** The sticks of a controller: right, forward, up, and whether it runs */
  private readonly stick = { x: 0, y: 0, rise: 0, fast: false };
  private readonly view: PhotoView;
  private yaw: number;
  private pitch: number;
  private zoom: number;
  private tilt = 0;
  private drag: { x: number; y: number; far: number } | null = null;
  private taken = 0;

  constructor(private readonly host: PhotoHost) {
    const { camera } = host;
    this.start = { pos: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov };
    this.pos = camera.position.clone();
    e.setFromQuaternion(camera.quaternion, 'YXZ');
    this.yaw = e.y;
    this.pitch = e.x;
    this.zoom = camera.fov;
    this.look = { zoom: camera.fov, tilt: 0, light: 1, blur: 0, film: 'plain', frame: 'none', caption: `${host.place}, year 212`, faces: false, shown: true };
    this.view = new PhotoView(this.look, {
      who: host.who,
      keys: host.keys,
      changed: () => this.host.click(),
      take: () => void this.take(),
      close: () => this.close(),
      down: (x, y) => (this.drag = { x, y, far: 0 }),
      move: (x, y) => this.dragTo(x, y),
      up: (x, y, w, h) => this.letGo(x, y, w, h),
      wheel: (d) => this.setZoom(this.look.zoom * Math.exp(d * 0.0011)),
    });
  }

  key(ev: KeyboardEvent, down: boolean): void {
    const { keys } = this.host;
    if ((ev.target as HTMLElement | null)?.tagName === 'INPUT' && (ev.target as HTMLInputElement).type === 'text') {
      if (down && (ev.code === 'Escape' || ev.code === 'Enter')) (ev.target as HTMLElement).blur();
      return;
    }
    if (!down) {
      this.held.delete(ev.code);
      if (ev.code === 'KeyT') this.rolling = false;
      return;
    }
    if (ev.metaKey || ev.ctrlKey || ev.code === 'Tab') return;
    // Reached with the Tab key: dials and buttons keep their own keys
    const on = (ev.target as HTMLElement | null)?.tagName;
    if ((on === 'BUTTON' && (ev.code === 'Enter' || ev.code === 'Space')) || (on === 'INPUT' && ev.code.startsWith('Arrow'))) return;
    ev.preventDefault();
    this.held.add(ev.code);
    if (ev.code === 'KeyT') this.rolling = true;
    if (ev.repeat) return;
    if (ev.code === 'Escape' || ev.code === keys.photo) this.close();
    else if (ev.code === 'Enter' || ev.code === 'Space') void this.take();
    else if (ev.code === 'KeyH') this.view.toggle();
  }

  /** By controller: `rise` is up and down, `zoom` out and in */
  fly(move: { x: number; y: number }, look: { x: number; y: number }, rise: number, zoom: number, fast: boolean, dt: number): void {
    Object.assign(this.stick, { x: move.x, y: -move.y, rise, fast });
    // Zoomed in, the same push turns it less
    const k = (dt * this.look.zoom) / 60;
    this.yaw -= look.x * Math.abs(look.x) * 2.1 * k;
    this.pitch = THREE.MathUtils.clamp(this.pitch - look.y * Math.abs(look.y) * 1.5 * k, -1.5, 1.5);
    if (zoom) this.setZoom(this.look.zoom * Math.exp(zoom * dt * 0.9));
  }

  nextFilm(step: number): void {
    this.look.film = next(Object.keys(FILMS) as FilmName[], this.look.film, step);
    this.turned();
  }

  nextFrame(step: number): void {
    this.look.frame = next(Object.keys(FRAMES) as FrameName[], this.look.frame, step);
    this.turned();
  }

  private turned(): void {
    this.host.click();
    this.view.refresh();
  }

  /** Focuses on what is in the middle */
  sharpen(): void {
    this.drag = { x: window.innerWidth / 2, y: window.innerHeight / 2, far: 0 };
    this.letGo(this.drag.x, this.drag.y, window.innerWidth, window.innerHeight);
  }

  panel(show?: boolean): void {
    this.view.toggle(show);
  }

  /** From the keyboard to a controller, or back: other buttons in the list */
  handsChanged(): void {
    this.view.writeKeys();
  }

  private dragTo(x: number, y: number): void {
    if (!this.drag) return;
    const [dx, dy] = [x - this.drag.x, y - this.drag.y];
    this.drag.far += Math.hypot(dx, dy);
    this.drag.x = x;
    this.drag.y = y;
    const k = (0.0042 * this.look.zoom) / 60;
    this.yaw += dx * k;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * k, -1.5, 1.5);
  }

  /** A click that did not turn the camera says what should be sharp */
  private letGo(x: number, y: number, w: number, h: number): void {
    if (this.drag && this.drag.far < 5) {
      this.focus.set(x / w, 1 - y / h);
      if (this.look.blur === 0) {
        this.look.blur = 0.5;
        this.view.refresh();
      }
      this.view.focusAt(x, y);
      this.host.click();
    }
    this.drag = null;
  }

  private setZoom(v: number): void {
    this.look.zoom = THREE.MathUtils.clamp(v, 12, 95);
    this.view.refresh();
  }

  update(dt: number): void {
    const { keys } = this.host;
    const on = (...codes: string[]): number => (codes.some((c) => this.held.has(c)) ? 1 : 0);
    e.set(this.pitch, this.yaw, 0, 'YXZ');
    f.set(0, 0, -1).applyEuler(e);
    r.set(1, 0, 0).applyEuler(e);
    const { stick } = this;
    to.set(0, on('KeyE') - on('KeyQ') + stick.rise, 0)
      .addScaledVector(f, on(keys.moveForward, 'ArrowUp') - on(keys.moveBack, 'ArrowDown') + stick.y)
      .addScaledVector(r, on(keys.moveRight, 'ArrowRight') - on(keys.moveLeft, 'ArrowLeft') + stick.x);
    if (to.lengthSq() > 1) to.normalize();
    // Zoomed in, a step is a small one
    to.multiplyScalar((stick.fast || on('ShiftLeft', 'ShiftRight') ? 9 : 3.2) * Math.min(1, this.look.zoom / 50));
    const k = 1 - Math.exp(-dt * 9);
    this.speed.lerp(to, k);
    this.walk(dt);
    this.zoom += (this.look.zoom - this.zoom) * k;
    this.tilt += (this.look.tilt - this.tilt) * k;
  }

  /** In short steps, one direction after the other, so that it slides along whatever is in the way */
  private walk(dt: number): void {
    const n = Math.ceil((this.speed.length() * dt) / 0.12);
    if (!n) return;
    const at = this.host.subject();
    const stuck = !this.host.clear(this.pos);
    for (let i = 0; i < n; i++) {
      for (const axis of ['x', 'y', 'z'] as const) {
        const was = this.pos[axis];
        const far = this.pos.distanceTo(at);
        this.pos[axis] += (this.speed[axis] * dt) / n;
        const now = this.pos.distanceTo(at);
        if ((now > LEASH && now > far) || (!stuck && !this.host.clear(this.pos))) {
          this.pos[axis] = was;
          this.speed[axis] = 0;
        }
      }
    }
  }

  letGoOfKeys(): void {
    this.held.clear();
    this.rolling = false;
  }

  /** Last word on where the camera is, right before a frame is drawn */
  aim(): void {
    const { camera } = this.host;
    camera.position.copy(this.pos);
    camera.quaternion.setFromEuler(e.set(this.pitch, this.yaw, (this.tilt * Math.PI) / 180, 'YXZ'));
    if (camera.fov !== this.zoom) {
      camera.fov = this.zoom;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  get film(): (typeof FILMS)[FilmName] {
    return FILMS[this.look.film];
  }

  async take(): Promise<void> {
    const { canvas } = this.host;
    this.host.shutter();
    this.view.flash();
    // Twice the size of the screen, up to 4K wide. The buffer is only good until this call returns
    const wide = canvas.width;
    this.host.draw(Math.max(1, Math.min(2, 3840 / wide)));
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const g = out.getContext('2d')!;
    g.drawImage(canvas, 0, 0);
    this.host.draw(1);
    keepPicture(out, this.look.caption);
    this.host.taken();
    drawFrame(g, out.width, out.height, this.look.frame, this.look.caption);
    const blob = await new Promise<Blob | null>((done) => out.toBlob(done, 'image/png'));
    if (!blob) return;
    const name = `odd-watch-${this.host.place.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${stamp()}${this.taken++ ? `-${this.taken}` : ''}.png`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    this.view.print(url, name);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  close(): void {
    const { camera } = this.host;
    camera.position.copy(this.start.pos);
    camera.quaternion.copy(this.start.quat);
    camera.fov = this.start.fov;
    camera.updateProjectionMatrix();
    this.view.dispose();
    this.host.closed();
  }
}

const next = <T>(all: T[], now: T, step: number): T => all[(all.indexOf(now) + step + all.length) % all.length];

/** Hour, minute and second, so that two pictures never share a name */
function stamp(): string {
  const d = new Date();
  return [d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('');
}
