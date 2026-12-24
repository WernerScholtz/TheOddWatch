import { mainCap, padCap, padInHand } from '../game/pad/caps';
import { type KeyBindings, formatKeyCode } from '../game/settings';
import type { PhotoLook } from '../game/photoMode';
import { FILMS, type FilmName } from '../graphics/films';
import { type FrameName, drawFrame, FRAMES, hasCaption } from './photoFrames';

export interface PhotoActions {
  who: string;
  keys: KeyBindings;
  changed(): void;
  take(): void;
  close(): void;
  down(x: number, y: number): void;
  move(x: number, y: number): void;
  up(x: number, y: number, w: number, h: number): void;
  wheel(delta: number): void;
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const css = ([r, g, b]: readonly number[]): string => `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join(' ')})`;

const DIALS = [
  { id: 'zoom', label: 'Zoom', min: 12, max: 95, step: 1, flip: true },
  { id: 'tilt', label: 'Tilt', min: -35, max: 35, step: 1, flip: false },
  { id: 'light', label: 'Light', min: 0.4, max: 2, step: 0.02, flip: false },
  { id: 'blur', label: 'Blur', min: 0, max: 1, step: 0.02, flip: false },
] as const;

/** The back of the camera: dials, films, frames, and the button that takes the picture */
export class PhotoView {
  private readonly root = document.createElement('div');
  private readonly paper: HTMLCanvasElement;
  private readonly stop = new AbortController();
  private readonly q = <T extends HTMLElement>(sel: string): T => this.root.querySelector<T>(sel)!;

  constructor(
    private readonly look: PhotoLook,
    private readonly act: PhotoActions
  ) {
    this.root.className = 'photo';
    this.root.innerHTML = `
      <canvas class="ph-paper"></canvas>
      <div class="ph-eye"></div>
      <div class="ph-focus"><i></i><i></i><i></i><i></i></div>
      <div class="ph-flash"></div>
      <figure class="ph-print"><img alt=""><figcaption></figcaption></figure>
      <aside class="ph-back" aria-label="Camera">
        <h2>Souvenir camera</h2>
        ${DIALS.map((d) => `<label class="ph-dial"><span>${d.label}</span><input type="range" data-dial="${d.id}" min="${d.min}" max="${d.max}" step="${d.step}"></label>`).join('')}
        <h3>Film</h3>
        <div class="ph-films">${Object.entries(FILMS).map(([id, f]) => `<button type="button" data-film="${id}"><i style="background:linear-gradient(100deg, ${css(f.low)}, ${f.color > 0.3 ? `rgb(${id === 'night' ? '70 100 130' : id === 'violet' ? '150 60 130' : '170 100 50'})` : `color-mix(in srgb, ${css(f.low)}, ${css(f.high)})`}, ${css(f.high)})"></i>${f.label}</button>`).join('')}</div>
        <h3>Frame</h3>
        <div class="ph-frames">${Object.entries(FRAMES).map(([id, label]) => `<button type="button" data-frame="${id}">${label}</button>`).join('')}</div>
        <input class="ph-caption" type="text" maxlength="48" aria-label="Caption" value="${esc(look.caption)}">
        <div class="ph-who">
          <button type="button" data-flag="faces">${esc(act.who)} looks up</button>
          <button type="button" data-flag="shown">${esc(act.who)} is in it</button>
        </div>
        <button type="button" class="ph-take">Take the picture <kbd></kbd></button>
      </aside>
      <p class="ph-keys"></p>`;
    this.writeKeys();
    document.getElementById('app')!.append(this.root);
    document.body.classList.add('taking-photo');
    this.paper = this.q<HTMLCanvasElement>('.ph-paper');
    this.listen();
    this.refresh();
  }

  writeKeys(): void {
    const pad = padInHand();
    const k = this.act.keys;
    const key = (c: string): string => `<kbd>${formatKeyCode(c)}</kbd>`;
    const b = (c: Parameters<typeof padCap>[0]): string => `<kbd>${padCap(c)}</kbd>`;
    this.q('.ph-take kbd').textContent = pad ? padCap('a') : formatKeyCode('Enter');
    this.q('.ph-keys').innerHTML = pad
      ? `<span>Left stick moves, right stick looks</span><span>${b('lt')}${b('rt')} down, up</span><span>${b('up')}${b('down')} zoom</span><span>${b('lb')}${b('rb')} film</span><span>${b('left')}${b('right')} frame</span><span>Hold ${b('x')} to let time run</span><span>${b('view')} to the dials</span><span>${b('y')} hide this</span><button type="button" class="ph-close">Back ${b('b')}</button>`
      : `<span>${key(k.moveForward)}${key(k.moveLeft)}${key(k.moveBack)}${key(k.moveRight)} move</span><span>${key('KeyQ')}${key('KeyE')} down, up</span><span>Drag to look</span><span>${mainCap()} what should be sharp</span><span>Hold ${key('KeyT')} to let time run</span><span>${key('KeyH')} hide this</span><button type="button" class="ph-close">Back ${key('Escape')}</button>`;
  }

  private listen(): void {
    const { signal } = this.stop;
    const eye = this.q('.ph-eye');
    eye.addEventListener('pointerdown', (e) => {
      (document.activeElement as HTMLElement | null)?.blur();
      eye.setPointerCapture(e.pointerId);
      this.act.down(e.clientX, e.clientY);
    }, { signal });
    eye.addEventListener('pointermove', (e) => this.act.move(e.clientX, e.clientY), { signal });
    eye.addEventListener('pointerup', (e) => this.act.up(e.clientX, e.clientY, window.innerWidth, window.innerHeight), { signal });
    eye.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    this.root.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.act.wheel(e.deltaY);
    }, { signal, passive: false });
    window.addEventListener('resize', () => this.refresh(), { signal });
    this.root.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement;
      const dial = DIALS.find((d) => d.id === el.dataset.dial);
      if (dial) this.look[dial.id] = dial.flip ? dial.min + dial.max - Number(el.value) : Number(el.value);
      else if (el.classList.contains('ph-caption')) this.look.caption = el.value;
      this.refresh(el);
    }, { signal });
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      // Space and Enter belong to the shutter, not to the button that was used last
      b.blur();
      const { film, frame, flag } = b.dataset;
      if (b.classList.contains('ph-take')) return this.act.take();
      if (b.classList.contains('ph-close')) return this.act.close();
      if (film) this.look.film = film as FilmName;
      if (frame) this.look.frame = frame as FrameName;
      if (flag === 'faces' || flag === 'shown') this.look[flag] = !this.look[flag];
      this.act.changed();
      this.refresh();
    }, { signal });
  }

  refresh(from?: HTMLElement): void {
    const { look } = this;
    for (const d of DIALS) {
      const el = this.q<HTMLInputElement>(`[data-dial="${d.id}"]`);
      if (el !== from) el.value = String(d.flip ? d.min + d.max - look[d.id] : look[d.id]);
    }
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-film]')) b.classList.toggle('on', b.dataset.film === look.film);
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-frame]')) b.classList.toggle('on', b.dataset.frame === look.frame);
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-flag]')) b.classList.toggle('on', look[b.dataset.flag as 'faces' | 'shown']);
    this.q('.ph-caption').hidden = !hasCaption(look.frame);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.paper.width = window.innerWidth * dpr;
    this.paper.height = window.innerHeight * dpr;
    drawFrame(this.paper.getContext('2d')!, this.paper.width, this.paper.height, look.frame, look.caption);
  }

  focusAt(x: number, y: number): void {
    const el = this.q('.ph-focus');
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.replay(el, 'on');
  }

  toggle(shown?: boolean): void {
    this.root.classList.toggle('bare', shown === undefined ? undefined : !shown);
  }

  flash(): void {
    this.replay(this.q('.ph-flash'), 'on');
  }

  /** The picture comes out of the camera and lies there for a moment */
  print(url: string, name: string): void {
    const fig = this.q('.ph-print');
    fig.querySelector('img')!.src = url;
    fig.querySelector('figcaption')!.textContent = `Saved as ${name}. Patch will hang one up.`;
    this.replay(fig, 'on');
  }

  private replay(el: HTMLElement, cls: string): void {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  dispose(): void {
    this.stop.abort();
    this.root.remove();
    document.body.classList.remove('taking-photo');
  }
}
