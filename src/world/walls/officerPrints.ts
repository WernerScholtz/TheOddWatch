import { FONT, lines, print, scuff, text } from '../stage/prints';

/** Prints for the Officer wall style (Bridge and Atrium): star charts, chronometers, roll of names, banners, portraits. */

type G = CanvasRenderingContext2D;

const box = (g: G, c: string, x: number, y: number, w: number, h: number): void => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

const glowAt = (g: G, x: number, y: number, r: number, color: string, alpha: number): void => {
  const s = g.createRadialGradient(x, y, 0, x, y, r);
  s.addColorStop(0, color.replace('ALPHA', String(alpha)));
  s.addColorStop(1, color.replace('ALPHA', '0'));
  g.fillStyle = s;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};

/** Brass-framed officer portraits and ship paintings, 0.72 x 0.54 m */
export const officerPainting = [
  // USV Aegis-IX leaving drydock, Year 1
  (g: G, w: number, h: number, rnd: () => number) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0d1522');
    bg.addColorStop(0.55, '#192a3d');
    bg.addColorStop(1, '#263442');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      g.fillStyle = `rgba(235,230,210,${0.3 + rnd() * 0.65})`;
      g.fillRect(rnd() * w, rnd() * h, rnd() < 0.2 ? 2.2 : 1.3, rnd() < 0.2 ? 2.2 : 1.3);
    }
    glowAt(g, w * 0.76, h * 0.26, 72, 'rgba(220,175,105,ALPHA)', 0.42);
    // Hull silhouette
    g.fillStyle = '#5e6b74';
    g.beginPath();
    g.moveTo(w * 0.14, h * 0.56);
    g.quadraticCurveTo(w * 0.52, h * 0.36, w * 0.86, h * 0.48);
    g.lineTo(w * 0.82, h * 0.6);
    g.quadraticCurveTo(w * 0.48, h * 0.68, w * 0.16, h * 0.64);
    g.closePath();
    g.fill();
    g.fillStyle = '#9aa6ac';
    g.beginPath();
    g.moveTo(w * 0.2, h * 0.53);
    g.quadraticCurveTo(w * 0.52, h * 0.4, w * 0.84, h * 0.49);
    g.lineTo(w * 0.82, h * 0.53);
    g.quadraticCurveTo(w * 0.5, h * 0.46, w * 0.2, h * 0.57);
    g.fill();
    // Porthole lights & engine glow
    for (let i = 0; i < 12; i++) box(g, '#ffd990', w * (0.28 + i * 0.042), h * 0.53, 3, 2);
    glowAt(g, w * 0.14, h * 0.6, 30, 'rgba(130,195,235,ALPHA)', 0.7);
    text(g, 'USV AEGIS-IX, YEAR 1', w / 2, h - 14, 14, '#c9b88a', { align: 'center', font: FONT.serif, track: 2 });
  },
  // Orion starfield study
  (g: G, w: number, h: number, rnd: () => number) => {
    box(g, '#0e1624', 0, 0, w, h);
    glowAt(g, w * 0.38, h * 0.52, 95, 'rgba(72,115,155,ALPHA)', 0.5);
    glowAt(g, w * 0.62, h * 0.44, 70, 'rgba(190,130,75,ALPHA)', 0.38);
    for (let i = 0; i < 95; i++) {
      g.fillStyle = `rgba(240,235,215,${0.25 + rnd() * 0.7})`;
      const s = rnd() < 0.12 ? 2.6 : 1.3;
      g.fillRect(rnd() * w, rnd() * h, s, s);
    }
    const pts: Array<[number, number]> = [[52, 54], [108, 42], [116, 102], [134, 96], [152, 90], [198, 60], [176, 142], [96, 152]];
    g.strokeStyle = 'rgba(215,180,108,0.55)';
    g.lineWidth = 1.4;
    g.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.stroke();
    for (const [x, y] of pts) {
      g.fillStyle = '#f2dca0';
      g.beginPath();
      g.arc(x, y, 3.6, 0, 7);
      g.fill();
    }
  },
  // Brass sextant & red thermos still life (Captain Strand)
  (g: G, w: number, h: number) => {
    box(g, '#221c18', 0, 0, w, h);
    glowAt(g, w * 0.48, h * 0.48, 105, 'rgba(195,150,90,ALPHA)', 0.35);
    box(g, '#3d281a', 0, h * 0.72, w, h * 0.28);
    // Sextant arc
    g.strokeStyle = '#d4a64e';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w * 0.44, h * 0.34, 62, 0.75, 2.38);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w * 0.44, h * 0.34);
    g.lineTo(w * 0.25, h * 0.72);
    g.moveTo(w * 0.44, h * 0.34);
    g.lineTo(w * 0.62, h * 0.72);
    g.stroke();
    // Red thermos & chess knight
    box(g, '#962b1f', w * 0.72, h * 0.4, 24, 58);
    box(g, '#c8bba0', w * 0.72, h * 0.34, 24, 14);
    box(g, '#e0d2b0', w * 0.14, h * 0.68, 52, 8);
  },
  // Architectural section of the Starlight Atrium
  (g: G, w: number, h: number) => {
    box(g, '#182a3e', 0, 0, w, h);
    g.strokeStyle = 'rgba(218,210,185,0.68)';
    g.lineWidth = 1.6;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.beginPath();
    g.arc(w / 2, h * 0.62, 68, Math.PI, 0);
    g.stroke();
    g.beginPath();
    g.arc(w / 2, h * 0.62, 48, Math.PI, 0);
    g.stroke();
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(w / 2 + i * 24, h * 0.62);
      g.lineTo(w / 2 + i * 24, h * 0.86);
      g.stroke();
    }
    text(g, 'ATRIUM ELEVATION', w / 2, h - 18, 14, '#dcd2b8', { align: 'center', font: FONT.sign, track: 3 });
  },
].map((draw, i) =>
  print(`officer-art-${i}`, 256, 192, (g, w, h, rnd) => {
    draw(g, w, h, rnd);
    g.strokeStyle = 'rgba(196,158,82,0.55)';
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
    scuff(g, w, h, rnd, 0.08);
  })
);

/** Backlit navigation star charts for the Bridge chart case, 1.5 x 1.05 m */
export const officerChart = [0, 1].map((i) =>
  print(`officer-chart-${i}`, 440, 308, (g, w, h, rnd) => {
    box(g, '#122234', 0, 0, w, h);
    // Faint coordinate grid
    g.strokeStyle = 'rgba(130,175,205,0.18)';
    g.lineWidth = 1;
    for (let x = 22; x < w; x += 36) {
      g.beginPath();
      g.moveTo(x, 14);
      g.lineTo(x, h - 14);
      g.stroke();
    }
    for (let y = 20; y < h; y += 36) {
      g.beginPath();
      g.moveTo(14, y);
      g.lineTo(w - 14, y);
      g.stroke();
    }
    // Stars
    for (let k = 0; k < 120; k++) {
      g.fillStyle = `rgba(235,232,216,${0.25 + rnd() * 0.6})`;
      const s = rnd() < 0.14 ? 2.6 : 1.4;
      g.fillRect(16 + rnd() * (w - 32), 20 + rnd() * (h - 40), s, s);
    }
    // Course line from Sol to New Haven
    g.strokeStyle = '#d6a446';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(46, h * 0.72);
    g.quadraticCurveTo(w * 0.45, h * 0.56, w * 0.62, h * 0.48);
    g.stroke();
    // Dashed remaining leg
    g.setLineDash([7, 6]);
    g.strokeStyle = 'rgba(214,164,70,0.55)';
    g.beginPath();
    g.moveTo(w * 0.62, h * 0.48);
    g.quadraticCurveTo(w * 0.78, h * 0.4, w - 44, h * 0.28);
    g.stroke();
    g.setLineDash([]);
    // Ship position marker (Year 212)
    g.fillStyle = '#ffe094';
    g.beginPath();
    g.arc(w * 0.62, h * 0.48, 6, 0, 7);
    g.fill();
    g.strokeStyle = '#62d492';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(w * 0.62, h * 0.48, 16, 0, 7);
    g.stroke();
    // Compass rose in lower right
    const [rx, ry] = [w - 64, h - 62];
    g.strokeStyle = 'rgba(218,182,108,0.65)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(rx, ry, 28, 0, 7);
    g.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const r = k % 2 === 0 ? 34 : 18;
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(rx + Math.cos(a) * r, ry + Math.sin(a) * r);
      g.stroke();
    }
    text(g, i === 0 ? 'USV AEGIS-IX : COURSE CHART' : 'SOLAR BEARING & DRIFT', 24, 34, 18, '#e2d4ae', { font: FONT.serif, track: 2 });
    text(g, 'Sol (Yr 0)', 46, h * 0.72 + 20, 14, '#c8d6de', { align: 'center', font: FONT.sign });
    text(g, 'Yr 212', w * 0.62, h * 0.48 - 22, 15, '#ffe094', { align: 'center', font: FONT.sign });
    text(g, 'Yr 340', w - 44, h * 0.28 - 14, 14, '#c8d6de', { align: 'center', font: FONT.sign });
    text(g, i === 0 ? 'Last Earth reply: Yr 201' : 'Ship\'s north is this way - I.B.', 24, h - 22, 15, i === 0 ? '#d88a68' : '#e6d8a2', { font: i === 0 ? FONT.type : FONT.hand });
    g.strokeStyle = '#c49844';
    g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
  })
);

/** Grand Admiralty ship's chronometer dial, 0.72 m diameter */
export const officerClockFace = print('officer-clock', 256, 256, (g, w) => {
  const c = w / 2;
  const r = c - 4;
  const bg = g.createRadialGradient(c, c, 12, c, c, r);
  bg.addColorStop(0, '#ebe3cc');
  bg.addColorStop(0.84, '#d8ceb0');
  bg.addColorStop(1, '#afa282');
  g.fillStyle = bg;
  g.beginPath();
  g.arc(c, c, r, 0, 7);
  g.fill();
  g.strokeStyle = '#252019';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, r - 6, 0, 7);
  g.stroke();
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(c, c, r - 14, 0, 7);
  g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    const major = i % 5 === 0;
    g.strokeStyle = '#241e16';
    g.lineWidth = major ? 3.5 : 1.2;
    g.beginPath();
    g.moveTo(c + Math.sin(a) * (r - 14), c - Math.cos(a) * (r - 14));
    g.lineTo(c + Math.sin(a) * (r - (major ? 26 : 19)), c - Math.cos(a) * (r - (major ? 26 : 19)));
    g.stroke();
  }
  const nums = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  nums.forEach((n, i) => {
    const a = (i * Math.PI) / 6;
    text(g, n, c + Math.sin(a) * (r - 42), c - Math.cos(a) * (r - 42) + 7, 19, '#1e1912', { align: 'center', font: FONT.serif });
  });
  text(g, 'USV AEGIS-IX', c, c - 26, 13, '#4a3d2b', { align: 'center', font: FONT.serif, track: 2 });
  text(g, 'SHIP WATCH', c, c + 42, 13, '#4a3d2b', { align: 'center', font: FONT.sign, track: 2 });
});

/** Small brass auxiliary dials below the chronometer, 0.24 m diameter */
export const officerSubDial = [
  ['EARTH TIME', 'NO SIGNAL'],
  ['HULL TRIM', '0.0 DEG'],
].map(([top, bot], i) =>
  print(`officer-subdial-${i}`, 128, 128, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#182430';
    g.beginPath();
    g.arc(c, c, c - 3, 0, 7);
    g.fill();
    g.strokeStyle = '#c49a48';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(c, c, c - 6, 0, 7);
    g.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      g.strokeStyle = 'rgba(210,185,130,0.6)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(c + Math.sin(a) * 44, c - Math.cos(a) * 44);
      g.lineTo(c + Math.sin(a) * 52, c - Math.cos(a) * 52);
      g.stroke();
    }
    text(g, top, c, c - 10, 14, '#dcd0ae', { align: 'center', font: FONT.sign, maxW: 96 });
    text(g, bot, c, c + 16, 15, i === 0 ? '#d87a5a' : '#68d494', { align: 'center', font: FONT.type, maxW: 96 });
  })
);

/** Ship's Roll of the 40,000 sleepers, dark bronze plaque with engraved columns; variant 1 has Pim's star sticker */
export const officerMemorial = [0, 1].map((v) =>
  print(`officer-roll-${v}`, 384, 448, (g, w, h, rnd) => {
    const s = g.createLinearGradient(0, 0, w, h);
    s.addColorStop(0, '#27231e');
    s.addColorStop(0.5, '#342d24');
    s.addColorStop(1, '#201c17');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b99044';
    g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.lineWidth = 1.5;
    g.strokeRect(18, 18, w - 36, h - 36);
    text(g, 'THE FORTY THOUSAND', w / 2, 54, 24, '#d8b468', { align: 'center', font: FONT.serif, track: 3 });
    text(g, v === 0 ? 'DECKS I TO VIII' : 'DECKS IX TO XVI', w / 2, 76, 14, '#a8905e', { align: 'center', font: FONT.sign, track: 3 });
    box(g, 'rgba(195,155,78,0.5)', 46, 86, w - 92, 2);
    // Tiny engraved columns of names (represented as crisp ruled micro-lines + real legible section headers)
    for (let col = 0; col < 3; col++) {
      const cx = 32 + col * 116;
      for (let row = 0; row < 38; row++) {
        const y = 104 + row * 8.4;
        const len = 46 + ((col * 17 + row * 13) % 44);
        box(g, row % 7 === 0 ? 'rgba(218,184,112,0.55)' : 'rgba(196,168,108,0.34)', cx, y, len, 2.2);
      }
    }
    if (v === 1) {
      // Pim's name with a small crooked golden star sticker beside it
      box(g, '#2d261d', 256, 326, 98, 22);
      text(g, 'Pim', 268, 342, 16, '#e8cb7e', { font: FONT.serif });
      const [sx, sy] = [322, 336];
      g.fillStyle = '#e5b832';
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * 6.283 - 1.57 + 0.14;
        const r = k % 2 === 0 ? 11 : 4.8;
        g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    }
    scuff(g, w, h, rnd, 0.08);
  })
);

/** Brass door and alcove name plates, 0.36 x 0.12 m */
export const officerPlaque = (
  [
    ['CAPT. R. STRAND', 'COMMAND'],
    ['NAV. I. BRANDT', 'ASTROGATION'],
    ['BRIDGE WATCH', 'DECK ONE'],
    ['CHART ROOM', 'AUTHORIZED'],
    ['OBSERVATION', 'GALLERY'],
    ['SOLARIS RELAY', 'QUIET PLEASE'],
  ] as const
).map(([a, b], i) =>
  print(`officer-plaque-${i}`, 216, 72, (g, w, h, rnd) => {
    const s = g.createLinearGradient(0, 0, w, h);
    s.addColorStop(0, '#9f7934');
    s.addColorStop(0.5, '#d6b162');
    s.addColorStop(1, '#8b6428');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#24180b';
    g.lineWidth = 2.5;
    g.strokeRect(5, 5, w - 10, h - 10);
    text(g, a, w / 2, 36, 22, '#1d1409', { align: 'center', font: FONT.serif, maxW: w - 24 });
    text(g, b, w / 2, 56, 14, '#2f2010', { align: 'center', font: FONT.sign, track: 2, maxW: w - 24 });
    scuff(g, w, h, rnd, 0.07);
  })
);

/** Labels for the five brass voice pipes; the fifth was filed off */
export const officerVoiceLabels = print('officer-voice-tags', 360, 56, (g, w, h, rnd) => {
  const tags = ['ENGINE', 'HELM', 'CRYO', 'DOCK 1', ''];
  tags.forEach((t, i) => {
    const x = 6 + i * 71;
    box(g, '#b88e42', x, 8, 62, 40);
    g.strokeStyle = '#2a1d0d';
    g.lineWidth = 2;
    g.strokeRect(x + 3, 11, 56, 34);
    if (t) text(g, t, x + 31, 34, 15, '#1d140a', { align: 'center', font: FONT.sign, maxW: 52 });
    else {
      // Scratched-out deck tag (Project Xenocrypt)
      g.strokeStyle = 'rgba(30,22,12,0.55)';
      g.lineWidth = 1.6;
      for (let k = 0; k < 7; k++) {
        g.beginPath();
        g.moveTo(x + 10, 19 + k * 3);
        g.lineTo(x + 52, 22 + k * 2.5);
        g.stroke();
      }
    }
  });
  scuff(g, w, h, rnd, 0.08);
});

/** Tall woven banners for Bridge & Atrium, 0.9 x 2.6 m */
export const officerBannerArt = [
  { bg: '#1a2c44', edge: '#c69a46', title: 'AEGIS-IX', sub: 'YEAR 212' },
  { bg: '#5a201d', edge: '#c89c48', title: 'AD ASTRA', sub: 'FIRST WATCH' },
  { bg: '#1e3e3c', edge: '#c69a46', title: 'SOLARIS', sub: 'ON WATCH' },
].map((b, i) =>
  print(`officer-banner-${i}`, 216, 560, (g, w, h, rnd) => {
    box(g, b.bg, 0, 0, w, h);
    g.strokeStyle = b.edge;
    g.lineWidth = 7;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.lineWidth = 2;
    g.strokeRect(24, 24, w - 48, h - 48);
    // Compass / star crest
    const [cx, cy] = [w / 2, h * 0.36];
    g.strokeStyle = b.edge;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, 56, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 42, 0, 7);
    g.stroke();
    g.fillStyle = b.edge;
    g.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
      const r = k % 4 === 0 ? 52 : k % 2 === 0 ? 32 : 12;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    text(g, b.title, cx, h * 0.64, 30, '#e0c27a', { align: 'center', font: FONT.serif, track: 3, maxW: w - 56 });
    box(g, b.edge, 52, h * 0.68, w - 104, 2.5);
    text(g, b.sub, cx, h * 0.74, 18, '#d4b46c', { align: 'center', font: FONT.sign, track: 4, maxW: w - 56 });
    scuff(g, w, h, rnd, 0.12);
  })
);

/** Starfield seen through brass portholes, 0.9 x 0.9 m */
export const officerPortholeView = [0, 1].map((i) =>
  print(`officer-port-${i}`, 224, 224, (g, w, h, rnd) => {
    box(g, '#080e18', 0, 0, w, h);
    glowAt(g, w * (i ? 0.65 : 0.35), h * 0.42, 95, i ? 'rgba(65,125,155,ALPHA)' : 'rgba(165,120,70,ALPHA)', 0.48);
    for (let k = 0; k < 90; k++) {
      g.fillStyle = `rgba(242,238,224,${0.3 + rnd() * 0.7})`;
      const s = rnd() < 0.14 ? 2.8 : 1.3;
      g.fillRect(rnd() * w, rnd() * h, s, s);
    }
    if (i === 1) {
      // Ilse's paper star hung on a thread across the glass
      box(g, 'rgba(230,224,200,0.45)', w * 0.56, 0, 1.5, h * 0.48);
      g.fillStyle = '#e8dcb8';
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * 6.283 - 1.57;
        const r = k % 2 === 0 ? 18 : 7.5;
        g.lineTo(w * 0.56 + Math.cos(a) * r, h * 0.48 + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    }
  })
);

/** Bridge green-phosphor repeater displays, 0.44 x 0.32 m */
export const officerScreen = [0, 1].map((i) =>
  print(`officer-scr-${i}`, 176, 128, (g, w, h) => {
    box(g, '#091812', 0, 0, w, h);
    g.strokeStyle = '#3dc67e';
    g.lineWidth = 2;
    g.strokeRect(5, 5, w - 10, h - 10);
    if (i === 0) {
      g.beginPath();
      g.arc(54, 66, 36, 0, 7);
      g.stroke();
      g.beginPath();
      g.moveTo(54, 66);
      g.lineTo(74, 42);
      g.stroke();
      lines(g, 'HDG 042\nVEL 0.14c\nPWR 98%', 102, 42, 68, 15, '#68e29e', { font: FONT.type, leading: 1.4 });
    } else {
      for (let k = 0; k < 5; k++) {
        const bh = 20 + ((k * 19 + 11) % 52);
        box(g, k === 3 ? '#d6a446' : '#45cc84', 18 + k * 28, h - 22 - bh, 18, bh);
      }
      text(g, 'ATRIUM / BRIDGE', w / 2, 26, 14, '#68e29e', { align: 'center', font: FONT.type });
    }
  })
);

/** Small brass plaque under a constellation relief, 0.56 x 0.12 m */
export const officerConstellationPlaque = ['ORION SPUR  212 LY', 'KEPLER DRIFT  042 DEG', 'CARINA ARM  QUIET'].map((s, i) =>
  print(`officer-const-${i}`, 256, 56, (g, w, h, rnd) => {
    box(g, '#9a7432', 0, 0, w, h);
    g.strokeStyle = '#24180b';
    g.lineWidth = 2;
    g.strokeRect(4, 4, w - 8, h - 8);
    text(g, s, w / 2, 35, 19, '#1c1309', { align: 'center', font: FONT.serif, track: 2, maxW: w - 20 });
    scuff(g, w, h, rnd, 0.06);
  })
);
