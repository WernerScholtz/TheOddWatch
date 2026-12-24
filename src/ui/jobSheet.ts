import { MEND_MAP } from '../game/mending';
import type { MapId } from '../types';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The work order of a big repair: a form of the ship, filled in by Patch. Drawn in CSS (`notes.css`) */
export function jobMarkup(map: MapId, scrap: number): string {
  const job = MEND_MAP[map];
  if (!job) return '';
  const words = job.order
    .split(/\n\s*\n/)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');
  return `<article class="nt nt-job hand-1" style="--tilt:-1deg" aria-label="${esc(`Work order: ${job.name}`)}">
    <div class="nt-sheet">
      <header><span>Work order</span><span>In the book since year 12</span></header>
      <h3>${esc(job.name)}</h3>
      <div class="nt-body">${words}</div>
      <footer>Patch</footer>
      <dl>
        <dt>What it is good for</dt><dd>${esc(job.gain)}</dd>
        <dt>What it takes</dt><dd class="${scrap >= job.cost ? '' : 'short'}">${job.cost.toLocaleString('en')} scrap <small>of ${Math.floor(scrap).toLocaleString('en')}</small></dd>
      </dl>
    </div>
  </article>`;
}
