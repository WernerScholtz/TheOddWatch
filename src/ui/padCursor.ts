import type { Stick } from '../game/pad/device';

/**
 * The controller's hand on a page: a small mark that the left stick moves freely, and that jumps from one button to the
 * next with the d-pad. A frame closes round whatever a press would act on, so that it is always clear before pressing.
 */
const CLICKABLE =
  'button:not(:disabled), a[href], input:not(:disabled), [role="button"], [data-act], [data-node], [data-note], [data-map], [data-select-sector]';
/** What a page is about, where the mark starts */
const FIRST = '.ut-node.sel, .qp-field[aria-pressed="true"], .tt-choice.on, .lead, .mbtn.big, .lb-list .on';
/** Pixels a second at full tilt, in a window 900 high */
const SPEED = 1150;

export type Way = 'up' | 'down' | 'left' | 'right';

export class PadCursor {
  readonly at = { x: 0, y: 0 };
  private readonly root = document.createElement('div');
  private readonly frame: HTMLElement;
  private readonly mark: HTMLElement;
  private readonly hints: HTMLElement;
  private over: Element | null = null;
  private shown = false;
  private hinted = '';

  constructor() {
    this.root.className = 'pad-hand';
    this.root.innerHTML = '<div class="pad-frame"></div><div class="pad-mark"></div><p class="pad-hints"></p>';
    [this.frame, this.mark, this.hints] = this.root.children as unknown as HTMLElement[];
    document.body.append(this.root);
  }

  show(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    this.root.classList.toggle('on', on);
    if (!on) this.enter(null);
  }

  say(html: string): void {
    if (html === this.hinted) return;
    this.hinted = html;
    this.hints.innerHTML = html;
  }

  put(x: number, y: number): void {
    this.at.x = Math.max(4, Math.min(window.innerWidth - 4, x));
    this.at.y = Math.max(4, Math.min(window.innerHeight - 4, y));
  }

  /** Starts on the button most people want */
  land(): void {
    const all = this.reachable();
    const first = all.find((el) => el.matches(FIRST)) ?? all.find((el) => el.closest('main') && !el.closest('[role="tablist"]')) ?? all[0];
    if (first) this.stand(first);
    else this.put(window.innerWidth / 2, window.innerHeight / 2);
  }

  /** The stick: a little slower over a button, so that it does not slide off */
  glide(s: Stick, dt: number): void {
    const l = Math.hypot(s.x, s.y);
    if (l === 0) return;
    const v = SPEED * (window.innerHeight / 900) * l * l * (this.over ? 0.55 : 1) * dt;
    this.put(this.at.x + (s.x / l) * v, this.at.y + (s.y / l) * v);
  }

  /** What is under the mark now. Has to be asked anew every frame: pages are drawn anew under it */
  look(clickThrough = false): Element | null {
    const el = document.elementFromPoint(this.at.x, this.at.y)?.closest(CLICKABLE) ?? null;
    this.enter(el);
    this.mark.style.transform = `translate(${this.at.x}px, ${this.at.y}px)`;
    this.root.classList.toggle('grip', el !== null);
    this.root.classList.toggle('aiming', clickThrough && el === null);
    if (el) {
      const b = el.getBoundingClientRect();
      const { style } = this.frame;
      style.transform = `translate(${b.left - 4}px, ${b.top - 4}px)`;
      style.width = `${b.width + 8}px`;
      style.height = `${b.height + 8}px`;
    }
    return el;
  }

  /** Pages react to the mouse coming and going: the mark does the same */
  private enter(el: Element | null): void {
    if (el === this.over) return;
    this.over?.dispatchEvent(new PointerEvent('pointerleave'));
    this.over = el;
    el?.dispatchEvent(new PointerEvent('pointerenter'));
  }

  press(): boolean {
    const el = this.look();
    if (!(el instanceof HTMLElement || el instanceof SVGElement)) return false;
    el.focus({ preventScroll: true });
    if (el instanceof HTMLElement) el.click();
    else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    return true;
  }

  /** A slider under the mark takes left and right for itself */
  slide(step: number): boolean {
    const el = this.over;
    if (!(el instanceof HTMLInputElement) || el.type !== 'range') return false;
    // Fine sliders would take forever step by step
    const by = Math.max(Number(el.step) || 1, (Number(el.max) - Number(el.min)) / 40);
    const was = el.value;
    el.value = String(Number(was) + by * step);
    if (el.value !== was) el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  scroll(dy: number): void {
    const page = this.scroller(this.over ?? document.elementFromPoint(this.at.x, this.at.y));
    if (page) page.scrollTop += dy;
  }

  private scroller(from: Element | null, any = true): Element | null {
    const goes = (el: Element): boolean => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY);
    for (let el = from; el; el = el.parentElement) if (goes(el)) return el;
    if (!any) return null;
    return [...document.querySelectorAll('#app *')].find((el) => goes(el) && el.clientHeight > 80) ?? null;
  }

  /** On to the next button that way. With none in sight the page scrolls instead */
  jump(way: Way): void {
    const from = this.over?.getBoundingClientRect() ?? new DOMRect(this.at.x, this.at.y, 0, 0);
    const across = way === 'up' || way === 'down';
    const sign = way === 'right' || way === 'down' ? 1 : -1;
    let best: Element | null = null;
    let least = Infinity;
    for (const el of this.reachable()) {
      if (el === this.over || this.over?.contains(el) || el.contains(this.over)) continue;
      const b = el.getBoundingClientRect();
      const [a0, a1, b0, b1] = across ? [from.top, from.bottom, b.top, b.bottom] : [from.left, from.right, b.left, b.right];
      const [c0, c1, d0, d1] = across ? [from.left, from.right, b.left, b.right] : [from.top, from.bottom, b.top, b.bottom];
      const here = (a0 + a1) / 2;
      // It has to lie that way altogether, not just lean over a little
      if (sign > 0 ? b0 < here : b1 > here) continue;
      const mid = Math.abs((b0 + b1) / 2 - here);
      const ahead = Math.max(0, sign > 0 ? b0 - a1 : a0 - b1);
      // How far it is off to the side: nothing where the two overlap, and then the nearer middle wins
      const beside = Math.max(0, d0 - c1, c0 - d1);
      const score = ahead + beside * 2.6 + mid * 0.08 + Math.abs((d0 + d1) / 2 - (c0 + c1) / 2) * 0.12;
      if (score < least) {
        least = score;
        best = el;
      }
    }
    // A list that goes on comes before whatever stands below or above it
    const page = across && this.over ? this.scroller(this.over, false) : null;
    const goesOn = page && (sign > 0 ? page.scrollTop + page.clientHeight < page.scrollHeight - 4 : page.scrollTop > 4);
    if (page && goesOn && !(best && page.contains(best))) page.scrollTop += sign * 140;
    else if (best) this.stand(best);
    else if (across) this.scroll(sign * 140);
  }

  private stand(el: Element): void {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const b = el.getBoundingClientRect();
    this.put(b.left + b.width / 2, b.top + b.height / 2);
    this.look();
  }

  /** Everything that can be pressed and is not hidden behind something else. Things further down a page count too */
  private reachable(): Element[] {
    return [...document.querySelectorAll(CLICKABLE)].filter((el) => {
      const b = el.getBoundingClientRect();
      if (b.width < 4 || b.height < 4 || (el as HTMLElement).tabIndex < 0) return false;
      const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
      const hit = document.elementFromPoint(x, y);
      if (hit) return el.contains(hit) || hit.contains(el);
      const page = this.scroller(el.parentElement);
      return Boolean(page) && getComputedStyle(el).visibility !== 'hidden';
    });
  }

  /** The tabs of the page (0) or of the part inside it (1), one to the left or right */
  turnPage(row: number, step: number): boolean {
    const lists = [...document.querySelectorAll('[role="tablist"]')].filter((l) => l.getClientRects().length > 0);
    const list = lists[Math.min(row, lists.length - 1)];
    if (!list) return false;
    const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    tabs[(i + step + tabs.length) % tabs.length]?.click();
    return true;
  }

  get hasTabs(): boolean {
    return document.querySelector('[role="tablist"]') !== null;
  }
}
