import { M } from '../stage/matter';
import { Model } from '../stage/model';
import { LIBRARIES } from '../props/library';
import { atOnce, inSteps } from '../steps';
import type { Dressing } from './dressing';

export interface BenchRow {
  names: string[];
  /** For `tools/shoot.mjs` */
  shot: string;
}

/** Rows as they were laid out, for the shot tool */
export const benchRows: BenchRow[] = [];

const ROW_WIDTH = 5.6;
const COLUMNS = [6, 13, 20, 27, 34, 41];

/** Lays a library out in rows with room to walk between them, under even light */
export function benchDressing(name: string): Dressing {
  const lib = LIBRARIES[name];
  if (!lib) console.warn(`No prop library called "${name}". There are: ${Object.keys(LIBRARIES).join(', ')}`);
  return {
    without: lib?.walls ? ['ribs', 'pipes', 'band', 'skirting', 'neon', 'machines', 'worklights', 'sconces'] : ['worklights', 'sconces', 'neon'],
    dust: 0.45,
    mood: {
      hemiSky: 0xd8dcde, hemiGround: 0x4a4844, hemi: 0.9, keyColor: 0xffffff, key: 0.7, rimColor: 0xffe0c0, rim: 0.3,
      lampColor: 0xffe8cf, lampAccent: 0xffe8cf, fogDensity: 0.002, fogColor: 0x1a1c1e,
      grade: { shadows: 0x101214, highlights: 0xfffaf2, saturation: 1, contrast: 1.04, exposure: 1 },
    },
    dress(stage) {
      benchRows.length = 0;
      const lamp = new Model().box(1.6, 0.08, 0.3, M.glow(0xfff0dc, 3)).light([0, -0.3, 0], 0xfff0dc, 5.2, 15, [0, -1, 0]);
      for (let c = 6; c < 56; c += 5.5) for (let r = 6; r < 37; r += 5) stage.put(lamp, c, r, 0, { y: 7.5, solid: false });
      const walls = lib?.walls?.(stage);
      if (inSteps(walls)) atOnce(walls);
      let slot = 0;
      let x = 0;
      let row: Array<{ name: string; x: number; height: number }> = [];
      const close = (): void => {
        if (row.length === 0) return;
        const c = COLUMNS[slot % COLUMNS.length];
        const r = 7 + Math.floor(slot / COLUMNS.length) * 4.2;
        const high = Math.max(0.3, ...row.map((i) => i.height));
        const wide = Math.max(1, x);
        const back = Math.max(wide * 0.62, high * 1.15) + 0.5;
        const mid = c + (x / 2 - ROW_WIDTH / 2) / 3.2;
        benchRows.push({ names: row.map((i) => i.name), shot: `${(mid + back * 0.09).toFixed(2)},${(r + back / 3.2).toFixed(2)},${(high * 0.5 + back * 0.32).toFixed(2)}>${mid.toFixed(2)},${r},${(high * 0.45).toFixed(2)}@50` });
        slot++;
        row = [];
        x = 0;
      };
      const place = (label: string, width: number, height: number, put: (c: number, r: number, off: number) => void): void => {
        if (x > 0 && x + width > (lib?.row ?? ROW_WIDTH)) close();
        const c = COLUMNS[slot % COLUMNS.length];
        const r = 7 + Math.floor(slot / COLUMNS.length) * 4.2;
        // Rows are filled from the left; the camera looks at the middle of a full one
        put(c, r, -ROW_WIDTH / 2 + x + width / 2);
        row.push({ name: label, x, height });
        x += width + Math.min(0.5, 0.08 + width * 0.6);
      };
      for (const [label, item] of Object.entries(lib?.samples?.() ?? {})) {
        if (!(item instanceof Model)) {
          place(label, item.width, 2.4, (c, r, off) => item.build(stage.spot(c, r).spot(off, 0)));
          continue;
        }
        let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
        for (const part of Object.values(item.parts)) {
          for (let i = 0; i < part.verts; i++) {
            x0 = Math.min(x0, part.pos[i * 3]);
            x1 = Math.max(x1, part.pos[i * 3]);
            y0 = Math.min(y0, part.pos[i * 3 + 1]);
            y1 = Math.max(y1, part.pos[i * 3 + 1]);
          }
        }
        place(label, x1 - x0, y1 - y0, (c, r, off) => stage.spot(c, r).put(item, off - (x0 + x1) / 2, 0, 0, { y: -y0 }));
      }
      close();
    },
  };
}
