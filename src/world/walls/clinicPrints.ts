import { FONT, blot, lines, print, scuff, stripes, tape, text } from '../stage/prints';

/** Prints for the Clinic wall style (Cryo Med-Bay and The Coil): sleeper pods, light-box scans, ward signs, frost streaks. */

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

/** Frosted cryo pod window view: peaceful sleeping silhouette behind ice rime, 0.56 x 0.44 m */
export const clinicPodView = [0, 1, 2, 3].map((v) =>
  print(`clinic-pod-${v}`, 144, 112, (g, w, h, rnd) => {
    const dark = v === 3;
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, dark ? '#0b1216' : '#183c4c');
    bg.addColorStop(0.55, dark ? '#0f181d' : '#2f6c82');
    bg.addColorStop(1, dark ? '#0a1014' : '#1c4454');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (!dark) {
      glowAt(g, w * 0.5, h * 0.44, 58, 'rgba(155,228,248,ALPHA)', 0.48);
      // Peaceful sleeper head & shoulders silhouette in cryo mist
      g.fillStyle = 'rgba(20,52,66,0.58)';
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.45, 19, 23, (v - 1) * 0.08, 0, 7);
      g.fill();
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.92, 42, 26, 0, Math.PI, 0);
      g.fill();
      // Subtle headrest cradle
      box(g, 'rgba(180,226,238,0.22)', w * 0.24, h * 0.2, w * 0.52, 8);
      // Tiny vital readout in lower corner
      text(g, v === 2 ? '-195.8 C' : '-196.2 C', 8, h - 8, 12, 'rgba(180,242,250,0.8)', { font: FONT.type });
    } else {
      // Unoccupied / powered-down pod (Alban Crane)
      text(g, 'OFFLINE', w / 2, h * 0.54, 15, 'rgba(130,148,154,0.45)', { align: 'center', font: FONT.type });
    }
    // Ice frost crystals along the glass border
    for (let i = 0; i < 36; i++) {
      const edge = rnd() < 0.5 ? (rnd() < 0.5 ? rnd() * 18 : w - rnd() * 18) : rnd() * w;
      const ey = edge < 20 || edge > w - 20 ? rnd() * h : rnd() < 0.5 ? rnd() * 16 : h - rnd() * 16;
      g.fillStyle = `rgba(218,240,248,${0.12 + rnd() * 0.25})`;
      g.beginPath();
      g.arc(edge, ey, 3 + rnd() * 9, 0, 7);
      g.fill();
    }
  })
);

/** Small sleeper pod name tags, 0.34 x 0.09 m */
export const clinicPodTag = [
  ['POD 4108', 'M. SATO'],
  ['POD 4109', 'K. OKAFOR'],
  ['POD 4110', 'E. LINDQVIST'],
  ['POD 4111', 'PIM'],
  ['POD 4112', 'A. CRANE'],
  ['POD 4113', 'H. CHEN'],
].map(([id, name], i) =>
  print(`clinic-tag-${i}`, 144, 40, (g, w, h, rnd) => {
    const off = i === 4;
    box(g, off ? '#6d7476' : '#c6cecc', 0, 0, w, h);
    g.strokeStyle = '#3c4a4e';
    g.lineWidth = 2;
    g.strokeRect(2, 2, w - 4, h - 4);
    text(g, id, 8, 16, 12, '#3d5860', { font: FONT.type });
    text(g, off ? '-------' : name, 8, 33, 15, off ? '#464d50' : '#182428', { font: i === 3 ? FONT.hand : FONT.sign, maxW: w - 16 });
    scuff(g, w, h, rnd, off ? 0.35 : 0.08);
  })
);

/** Pim's crayon notes taped round her cryo pod, 0.58 x 0.44 m */
export const clinicPimNotes = print('clinic-pim-notes', 240, 180, (g, w, h, rnd) => {
  // Two crooked crayon drawings stuck onto transparent canvas
  const note = (x: number, y: number, nw: number, nh: number, tilt: number, draw: () => void): void => {
    g.save();
    g.translate(x + nw / 2, y + nh / 2);
    g.rotate((tilt * Math.PI) / 180);
    g.translate(-nw / 2, -nh / 2);
    box(g, '#ebe3c6', 0, 0, nw, nh);
    draw();
    tape(g, nw / 2, 2, 34, 10, -4);
    g.restore();
  };
  note(8, 18, 102, 124, -6, () => {
    // Yellow robot Mop
    box(g, '#d8a622', 32, 38, 36, 36);
    box(g, '#d8a622', 39, 18, 22, 18);
    box(g, '#2a568a', 43, 24, 5, 5);
    box(g, '#2a568a', 52, 24, 5, 5);
    text(g, 'SEE YOU', 51, 96, 15, '#8c2c1e', { align: 'center', font: FONT.hand });
    text(g, 'SOON MOP', 51, 114, 15, '#245088', { align: 'center', font: FONT.hand });
  });
  note(126, 28, 102, 112, 5, () => {
    text(g, 'WAKE ME', 51, 36, 16, '#2b6a38', { align: 'center', font: FONT.hand });
    text(g, 'FOR CAKE', 51, 58, 16, '#2b6a38', { align: 'center', font: FONT.hand });
    // Little crayon rocket
    g.fillStyle = '#c43a2b';
    g.beginPath();
    g.moveTo(51, 68);
    g.lineTo(62, 96);
    g.lineTo(40, 96);
    g.closePath();
    g.fill();
  });
  scuff(g, w, h, rnd, 0.08);
});

/** Backlit clinical radiology & cryo-sleep light-box films, 1.4 x 0.85 m */
export const clinicXray = [0, 1].map((v) =>
  print(`clinic-xray-${v}`, 400, 240, (g, w, h, rnd) => {
    box(g, '#d8eef2', 0, 0, w, h);
    // Two dark blue-black film plates clipped to the illuminated box
    for (let k = 0; k < 2; k++) {
      const fx = 18 + k * 190;
      const fw = 172;
      const fh = 196;
      box(g, '#10222b', fx, 22, fw, fh);
      g.strokeStyle = 'rgba(135,218,236,0.5)';
      g.lineWidth = 1.6;
      g.strokeRect(fx + 6, 28, fw - 12, fh - 12);
      if ((v + k) % 2 === 0) {
        // Cryo pod thermal & rib/lung scan trace
        glowAt(g, fx + fw / 2, 116, 62, 'rgba(135,220,242,ALPHA)', 0.55);
        g.strokeStyle = 'rgba(195,244,252,0.72)';
        g.lineWidth = 2.4;
        g.beginPath();
        g.ellipse(fx + fw / 2, 86, 22, 28, 0, 0, 7);
        g.stroke();
        for (let r = 0; r < 5; r++) {
          g.beginPath();
          g.arc(fx + fw / 2, 134 + r * 12, 34 - r * 2, Math.PI * 1.15, Math.PI * 1.85);
          g.stroke();
        }
        text(g, 'CRYO VITALS : OK', fx + fw / 2, 206, 13, '#9de2ee', { align: 'center', font: FONT.type });
      } else {
        // Lullaby dreamwave EEG trace
        g.strokeStyle = '#6ce2c0';
        g.lineWidth = 2;
        for (let row = 0; row < 4; row++) {
          const y0 = 62 + row * 34;
          g.beginPath();
          for (let x = 14; x < fw - 14; x += 4) {
            const amp = row === 2 ? 12 : 7;
            const y = y0 + Math.sin(x * 0.12 + row * 1.8 + v) * amp + Math.cos(x * 0.27) * 3;
            if (x === 14) g.moveTo(fx + x, y);
            else g.lineTo(fx + x, y);
          }
          g.stroke();
        }
        text(g, 'SOLARIS LULLABY', fx + fw / 2, 206, 13, '#88e8cc', { align: 'center', font: FONT.type });
      }
    }
    // Inge's yellow sticky note on variant 1
    if (v === 1) {
      box(g, '#e4d482', w - 92, h - 76, 78, 66);
      lines(g, 'Check gas\nbill! Who\nordered\n40 tanks?\n- I.H.', w - 86, h - 60, 68, 12, '#1e2836', { font: FONT.hand, leading: 1.1 });
    }
    scuff(g, w, h, rnd, 0.05);
  })
);

/** Ward signage & colour-coded wayfinding bands, 2.2 x 0.44 m */
export const clinicWardSign = [
  { num: 'WARD 01', sub: 'CRYO COIL  |  SPEAK SOFTLY', band: '#2f6672' },
  { num: 'WARD 02', sub: 'SURGERY & RECOVERY  |  DR. I. HALLORAN', band: '#3a7262' },
  { num: 'WARD 03', sub: 'DEEP SLEEP ARCHIVE  |  KEEP BELOW -190 C', band: '#2b5878' },
  { num: 'WARD 04', sub: 'WAITING ROOM  |  MAGAZINES ARE FROM YEAR 12', band: '#7e662b' },
].map((s, i) =>
  print(`clinic-ward-${i}`, 512, 104, (g, w, h, rnd) => {
    box(g, s.band, 0, 0, w, h);
    box(g, 'rgba(235,244,244,0.88)', 0, 6, w, 5);
    box(g, 'rgba(235,244,244,0.88)', 0, h - 11, w, 5);
    text(g, s.num, 24, 62, 40, '#eaf2f0', { font: FONT.sign, track: 2 });
    text(g, s.sub, 224, 58, 18, '#d8e8e6', { font: FONT.sign, weight: 500, maxW: w - 242, track: 1 });
    scuff(g, w, h, rnd, 0.12);
  })
);

/** Nurses' station / surgery interior behind pass-through glass, 1.7 x 1.0 m */
export const clinicOfficeView = [0, 1].map((v) =>
  print(`clinic-office-${v}`, 360, 212, (g, w, h, rnd) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#466a6e');
    bg.addColorStop(0.5, '#86a6a2');
    bg.addColorStop(1, '#4c6666');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    glowAt(g, w * 0.5, 10, 140, 'rgba(210,245,250,ALPHA)', 0.55);
    // Wall shelves with medicine jars & clipboards
    box(g, '#526062', 24, 62, w - 48, 6);
    box(g, '#526062', 24, 118, w - 48, 6);
    for (let i = 0; i < 11; i++) {
      const c = ['#c8d8d6', '#3d7484', '#9e6232', '#d2dcd4'][i % 4];
      box(g, c, 34 + i * 28, 34 + (i % 3) * 6, 16, 28 - (i % 3) * 6);
    }
    // Desk & Inge's blue knitted scarf draping off the counter
    box(g, '#a4b2b0', 0, 162, w, 50);
    if (v === 0) {
      g.strokeStyle = '#2e5888';
      g.lineWidth = 14;
      g.beginPath();
      g.moveTo(60, 162);
      g.quadraticCurveTo(130, 186, 220, 174);
      g.lineTo(250, 212);
      g.stroke();
      text(g, 'IN CASE OF THAW: TEA FIRST', w / 2, 106, 15, '#1e3034', { align: 'center', font: FONT.hand });
    } else {
      box(g, '#d8e0dc', 48, 128, 64, 34);
      box(g, '#162c34', 56, 134, 48, 22);
      text(g, 'WAITING TICKETS', w * 0.72, 106, 14, '#1e3034', { align: 'center', font: FONT.sign });
    }
    scuff(g, w, h, rnd, 0.06);
  })
);

/** Sleep-cycle telemetry screen, 0.64 x 0.44 m */
export const clinicMonitor = [0, 1].map((v) =>
  print(`clinic-mon-${v}`, 224, 154, (g, w, h) => {
    box(g, '#0a1c22', 0, 0, w, h);
    g.strokeStyle = '#4ec0d8';
    g.lineWidth = 2;
    g.strokeRect(5, 5, w - 10, h - 10);
    text(g, v === 0 ? 'AEGIS CRYO TELEMETRY' : 'LULLABY BROADCAST', 14, 28, 15, '#8ee4f4', { font: FONT.type });
    lines(
      g,
      v === 0 ? 'PODS ACTIVE: 39,999\nPODS EMPTY:  1\nCORE TEMP:   -196 C\nSTATUS:      CALM' : 'CHANNEL:     SOLARIS\nDREAM SYNC:  99.8%\nVOLUME:      GENTLE\nNEXT CHECK:  YR 340',
      14,
      54,
      w - 28,
      14,
      '#b8eef6',
      { font: FONT.type, leading: 1.45 }
    );
  })
);

/** Small clinical wall notices & sliding door status signs, 0.36 x 0.22 m */
export const clinicNotice = [
  ['WASH HANDS', 'Even if you have clamps', '#2f6672', '#eaf2f0'],
  ['QUIET ZONE', 'Forty thousand dreaming', '#386a5c', '#eaf2f0'],
  ['CRYO LINE -196 C', 'Do not lick pipe', '#2b5476', '#eaf2f0'],
  ['SEALED', 'Cycle thaw before entry', '#8a5a1e', '#f2ecdc'],
].map(([a, b, bg, ink], i) =>
  print(`clinic-sign-${i}`, 192, 118, (g, w, h, rnd) => {
    box(g, bg, 0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 2.5;
    g.strokeRect(6, 6, w - 12, h - 12);
    text(g, a, w / 2, 54, 24, ink, { align: 'center', font: FONT.sign, maxW: w - 24 });
    text(g, b, w / 2, 84, 15, ink, { align: 'center', font: FONT.body, weight: 400, maxW: w - 24 });
    scuff(g, w, h, rnd, 0.1);
  })
);

/** Cracked porcelain tile & frost condensation streak decal, 0.9 x 1.4 m */
export const clinicFrostCrack = print('clinic-frost-crack', 192, 288, (g, w, h, rnd) => {
  // Pale translucent frost rime
  for (let i = 0; i < 24; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 14 + rnd() * 34;
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(210,236,244,${0.12 + rnd() * 0.16})`);
    s.addColorStop(1, 'rgba(210,236,244,0)');
    g.fillStyle = s;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Hairline tile crack spidering from a stress point
  g.strokeStyle = 'rgba(38,48,50,0.68)';
  g.lineWidth = 1.8;
  const [cx, cy] = [w * 0.48, h * 0.44];
  for (let i = 0; i < 5; i++) {
    let x = cx;
    let y = cy;
    const dir = (i / 5) * 6.283 + rnd() * 0.4;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += Math.cos(dir + (rnd() - 0.5) * 0.7) * (10 + rnd() * 14);
      y += Math.sin(dir + (rnd() - 0.5) * 0.7) * (10 + rnd() * 14);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  blot(g, cx, cy, 8, '#323c40', rnd, { alpha: 0.45 });
});

/** Caution frost-door stripe label, 1.2 x 0.18 m */
export const clinicHazardStrip = print('clinic-hazard', 256, 40, (g, w, h, rnd) => {
  stripes(g, 0, 0, w, h, '#48889e', '#d6e4e6', 24);
  scuff(g, w, h, rnd, 0.18);
});
