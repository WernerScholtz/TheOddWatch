import { M } from '../stage/matter';
import { prop } from '../stage/model';
import { FONT, text } from '../stage/prints';
import type { Samples } from './library';
import { sharedPrint } from './organic';

/** Everything Patch owns, mended, labelled or did in two hundred years. */

// ------------------------------------------------------------------ paper rockets

const ROCKET_PAPER = ['#d8cfb8', '#cfd6d4', '#dccfa0', '#d6c0b4', '#c2cfd8', '#cfd4b8'];
const CONE = [0xa03a2a, 0x2f5c8c, 0xb8821e, 0x4a7a4c, 0x7a4a86, 0xb06a2c];
const CRAYON = ['#b8402c', '#2f5f9a', '#3f7a48', '#c8871e', '#7a4a8a', '#26211c'];

/** What a seven-year-old draws round a rolled-up form */
const rocketSkin = (variant: number) =>
  sharedPrint(`rocket-${variant}`, 128, 256, (g, w, h, rnd) => {
    g.fillStyle = ROCKET_PAPER[variant % ROCKET_PAPER.length];
    g.fillRect(0, 0, w, h);
    // The back of something printed shows through
    g.fillStyle = 'rgba(40,40,60,0.12)';
    for (let y = 8; y < h; y += 9) g.fillRect(8, y, 60 + rnd() * 50, 3);
    const c = CRAYON[variant % CRAYON.length];
    const c2 = CRAYON[(variant + 2) % CRAYON.length];
    g.lineCap = 'round';
    g.lineWidth = 6;
    const wob = (y: number, col: string) => {
      g.strokeStyle = col;
      g.beginPath();
      for (let x = -4; x <= w + 4; x += 8) g.lineTo(x, y + (rnd() - 0.5) * 6);
      g.stroke();
    };
    wob(24, c);
    wob(36, c2);
    if (variant % 3 === 0) for (let y = 200; y < 250; y += 10) wob(y, y % 20 ? c : c2);
    else wob(h - 16, c);
    g.strokeStyle = c;
    for (const y of variant % 2 ? [92] : [80, 130]) {
      g.fillStyle = 'rgba(120,170,200,0.7)';
      g.beginPath();
      g.arc(w / 2, y, 17, 0, 7);
      g.fill();
      g.stroke();
      if (variant % 3 === 1) {
        // Somebody looks out: square head, two eyes
        g.fillStyle = '#d8a01e';
        g.fillRect(w / 2 - 9, y - 7, 18, 15);
        g.fillStyle = '#26211c';
        g.fillRect(w / 2 - 6, y - 3, 4, 5);
        g.fillRect(w / 2 + 2, y - 3, 4, 5);
      }
    }
    text(g, ['PIM', 'MOP 1', 'FAST', 'No 7', 'ZOOM', 'TO ERTH'][variant % 6], w / 2, 178, 34, c2, { font: FONT.marker, align: 'center', maxW: w - 24, tilt: -4 });
  });

/** Paper rocket, `h` metres tall (0.28 is right), standing on its fins. Six drawings; tip it over with `tip` and `roll`. */
export const paperRocket = prop((m, variant: number = 0, h: number = 0.28) => {
  const r = h * 0.1;
  const paper = M.paper([0xc8bea4, 0xb8c2c0, 0xcbbd88, 0xc8aa9a, 0xa8b8c4, 0xb8bf9e][variant % 6]);
  const y0 = h * 0.08;
  const len = h * 0.64;
  m.cyl(r * 0.93, len, paper, { at: [0, y0, 0], sides: 14, bevel: 0 });
  for (const s of [1, -1]) m.print(rocketSkin(variant), Math.PI * r, len, { at: [0, y0 + len / 2, s * r], rot: [0, s > 0 ? 0 : 180, 0], bend: r });
  m.cyl(r * 1.24, h * 0.29, M.paper(CONE[variant % CONE.length]), { at: [0, y0 + len - 0.002, 0], r2: 0.0015, sides: 14, bevel: 0 });
  for (let i = 0; i < 3; i++) {
    m.plate([[0, 0.24 * h], [r * 1.5, 0.05 * h], [r * 1.75, -0.08 * h], [0, 0.03 * h]], 0.0025, M.paper(CONE[(variant + 1) % CONE.length]), { at: [Math.cos((i * 2 * Math.PI) / 3) * r * 0.9, y0, -Math.sin((i * 2 * Math.PI) / 3) * r * 0.9], rot: [0, i * 120, 0], bevel: 0 });
    m.box(r * 0.7, h * 0.05, 0.002, M.plastic(0xc8bc90, { rough: 0.3 }), { at: [Math.cos((i * 2 * Math.PI) / 3) * r * 1.02, y0 + h * 0.12, -Math.sin((i * 2 * Math.PI) / 3) * r * 1.02], rot: [0, i * 120 + 90, 0], bevel: 0 });
  }
});

export const samples = (): Samples => ({
  'paper rocket': paperRocket(0),
  'paper rocket 1': paperRocket(1),
  'paper rocket 2': paperRocket(2),
  'paper rocket 3': paperRocket(3),
});
