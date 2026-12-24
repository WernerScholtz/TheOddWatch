import { blot, lines, stripes, tape, text } from '../stage/prints';
import { aged, bill, disc, figure, flecks, patchFigure, ring, shape, stroke } from './posterInk';
import { FACE, type V2 } from './streetKit';

/** Printed and written matter without a painter: safety sheets, tables, lists, company notices, things people pinned up. */

const W = 240;
const H = 340;

// ---------------------------------------------------------------- the ship's own safety sheets: one shape, one rule

function safety(key: string, ground: string, title: string, rule: string, draw: (g: CanvasRenderingContext2D) => void, note = ''): ReturnType<typeof bill> {
  return bill(`safety-${key}`, W, H, (g, w, h, rnd) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d5cfbd';
    g.fillRect(12, 12, w - 24, 206);
    g.save();
    g.beginPath();
    g.rect(12, 12, w - 24, 206);
    g.clip();
    draw(g);
    g.restore();
    text(g, title, 14, 254, 32, '#e2dcc8', { font: FACE.sign, weight: 700, maxW: w - 28 });
    lines(g, rule, 14, 276, w - 26, 16, '#e2dcc8', { font: FACE.sign, weight: 400, leading: 1.14 });
    text(g, 'USV Aegis-IX, safe since year 1', 14, 331, 12, 'rgba(226,220,200,0.75)', { font: FACE.sign, weight: 400 });
    if (note) text(g, note, w - 18, 38, 18, '#3a3a5e', { font: FACE.hand, align: 'right', tilt: -4, maxW: 190 });
    aged(g, w, h, rnd, 0.4);
  });
}

const fingers = safety('fingers', '#33506a', 'Mind the doors', 'You came on board with ten fingers. Please arrive with ten.', (g) => {
  g.fillStyle = '#22282c';
  g.fillRect(28, 28, 60, 174);
  g.fillRect(152, 28, 60, 174);
  stripes(g, 78, 28, 10, 174, '#b8902c', '#22282c', 14);
  stripes(g, 152, 28, 10, 174, '#b8902c', '#22282c', 14);
  g.fillStyle = '#a8583a';
  g.beginPath();
  g.roundRect(98, 112, 44, 56, 12);
  g.fill();
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.roundRect(98 + i * 11.3, 76 + [10, 2, 0, 8][i], 10, 50, 5);
    g.fill();
  }
  stroke(g, [[100, 146], [86, 126]], 11, '#a8583a');
  g.fillRect(106, 164, 28, 40);
  for (const s of [-1, 1]) shape(g, [[120 + s * 24, 52], [120 + s * 38, 44], [120 + s * 38, 60]], '#22282c');
});

const boots = safety('boots', '#7a4a2a', 'Click, then step', 'One boot stays on the hull. If both boots are off the hull, wave.', (g) => {
  g.fillStyle = '#22282c';
  g.fillRect(12, 186, 216, 32);
  const boot = (x: number, y: number, c: string): void => shape(g, [[x, y], [x + 34, y], [x + 33, y + 36], [x + 58, y + 46], [x + 60, y + 60], [x - 4, y + 60]], c);
  boot(40, 126, '#a8583a');
  g.save();
  g.translate(150, 96);
  g.rotate(-0.4);
  boot(0, 0, '#a8583a');
  g.restore();
  for (let i = 0; i < 3; i++) stroke(g, [[142 + i * 12, 178 - i * 3], [148 + i * 14, 166 - i * 3]], 4, '#22282c');
  for (let i = 0; i < 4; i++) stroke(g, [[36 + i * 17, 190], [40 + i * 17, 200]], 3, '#d5cfbd');
  text(g, 'click', 40, 112, 26, '#22282c', { font: FACE.sign });
}, 'I waved. Dray waved back.');

const drill = safety('drill', '#6e3426', 'When the lamps turn red', 'Walk. If something is behind you, walk faster.', (g) => {
  disc(g, 184, 60, 26, '#a8442e');
  ring(g, 184, 60, 36, 3, '#a8442e');
  figure(g, 62, 204, 118, '#22282c', { arms: [50, 60], legs: [26, 28], lean: 4 });
  figure(g, 122, 204, 102, '#5a6266', { arms: [70, 80], legs: [34, 34], lean: 10 });
  figure(g, 172, 204, 88, '#8a8f8c', { arms: [130, 130], legs: [40, 42], lean: 16 });
});

const wetFloor = safety('wet-floor', '#3c5a50', 'Wet floor', 'The floor is wet because it is clean. Please think about that.', (g) => {
  patchFigure(g, 158, 206, 146, '#b8902c', '#22282c', '#e2dcc8');
  figure(g, 88, 196, 84, '#22282c', { arms: [130, 100], legs: [50, 20], lean: -38 });
  for (let i = 0; i < 5; i++) stroke(g, [[24 + i * 14, 206], [34 + i * 14, 206]], 3, '#5a86a0');
}, 'Thank you. Patch');

const sleepers = safety('sleepers', '#2e3a52', 'Quiet, please', '40,000 people sleep under this street. One of them may be you.', (g) => {
  for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) {
    const x = 24 + c * 22;
    const y = 30 + r * 37;
    g.fillStyle = r === 3 && c === 6 ? '#b8902c' : '#6f86a0';
    g.beginPath();
    g.roundRect(x, y, 16, 30, 8);
    g.fill();
    disc(g, x + 8, y + 9, 4, '#d5cfbd');
  }
});

// ---------------------------------------------------------------- the company: grey, polite, slightly wrong

function company(key: string, title: string, body: string, foot: string, extra?: (g: CanvasRenderingContext2D, w: number, h: number) => void): ReturnType<typeof bill> {
  return bill(`company-${key}`, 210, 297, (g, w, h, rnd) => {
    g.fillStyle = '#c4c8c8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7f898c';
    g.fillRect(0, 0, w, 5);
    ring(g, 32, 34, 9, 3, '#7f898c');
    g.fillStyle = '#7f898c';
    g.fillRect(41, 32.5, 9, 3);
    text(g, 'Your company', 58, 39, 13, '#6d777a', { font: FACE.body, weight: 500 });
    lines(g, title, 22, 86, w - 44, 23, '#3f484b', { font: FACE.body, weight: 300, leading: 1.14 });
    lines(g, body, 22, 142, w - 44, 13.5, '#4a5457', { font: FACE.body, weight: 400, leading: 1.42 });
    text(g, foot, 22, h - 18, 12, '#8a9497', { font: FACE.body, weight: 400, maxW: w - 44 });
    extra?.(g, w, h);
    aged(g, w, h, rnd, 0.12);
  });
}

const companyDecks = company('decks', 'The number of decks is correct', 'Some residents have counted the decks. Thank you for your interest in the decks.\n\nThere is no need to count them again.', 'Page 2 of 1');
const companyThanks = company('thanks', 'Thank you for not asking', 'Your questions have been answered in your absence.\n\nThe answers were satisfactory. A copy is kept for your comfort.', 'With regards, A.');
const companySleep = company('sleep', 'Sleep is a benefit', 'Residents who sleep are happier than residents who do not. This has been measured on both.\n\nPlease leave your surname at the door.', 'Form 11, first names only');
const companyNoise = company('noise', 'About the sound', 'There is no sound.\n\nIf you hear it, it is a pump. If it sings, that is also a pump.', 'Maintenance has been told to enjoy it', (g) => {
  text(g, 'Which pump? O.', 56, 232, 20, '#a85a24', { font: FACE.hand, tilt: -5 });
  stroke(g, [[54, 239], [180, 228]], 2, '#a85a24');
});

// ---------------------------------------------------------------- tables and lists: Tomas and his typewriter

const typed = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size = 13, color = '#2b2a28', weight = 700, maxW?: number): number => text(g, s, x, y, size, color, { font: FACE.type, weight, maxW });

const bowling = bill('bowling', 300, 340, (g, w, h, rnd) => {
  g.fillStyle = '#d2c8a6';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2f4a44';
  g.fillRect(0, 0, w, 56);
  text(g, 'Aegis bowling league', 16, 37, 27, '#d8cc9e', { font: FACE.slab, maxW: 210 });
  for (const [x, y] of [[250, 14], [264, 14], [278, 14], [257, 22], [271, 22], [264, 30]]) {
    disc(g, x, y + 4, 3.4, '#d8cc9e', 7);
    disc(g, x, y - 5, 2.4, '#d8cc9e');
  }
  typed(g, 'Year 12, final table', 16, 78, 14);
  const rows: Array<[string, string, string]> = [
    ['1 Dock Ducks', '44', '312'],
    ['2 Heavy Weather', '41', '298'],
    ['3 The Night Shift', '37', '280'],
    ['4 Smelter Swans', '30', '255'],
    ['5 Doctor\'s Orders', '22', '201'],
    ['6 Bridge (seated)', '9', '118'],
    ['7 Gutter Angels', '2', '61'],
  ];
  typed(g, 'Team', 16, 104, 13);
  typed(g, 'Won', 184, 104, 13);
  typed(g, 'Pins', 238, 104, 13);
  g.fillStyle = '#2b2a28';
  g.fillRect(14, 109, w - 28, 1.5);
  rows.forEach(([a, b, c], i) => {
    const y = 132 + i * 24;
    if (i % 2 === 0) {
      g.fillStyle = 'rgba(47,74,68,0.1)';
      g.fillRect(12, y - 17, w - 24, 24);
    }
    typed(g, a, 16, y, 15, '#2b2a28', 400);
    typed(g, b, 184, y, 15, '#2b2a28', 400);
    typed(g, c, 238, y, 15, '#2b2a28', 400);
  });
  g.fillStyle = '#2b2a28';
  g.fillRect(14, 288, w - 28, 1.5);
  typed(g, 'Lane 3 leans. This has been noted.', 16, 308, 13, '#2b2a28', 400, w - 32);
  text(g, 'It has not been FIXED. Mags', 60, 330, 18, '#8a3a24', { font: FACE.hand, tilt: -2 });
  aged(g, w, h, rnd, 0.6, [1, 1]);
});

const timetable = bill('timetable', 260, 360, (g, w, h, rnd) => {
  g.fillStyle = '#d0c9b2';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2c4438';
  g.fillRect(0, 0, w, 54);
  text(g, 'Tram 4', 14, 38, 34, '#d6ca9c', { font: FACE.geo, weight: 700 });
  text(g, 'Dock, Atrium', w - 12, 24, 13, '#d6ca9c', { font: FACE.geo, weight: 500, align: 'right', maxW: 104 });
  text(g, 'and back again', w - 12, 42, 13, '#d6ca9c', { font: FACE.geo, weight: 500, align: 'right' });
  const ink = '#28302c';
  text(g, 'Hour', 14, 74, 13, ink, { font: FACE.sign });
  text(g, 'Minutes past', 62, 74, 13, ink, { font: FACE.sign });
  for (let i = 0; i < 12; i++) {
    const y = 94 + i * 17.5;
    if (i % 2 === 0) {
      g.fillStyle = 'rgba(44,68,56,0.12)';
      g.fillRect(8, y - 13, w - 16, 17.5);
    }
    text(g, String(i + 7), 40, y, 15, ink, { font: FACE.sign, align: 'right' });
    text(g, i === 5 ? 'lunch' : i % 3 === 1 ? '04  19  34  49' : '04  24  44', 62, y, 15, ink, { font: FACE.sign, weight: 400 });
  }
  g.fillStyle = ink;
  g.fillRect(8, 298, w - 16, 1.5);
  lines(g, 'If the tram is not here, it is not yet time. If it is time, look again.', 14, 316, w - 28, 14, ink, { font: FACE.sign, weight: 400, leading: 1.2 });
  text(g, 'E. Winters', w - 14, 352, 18, '#2c3f6a', { font: FACE.script, align: 'right' });
  aged(g, w, h, rnd, 0.4);
});

const chilli = bill('chilli', 220, 320, (g, w, h, rnd) => {
  g.fillStyle = '#d8ceb0';
  g.fillRect(0, 0, w, h);
  for (let y = 68; y < h - 6; y += 19) { g.fillStyle = 'rgba(90,120,140,0.35)'; g.fillRect(0, y, w, 1); }
  g.fillStyle = 'rgba(170,80,60,0.5)';
  g.fillRect(0, 48, w, 1.6);
  const ink = '#3a2a22';
  text(g, 'Lou\'s chilli', 14, 40, 31, ink, { font: FACE.hand, tilt: -1 });
  const list = ['beans, all of them', '1 onion (cry now, save time)', 'tomatoes, Bashir\'s, ask first', 'the red powder', 'the OTHER red powder', 'one spoon of regret', 'four hours'];
  list.forEach((s, i) => text(g, s, 16, 82 + i * 19, 16.5, ink, { font: FACE.hand, maxW: w - 28 }));
  lines(g, 'Sign below before eating.', 14, 234, w - 28, 17, '#8a3224', { font: FACE.hand, weight: 700 });
  text(g, 'M. Rourke', 18, 256, 18, '#2c3f6a', { font: FACE.script });
  text(g, 'Dray K.', 112, 262, 17, '#2a2a2a', { font: FACE.marker });
  text(g, 'I. Halloran, as a doctor', 18, 284, 15, '#38606a', { font: FACE.hand });
  text(g, 'PIM (no)', 130, 304, 19, '#b0642c', { font: FACE.marker, tilt: 4 });
  blot(g, 176, 92, 21, '#8a3a1c', rnd, { alpha: 0.4, ring: true, drops: 7 });
  blot(g, 40, 300, 12, '#7a2e14', rnd, { alpha: 0.45, drops: 4 });
  aged(g, w, h, rnd, 0.7);
});

const swaps = bill('swaps', 240, 330, (g, w, h, rnd) => {
  g.fillStyle = '#c9bd98';
  g.fillRect(0, 0, w, h);
  text(g, 'Swaps', w / 2, 38, 36, '#2f3a44', { align: 'center', font: FACE.slab });
  text(g, 'Money is on Earth. Swap instead.', w / 2, 56, 13, '#2f3a44', { align: 'center', font: FACE.type, weight: 700, maxW: w - 20 });
  const card = (x: number, y: number, cw: number, ch: number, tilt: number, color: string, ink: string, font: string, s: string, size = 15): void => {
    g.save();
    g.translate(x + cw / 2, y + ch / 2);
    g.rotate(tilt);
    g.fillStyle = 'rgba(40,30,16,0.3)';
    g.fillRect(-cw / 2 + 2, -ch / 2 + 3, cw, ch);
    g.fillStyle = color;
    g.fillRect(-cw / 2, -ch / 2, cw, ch);
    lines(g, s, -cw / 2 + 8, -ch / 2 + size + 5, cw - 14, size, ink, { font, leading: 1.12, weight: font === FACE.type ? 700 : 400 });
    disc(g, 0, -ch / 2 + 4, 3.4, '#8e3a28');
    g.restore();
  };
  card(10, 68, 106, 74, -0.05, '#ded6be', '#2b2a28', FACE.type, 'Left boot, 43, for right boot, 43', 13.5);
  card(124, 74, 104, 66, 0.04, '#b9c4c0', '#22384a', FACE.hand, 'Piano lessons, for silence', 16);
  card(14, 152, 100, 78, 0.03, '#d8bf7a', '#3a2a22', FACE.marker, 'Scarf (long) for a neck', 18);
  card(122, 150, 106, 86, -0.04, '#ded6be', '#5a2a20', FACE.hand, 'Will count anything. T. Vel, stores', 16);
  card(10, 240, 112, 78, -0.02, '#c8b0a0', '#2b2a28', FACE.hand, 'My brother. For a bicycle or anything with wheels', 15);
  card(130, 246, 96, 70, 0.06, '#ded6be', '#3f5a3a', FACE.hand, 'Tomatoes. Do not ask why', 15.5);
  aged(g, w, h, rnd, 0.5);
});

const chess = bill('chess', 200, 280, (g, w, h, rnd) => {
  g.fillStyle = '#c8c0ae';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#263349';
  g.fillRect(0, 0, w, 150);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) shape(g, [[c * 25 - (r * 4 * (4 - c)) / 4, 86 + r * 16], [(c + 1) * 25 - (r * 4 * (3 - c)) / 4, 86 + r * 16], [(c + 1) * 25 - ((r + 1) * 4 * (3 - c)) / 4, 102 + r * 16], [c * 25 - ((r + 1) * 4 * (4 - c)) / 4, 102 + r * 16]], '#4a5a74');
  // One knight, alone
  shape(g, [[78, 128], [122, 128], [118, 118], [108, 108], [112, 88], [120, 74], [118, 52], [104, 34], [98, 40], [92, 34], [90, 44], [74, 62], [70, 74], [78, 80], [92, 74], [86, 92], [82, 108], [80, 118]], '#c8c0ae');
  disc(g, 98, 54, 2.5, '#263349');
  text(g, 'Chess by post', w / 2, 184, 27, '#263349', { align: 'center', font: FACE.didot, maxW: w - 20 });
  lines(g, 'One move a week. I have all the time in the world, and then some.', w / 2, 208, w - 30, 15, '#263349', { align: 'center', font: FACE.serif, leading: 1.22 });
  text(g, 'R. Strand, bridge', w / 2, 266, 14, '#9a4030', { align: 'center', font: FACE.serif, weight: 700 });
  aged(g, w, h, rnd, 0.5);
});

const knitting = bill('knitting', 220, 300, (g, w, h, rnd) => {
  g.fillStyle = '#c6b9a6';
  g.fillRect(0, 0, w, h);
  // The whole sheet is a knitted pattern
  const pal = ['#3f6488', '#c6b9a6', '#8a3e34', '#c6b9a6'];
  for (let r = 0; r < 30; r++) for (let c = 0; c < 22; c++) {
    const band = r < 5 || r > 24;
    const d = band ? (r + (c % 4 < 2 ? c % 4 : 4 - (c % 4))) % 4 : 1;
    const x = c * 10;
    const y = r * 10;
    g.fillStyle = band ? pal[d] : '#c6b9a6';
    for (const s of [0, 1]) {
      g.beginPath();
      g.ellipse(x + 2.6 + s * 4.8, y + 5, 2.3, 5.4, s ? 0.45 : -0.45, 0, 7);
      g.fill();
    }
  }
  text(g, 'Knitting', w / 2, 104, 44, '#2f4c6a', { align: 'center', font: FACE.round, maxW: w - 24 });
  lines(g, 'Thursdays, surgery waiting room.', w / 2, 132, w - 30, 17, '#3a332c', { align: 'center', font: FACE.round, leading: 1.2 });
  lines(g, 'Beginners welcome.\nMachines welcome.\nHold still.', w / 2, 186, w - 30, 17, '#8a3e34', { align: 'center', font: FACE.round, leading: 1.25 });
  stroke(g, [[150, 236], [180, 226], [200, 238], [186, 254], [212, 268], [206, 300]], 2.6, '#3f6488', true);
  aged(g, w, h, rnd, 0.3);
});

const eyeChart = bill('eye-chart', 200, 340, (g, w, h, rnd) => {
  g.fillStyle = '#d4cfbe';
  g.fillRect(0, 0, w, h);
  const rows: Array<[string, number]> = [['Y', 74], ['O U', 52], ['A R E', 38], ['S I T T', 30], ['I N G O N', 24], ['M Y G L A S', 20], ['S E S . I N G E', 16]];
  let y = 16;
  rows.forEach(([s, size], i) => {
    y += size * 0.86;
    text(g, s, w / 2, y, size, '#1c1c1c', { align: 'center', font: FACE.serif, maxW: w - 30 });
    text(g, String(i + 1), 12, y - size * 0.22, 12, '#8a3a2c', { font: FACE.sign });
    y += 9;
  });
  g.fillStyle = '#4c7a58';
  g.fillRect(24, h - 24, 70, 7);
  g.fillStyle = '#9c4030';
  g.fillRect(106, h - 24, 70, 7);
  aged(g, w, h, rnd, 0.3);
});

// ---------------------------------------------------------------- pinned up by people

const lostCat = bill('lost-cat', 220, 300, (g, w, h, rnd) => {
  g.fillStyle = '#d9d2be';
  g.fillRect(0, 0, w, h);
  const k = '#26262c';
  text(g, 'Lost cat', w / 2, 46, 46, k, { align: 'center', font: FACE.marker, maxW: w - 20 });
  // Biro cat
  const ink = '#2f3f78';
  stroke(g, [[62, 166], [58, 120], [66, 84], [78, 102], [102, 100], [116, 82], [122, 118], [130, 134], [166, 142], [176, 172], [168, 196], [72, 196], [60, 178], [64, 160]], 2.6, ink, true);
  stroke(g, [[170, 182], [196, 170], [198, 136], [184, 122]], 2.6, ink, true);
  for (const x of [80, 102]) { ring(g, x, 122, 6, 2, ink); disc(g, x, 122, 2.4, ink); }
  stroke(g, [[88, 134], [94, 134], [91, 139], [84, 144]], 2, ink, true);
  stroke(g, [[91, 139], [98, 144]], 2, ink);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) stroke(g, [[91 + s * 14, 134 + i * 5], [91 + s * 38, 128 + i * 9]], 1.4, ink);
  for (let i = 0; i < 24; i++) { const x = 84 + rnd() * 78; const y = 152 + rnd() * 36; stroke(g, [[x, y], [x + 7, y + 3]], 1.2, ink); }
  lines(g, 'Grey. Answers to Kevin. Missing since Tuesday.', 14, 222, w - 28, 18, k, { font: FACE.hand, leading: 1.1 });
  text(g, 'There is no cat on board. T. Vel', 10, 268, 14, '#8a3a24', { font: FACE.type, weight: 700, maxW: w - 20, tilt: -1.5 });
  text(g, 'THEN WHO IS EATING THE FISH', 12, 290, 16, k, { font: FACE.marker, maxW: w - 24 });
  aged(g, w, h, rnd, 0.5, [0, 1]);
});

const heating = bill('heating', 230, 310, (g, w, h, rnd) => {
  g.fillStyle = '#d6d0c0';
  g.fillRect(0, 0, w, h);
  typed(g, 'The thermostat stays at 19.', 14, 38, 15, '#2b2a28', 700, w - 28);
  text(g, '21', 176, 74, 38, '#a04a2c', { font: FACE.marker, tilt: -8 });
  stroke(g, [[186, 28], [214, 40]], 3, '#a04a2c');
  text(g, 'NINETEEN.', 16, 106, 34, '#2c4a66', { font: FACE.hand, weight: 700, tilt: -3 });
  lines(g, 'My plants are cold. B.', 22, 138, 190, 19, '#3f6a3c', { font: FACE.hand });
  lines(g, 'Knit them hats. I.', 60, 162, 170, 19, '#38606a', { font: FACE.hand });
  text(g, 'Already did.', 88, 186, 17, '#38606a', { font: FACE.hand, tilt: -2 });
  lines(g, 'Whoever put the thermostat in the fridge: very clever.', 14, 218, w - 28, 18, '#5a3a5a', { font: FACE.marker, leading: 1.1 });
  text(g, 'Thank you. O.', 118, 262, 21, '#b8641c', { font: FACE.hand, tilt: -5 });
  typed(g, 'The thermostat stays at 20.', 14, 296, 14, '#2b2a28', 700, w - 28);
  tape(g, 115, 5, 60, 16, 1);
  aged(g, w, h, rnd, 0.5);
});

const jigsaw = bill('jigsaw', 210, 260, (g, w, h, rnd) => {
  g.fillStyle = '#c9ccc2';
  g.fillRect(0, 0, w, h);
  text(g, 'Found', w / 2, 46, 42, '#2a3038', { align: 'center', font: FACE.sign });
  // The piece itself, taped on
  g.fillStyle = '#5a86a8';
  g.beginPath();
  g.rect(72, 78, 66, 66);
  g.fill();
  disc(g, 105, 74, 13, '#5a86a8');
  disc(g, 142, 112, 13, '#5a86a8');
  disc(g, 105, 142, 12, '#c9ccc2');
  disc(g, 74, 112, 12, '#c9ccc2');
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.ellipse(118, 98, 15, 6, 0, 0, 7);
  g.fill();
  tape(g, 105, 92, 100, 18, -14);
  lines(g, 'One piece, blue. Sky, or sea, or the captain\'s good jacket.', 14, 186, w - 28, 16, '#2a3038', { font: FACE.sign, weight: 400, leading: 1.2 });
  text(g, 'Security, D. Kovac', 14, 246, 14, '#2a3038', { font: FACE.sign });
  aged(g, w, h, rnd, 0.4);
});

/** A child's own show, in crayon */
const rocketShow = bill('rocket-show', 260, 200, (g, w, h, rnd) => {
  g.fillStyle = '#d9d0b2';
  g.fillRect(0, 0, w, h);
  const crayon = (pts: V2[], width: number, color: string): void => {
    for (let k = 0; k < 3; k++) stroke(g, pts.map(([x, y]): V2 => [x + (rnd() - 0.5) * 2.4, y + (rnd() - 0.5) * 2.4]), width * (0.45 + rnd() * 0.3), color, true);
  };
  crayon([[196, 150], [186, 96], [206, 40], [226, 96], [216, 150], [196, 150]], 6, '#b0522c');
  crayon([[188, 120], [170, 158], [192, 148]], 5, '#3f6488');
  crayon([[224, 120], [242, 158], [220, 148]], 5, '#3f6488');
  for (let i = 0; i < 5; i++) crayon([[198 + i * 4, 156], [192 + i * 7, 186]], 4, i % 2 ? '#c89a2c' : '#b0522c');
  crayon([[206, 82], [214, 88], [206, 96], [198, 88], [206, 82]], 4, '#3f6488');
  // The robot is yellow, and as big as the rocket
  crayon([[24, 100], [64, 100], [64, 130], [24, 130], [24, 100]], 6, '#c89a2c');
  crayon([[30, 134], [60, 134], [60, 170], [30, 170], [30, 134]], 6, '#c89a2c');
  crayon([[34, 172], [34, 188]], 6, '#c89a2c');
  crayon([[56, 172], [56, 188]], 6, '#c89a2c');
  disc(g, 36, 114, 4, '#2a2a2a');
  disc(g, 52, 114, 4, '#2a2a2a');
  crayon([[34, 122], [44, 127], [55, 121]], 2.5, '#2a2a2a');
  crayon([[64, 142], [84, 120]], 5, '#c89a2c');
  text(g, 'ROKIT SHOW', 14, 38, 34, '#3f6488', { font: FACE.marker, maxW: 170, tilt: -2 });
  text(g, 'Thursday after soup', 16, 62, 19, '#3a5a3a', { font: FACE.marker, maxW: 160 });
  text(g, '1 button to get in', 92, 156, 17, '#b0522c', { font: FACE.marker, maxW: 86 });
  text(g, 'MOP is free', 92, 178, 18, '#3f6488', { font: FACE.marker, maxW: 86 });
  aged(g, w, h, rnd, 0.4, [1, 0]);
});

/** Foot marks for the waltz, with a warning */
const dancing = bill('dancing', 220, 310, (g, w, h, rnd) => {
  g.fillStyle = '#7c3f38';
  g.fillRect(0, 0, w, h);
  const foot = (x: number, y: number, a: number, solid: boolean, n: string): void => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = g.strokeStyle = '#e0cda0';
    g.lineWidth = 2;
    for (const [ry, ax, ay] of [[17, 10, -6], [8, 7, 20]]) {
      g.beginPath();
      g.ellipse(0, ay, ax, ry, 0, 0, 7);
      if (solid) g.fill();
      else g.stroke();
    }
    text(g, n, 0, 0, 14, solid ? '#7c3f38' : '#e0cda0', { align: 'center', font: FACE.geo });
    g.restore();
  };
  foot(58, 196, 0, true, '1');
  foot(92, 202, 0, false, '1');
  foot(60, 116, 0.2, true, '2');
  foot(138, 108, 0.3, false, '3');
  foot(170, 122, 0.1, true, '4');
  foot(176, 200, 0, false, '5');
  g.setLineDash([5, 5]);
  stroke(g, [[60, 164], [56, 146]], 2, '#c99a5a');
  stroke(g, [[84, 108], [114, 98]], 2, '#c99a5a', true);
  stroke(g, [[176, 160], [178, 172]], 2, '#c99a5a');
  g.setLineDash([]);
  text(g, 'Learn to waltz', w / 2, 46, 32, '#e0cda0', { align: 'center', font: FACE.script, maxW: w - 24 });
  text(g, 'Mondays. Bring a partner or a broom.', w / 2, 262, 14, '#e0cda0', { align: 'center', font: FACE.serif, maxW: w - 24 });
  text(g, 'Brooms lead.', w / 2, 288, 19, '#c99a5a', { align: 'center', font: FACE.script });
  aged(g, w, h, rnd, 0.5, [0, 1]);
});

const quietChair = bill('chair', 190, 130, (g, w, h, rnd) => {
  g.fillStyle = '#cdbb74';
  g.fillRect(0, 0, w, h);
  const y = lines(g, 'Whoever keeps moving my chair two centimetres to the left: I know.', 12, 30, w - 22, 18.5, '#2b2620', { font: FACE.hand, leading: 1.12 });
  text(g, 'O.', w - 30, y + 2, 22, '#2b2620', { font: FACE.hand });
  aged(g, w, h, rnd, 0.3);
});

/** Closed for the season, on nearly every shop door */
const shopNote = bill('shop-note', 190, 230, (g, w, h, rnd) => {
  g.fillStyle = '#d8d0b8';
  g.fillRect(0, 0, w, h);
  text(g, 'Closed', w / 2, 54, 44, '#7a3426', { align: 'center', font: FACE.script });
  lines(g, 'for the night. Back in year 340.', w / 2, 86, w - 30, 19, '#2f2a24', { align: 'center', font: FACE.serif });
  lines(g, 'The milk is off. We know.', w / 2, 146, w - 30, 16, '#2f2a24', { align: 'center', font: FACE.serif, weight: 'italic 400' });
  text(g, 'Dusted. P.', w - 14, 212, 16, '#2a2a2a', { font: FACE.marker, align: 'right', tilt: -4 });
  aged(g, w, h, rnd, 0.6);
});

const potHole = bill('patch-years', 230, 300, (g, w, h, rnd) => {
  // Patch keeps count, in block capitals
  g.fillStyle = '#c9c2ac';
  g.fillRect(0, 0, w, h);
  const k = '#2a2a2a';
  text(g, 'DAYS SINCE LAST', 14, 34, 21, k, { font: FACE.marker, maxW: w - 28, tilt: -0.6 });
  text(g, 'COMPLAINT', 14, 60, 25, k, { font: FACE.marker, tilt: 0.4 });
  g.fillStyle = '#d9d3bf';
  g.fillRect(18, 78, w - 36, 88);
  text(g, '73,058', w / 2, 146, 62, '#a0602a', { align: 'center', font: FACE.marker, maxW: w - 50 });
  lines(g, 'THANK YOU ALL FOR BEING SO GOOD ABOUT IT.', 14, 196, w - 28, 19, k, { font: FACE.marker, leading: 1.2 });
  patchFigure(g, 188, 288, 62, '#b8902c', '#2a2a2a', '#d9d3bf');
  text(g, 'PATCH', 14, 284, 20, k, { font: FACE.marker });
  aged(g, w, h, rnd, 0.4);
});

/** Every notice, table and scrap, by name */
export const NOTICES = {
  'mind the doors': fingers, 'click then step': boots, 'red lamps': drill, 'wet floor': wetFloor, 'quiet please': sleepers,
  'company decks': companyDecks, 'company thanks': companyThanks, 'company sleep': companySleep, 'company noise': companyNoise,
  bowling, timetable, chilli, swaps, chess, knitting, 'eye chart': eyeChart,
  'lost cat': lostCat, heating, jigsaw, 'rocket show': rocketShow, dancing, 'chair note': quietChair, 'shop note': shopNote, 'days since complaint': potHole,
} as const;

/** Drops of old glue and paper that a torn poster leaves; laid over anything */
export const glueMarks = bill('glue-marks', 200, 280, (g, w, h, rnd) => {
  flecks(g, w, h, rnd, '#c9c0a4', 90, 3.4);
  for (let i = 0; i < 7; i++) blot(g, rnd() * w, rnd() * h, 10 + rnd() * 26, '#b8ae92', rnd, { alpha: 0.35, drops: 3 });
});
