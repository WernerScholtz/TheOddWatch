import type { HudSnapshot, SectorSummaryHud } from '../types';
import { MAP_MAP, placeName } from '../game/maps';
import { ORDERS, ORDER_MAP, type OrderId, isStamped } from '../game/orders';
import { loadoutMarkup, type LoadoutSlot } from './loadoutPicker';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const HAND = { Patch: 'od-block', Solaris: 'od-green', Mags: 'hand-3', Oona: 'hand-2' } as const;

/** The first one that has not been carried out on this map */
export const firstOrder = (sel: SectorSummaryHud): OrderId => (ORDERS.find((o) => !isStamped(o.id, sel.mapId)) ?? ORDERS[0]).id;

/** Takes the place of the briefing: nine slips, the one that is picked in full, and what it pays on the chosen map */
export function ordersMarkup(snap: HudSnapshot, sel: SectorSummaryHud, pick: OrderId, pay: number, loadoutSlot: LoadoutSlot | null = null): string {
  const o = ORDER_MAP[pick];
  const done = isStamped(pick, sel.mapId);
  const slip = (id: OrderId, title: string, i: number): string =>
    `<li><button data-order="${id}" aria-pressed="${id === pick}" style="--r:${((i * 29) % 7) - 3}">${esc(title)}${isStamped(id, sel.mapId) ? '<i>Done</i>' : ''}</button></li>`;
  return `
      <aside class="dp-brief od">
        <button class="od-back" data-orders="close">Back to the plain shift</button>
        <h2>Odd orders</h2>
        <p class="dp-line">For ${esc(placeName(MAP_MAP[sel.mapId]))}. The company's scheduler still prints them every morning. Nobody has ever found the switch.</p>
        <ul class="od-list">${ORDERS.map((x, i) => slip(x.id, x.title, i)).join('')}</ul>
        <div class="od-slip">
          <small>Order 212/${String(ORDERS.indexOf(o) + 1).padStart(2, '0')}</small>
          <h3>${esc(o.title)}</h3>
          <p>${esc(o.text)}</p>
          <p class="od-pen ${HAND[o.scribble[0]]}">${esc(o.scribble[1])}<em>${o.scribble[0]}</em></p>
          ${done ? '<b class="od-stamp">Carried out</b>' : ''}
        </div>
        <p class="od-means">${esc(o.means)}</p>
        ${o.rules.unarmed ? '' : loadoutMarkup(snap, loadoutSlot)}
        <div class="dp-go">
          <p>You begin on an empty deck. What you build is paid back when it is over.</p>
          <button class="mbtn big" data-act="deploy-order">Carry it out<small>${pay.toLocaleString('en-US')} scrap${done ? ', the second time' : ''}</small></button>
        </div>
      </aside>`;
}
