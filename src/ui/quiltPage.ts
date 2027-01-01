import { CHARACTER_MAP } from '../game/characters/roster';
import { MAP_MAP, placeName } from '../game/maps';
import type { SectorId } from '../types';
import { PATCHES, PATCH_MAP, type PatchDef, type PatchId, isSewn, progressOf, sewnCount, sewnWhere } from '../game/patchwork';
import { QUILT, drawCloths, patchPicture } from '../graphics/quilt';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const quiltTabLabel = (): string => `Quilt ${sewnCount()}/${PATCHES.length}`;
/** Changes whenever the page would look different */
export const quiltSignature = (): string => PATCHES.map((p) => progressOf(p.id)).join();

/** A patch somewhere in a page. `mountPatches` puts the picture in */
export const patchImg = (id: PatchId): string => `<span class="qp-pic" data-patch="${id}"></span>`;

/** Which sectors whoever plays has got to */
export type Known = (sector: SectorId) => boolean;

/** Nobody is told of a place before they can go there */
const hidden = (p: PatchDef, known: Known): boolean => p.from !== undefined && !known(p.from) && !isSewn(p.id);

const shyName = (p: PatchDef): string => (p.from === 'atrium' ? 'Hidden' : 'Hidden');

/** What to show when nothing has been picked: the next one that can be earned */
const first = (known: Known): PatchDef => PATCHES.find((p) => !isSewn(p.id) && !hidden(p, known)) ?? PATCHES[0];

export function patchCard(pick: PatchId | null, known: Known): string {
  const p = pick ? PATCH_MAP[pick] : first(known);
  const at = sewnWhere(p.id);
  if (hidden(p, known)) {
    return `<span class="qp-pic" data-patch="${p.id}" data-as="shy"></span><h2>${shyName(p)}</h2><p class="qp-how">${p.from === 'atrium' ? 'Hidden challenge from the top of the ship. Reach the Atrium to reveal it.' : 'Hidden challenge from Chapter Two. Progress further to reveal it.'}</p>`;
  }
  const have = progressOf(p.id);
  const count = p.goal && !at ? `<div class="qp-count"><i style="--v:${(have / p.goal).toFixed(3)}"></i><b>${have.toLocaleString('en-US')} of ${p.goal.toLocaleString('en-US')}</b></div>` : '';
  const by = at && CHARACTER_MAP[at.by] && MAP_MAP[at.map] ? `<p class="qp-by">Earned by ${esc(CHARACTER_MAP[at.by].shortName)}, ${esc(placeName(MAP_MAP[at.map]))}</p>` : '';
  return `<span class="qp-pic" data-patch="${p.id}" data-as="${at ? 'sewn' : 'chalk'}"></span>
    <h2>${esc(p.name)}</h2>
    <p class="qp-how">${esc(p.how)}</p>
    ${count}${by}
    <p class="qp-tale">${esc(p.tale)}</p>`;
}

/** The quilt on the left, whatever is pointed at on the right */
export function quiltMarkup(pick: PatchId | null, known: Known): string {
  const shown = pick ?? first(known).id;
  const field = (p: PatchDef, i: number): string => {
    const as = isSewn(p.id) ? 'sewn' : hidden(p, known) ? 'shy' : 'chalk';
    const name = as === 'shy' ? shyName(p) : p.name;
    return `<button class="qp-field ${as}" style="--r:${((i * 37) % 9) - 4}" data-pick-patch="${p.id}" aria-pressed="${p.id === shown}" aria-label="${esc(name)}${as === 'sewn' ? ', sewn on' : ''}"><span class="qp-pic" data-patch="${p.id}" data-as="${as}"></span></button>`;
  };
  const n = sewnCount();
  const says =
    n === PATCHES.length
      ? 'All thirty-six patches sewn. One empty tin, one needle, and a robot who finally has nothing left to stitch.'
      : 'Inge drew patterns for every milestone worth a patch, though the First Watch went into cryo before earning most of them. Patch found the tin in the laundry room with the needle still threaded.';
  return `<div class="qp">
    <div class="qp-quilt"><canvas data-cloths></canvas><div class="qp-grid" style="--cols:${QUILT.cols}">${PATCHES.map(field).join('')}</div></div>
    <aside class="qp-side"><div class="qp-card">${patchCard(pick, known)}</div><p class="qp-says">${says}</p></aside>
  </div>`;
}

/** Fills in every picture below `root`: they are drawn once and copied */
export function mountPatches(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-patch]').forEach((el) => {
    if (el.firstChild) return;
    const as = (el.dataset.as as 'sewn' | 'chalk' | 'shy' | undefined) ?? 'sewn';
    const from = patchPicture(el.dataset.patch as PatchId, as);
    const c = document.createElement('canvas');
    c.width = from.width;
    c.height = from.height;
    c.getContext('2d')!.drawImage(from, 0, 0);
    el.append(c);
  });
  const cloths = root.querySelector<HTMLCanvasElement>('canvas[data-cloths]');
  if (cloths && !cloths.dataset.done) {
    cloths.dataset.done = '1';
    cloths.width = 1440;
    cloths.height = 1440;
    drawCloths(cloths.getContext('2d')!, cloths.width, cloths.height);
  }
}
