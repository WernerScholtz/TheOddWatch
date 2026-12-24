import { FONT, blot, lines, paper, print, scuff, tape, text } from '../stage/prints';

/** Prints for the Greenhouse wall style (Hydroponics & Three Domes): dusk conservatory glass, condensation, Bashir's labels & notices. */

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

/** Warm dusk light behind conservatory glass with backlit botanical silhouettes & mist, 1.6 x 2.4 m */
export const greenDuskView = [0, 1, 2, 3].map((v) =>
  print(`green-dusk-${v}`, 240, 360, (g, w, h, rnd) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    if (v % 2 === 0) {
      sky.addColorStop(0, '#364d64');
      sky.addColorStop(0.38, '#8a684e');
      sky.addColorStop(0.72, '#d89b56');
      sky.addColorStop(1, '#7a5838');
    } else {
      sky.addColorStop(0, '#2a4552');
      sky.addColorStop(0.42, '#627664');
      sky.addColorStop(0.76, '#c89e5a');
      sky.addColorStop(1, '#584e34');
    }
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    glowAt(g, w * (0.35 + (v % 3) * 0.15), h * 0.58, 120, 'rgba(255,214,142,ALPHA)', 0.5);

    // Distant glasshouse iron ribs in soft haze
    g.strokeStyle = 'rgba(32,52,44,0.28)';
    g.lineWidth = 4;
    for (const rx of [w * 0.25, w * 0.75]) {
      g.beginPath();
      g.moveTo(rx, 0);
      g.lineTo(rx, h);
      g.stroke();
    }
    g.beginPath();
    g.arc(w / 2, h * 0.34, w * 0.48, Math.PI, 0);
    g.stroke();

    // Silhouette palm fronds, ferns & hanging vines behind the misted glass
    const frond = (x0: number, y0: number, angle: number, len: number, color: string): void => {
      g.save();
      g.translate(x0, y0);
      g.rotate(angle);
      g.strokeStyle = color;
      g.fillStyle = color;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.45, -len * 0.14, len, len * 0.08);
      g.stroke();
      for (let i = 1; i <= 10; i++) {
        const t = i / 11;
        const px = len * t;
        const py = -len * 0.08 * Math.sin(t * Math.PI);
        const lw = (1 - t * 0.55) * 26;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(px, py + s * lw * 0.45, 3.6, lw * 0.5, s * 0.55, 0, 7);
          g.fill();
        }
      }
      g.restore();
    };
    frond(-10, h * 0.85, -0.85 + (v % 2) * 0.2, 165, 'rgba(26,46,32,0.52)');
    frond(w + 10, h * 0.78, Math.PI + 0.72, 155, 'rgba(24,44,30,0.48)');
    frond(w * 0.18, h * 0.96, -1.25, 130, 'rgba(34,62,38,0.44)');
    frond(w * 0.82, h * 0.98, -1.9, 140, 'rgba(30,56,36,0.45)');

    // Hanging misted vines from top arch
    g.strokeStyle = 'rgba(26,48,30,0.45)';
    g.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const vx = w * (0.15 + i * 0.23 + rnd() * 0.06);
      const vl = 55 + rnd() * 95;
      g.beginPath();
      g.moveTo(vx, 0);
      g.quadraticCurveTo(vx + (rnd() - 0.5) * 24, vl * 0.5, vx + (rnd() - 0.5) * 18, vl);
      g.stroke();
    }

    // Soft glass condensation fog near edges
    const vig = g.createRadialGradient(w / 2, h * 0.48, w * 0.2, w / 2, h * 0.5, h * 0.68);
    vig.addColorStop(0, 'rgba(220,235,225,0)');
    vig.addColorStop(1, 'rgba(185,205,195,0.28)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  })
);

/** Vertical condensation streaks & water droplets on conservatory glass, 1.2 x 1.8 m */
export const greenCondensation = print('green-condense', 192, 288, (g, w, h, rnd) => {
  // Subtle milky moisture haze at the bottom edge of panes
  const mist = g.createLinearGradient(0, h * 0.65, 0, h);
  mist.addColorStop(0, 'rgba(218,236,230,0)');
  mist.addColorStop(1, 'rgba(218,236,230,0.3)');
  g.fillStyle = mist;
  g.fillRect(0, h * 0.65, w, h * 0.35);
  // Long thin condensation drip tracks running downwards
  for (let i = 0; i < 34; i++) {
    const x = rnd() * w;
    const y0 = rnd() * h * 0.55;
    const len = h * (0.2 + rnd() * 0.55);
    const s = g.createLinearGradient(0, y0, 0, y0 + len);
    s.addColorStop(0, 'rgba(226,242,238,0)');
    s.addColorStop(0.25, `rgba(226,242,238,${0.14 + rnd() * 0.2})`);
    s.addColorStop(1, 'rgba(226,242,238,0.02)');
    g.fillStyle = s;
    g.fillRect(x, y0, 1.2 + rnd() * 2.4, len);
    // Bead at bottom of drip
    g.fillStyle = 'rgba(235,248,244,0.34)';
    g.beginPath();
    g.arc(x + 1, Math.min(h - 4, y0 + len), 1.8 + rnd() * 1.8, 0, 7);
    g.fill();
  }
  // Tiny moss/algae flecks along the very bottom sill edge
  for (let i = 0; i < 16; i++) {
    blot(g, rnd() * w, h - rnd() * 24, 5 + rnd() * 10, '#3a5a32', rnd, { alpha: 0.32 });
  }
});

/** Bashir Noor's botanical enamel signs & handwritten garden notices, 0.44 x 0.26 m */
export const greenSign = (
  [
    ['BASHIR\u2019S SHED', 'Wipe boots. Mind Admiral', '#264838', '#e6dfc4'],
    ['MR CRANE', 'Thorny. Do not trust.', '#dcd2b2', '#382a1e'],
    ['SIR TOMAS', 'Needs pruning twice weekly', '#dcd2b2', '#264434'],
    ['MISTING LINE', 'Auto cycle at dusk', '#284a4e', '#e4e0cc'],
    ['COMPOST HEAP', 'First prize, Year 11', '#6e4a28', '#ece2c6'],
    ['PLASTIC FERN', 'Patch waters it anyway', '#dcd2b2', '#2f5034'],
  ] as const
).map(([a, b, bg, ink], i) =>
  print(`green-sign-${i}`, 208, 122, (g, w, h, rnd) => {
    box(g, bg, 0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 2.5;
    g.strokeRect(6, 6, w - 12, h - 12);
    const hand = i === 1 || i === 2 || i === 5;
    text(g, a, w / 2, 54, hand ? 26 : 24, ink, { align: 'center', font: hand ? FONT.hand : FONT.serif, maxW: w - 24 });
    text(g, b, w / 2, 88, 17, ink, { align: 'center', font: hand ? FONT.hand : FONT.body, weight: 400, maxW: w - 24 });
    scuff(g, w, h, rnd, 0.14);
  })
);

/** Allotment planting calendar & gardener's cork board, 0.96 x 0.72 m */
export const greenBoard = [0, 1].map((v) =>
  print(`green-board-${v}`, 360, 270, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#7d5c38', 0.85);
    const card = (x: number, y: number, cw: number, ch: number, tilt: number, bg: string, body: string, font: string, ink = '#242018'): void => {
      g.save();
      g.translate(x + cw / 2, y + ch / 2);
      g.rotate((tilt * Math.PI) / 180);
      g.translate(-cw / 2, -ch / 2);
      box(g, 'rgba(0,0,0,0.32)', 3, 4, cw, ch);
      box(g, bg, 0, 0, cw, ch);
      lines(g, body, 10, 26, cw - 18, 17, ink, { font, leading: 1.25 });
      tape(g, cw / 2, 3, 38, 10, -2);
      g.restore();
    };
    if (v === 0) {
      card(16, 18, 166, 114, -2, '#e4dbc0', 'PLANTING CHART\nTomatoes: Dome 2\nBasil: everywhere\nTurnips: never again', FONT.serif, '#264430');
      card(194, 18, 148, 106, 3, '#d8e0ca', 'DO NOT MOVE\nADMIRAL.\nHe likes the pond.\n- B. Noor', FONT.hand, '#223a2c');
      card(26, 148, 152, 104, 2, '#ead8b2', 'WATERED PLANTS.\nINCLUDING THE\nPLASTIC ONE.\n- PATCH', FONT.marker, '#7a4818');
      card(192, 140, 150, 110, -3, '#e2dac2', 'Free courgettes.\nPlease take six.\nI am begging.\n- Bashir', FONT.hand, '#34261a');
    } else {
      card(16, 18, 172, 112, 2, '#e6dcc0', 'BEEHIVE RULES\n1. Be polite.\n2. Do not tap glass.\n3. Pim painted Box 2.', FONT.body, '#263828');
      card(202, 20, 140, 110, -2, '#e0d6b2', 'HUMIDITY LOG\nDome 1: 86%\nDome 2: 88%\nBoots: wet', FONT.type, '#263638');
      card(30, 148, 296, 102, -1, '#e8e0c8', 'Annual Flower Show: postponed 328 years. Prize rosette still on the shed hook.', FONT.serif, '#5c2e22');
    }
  })
);

/** Brass hygrometer / temperature dial face, 0.24 m diameter */
export const greenDial = print('green-dial', 128, 128, (g, w) => {
  const c = w / 2;
  g.fillStyle = '#e4dcc4';
  g.beginPath();
  g.arc(c, c, c - 3, 0, 7);
  g.fill();
  g.strokeStyle = '#264034';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, c - 7, 0, 7);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = -2.2 + (i / 11) * 4.4;
    g.strokeStyle = '#24342a';
    g.lineWidth = i % 3 === 0 ? 3 : 1.5;
    g.beginPath();
    g.moveTo(c + Math.sin(a) * 40, c - Math.cos(a) * 40);
    g.lineTo(c + Math.sin(a) * 50, c - Math.cos(a) * 50);
    g.stroke();
  }
  text(g, 'HUMIDITY', c, c - 10, 13, '#264434', { align: 'center', font: FONT.serif });
  text(g, '88 %', c, c + 28, 18, '#6e3422', { align: 'center', font: FONT.type });
});

/** Children-painted beehive front panel (Pim & First Watch kids), 0.44 x 0.34 m */
export const greenHiveArt = [0, 1].map((v) =>
  print(`green-hive-${v}`, 160, 124, (g, w, h, rnd) => {
    box(g, v === 0 ? '#d8ba68' : '#7ea0a8', 0, 0, w, h);
    g.strokeStyle = '#384628';
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    // Cute painted daisy flowers and little striped bees
    for (const [fx, fy, c] of [[32, 82, '#c84a38'], [82, 88, '#e8e2cc'], [128, 80, '#d67848']] as Array<[number, number, string]>) {
      box(g, '#3d6a34', fx - 2, fy, 4, 34);
      g.fillStyle = c;
      g.beginPath();
      g.arc(fx, fy, 11, 0, 7);
      g.fill();
      g.fillStyle = '#d8a628';
      g.beginPath();
      g.arc(fx, fy, 5, 0, 7);
      g.fill();
    }
    for (const [bx, by] of [[44, 36], [110, 44]]) {
      g.fillStyle = '#e0b024';
      g.beginPath();
      g.ellipse(bx, by, 10, 6.5, 0, 0, 7);
      g.fill();
      box(g, '#1c1810', bx - 4, by - 6, 3, 12);
      box(g, '#1c1810', bx + 2, by - 6, 3, 12);
    }
    text(g, v === 0 ? 'BZZZ' : 'BOX 2', w / 2, 24, 16, '#24301c', { align: 'center', font: FONT.hand });
    scuff(g, w, h, rnd, 0.14);
  })
);
