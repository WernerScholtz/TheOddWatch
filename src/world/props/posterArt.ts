import { lines, text } from '../stage/prints';
import { aged, bill, disc, figure, flecks, halftone, patchFigure, rays, ring, shape, stars, stroke } from './posterInk';
import { FACE, type V2 } from './streetKit';

/** Posters with a picture: travel, films, music, the committee elections. Notices and paperwork are in `posterNotices.ts`. */

const W = 240;
const H = 340;

// ---------------------------------------------------------------- travel: flat inks, big shapes, one designer with a ruler

const travelTitle = (g: CanvasRenderingContext2D, a: string, b: string, y: number, ink: string, size = 38): void => {
  text(g, a, W / 2, y, size, ink, { align: 'center', font: FACE.geo, weight: 700, maxW: W - 28, track: 2 });
  text(g, b, W / 2, y + 20, 15, ink, { align: 'center', font: FACE.geo, weight: 500, maxW: W - 28 });
};

/** Trees under a glass dome, seen from the lift */
const atrium = bill('atrium', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#1f3448';
  g.fillRect(0, 0, w, h);
  stars(g, 0, 0, w, 150, 70, '#d9cda6', rnd);
  disc(g, 120, 190, 112, '#2f5a68');
  for (let i = -3; i <= 3; i++) ring(g, 120, 190, Math.abs(i) * 37 + 1, 2, '#c9b98c', 112);
  ring(g, 120, 190, 112, 5, '#c9b98c');
  g.fillStyle = '#1f3448';
  g.fillRect(0, 196, w, h);
  g.fillStyle = '#c9b98c';
  g.fillRect(4, 192, w - 8, 6);
  for (const [x, s, c] of [[52, 1, '#6f8a4e'], [88, 1.45, '#557544'], [158, 1.3, '#7d934f'], [194, 0.95, '#4d6b42'], [122, 1.75, '#8fa058']] as Array<[number, number, string]>) {
    g.fillStyle = '#4a3626';
    g.fillRect(x - 3 * s, 193 - 34 * s, 6 * s, 35 * s);
    disc(g, x, 193 - 46 * s, 21 * s, c, 25 * s);
    g.save();
    g.beginPath();
    g.ellipse(x, 193 - 46 * s, 21 * s, 25 * s, 0, 0, 7);
    g.clip();
    disc(g, x + 10 * s, 193 - 38 * s, 20 * s, 'rgba(20,40,40,0.28)', 26 * s);
    g.restore();
  }
  g.fillStyle = '#b86c3a';
  g.fillRect(108, 206, 24, 48);
  shape(g, [[108, 206], [120, 196], [132, 206]], '#d9cda6');
  for (const y of [214, 230]) for (const x of [112, 122]) { g.fillStyle = '#e8d08a'; g.fillRect(x, y, 6, 11); }
  g.strokeStyle = '#c9b98c';
  g.lineWidth = 1.5;
  for (const x of [114, 126]) { g.beginPath(); g.moveTo(x, 254); g.lineTo(x, 268); g.stroke(); }
  travelTitle(g, 'The Atrium', 'Trees. Real ones. Take the lift.', 300, '#e2d6ae');
  flecks(g, w, h, rnd, '#e6dcc0', 160);
  aged(g, w, h, rnd, 0.5);
});

/** A rowing boat on the pond in Hydroponics */
const pond = bill('pond', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#d8b878';
  g.fillRect(0, 0, w, h);
  rays(g, 170, 96, 300, 22, '#e2c88e');
  disc(g, 170, 96, 40, '#c9703a');
  shape(g, [[0, 130], [50, 98], [96, 132], [150, 112], [240, 142], [240, 200], [0, 200]], '#7c8a4e');
  shape(g, [[0, 156], [70, 130], [140, 158], [240, 136], [240, 210], [0, 210]], '#4f6a48');
  g.fillStyle = '#2f6068';
  g.fillRect(0, 186, w, 154);
  g.fillStyle = '#c9703a';
  for (let i = 0; i < 9; i++) g.fillRect(170 - 34 + i * 1.5 + Math.sin(i * 2) * 5, 192 + i * 6, 68 - i * 5, 2.4);
  shape(g, [[52, 226], [172, 226], [156, 250], [74, 250]], '#7a3a26');
  shape(g, [[48, 220], [176, 220], [172, 228], [54, 228]], '#e6d3a0');
  stroke(g, [[92, 222], [64, 268]], 4, '#e6d3a0');
  shape(g, [[58, 262], [68, 266], [62, 282], [52, 278]], '#e6d3a0');
  figure(g, 118, 238, 58, '#22323a', { arms: [55, 40] });
  disc(g, 118, 183, 16, '#e6d3a0', 4);
  disc(g, 118, 180, 8, '#e6d3a0', 7);
  g.fillStyle = '#4b8088';
  for (let i = 0; i < 26; i++) g.fillRect(rnd() * 220, 256 + rnd() * 30, 14 + rnd() * 24, 1.8);
  travelTitle(g, 'Row on the pond', 'Hydroponics. One boat. Kindly queue.', 306, '#ecdcb0', 31);
  flecks(g, w, h, rnd, '#ecdcb0', 180);
  aged(g, w, h, rnd, 0.6, [0, 1]);
});

/** The planet at the end of the journey, painted by somebody who had not seen it */
const newHome = bill('new-home', W, H, (g, w, h, rnd) => {
  const sky = g.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, '#3c2f52');
  sky.addColorStop(0.55, '#b0604a');
  sky.addColorStop(1, '#e0a45c');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, 240);
  stars(g, 0, 0, w, 90, 40, '#eadcb8', rnd);
  disc(g, 66, 78, 34, '#e6cfa0');
  disc(g, 78, 72, 32, '#7a4a56');
  disc(g, 190, 52, 11, '#e6cfa0');
  shape(g, [[0, 178], [44, 120], [76, 158], [118, 98], [160, 152], [196, 128], [240, 174], [240, 260], [0, 260]], '#6a4a5a');
  shape(g, [[118, 98], [160, 152], [136, 150], [122, 128]], '#8a6268');
  shape(g, [[0, 206], [80, 180], [150, 204], [240, 184], [240, 280], [0, 280]], '#3f5a52');
  shape(g, [[0, 236], [120, 214], [240, 238], [240, 340], [0, 340]], '#2c4440');
  g.fillStyle = '#e6cfa0';
  g.fillRect(146, 202, 34, 20);
  shape(g, [[140, 203], [163, 186], [186, 203]], '#8c3e2c');
  g.fillStyle = '#2c4440';
  g.fillRect(158, 210, 8, 12);
  stroke(g, [[162, 222], [150, 232], [160, 242], [128, 253], [110, 256]], 4, '#c8a870', true);
  g.fillStyle = '#e6cfa0';
  g.fillRect(170, 182, 5, 10);
  text(g, 'Your new home', w / 2, 284, 33, '#efe0b8', { align: 'center', font: FACE.didot, maxW: w - 26 });
  text(g, 'Opens in 328 years. Early booking advised.', w / 2, 304, 13, '#efe0b8', { align: 'center', font: FACE.serif, weight: 400, maxW: w - 24 });
  text(g, 'Picture may differ from planet', w / 2, 326, 12, '#a9b79c', { align: 'center', font: FACE.serif, weight: 'italic 400', maxW: w - 40 });
  aged(g, w, h, rnd, 0.6);
});

/** Earth, by people who had just left it */
const earth = bill('earth', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#14202e';
  g.fillRect(0, 0, w, h);
  stars(g, 0, 0, w, h, 90, '#cdd3cc', rnd);
  disc(g, 120, 150, 82, '#3f7f94');
  g.save();
  g.beginPath();
  g.arc(120, 150, 82, 0, 7);
  g.clip();
  shape(g, [[60, 90], [100, 78], [128, 96], [118, 124], [132, 150], [110, 182], [96, 214], [82, 176], [62, 150], [48, 116]], '#8a9a58');
  shape(g, [[150, 84], [196, 92], [210, 140], [184, 168], [170, 204], [152, 176], [160, 140], [142, 112]], '#a08a50');
  for (const [x, y, a] of [[70, 110, 52], [140, 132, 60], [90, 176, 66], [150, 206, 50]]) disc(g, x + a / 2, y, a / 2, 'rgba(226,226,210,0.8)', 4);
  disc(g, 168, 180, 100, 'rgba(12,20,34,0.34)');
  g.restore();
  g.save();
  g.setLineDash([3, 6]);
  stroke(g, [[196, 106], [222, 70], [226, 30]], 2, '#d9a860', true);
  g.restore();
  shape(g, [[226, 12], [232, 28], [220, 28]], '#d9a860');
  text(g, 'Earth', w / 2, 280, 58, '#e2d6b4', { align: 'center', font: FACE.geo, track: 4, maxW: w - 40 });
  text(g, 'You were here.', w / 2, 306, 18, '#e2d6b4', { align: 'center', font: FACE.geo, weight: 500 });
  aged(g, w, h, rnd, 0.6, [1, 1]);
});

/** Eddo's tram, very proud of itself */
const tram = bill('tram', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#cdbf98';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) shape(g, [[120, 60], [i * 44 - 150, 250], [i * 44 - 128, 250]], '#c0ae80');
  shape(g, [[36, 240], [92, 90], [196, 64], [212, 240]], '#2f4e44');
  shape(g, [[196, 64], [212, 240], [240, 236], [222, 78]], '#22382f');
  shape(g, [[92, 90], [196, 64], [198, 78], [89, 100]], '#d9caa0');
  shape(g, [[84, 112], [198, 92], [203, 152], [66, 162]], '#e8c67a');
  shape(g, [[136, 102], [142, 101], [136, 157], [130, 158]], '#2f4e44');
  shape(g, [[61, 174], [205, 164], [206, 172], [58, 182]], '#d9caa0');
  disc(g, 134, 208, 15, '#e8c67a');
  ring(g, 134, 208, 17, 4, '#d9caa0');
  text(g, '4', 178, 220, 34, '#d9caa0', { font: FACE.geo, align: 'center' });
  figure(g, 104, 178, 66, '#1f2a28', { arms: [30, 60] });
  g.fillStyle = '#2f4e44';
  g.fillRect(30, 160, 100, 6);
  g.fillStyle = '#1f2a28';
  g.fillRect(30, 240, 188, 9);
  stroke(g, [[40, 262], [208, 262]], 3, '#7a6a48');
  text(g, 'Tram 4', w / 2, 52, 46, '#8a3a24', { align: 'center', font: FACE.geo, weight: 700, maxW: w - 30 });
  text(g, 'Always on time.', w / 2, 300, 25, '#1f2a28', { align: 'center', font: FACE.geo, weight: 700, maxW: w - 30 });
  text(g, 'Aegis-IX Tramways. Driver: E. Winters', w / 2, 322, 13, '#1f2a28', { align: 'center', font: FACE.geo, weight: 500, maxW: w - 30 });
  flecks(g, w, h, rnd, '#e2d8ba', 220);
  aged(g, w, h, rnd, 0.5);
});

/** Skating on what used to be a coolant tank */
const skating = bill('skating', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#b9c6c4';
  g.fillRect(0, 0, w, h);
  shape(g, [[0, 220], [240, 150], [240, 340], [0, 340]], '#dcdfd4');
  stroke(g, [[10, 300], [70, 262], [150, 270], [196, 226], [140, 196], [84, 214]], 3, '#8fa4a6', true);
  // One long diagonal skater, cut from three pieces of paper
  shape(g, [[106, 92], [150, 80], [146, 154], [100, 164]], '#9c3f2c');
  shape(g, [[100, 160], [146, 150], [204, 196], [194, 208], [136, 176], [118, 252], [102, 250], [104, 200]], '#22323e');
  disc(g, 134, 62, 17, '#cfa882');
  shape(g, [[114, 58], [134, 36], [154, 52], [150, 60]], '#22323e');
  disc(g, 134, 36, 6, '#9c3f2c');
  stroke(g, [[108, 100], [62, 126], [40, 112]], 12, '#9c3f2c');
  stroke(g, [[148, 92], [194, 82], [214, 100]], 12, '#9c3f2c');
  stroke(g, [[112, 82], [84, 84], [44, 70], [22, 82]], 9, '#d2a24a', true);
  stroke(g, [[98, 258], [126, 258]], 3.5, '#5a6a70');
  stroke(g, [[198, 214], [214, 194]], 3.5, '#5a6a70');
  text(g, 'Skate', 14, 50, 44, '#22323e', { font: FACE.geo, weight: 700, tilt: 0 });
  text(g, 'Old coolant tank 2', 16, 296, 21, '#22323e', { font: FACE.geo, weight: 700, maxW: w - 32 });
  text(g, 'Sundays. Mind the fish.', 16, 318, 17, '#9c3f2c', { font: FACE.geo, weight: 700, maxW: w - 32 });
  aged(g, w, h, rnd, 0.4);
});

/** Lou's coffee, drawn by someone who had been given a lot of it: curls, gold, steam */
const coffee = bill('coffee', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#26352e';
  g.fillRect(0, 0, w, h);
  const gold = '#c79f52';
  g.strokeStyle = gold;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(9, 9, w - 18, h - 18, 26);
  g.stroke();
  g.lineWidth = 1.2;
  g.beginPath();
  g.roundRect(15, 15, w - 30, h - 30, 22);
  g.stroke();
  disc(g, 120, 142, 84, '#c98a4a');
  ring(g, 120, 142, 84, 5, gold);
  for (let i = 0; i < 24; i++) disc(g, 120 + Math.cos(i * 0.2618) * 75, 142 + Math.sin(i * 0.2618) * 75, 3.2, '#26352e');
  // Steam that turns into hair
  for (let i = 0; i < 7; i++) {
    const x = 92 + i * 9;
    stroke(g, [[x, 172], [x - 26 + i * 3, 148], [x + 22 - i * 2, 120], [x - 22 + i * 6, 92], [x + 18 + i * 3, 66], [x - 6 + i * 9, 38]], 5.5 - i * 0.3, i % 2 ? '#6a2f22' : '#e6d6ac', true);
  }
  shape(g, [[74, 172], [166, 172], [158, 204], [142, 222], [98, 222], [82, 204]], '#e6d6ac');
  ring(g, 170, 192, 13, 6, '#e6d6ac');
  disc(g, 120, 173, 45, '#5a3420', 6);
  disc(g, 120, 227, 64, '#e6d6ac', 7);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    stroke(g, [[120 + s * (84 - i * 10), 236 + i * 6], [120 + s * (100 - i * 16), 252], [120 + s * (76 - i * 14), 262], [120 + s * (70 - i * 14), 250]], 2.4, gold, true);
  }
  text(g, 'Lou\'s coffee', w / 2, 288, 38, '#e6d6ac', { align: 'center', font: FACE.script, maxW: w - 50 });
  text(g, 'It is brown.', w / 2, 312, 17, gold, { align: 'center', font: FACE.serif, weight: 'italic 400' });
  aged(g, w, h, rnd, 0.4);
});

// ---------------------------------------------------------------- films at the Eclipse: painted, breathless

const filmFoot = (g: CanvasRenderingContext2D, line: string, ink: string): void => {
  text(g, line, W / 2, 314, 13, ink, { align: 'center', font: FACE.serif, weight: 400, maxW: W - 24 });
  text(g, 'At the Eclipse, Main Street', W / 2, 331, 13, ink, { align: 'center', font: FACE.sign, weight: 700, maxW: W - 24 });
};

/** Monster picture: something with too many sleeves */
const filmLaundry = bill('film-laundry', W, H, (g, w, h, rnd) => {
  const bg = g.createRadialGradient(120, 130, 20, 120, 150, 230);
  bg.addColorStop(0, '#c8a23c');
  bg.addColorStop(0.5, '#8a3c22');
  bg.addColorStop(1, '#23120f');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  rays(g, 120, 124, 260, 26, 'rgba(230,190,80,0.16)');
  // The thing: a wave of sheets and sleeves with buttons for eyes
  shape(g, [[30, 252], [44, 150], [70, 104], [104, 78], [146, 80], [178, 112], [200, 160], [214, 252]], '#c4c2ae');
  for (const pts of [[[60, 170], [14, 120], [30, 74], [10, 52]], [[186, 160], [226, 118], [204, 80], [228, 50]], [[78, 118], [52, 60], [74, 34]], [[160, 104], [184, 54], [160, 30]]] as V2[][]) {
    stroke(g, pts, 19, '#c4c2ae', true);
    const e = pts[pts.length - 1];
    disc(g, e[0], e[1], 10, '#7c8a90');
  }
  for (let i = 0; i < 8; i++) stroke(g, [[44 + i * 22, 250], [54 + i * 18, 190 - (i % 3) * 14], [70 + i * 13, 140]], 2.5, 'rgba(60,58,60,0.5)', true);
  for (const x of [98, 146]) {
    disc(g, x, 136, 15, '#5a1a12');
    ring(g, x, 136, 11, 2, '#c8a23c');
    for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) disc(g, x + a, 136 + b, 2, '#e8d9a8');
  }
  shape(g, [[84, 176], [104, 168], [124, 178], [144, 168], [162, 178], [150, 202], [98, 204]], '#2a1512');
  for (let i = 0; i < 6; i++) shape(g, [[90 + i * 12, 173], [101 + i * 12, 173], [95 + i * 12, 184]], '#e8d9a8');
  figure(g, 62, 262, 46, '#1a0f0d', { arms: [140, 150], legs: [22, 18], lean: -8 });
  figure(g, 90, 266, 40, '#1a0f0d', { arms: [150, 130], legs: [20, 26], lean: -10 });
  text(g, 'It came from', 20, 32, 25, '#eedfa8', { font: FACE.heavy, weight: 400, maxW: 150 });
  text(g, 'the laundry', w / 2, 294, 50, '#e3b43e', { align: 'center', font: FACE.heavy, weight: 400, maxW: w - 20 });
  filmFoot(g, 'All your socks. All at once.', '#e6d3a6');
  aged(g, w, h, rnd, 0.5);
});

/** Romance across a queue */
const filmTuesday = bill('film-tuesday', W, H, (g, w, h, rnd) => {
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#b98a86');
  bg.addColorStop(1, '#4c4468');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  disc(g, 120, 132, 86, 'rgba(236,214,176,0.55)');
  const head = (s: number, skin: string, hair: string, coat: string): void => {
    g.save();
    g.translate(120, 0);
    g.scale(s, 1);
    // Two profiles, nose to nose
    shape(g, [[8, 128], [14, 118], [17, 104], [30, 84], [54, 76], [78, 88], [84, 116], [72, 146], [58, 164], [60, 196], [30, 196], [32, 170], [18, 166], [16, 156], [20, 151], [15, 148], [18, 140], [9, 134]], skin);
    shape(g, [[17, 104], [24, 82], [54, 66], [86, 78], [96, 118], [80, 156], [70, 146], [72, 118], [54, 98], [30, 96]], hair);
    shape(g, [[30, 190], [62, 184], [112, 214], [126, 262], [6, 262], [14, 218]], coat);
    stroke(g, [[24, 118], [32, 116]], 2.4, hair);
    g.restore();
  };
  head(-1, '#c99a7a', '#3a2622', '#7a2e2a');
  head(1, '#a8745a', '#1f1c26', '#2c3c58');
  stroke(g, [[108, 176], [120, 182], [132, 176]], 2, '#e6d6ac');
  g.save();
  g.translate(120, 234);
  g.rotate(-0.12);
  for (const x of [-34, 2]) {
    g.fillStyle = '#dcc684';
    g.fillRect(x, -12, 34, 22);
    g.setLineDash([2, 2]);
    g.strokeStyle = '#7a5a2c';
    g.lineWidth = 1;
    g.strokeRect(x + 3, -9, 28, 16);
    g.setLineDash([]);
  }
  g.restore();
  text(g, 'Two tickets to', w / 2, 34, 24, '#f0e2bc', { align: 'center', font: FACE.script, maxW: w - 40 });
  text(g, 'Tuesday', w / 2, 292, 48, '#f0e2bc', { align: 'center', font: FACE.script, maxW: w - 30 });
  filmFoot(g, 'There were only two. It was only Monday.', '#e6d6b8');
  aged(g, w, h, rnd, 0.5, [0, 1]);
});

/** Space western, with the horse in front */
const filmHorse = bill('film-horse', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#c08a4a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#a4582e';
  g.fillRect(0, 196, w, 144);
  disc(g, 120, 168, 66, '#e2c27c');
  ring(g, 120, 168, 92, 5, '#8a4226', 17, -0.16);
  disc(g, 120, 160, 64, '#e2c27c', 56);
  shape(g, [[0, 212], [30, 176], [52, 178], [60, 212]], '#6e3420');
  shape(g, [[176, 212], [186, 160], [214, 158], [222, 184], [240, 186], [240, 212]], '#6e3420');
  // Horse in silhouette, reared, in a round helmet
  const k = '#2a1814';
  shape(g, [[84, 232], [92, 190], [110, 166], [130, 150], [140, 118], [152, 104], [160, 106], [160, 114], [180, 130], [176, 140], [160, 138], [156, 162], [148, 186], [176, 178], [186, 194], [180, 198], [170, 188], [146, 200], [130, 206], [118, 218], [126, 246], [120, 264], [112, 264], [114, 246], [100, 226], [98, 250], [84, 268], [76, 264], [86, 248]], k);
  stroke(g, [[90, 206], [66, 214], [60, 246]], 8, k, true);
  ring(g, 162, 120, 28, 3, '#eee0b4');
  stroke(g, [[148, 100], [156, 96]], 4, '#eee0b4');
  text(g, 'The last horse', w / 2, 52, 40, '#3a1a12', { align: 'center', font: FACE.slab, weight: 700, maxW: w - 20 });
  text(g, 'He never learned to fly it.', w / 2, 74, 15, '#3a1a12', { align: 'center', font: FACE.slab, weight: 400, maxW: w - 30 });
  filmFoot(g, 'Bring a handkerchief. Bring two.', '#eee0b4');
  flecks(g, w, h, rnd, '#d9b880', 200);
  aged(g, w, h, rnd, 0.7, [1, 1]);
});

/** Detective picture in two inks: a lamp, a hat, a mop */
const filmMop = bill('film-mop', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#17191c';
  g.fillRect(0, 0, w, h);
  shape(g, [[172, 0], [196, 0], [240, 300], [10, 300]], '#c7a640');
  for (let i = 0; i < 9; i++) { g.fillStyle = '#17191c'; g.fillRect(0, 26 + i * 15, w, 3.5); }
  g.fillStyle = '#17191c';
  g.fillRect(0, 256, w, 90);
  // Long shadow of a man in a hat, with a mop
  shape(g, [[96, 256], [104, 142], [92, 134], [112, 122], [112, 108], [90, 106], [112, 98], [116, 82], [146, 82], [150, 98], [172, 104], [148, 108], [148, 122], [168, 138], [160, 256]], '#0d0e10');
  stroke(g, [[196, 60], [176, 256]], 5, '#0d0e10');
  for (let i = -4; i <= 4; i++) stroke(g, [[196, 62], [196 + i * 5, 38 + Math.abs(i) * 3]], 4, '#0d0e10');
  stroke(g, [[164, 150], [188, 146]], 12, '#0d0e10');
  disc(g, 136, 108, 2.4, '#d9583a');
  text(g, 'The', 18, 290, 24, '#c7a640', { font: FACE.heavy, weight: 400 });
  text(g, 'mop', 58, 290, 56, '#e2dcc6', { font: FACE.heavy, weight: 400, maxW: 96 });
  text(g, 'knew', 160, 290, 38, '#c7a640', { font: FACE.heavy, weight: 400, maxW: 70 });
  filmFoot(g, 'It had seen every floor in this town.', '#c9c1a6');
  halftone(g, 0, 200, w, 56, 'rgba(23,25,28,0.8)', 5, 0.05, 0.55);
  aged(g, w, h, rnd, 0.4);
});

// ---------------------------------------------------------------- music: wood type, whatever letters were left

/** Rows of wood type, each stretched to the full width */
function woodType(g: CanvasRenderingContext2D, rows: Array<[words: string, size: number, color: string, font?: string]>, y: number, w: number, margin = 14): number {
  for (const [s, size, color, font] of rows) {
    g.font = `700 ${size}px ${font ?? FACE.heavy}`;
    const wide = g.measureText(s).width;
    g.save();
    g.translate(margin, y + size * 0.78);
    g.scale(Math.min(1.9, (w - margin * 2) / wide), 1);
    g.fillStyle = color;
    g.textAlign = 'left';
    g.fillText(s, 0, 0);
    g.restore();
    y += size * 0.95;
  }
  return y;
}

const bandNight = bill('band-night', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#d3bd7c';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#8e3324';
  g.fillRect(0, 0, w, 24);
  text(g, 'Bandstand, Main Street, every Friday', w / 2, 17, 14, '#ead9a4', { align: 'center', font: FACE.sign, maxW: w - 16 });
  woodType(g, [['Eddo Winters', 46, '#1f1d1a'], ['and his', 20, '#8e3324', FACE.slab], ['Nine o\'Clocks', 50, '#8e3324'], ], 32, w);
  // Trumpet, cut in lino
  const k = '#1f1d1a';
  stroke(g, [[34, 214], [160, 192]], 7, k);
  shape(g, [[150, 188], [176, 182], [208, 156], [216, 226], [180, 202], [153, 200]], k);
  g.strokeStyle = k;
  g.lineWidth = 7;
  g.beginPath();
  g.roundRect(72, 196, 66, 36, 17);
  g.stroke();
  for (const x of [88, 104, 120]) { g.fillStyle = k; g.fillRect(x - 5, 180, 10, 56); g.fillRect(x - 7, 174, 14, 6); }
  shape(g, [[24, 208], [36, 209], [36, 219], [24, 222]], k);
  for (let i = 0; i < 5; i++) stroke(g, [[222, 162 + i * 15], [234, 156 + i * 18]], 3, '#8e3324');
  woodType(g, [['Dancing', 36, k, FACE.slab], ['until the lamps go down', 22, '#8e3324', FACE.slab]], 248, w);
  text(g, 'Which is at ten. Solaris is firm about this.', w / 2, 326, 13, k, { align: 'center', font: FACE.serif, weight: 400, maxW: w - 24 });
  flecks(g, w, h, rnd, '#d3bd7c', 700, 1.6);
  aged(g, w, h, rnd, 0.5);
});

const secondTrumpet = bill('second-trumpet', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#cfc7ae';
  g.fillRect(0, 0, w, h);
  const y = woodType(g, [['Wanted', 58, '#20201e'], ['second', 44, '#20201e', FACE.slab], ['trumpet', 56, '#a3602a']], 12, w);
  g.fillStyle = '#20201e';
  g.fillRect(14, y + 6, w - 28, 3);
  let q = lines(g, 'Must own a trumpet. Must not be better than the first trumpet.', 16, y + 30, w - 32, 18, '#20201e', { font: FACE.slab, weight: 400, leading: 1.18 });
  q = lines(g, 'Ask for Eddo, on the tram.', 16, q + 2, w - 32, 15, '#20201e', { font: FACE.slab, weight: 700 });
  text(g, 'I can do the kazoo. Lou', 40, q + 12, 17, '#7a3a2a', { font: FACE.hand, tilt: -3 });
  // Tear-off strips, one gone
  for (let i = 0; i < 8; i++) {
    g.fillStyle = '#d6cfb8';
    g.fillRect(i * 30, h - 44, 30, 44);
    g.strokeStyle = '#8f8870';
    g.lineWidth = 1;
    g.strokeRect(i * 30 + 0.5, h - 44, 29, 46);
    g.save();
    g.translate(i * 30 + 19, h - 5);
    g.rotate(-Math.PI / 2);
    text(g, 'Eddo', 0, 0, 13, '#20201e', { font: FACE.hand });
    g.restore();
  }
  flecks(g, w, h, rnd, '#cfc7ae', 260);
  aged(g, w, h, rnd, 0.5);
  g.clearRect(5 * 30, h - 44, 30, 50);
});

/** The farewell dance, year 12 */
const lastDance = bill('last-dance', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#22304a';
  g.fillRect(0, 0, w, h);
  disc(g, 176, 74, 40, '#e0cf9a');
  disc(g, 160, 66, 38, '#22304a');
  stars(g, 0, 0, w, 220, 44, '#e0cf9a', rnd, 2.4);
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 37;
    const y = 222 + (i % 2) * 10;
    const c = ['#c06a4a', '#d2a24a', '#7f9a8a', '#b87a86', '#8a9ab8', '#c9b98c'][i];
    figure(g, x, y, 62, c, { arms: [i % 2 ? 130 : 60, i % 2 ? 60 : 120], legs: [14, 20], lean: i % 2 ? 6 : -6 });
  }
  patchFigure(g, 204, 262, 54, '#d8c98e', '#22304a', '#e0cf9a', false);
  g.fillStyle = '#e0cf9a';
  g.fillRect(0, 264, w, 2);
  text(g, 'One last dance', w / 2, 40, 34, '#e0cf9a', { align: 'center', font: FACE.script, maxW: w - 24 });
  text(g, 'before bed', 76, 74, 27, '#e0cf9a', { align: 'center', font: FACE.script, maxW: 130 });
  lines(g, 'Everybody. All of Main Street.\nWe wash up first, then we sleep.', w / 2, 288, w - 16, 14, '#e0cf9a', { align: 'center', font: FACE.serif });
  text(g, 'Year 12, last evening', w / 2, 328, 15, '#c06a4a', { align: 'center', font: FACE.serif, weight: 700 });
  aged(g, w, h, rnd, 0.5);
});

/** The young people's band: scissors, glue, a photocopier with a fault */
const airlocks = bill('airlocks', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#c9c6bb';
  g.fillRect(0, 0, w, h);
  halftone(g, 0, 40, w, 210, '#2a2a2a', 6, 0.55, 0.12);
  g.fillStyle = '#c9c6bb';
  g.beginPath();
  g.ellipse(122, 156, 74, 84, 0.06, 0, 7);
  g.fill();
  // A shouting face from an old safety sheet
  shape(g, [[62, 110], [72, 80], [112, 62], [160, 70], [184, 104], [184, 128], [62, 128]], '#1c1c1c');
  g.fillStyle = '#d9583a';
  g.fillRect(54, 124, 140, 22);
  text(g, 'censored', 124, 142, 19, '#1c1c1c', { align: 'center', font: FACE.type, weight: 700 });
  disc(g, 122, 192, 28, '#1c1c1c', 32);
  disc(g, 122, 208, 17, '#d9583a', 13);
  for (let i = 0; i < 5; i++) { g.fillStyle = '#e6e2d4'; g.fillRect(100 + i * 9, 163, 8, 9); }
  // Ransom-note title
  const cut = ['T', 'h', 'e', 'A', 'i', 'r', 'l', 'o', 'c', 'k', 's'];
  let x = 12;
  cut.forEach((c, i) => {
    const y = i < 3 ? 34 : 274;
    if (i === 3) x = 10;
    const s = i < 3 ? 26 : 40;
    const cw = i < 3 ? 24 : 27.5;
    g.save();
    g.translate(x + cw / 2, y);
    g.rotate((rnd() - 0.5) * 0.3);
    g.fillStyle = ['#e6e2d4', '#1c1c1c', '#d9583a', '#d2b04a'][Math.floor(rnd() * 4)];
    const dark = g.fillStyle === '#1c1c1c';
    g.fillRect(-cw / 2, -s * 0.82, cw - 1, s * 1.05);
    text(g, c, 0, 0, s * (0.8 + rnd() * 0.25), dark ? '#e6e2d4' : '#1c1c1c', { align: 'center', font: [FACE.heavy, FACE.slab, FACE.serif, FACE.type][i % 4], maxW: cw - 3 });
    g.restore();
    x += cw;
  });
  g.fillStyle = '#1c1c1c';
  g.fillRect(8, 292, w - 16, 34);
  text(g, 'Loud until ten. Then quiet.', w / 2, 314, 17, '#e6e2d4', { align: 'center', font: FACE.type, weight: 700, maxW: w - 26 });
  g.fillStyle = 'rgba(28,28,28,0.5)';
  g.fillRect(0, 98, w, 1.5);
  g.fillRect(203, 0, 1.2, h);
  aged(g, w, h, rnd, 0.35, [1, 1]);
});

/** Choir practice, hand-lettered by the alto section */
const choir = bill('choir', W, H, (g, w, h, rnd) => {
  g.fillStyle = '#b8c0ae';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#4c5a52';
  g.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(0, 116 + i * 13);
    g.bezierCurveTo(80, 86 + i * 13, 160, 150 + i * 13, 240, 112 + i * 13);
    g.stroke();
  }
  // Notes that have fallen asleep
  for (const [x, y] of [[40, 138], [78, 128], [118, 146], [156, 158], [198, 138]]) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.35);
    disc(g, 0, 0, 10, '#33423c', 7.5);
    g.restore();
    stroke(g, [[x + 9, y - 3], [x + 9, y - 40]], 2.6, '#33423c');
    stroke(g, [[x - 5, y - 1], [x - 1, y + 1], [x + 4, y - 2]], 1.4, '#b8c0ae', true);
  }
  text(g, 'z', 212, 96, 22, '#33423c', { font: FACE.serif });
  text(g, 'z', 224, 78, 16, '#33423c', { font: FACE.serif });
  text(g, 'Choir', 18, 62, 56, '#33423c', { font: FACE.didot, weight: 'italic 700' });
  lines(g, 'The Lullaby, in four parts', 18, 222, w - 36, 22, '#33423c', { font: FACE.didot, weight: 700, leading: 1.1 });
  lines(g, 'Solaris takes the tune. The rest of us stand near it.', 18, 268, w - 36, 16, '#33423c', { font: FACE.serif });
  text(g, 'Chapel, Wednesdays, seven', 18, 324, 15, '#8a4a34', { font: FACE.serif, weight: 700, maxW: w - 36 });
  aged(g, w, h, rnd, 0.5);
});

// ---------------------------------------------------------------- the residents' committee: rulers, wedges, promises

/** Elections: a cut-paper portrait, a promise and a rude remark in pencil */
function election(key: string, name: string, promise: string, ground: string, ink: string, second: string, draw: (g: CanvasRenderingContext2D) => void, remark: string): ReturnType<typeof bill> {
  return bill(`vote-${key}`, W, H, (g, w, h, rnd) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    shape(g, [[0, 230], [240, 96], [240, 0], [0, 0]], second);
    for (let i = 0; i < 4; i++) shape(g, [[0, 236 + i * 9], [240, 102 + i * 9], [240, 106 + i * 9], [0, 240 + i * 9]], i % 2 ? ground : ink);
    draw(g);
    g.fillStyle = ink;
    g.fillRect(0, 236, w, 62);
    text(g, name, w / 2, 280, 46, ground, { align: 'center', font: FACE.geo, weight: 700, maxW: w - 22 });
    text(g, 'Vote', 14, 42, 38, ground, { font: FACE.geo, weight: 700 });
    text(g, promise, w / 2, 322, 19, ink, { align: 'center', font: FACE.geo, weight: 700, maxW: w - 22 });
    if (remark) text(g, remark, 226, 62, 18, '#efe8d2', { font: FACE.hand, tilt: -5, align: 'right', maxW: 170 });
    flecks(g, w, h, rnd, ground, 200);
    aged(g, w, h, rnd, 0.5);
  });
}

/** Head and shoulders in flat paper */
function bust(g: CanvasRenderingContext2D, skin: string, shade: string, coat: string): void {
  shape(g, [[62, 236], [72, 194], [102, 180], [146, 180], [176, 194], [188, 236]], coat);
  shape(g, [[106, 158], [142, 158], [144, 190], [124, 202], [104, 190]], shade);
  g.fillStyle = skin;
  g.beginPath();
  g.roundRect(92, 88, 64, 82, 28);
  g.fill();
  g.save();
  g.beginPath();
  g.roundRect(92, 88, 64, 82, 28);
  g.clip();
  shape(g, [[126, 80], [170, 80], [170, 180], [130, 180], [124, 146], [132, 140], [124, 132]], shade);
  g.restore();
}

const voteRourke = election('rourke', 'Rourke', 'Shorter meetings.', '#d2c49c', '#22282c', '#a04c2c', (g) => {
  bust(g, '#c8a07c', '#8a5e48', '#3a4a52');
  shape(g, [[86, 104], [90, 82], [112, 72], [146, 74], [164, 92], [160, 104]], '#7a3a24');
  shape(g, [[80, 104], [168, 100], [168, 108], [82, 112]], '#22282c');
  stroke(g, [[104, 122], [116, 120]], 4, '#22282c');
  stroke(g, [[134, 120], [146, 122]], 4, '#22282c');
  stroke(g, [[108, 152], [140, 150]], 4, '#22282c');
}, 'Shorter than what?');

const voteNoor = election('noor', 'Noor', 'More plants. Fewer people.', '#c8c6a0', '#24382c', '#66804c', (g) => {
  bust(g, '#a8764e', '#6e4a34', '#3f5a3a');
  shape(g, [[92, 134], [100, 146], [124, 152], [148, 146], [156, 134], [152, 172], [124, 186], [96, 172]], '#2a221e');
  shape(g, [[88, 108], [92, 82], [124, 70], [156, 82], [160, 108], [146, 96], [104, 96]], '#2a221e');
  for (const x of [112, 137]) disc(g, x, 120, 3.4, '#1a1614');
  for (let i = 0; i < 5; i++) stroke(g, [[170, 232], [176 + i * 8, 190], [168 + i * 14, 160 + i * 5]], 5, '#24382c', true);
}, 'He means it. O.');

const voteVel = election('vel', 'Vel', 'He has counted it. All of it.', '#cfc8b0', '#2a3240', '#b8892e', (g) => {
  bust(g, '#d0aa88', '#96705a', '#4a5262');
  shape(g, [[86, 100], [92, 76], [124, 66], [158, 76], [164, 100]], '#b8892e');
  shape(g, [[82, 98], [192, 96], [186, 106], [84, 108]], '#7a5a1c');
  for (const x of [112, 138]) ring(g, x, 122, 10, 3, '#2a3240');
  stroke(g, [[122, 122], [128, 122]], 3, '#2a3240');
  g.fillStyle = '#5a4030';
  g.fillRect(108, 144, 32, 7);
  g.fillStyle = '#cfc8b0';
  g.fillRect(150, 200, 26, 32);
  for (let i = 0; i < 4; i++) stroke(g, [[155 + i * 5, 208], [155 + i * 5, 224]], 2, '#2a3240');
  stroke(g, [[152, 222], [174, 210]], 2, '#2a3240');
}, 'One too many, Tomas');

/** Every poster with a picture, by name */
export const PICTURES = {
  atrium, pond, 'new home': newHome, earth, tram, skating, coffee,
  'film laundry': filmLaundry, 'film tuesday': filmTuesday, 'film horse': filmHorse, 'film mop': filmMop,
  'band night': bandNight, 'second trumpet': secondTrumpet, 'last dance': lastDance, airlocks, choir,
  'vote rourke': voteRourke, 'vote noor': voteNoor, 'vote vel': voteVel,
} as const;
