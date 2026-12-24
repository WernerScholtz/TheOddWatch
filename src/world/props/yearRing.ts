import { M } from '../stage/matter';
import { FONT, print, printsBy, scuff, text } from '../stage/prints';
import { arc, prop } from '../stage/model';

type V2 = [number, number];

/**
 * The years of the voyage, let into the deck round the core: 340 strokes of brass. A stroke is polished when its year
 * is over. The captain did the first twelve; after that it was somebody shorter.
 */
export const YEARS = 340;
export const TODAY = 212;

const HALF = 0.42;

/** Ten years of the ring at radius `r`, the middle one at the origin and the core towards -Z */
export const ringDecade = prop((m, decade: number, r: number) => {
  const step = 360 / YEARS;
  const mid = decade * 10 + 5;
  /** Degrees on the ring as seen in this model, whose +Z looks away from the core */
  const deg = (year: number): number => -90 - (year - mid) * step;
  const band = (r0: number, r1: number): V2[] => [...arc(0, r, r0, deg(mid - 5), deg(mid + 5), 8), ...arc(0, r, r1, deg(mid + 5), deg(mid - 5), 8)];
  const lying = { rot: [-90, 0, 0] as [number, number, number] };
  const later = mid > TODAY;
  m.plate(band(r - HALF, r + HALF), 0.006, M.stone(0x14191e, { rough: 0.4, wear: 0.2 }), { ...lying, bevel: 0 });
  for (const s of [-1, 1]) m.plate(band(r + s * HALF - 0.03, r + s * HALF + 0.03), 0.01, M.paint(0xb88a3e, { metal: 0.4, rough: 0.35, wear: 0.2 }), { ...lying, bevel: 0 });
  const bright = M.paint(0xd8a548, { metal: 0.35, rough: 0.3, wear: 0 });
  const dull = M.cast(0x4a4338, { rough: 0.7, wear: 0.7 });
  for (let y = decade * 10; y < decade * 10 + 10; y++) {
    const a = (deg(y) * Math.PI) / 180;
    const len = y % 50 === 0 ? 0.74 : y % 10 === 0 ? 0.62 : 0.36;
    const out = r + HALF - 0.06 - len / 2;
    const at: [number, number, number] = [Math.cos(a) * out, 0.006, -Math.sin(a) * out - r];
    const today = y === TODAY;
    m.box(today ? 0.09 : y % 10 === 0 ? 0.07 : 0.05, 0.005, today ? 0.74 : len, y < TODAY ? bright : today ? M.glow(0xffb050, 1.4, 'pulse') : dull, { at, rot: [0, 90 + deg(y), 0], bevel: 0 });
    if (today) m.light([at[0], 0.25, at[2]], 0xffb050, 0.8, 2.4);
  }
  if (!later) return;
  // Not his turn yet: nobody has walked the varnish off here
  m.plate(band(r - HALF + 0.03, r + HALF - 0.03), 0.0065, M.stone(0x2a2824, { rough: 0.7, wear: 0.2 }), { ...lying, bevel: 0 });
});

const numberPrint = printsBy((year: number) =>
  print(`ring-year-${year}`, 128, 64, (g, w) => {
    text(g, String(year), w / 2, 48, 52, '#c39a4e', { font: FONT.serif, weight: 700, align: 'center' });
  })
);
/** The years that have a figure of their own, inside the ring */
export const ringNumber = prop((m, year: number) => {
  m.print(numberPrint(year), 0.9, 0.45, { at: [0, 0.012, 0], rot: [-90, 0, 0] });
});

const CHALK: Record<number, string[]> = {
  0: ['DEPARTURE.', 'I WAS NOT BUILT YET.'],
  12: ['ALL ASLEEP. GOOD NIGHT.'],
  100: ['FIRST HUNDRED. HAD CAKE.', 'DID NOT EAT CAKE.'],
  201: ['NO POST FROM HOME SINCE HERE.', 'PROBABLY BUSY.'],
  212: ['TODAY. PLEASE DO NOT STEP ON IT.'],
  339: ['WAKE EVERYBODY. MOP FIRST.'],
};
export const LABELS_ON_RING = Object.keys(CHALK).map(Number);

const chalkPrint = printsBy((year: number) =>
  print(`ring-chalk-${year}`, 560, 128, (g, w, h, rnd) => {
    const words = CHALK[year];
    words.forEach((line, i) => {
      g.save();
      g.translate(w / 2 + (rnd() - 0.5) * 14, h / 2 + (i - (words.length - 1) / 2) * 50 + 12);
      g.rotate((rnd() - 0.5) * 0.03);
      text(g, line, 0, 0, 34, 'rgba(232,226,206,0.92)', { font: FONT.marker, weight: 400, align: 'center' });
      g.restore();
    });
    scuff(g, w, h, rnd, 0.35);
  })
);
/** What Patch wrote next to a few of them, to be read from outside the ring */
export const ringLabel = prop((m, year: number) => {
  m.print(chalkPrint(year), 2.5, 0.57, { at: [0, 0.012, 0], rot: [-90, 0, 0] });
});
