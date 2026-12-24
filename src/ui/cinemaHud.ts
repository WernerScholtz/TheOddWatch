import { padCap, padInHand } from '../game/pad/caps';
import type { CineCaption, CineState } from '../types';
import { speakerName } from './portraits';

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Letterbox, captions and the skip prompt that replace the HUD during a cutscene */
export class CinemaHud {
  public readonly el: HTMLDivElement;
  private readonly stage: HTMLDivElement;
  private readonly skip: HTMLButtonElement;
  private captionId = '';
  private shown = false;
  private typing = 0;

  constructor(onSkip: () => void) {
    this.el = document.createElement('div');
    this.el.className = 'cinema';
    this.el.innerHTML = `
      <div class="cinema-bar top"></div>
      <div class="cinema-bar bottom"></div>
      <div class="cinema-stage" aria-live="polite"></div>
      <button type="button" class="cinema-skip interactive"><kbd>Space</kbd> Skip</button>`;
    this.stage = this.el.querySelector('.cinema-stage') as HTMLDivElement;
    this.skip = this.el.querySelector('.cinema-skip') as HTMLButtonElement;
    this.skip.onclick = (e) => {
      e.stopPropagation();
      onSkip();
    };
  }

  public update(state: CineState | null): void {
    const on = state !== null;
    if (on !== this.shown) {
      this.shown = on;
      this.el.classList.toggle('on', on);
      if (!on) this.setCaption(null);
    }
    if (!state) return;
    this.skip.style.display = state.skippable ? '' : 'none';
    const cap = padInHand() ? padCap('a') : 'Space';
    const kbd = this.skip.firstElementChild!;
    if (kbd.textContent !== cap) kbd.textContent = cap;
    this.setCaption(state.caption);
  }

  private setCaption(cap: CineCaption | null): void {
    // Repeated captions over consecutive shots stay on screen instead of replaying
    const id = cap ? `${cap.id.split(':')[0]}|${cap.kind}|${cap.title ?? ''}|${cap.kind === 'place' ? '' : cap.lines?.join('|') ?? ''}` : '';
    if (id === this.captionId) {
      const sub = cap?.kind === 'place' ? this.stage.querySelector('.cine-sub') : null;
      if (sub && cap?.lines?.[0] && sub.textContent !== cap.lines[0]) sub.textContent = cap.lines[0];
      return;
    }
    this.captionId = id;
    window.clearInterval(this.typing);
    this.stage.innerHTML = '';
    if (!cap) return;
    const box = document.createElement('div');
    box.className = `cine-cap cine-${cap.kind}${cap.speaker ? ` by-${cap.speaker}` : ''}`;
    if (cap.color) box.style.setProperty('--cine-color', cap.color);
    if (cap.kind === 'title') {
      box.innerHTML = `<div class="cine-logo">${[...(cap.title ?? '')].map((c, i) => `<span style="--i:${i}">${esc(c)}</span>`).join('')}</div><div class="cine-kicker">${esc(cap.kicker ?? '')}</div>`;
    } else if (cap.kind === 'line') {
      const who = cap.who ?? (cap.speaker ? speakerName(cap.speaker) : '');
      box.innerHTML = `<span class="cine-who">${esc(who)}</span><span class="cine-text">${esc(cap.lines?.[0] ?? '')}</span>`;
    } else if (cap.kind === 'crawl') {
      this.type(box, cap.lines ?? []);
    } else {
      box.innerHTML = `
        <div class="cine-kicker">${esc(cap.kicker ?? '')}</div>
        <div class="cine-title">${esc(cap.title ?? '')}</div>
        ${(cap.lines ?? []).map((l, i) => `<div class="cine-sub" style="--i:${i}">${esc(l)}</div>`).join('')}`;
    }
    this.stage.appendChild(box);
  }

  private type(box: HTMLElement, lines: string[]): void {
    const rows = lines.map(() => {
      const row = document.createElement('div');
      box.appendChild(row);
      return row;
    });
    let row = 0;
    let col = 0;
    let hold = 8;
    this.typing = window.setInterval(() => {
      if (hold > 0) {
        hold--;
        return;
      }
      if (row >= lines.length) {
        window.clearInterval(this.typing);
        return;
      }
      col++;
      rows.forEach((r, i) => r.classList.toggle('typing', i === row));
      rows[row].textContent = lines[row].slice(0, col);
      if (col >= lines[row].length) {
        row++;
        col = 0;
        hold = 14;
      }
    }, 32);
  }
}
