import type { MapId } from '../../types';
import type { CrewNote } from '../notes';
import { reelNote } from '../recordings';
import { airlock } from './airlock';
import { atrium } from './atrium';
import { bridge } from './bridge';
import { clover } from './clover';
import { commons } from './commons';
import { corner } from './corner';
import { cradle } from './cradle';
import { cryo } from './cryo';
import { dock } from './dock';
import { gullet } from './gullet';
import { hill } from './hill';
import { horseshoe } from './horseshoe';
import { hourglass } from './hourglass';
import { hydroponics } from './hydroponics';
import { islands } from './islands';
import { lowtide } from './lowtide';
import { nautilus } from './nautilus';
import { nest } from './nest';
import { quarters } from './quarters';
import { smelter } from './smelter';
import { switchback } from './switchback';
import { xenocrypt } from './xenocrypt';

/** Every map has its own file, so whoever writes for a map touches no other */
export const NOTES: Partial<Record<MapId, CrewNote[]>> = {
  airlock,
  cryo,
  smelter,
  hydroponics,
  commons,
  bridge,
  xenocrypt,
  atrium: [...atrium, ...reelNote('atrium')],
  dock: [...dock, ...reelNote('dock')],
  nautilus: [...nautilus, ...reelNote('nautilus')],
  switchback: [...switchback, ...reelNote('switchback')],
  clover: [...clover, ...reelNote('clover')],
  corner: [...corner, ...reelNote('corner')],
  hourglass: [...hourglass, ...reelNote('hourglass')],
  quarters: [...quarters, ...reelNote('quarters')],
  horseshoe: [...horseshoe, ...reelNote('horseshoe')],
  nest: [...nest, ...reelNote('nest')],
  islands: [...islands, ...reelNote('islands')],
  hill,
  gullet,
  lowtide,
  cradle,
};
