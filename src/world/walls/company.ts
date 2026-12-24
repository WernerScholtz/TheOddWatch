import { ghostHandle } from '../props/office';
import { pottedPlant } from '../props/gardenGrowing';
import { M } from '../stage/matter';
import { type Model, prop } from '../stage/model';
import type { Stage, WallBay } from '../stage/stage';
import { hullBones } from './kit';
import { walkWalls } from './kit2walk';

/**
 * Walls of the deck that is not on the plan. Everything is white, seamless, spotless and unlabelled; the light comes
 * out of two slots and has no lamps. Doors have no handles until somebody they know stands before them. Every twenty
 * metres stands the same plant.
 */

export interface CompanyOptions {
  where?: (bay: WallBay) => boolean;
  /** Colour of the panels by the deck and of those above */
  tone?: number;
  upper?: number;
  /** Colours of the courses over the slot, from below: a painted landscape */
  bands?: number[];
  /** Share of the upper plates that have come off. Default 0.06; more beside a breach */
  loose?: number;
  /** Nothing comes off below this height over the deck, because something else hangs there */
  looseFrom?: number;
}

const LINE = 2.94;
const DARK = M.steel(0x1a1d20, { rough: 0.8, wear: 0.1 });
const SLOT = M.glow(0xeaf2ff, 1.7);
const skin = (tone: number): ReturnType<typeof M.ceramic> => M.ceramic(tone, { rough: 0.3, wear: 0.03 });

/** What a panel by the deck may be: 0 plain, 1 door, 2 pane of light, 3 drawers, 4 vents, 5 niche */
const panel = prop((m: Model, w: number, h: number, tone: number, kind: number) => {
  const s = skin(tone);
  const d = 0.11;
  if (kind === 1 && w > 2 && h > 2.6) {
    // The door sits a finger deeper than the wall. That is all one ever sees of it.
    const side = (w - 1.24) / 2;
    for (const q of [-1, 1]) m.box(side - 0.012, h - 0.018, d, s, { at: [q * (0.62 + side / 2), 0.009, d / 2], bevel: 0.014 });
    m.box(1.224, h - 2.32, d, s, { at: [0, 2.31, d / 2], bevel: 0.014 }).box(1.2, 2.28, 0.05, s, { at: [0, 0.009, 0.03], bevel: 0.01 });
    m.add(ghostHandle(), { at: [0.44, 1.05, 0.06] }).ball(0.012, M.glow(0xeaf2ff, 2), { at: [0.72, 1.4, d], sides: 8 });
    return;
  }
  if ((kind === 2 || kind === 5) && w > 2 && h > 2.4) {
    const [ow, y0, y1] = kind === 2 ? [w - 0.7, 0.95, 2.2] : [0.9, 0.62, 1.94];
    const side = (w - ow) / 2;
    for (const q of [-1, 1]) m.box(side - 0.009, h - 0.018, d, s, { at: [q * (ow / 2 + side / 2), 0.009, d / 2], bevel: 0.014 });
    m.box(ow, y0 - 0.009, d, s, { at: [0, 0.009, d / 2], bevel: 0.014 }).box(ow, h - y1 - 0.009, d, s, { at: [0, y1, d / 2], bevel: 0.014 });
    if (kind === 2) {
      m.box(ow, y1 - y0, 0.02, M.glow(0xb4c8dc, 0.4), { at: [0, y0, 0.02], bevel: 0 });
      // Somebody's outline behind the milk glass: only a chair
      const shade = M.glow(0x6a7c90, 0.3);
      m.box(0.34, 0.42, 0.004, shade, { at: [ow * 0.22, y0, 0.032], bevel: 0 }).box(0.05, 0.62, 0.004, shade, { at: [ow * 0.22 - 0.17, y0, 0.0325], bevel: 0 });
    } else {
      m.box(ow, y1 - y0, 0.02, DARK, { at: [0, y0, 0.012], bevel: 0 }).box(ow - 0.06, 0.02, 0.03, SLOT, { at: [0, y1 - 0.05, 0.05], bevel: 0 });
      m.light([0, y1 - 0.2, 0.3], 0xeaf2ff, 0.7, 2.4);
    }
    return;
  }
  if (kind === 3 && w > 2 && h > 2.4) {
    m.box(w - 0.02, h - 0.018, 0.07, DARK, { at: [0, 0.009, 0.035], bevel: 0 });
    const n = Math.round(w / 0.46);
    for (let r = 0; r < 6; r++) for (let c = 0; c < n; c++) m.box(w / n - 0.014, h / 6 - 0.014, d - 0.06, s, { at: [((c + 0.5) / n - 0.5) * w, (r * h) / 6 + 0.007, 0.05 + d / 2 - 0.03 + ((r * 7 + c * 5) % 19 === 0 ? 0.09 : 0)], bevel: 0.008 });
    return;
  }
  if (kind === 4 && w > 2 && h > 2.4) {
    m.box(w - 0.018, 1.7, d, s, { at: [0, 0.009, d / 2], bevel: 0.014 }).box(w - 0.018, h - 2.42, d, s, { at: [0, 2.41, d / 2], bevel: 0.014 }).box(w - 0.02, 0.7, 0.02, DARK, { at: [0, 1.71, 0.01], bevel: 0 });
    for (let i = 0; i < 9; i++) m.box(w - 0.03, 0.022, 0.08, s, { at: [0, 1.74 + i * 0.075, 0.06], rot: [24, 0, 0], bevel: 0.004 });
    return;
  }
  // Plain: two plates, one seam at the height of a hand
  const cut = h > 1.8 ? 1.04 : h;
  m.box(w - 0.018, cut - 0.012, d, s, { at: [0, 0.009, d / 2], bevel: 0.014 });
  if (h > cut) m.box(w - 0.018, h - cut - 0.012, d, s, { at: [0, cut + 0.006, d / 2], bevel: 0.014 });
});

/** One course of plates above the light slot */
const plates = prop((m: Model, w: number, h: number, tone: number, split: number) => {
  const s = skin(tone);
  if (w < 1.9) {
    m.box(w - 0.022, h - 0.022, 0.09, s, { at: [0, 0.011, 0.045], bevel: 0.016 });
    return;
  }
  const a = w * [0.5, 0.36, 0.64][split % 3];
  m.box(a - 0.022, h - 0.022, 0.09, s, { at: [-w / 2 + a / 2, 0.011, 0.045], bevel: 0.016 });
  m.box(w - a - 0.022, h - 0.022, 0.09, s, { at: [w / 2 - (w - a) / 2, 0.011, 0.045], bevel: 0.016 });
});

export function companyWalls(stage: Stage, opts: CompanyOptions = {}): void {
  const rnd = stage.rnd;
  const tone = opts.tone ?? 0x8e9498;
  const upper = opts.upper ?? 0x666c72;
  const kinds = [0, 1, 0, 2, 3, 0, 4, 5, 0, 2, 1, 4];
  let n = 0;
  for (const walk of walkWalls(stage, opts.where)) {
    for (const p of walk.pieces) {
      n++;
      const put = (m: Model, x: number, y: number, z = 0): void => void p.spot.put(m, x, z, 0, { y: y + p.lift, solid: false });
      const plain = p.tight || p.kind !== 'full';
      for (const f of walk.free(p)) {
        const w = Math.round(f.w * 50) / 50;
        const line = Math.min(f.y1, LINE);
        if (f.y0 < 0.2 && line > 0.4) {
          put(panel(w, Math.round((line - 0.12) * 50) / 50, tone, plain ? 0 : kinds[n % kinds.length]), f.x, 0.12);
          p.spot.put(slot(w), f.x, 0, 0, { y: p.lift + 0.02, solid: false });
          if (!plain && kinds[n % kinds.length] === 5 && w > 2) put(pottedPlant('monstera', 0.17, 0xb4b8ba, 1), f.x, 0.75, 0.24);
        } else if (line - f.y0 > 0.2) put(plates(w, Math.round((line - f.y0) * 50) / 50, tone, n), f.x, f.y0);
        if (f.y1 > LINE + 0.3) {
          const from = Math.max(f.y0, LINE);
          if (from === LINE) {
            put(cornice(w), f.x, LINE);
            if (n % 2) p.spot.light(f.x, p.lift + LINE - 0.1, 0.7, 0xe4eefc, 1.5, 6);
          }
          const y0 = from === LINE ? LINE + 0.24 : from;
          const rows = Math.max(1, Math.round((f.y1 - y0) / 2.5));
          for (let r = 0; r < rows; r++) {
            const h = Math.round(((f.y1 - y0) / rows) * 50) / 50;
            const y = y0 + r * ((f.y1 - y0) / rows);
            const gone = rnd() < (opts.loose ?? 0.06) + p.harm * 0.5 && y >= (opts.looseFrom ?? 0);
            put(gone && w > 1 ? hullBones(w, h, n % 5) : plates(w, h, opts.bands ? opts.bands[Math.min(r, opts.bands.length - 1)] : upper, n + r), f.x, y);
          }
        }
      }
    }
  }
}

/** Light that comes out from under the wall */
const slot = prop((m: Model, w: number) => {
  m.box(w, 0.1, 0.03, DARK, { at: [0, 0, 0.015], bevel: 0 }).box(w, 0.022, 0.02, SLOT, { at: [0, 0.06, 0.035], bevel: 0 });
});

/** Shadow gap over the panels, with the light in it */
const cornice = prop((m: Model, w: number) => {
  m.box(w, 0.22, 0.03, DARK, { at: [0, 0.01, 0.015], bevel: 0 }).box(w, 0.05, 0.16, skin(0x9a9ea0), { at: [0, 0.17, 0.08], bevel: 0.01 }).box(w, 0.022, 0.05, SLOT, { at: [0, 0.145, 0.07], bevel: 0 });
});
