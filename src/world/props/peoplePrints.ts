import { FONT, blot, creases, lines, paper, scuff, tape, text, type PrintRef } from '../stage/prints';
import { once } from './homeKit';

/**
 * Printed paper, crayon drawings, door notes, menu boards, postcards and mugs for the twelve people of the
 * First Watch. Everything follows the world bible: funny first, sad a second later, correct spelling unless
 * Pim (seven) wrote it.
 */

export const CREW_TWELVE = [
  'Ruth',
  'Tomas',
  'Oona',
  'Bashir',
  'Inge',
  'Lou',
  'Mags',
  'Eddo',
  'Ilse',
  'Dray',
  'Pim',
  'Crane',
] as const;

export type CrewName = (typeof CREW_TWELVE)[number];

/** Mug inscriptions: every one of the twelve, plus small jokes */
export const MUG_JOKES: Record<CrewName, { top: string; sub: string; bg: string; ink: string }> = {
  Ruth: { top: 'CAPTAIN', sub: '1. e4 c5', bg: '#7d2a22', ink: '#ede4cc' },
  Tomas: { top: 'MUG #04', sub: 'DO NOT RELOCATE', bg: '#c4962c', ink: '#1e1b16' },
  Oona: { top: 'OONA', sub: 'WELD FIRST, ASK LATER', bg: '#b85b28', ink: '#f2e8d4' },
  Bashir: { top: 'BASHIR', sub: 'TALK TO THE TOMATOES', bg: '#3c613e', ink: '#e8e4d0' },
  Inge: { top: 'DR. HALLORAN', sub: 'KEEP WARM', bg: '#3e5e78', ink: '#ece8dc' },
  Lou: { top: 'LOU', sub: 'SIGN FOR THE CHILLI', bg: '#9a3628', ink: '#efe4cc' },
  Mags: { top: 'MAGS #7', sub: 'BAY 3 CHAMPION', bg: '#364d64', ink: '#e6be60' },
  Eddo: { top: 'EDDO', sub: 'ON TIME. ALWAYS.', bg: '#4f6454', ink: '#eee6ce' },
  Ilse: { top: 'ILSE', sub: '340 LIGHT YEARS', bg: '#26344a', ink: '#e8d48c' },
  Dray: { top: 'DRAY', sub: '999 / 1000 PIECES', bg: '#4e483c', ink: '#e6dcc2' },
  Pim: { top: 'PIM', sub: 'AND MOP', bg: '#d6a83a', ink: '#262018' },
  Crane: { top: 'A.C.', sub: 'DECK 0', bg: '#c8cac8', ink: '#323538' },
};

export function mugPrint(who: CrewName): PrintRef {
  const info = MUG_JOKES[who];
  return once(`crew_mug_${who}`, 256, 128, (g, w, h, rnd) => {
    g.fillStyle = info.bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = info.ink;
    g.lineWidth = 3;
    g.strokeRect(10, 10, w - 20, h - 20);
    text(g, info.top, w / 2, 58, 30, info.ink, { font: FONT.sign, align: 'center', maxW: w - 30 });
    text(g, info.sub, w / 2, 92, 16, info.ink, { font: who === 'Tomas' ? FONT.type : FONT.serif, align: 'center', maxW: w - 28 });
    scuff(g, w, h, rnd, 0.22);
  });
}

// ------------------------------------------------------------------ Pim's 12 crayon drawings

export const PIM_DRAWING_TITLES = [
  'MOP IS MY FREND',
  'OUR FAMILY',
  'THE BIG SQUID',
  'THE VERY LONG TABEL',
  'MY ROKET',
  'CAPTEN RUTH',
  'DUCHES THE FORKLIFT',
  'EDOS TRAM',
  'THE THREE DOMES',
  'STARS FOR ILSE',
  'MOP HAS A STIKER',
  'SEE YOU SOON MOP',
] as const;

/** Twelve distinct crayon drawings by Pim (age 7), slightly crooked and taped at the corners */
export function pimDrawingPrint(index: number): PrintRef {
  const idx = ((index % 12) + 12) % 12;
  return once(`pim_draw_${idx}`, 280, 220, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#ede6d2', 0.32);
    // Rough crayon helper
    const stroke = (col: string, lw: number, fn: () => void) => {
      g.save();
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      fn();
      g.stroke();
      g.restore();
    };
    const patchKid = (cx: number, cy: number, s = 1) => {
      g.fillStyle = '#e0ad2e';
      g.fillRect(cx - 22 * s, cy - 26 * s, 44 * s, 48 * s);
      stroke('#7a5812', 4 * s, () => g.rect(cx - 22 * s, cy - 26 * s, 44 * s, 48 * s));
      g.fillStyle = '#3876a8';
      g.fillRect(cx - 14 * s, cy - 16 * s, 28 * s, 14 * s);
      // Smile & eyes
      g.fillStyle = '#1e1b18';
      g.beginPath();
      g.arc(cx - 6 * s, cy - 10 * s, 3 * s, 0, Math.PI * 2);
      g.arc(cx + 6 * s, cy - 10 * s, 3 * s, 0, Math.PI * 2);
      g.fill();
      stroke('#24201c', 3 * s, () => {
        g.moveTo(cx - 10 * s, cy + 22 * s);
        g.lineTo(cx - 12 * s, cy + 42 * s);
        g.moveTo(cx + 10 * s, cy + 22 * s);
        g.lineTo(cx + 12 * s, cy + 42 * s);
        g.moveTo(cx - 22 * s, cy - 4 * s);
        g.lineTo(cx - 38 * s, cy + 12 * s);
        g.moveTo(cx + 22 * s, cy - 4 * s);
        g.lineTo(cx + 42 * s, cy + 6 * s);
      });
      // Mop
      stroke('#8c5828', 4 * s, () => {
        g.moveTo(cx + 44 * s, cy - 20 * s);
        g.lineTo(cx + 40 * s, cy + 42 * s);
      });
      stroke('#5488b8', 3 * s, () => {
        for (let k = -2; k <= 2; k++) {
          g.moveTo(cx + 40 * s, cy + 42 * s);
          g.lineTo(cx + (40 + k * 5) * s, cy + 52 * s);
        }
      });
    };
    const stickPerson = (cx: number, cy: number, col: string, tall = 1) => {
      stroke(col, 4, () => {
        g.arc(cx, cy - 28 * tall, 10, 0, Math.PI * 2);
        g.moveTo(cx, cy - 18 * tall);
        g.lineTo(cx, cy + 12 * tall);
        g.moveTo(cx - 14, cy - 6 * tall);
        g.lineTo(cx + 14, cy - 6 * tall);
        g.moveTo(cx, cy + 12 * tall);
        g.lineTo(cx - 11, cy + 34 * tall);
        g.moveTo(cx, cy + 12 * tall);
        g.lineTo(cx + 11, cy + 34 * tall);
      });
    };

    if (idx === 0) {
      patchKid(125, 108, 1.1);
      g.fillStyle = '#d44834';
      g.beginPath();
      g.arc(220, 48, 18, 0, Math.PI * 2);
      g.fill();
    } else if (idx === 1) {
      stickPerson(62, 118, '#386088', 1.15);
      stickPerson(116, 122, '#9e3b30', 1.05);
      stickPerson(162, 138, '#4f7d42', 0.65);
      patchKid(218, 130, 0.72);
    } else if (idx === 2) {
      // Friendly purple squid with six wiggly legs
      g.fillStyle = '#6f4c8c';
      g.beginPath();
      g.ellipse(140, 82, 46, 36, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f2eed8';
      g.beginPath();
      g.arc(124, 78, 8, 0, Math.PI * 2);
      g.arc(156, 78, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1b1a18';
      g.beginPath();
      g.arc(125, 79, 4, 0, Math.PI * 2);
      g.arc(157, 79, 4, 0, Math.PI * 2);
      g.fill();
      stroke('#6f4c8c', 6, () => {
        for (let k = 0; k < 6; k++) {
          const x = 98 + k * 17;
          g.moveTo(x, 114);
          g.quadraticCurveTo(x + (k % 2 ? 14 : -14), 144, x, 174);
        }
      });
    } else if (idx === 3) {
      // Very long table with lots of tiny heads & candles
      stroke('#7a4b24', 7, () => {
        g.moveTo(22, 132);
        g.lineTo(258, 132);
        g.moveTo(40, 132);
        g.lineTo(40, 168);
        g.moveTo(240, 132);
        g.lineTo(240, 168);
      });
      for (let i = 0; i < 9; i++) {
        const x = 36 + i * 26;
        g.fillStyle = i % 2 ? '#c46a34' : '#4a7a5c';
        g.beginPath();
        g.arc(x, 110, 8, 0, Math.PI * 2);
        g.fill();
        if (i % 3 === 1) {
          stroke('#d8a832', 4, () => {
            g.moveTo(x, 128);
            g.lineTo(x, 112);
          });
        }
      }
    } else if (idx === 4) {
      // Paper rocket flying past a ringed planet
      g.fillStyle = '#c84232';
      g.beginPath();
      g.moveTo(212, 46);
      g.lineTo(138, 124);
      g.lineTo(164, 142);
      g.closePath();
      g.fill();
      stroke('#e29a28', 6, () => {
        g.moveTo(134, 132);
        g.lineTo(84, 168);
        g.moveTo(148, 142);
        g.lineTo(106, 178);
      });
      g.fillStyle = '#487aa0';
      g.beginPath();
      g.arc(76, 68, 24, 0, Math.PI * 2);
      g.fill();
      stroke('#d8b04c', 4, () => g.ellipse(76, 68, 42, 11, -0.35, 0, Math.PI * 2));
    } else if (idx === 5) {
      // Captain Ruth with her red thermos & chess piece
      stickPerson(112, 118, '#284066', 1.15);
      g.fillStyle = '#b82e24';
      g.fillRect(154, 108, 22, 44);
      stroke('#24201c', 3, () => g.rect(154, 108, 22, 44));
      g.fillStyle = '#24201c';
      g.fillRect(198, 126, 44, 24);
    } else if (idx === 6) {
      // Duchess the forklift in red & mustard
      g.fillStyle = '#9c3228';
      g.fillRect(74, 104, 88, 50);
      stroke('#302c28', 5, () => {
        g.moveTo(162, 54);
        g.lineTo(162, 156);
        g.lineTo(222, 156);
        g.moveTo(86, 104);
        g.lineTo(94, 58);
        g.lineTo(154, 58);
        g.lineTo(154, 104);
      });
      for (const x of [92, 146]) {
        g.fillStyle = '#222222';
        g.beginPath();
        g.arc(x, 158, 16, 0, Math.PI * 2);
        g.fill();
      }
    } else if (idx === 7) {
      // Eddo's cream & green tram
      g.fillStyle = '#3b6a4e';
      g.fillRect(46, 108, 188, 46);
      g.fillStyle = '#e2d4a6';
      g.fillRect(46, 74, 188, 36);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#6ea2b8';
        g.fillRect(58 + i * 44, 82, 30, 22);
      }
      stroke('#2a2622', 4, () => {
        g.moveTo(140, 74);
        g.lineTo(168, 46);
        g.moveTo(20, 46);
        g.lineTo(260, 46);
      });
    } else if (idx === 8) {
      // Three green domes with a tiny yellow sun
      for (const cx of [70, 140, 210]) {
        g.fillStyle = '#5a8f54';
        g.beginPath();
        g.arc(cx, 154, 42, Math.PI, Math.PI * 2);
        g.fill();
        stroke('#345832', 4, () => g.arc(cx, 154, 42, Math.PI, Math.PI * 2));
      }
      g.fillStyle = '#e6b834';
      g.beginPath();
      g.arc(228, 54, 20, 0, Math.PI * 2);
      g.fill();
    } else if (idx === 9) {
      // Ilse's paper stars on threads
      g.fillStyle = '#25354c';
      g.fillRect(14, 14, w - 28, h - 54);
      const stars: Array<[number, number, number]> = [[60, 74, 16], [116, 102, 20], [174, 66, 18], [220, 114, 15], [142, 54, 12]];
      for (const [sx, sy, sr] of stars) {
        stroke('#9eb2c4', 2, () => {
          g.moveTo(sx, 14);
          g.lineTo(sx, sy);
        });
        g.fillStyle = '#e8c456';
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const rad = k % 2 === 0 ? sr : sr * 0.45;
          if (k === 0) g.moveTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
          else g.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
        }
        g.closePath();
        g.fill();
      }
    } else if (idx === 10) {
      // Patch with his big shiny red/gold sticker
      patchKid(140, 104, 1.15);
      g.fillStyle = '#d43d2c';
      g.beginPath();
      g.arc(140, 114, 14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f2cc48';
      g.beginPath();
      g.arc(140, 114, 7, 0, Math.PI * 2);
      g.fill();
    } else {
      // Pim waving goodbye to Patch beside a cryo pod
      patchKid(90, 118, 0.92);
      stickPerson(178, 134, '#4c789c', 0.72);
      stroke('#6e9ab0', 4, () => g.rect(206, 72, 42, 86));
      text(g, 'BYE!', 178, 78, 20, '#b83c2e', { font: FONT.marker, align: 'center' });
    }
    text(g, PIM_DRAWING_TITLES[idx], w / 2, h - 14, 18, '#302822', { font: FONT.marker, align: 'center', maxW: w - 24 });
    tape(g, 24, 16, 46, 14, -24);
    tape(g, w - 24, 18, 46, 14, 22);
  });
}

// ------------------------------------------------------------------ 24 Door Notes & Rude Answers

export const DOOR_NOTES: Array<{ a: string; b?: string; tone?: string }> = [
  { a: 'Whoever keeps moving my chair two centimetres to the left: I know. - O.', b: 'Three centimetres tomorrow. - M.' },
  { a: 'NO BALL GAMES IN CORRIDOR B. - TOMAS', b: 'What about bowling? - Mags' },
  { a: 'Has anyone seen my green gumboots? Left them by the airlock.', b: 'I put them in Lost Property, shelf 4. - Dray' },
  { a: 'PLEASE DO NOT FEED THE PLASTIC FERN. IT IS PLASTIC.', b: 'IT LOOKED THIRSTY. - PATCH' },
  { a: 'Lou: the chilli needs a warning label.', b: 'It has a whole ledger. Read it. - L.' },
  { a: 'The heating is set to 21. Stop turning it to 24.', b: 'No. - Inge' },
  { a: 'TRAM 08:15 DEPARTED AT 08:15. NOT 08:16. - EDDO' },
  { a: 'Found one jigsaw piece (blue sky). Under table 6.', b: 'Dray says it is not his. He checked.' },
  { a: 'WHO TOOK THE LAST PEACHES?', b: 'Check the tin marked Fish (probably). - O.' },
  { a: 'Quiet please. Night shift sleeping.', b: 'Then tell Eddo to stop practising the trumpet.' },
  { a: 'RUTH: 14...Bb4. Your move. - TOMAS', b: '15. O-O. Stop counting the decks. - R.' },
  { a: 'Bathroom queue: if you sing, you lose two minutes.', b: 'Does humming count? - Eddo' },
  { a: 'CLEANED THIS DOOR. VERY NICE DOOR. - PATCH' },
  { a: 'Lost: one orange gauntlet (left). Answers to "where did I put it".' },
  { a: 'Do not touch the blue wool on the rail. It is attached to something. - Inge' },
  { a: 'Mr Crane: your laundry was left folded outside cabin 12.', b: 'He never picks it up.' },
  { a: 'FREE TOMATOES! Take two. Do NOT take "Mr Crane", he is not ripe. - Bashir' },
  { a: 'Band practice Thursday at 7. Still need a second trumpet.', b: 'We barely survive the first one.' },
  { a: 'NOTICE: Deck inventory shows 9 decks. Plan shows 8. Recounting. - T.V.' },
  { a: 'Pim left his paper rocket on top of the clock again.', b: 'LEAVE IT. I CANNOT REACH. - PATCH' },
  { a: 'DUCHESS IS NOT TO BE BORROWED FOR MOVING SOFAS. - MAGS', b: 'Only one sofa. It barely scratched.' },
  { a: 'Tea rota: everybody owes Lou a biscuit.' },
  { a: 'If this door sticks, hit it twice on the left. Not the right. - Oona' },
  { a: 'SEE YOU AT THE OTHER END. TURN THE KETTLE OFF.' },
];

/** Little handwritten note (with optional rude reply below it) stuck to a door or wall */
export function doorNotePrint(index: number): PrintRef {
  const idx = ((index % DOOR_NOTES.length) + DOOR_NOTES.length) % DOOR_NOTES.length;
  const note = DOOR_NOTES[idx];
  const shades = ['#e4d89e', '#dbd4be', '#cfdce2', '#e4cfc2', '#d6dec8'];
  return once(`door_note_${idx}`, 220, note.b ? 200 : 140, (g, w, h, rnd) => {
    paper(g, w, h, rnd, shades[idx % shades.length], 0.35);
    const y = lines(g, note.a, 14, 30, w - 28, 17, '#22201c', { font: note.a.includes('PATCH') || note.a.includes('TOMAS') ? FONT.type : FONT.hand, leading: 1.28 });
    if (note.b) {
      g.strokeStyle = 'rgba(60,50,35,0.3)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(14, y - 6);
      g.lineTo(w - 14, y - 6);
      g.stroke();
      lines(g, note.b, 14, y + 14, w - 28, 16, '#6e2820', { font: FONT.hand, leading: 1.25 });
    }
    tape(g, w / 2, 10, 56, 14, (idx % 3 - 1) * 5);
  });
}

// ------------------------------------------------------------------ Height marks, menu boards, farewell banner, letters

/** Pim's height marks on a cabin door frame (ages 2 to 7), beside Patch's mark which never changes */
export function heightMarksPrint(): PrintRef {
  return once('pim_height_marks', 180, 640, (g, w, h, rnd) => {
    // Transparent wood overlay: pencil ticks and child/adult labels
    g.strokeStyle = '#2a241d';
    g.lineWidth = 2.5;
    const pimMarks: Array<[number, string]> = [
      [0.86, 'Pim 2'],
      [0.77, 'Pim 3'],
      [0.69, 'Pim 4'],
      [0.6, 'Pim 5'],
      [0.51, 'Pim 6'],
      [0.42, 'Pim 7 (sleep)'],
    ];
    for (const [f, lbl] of pimMarks) {
      const y = h * f;
      g.beginPath();
      g.moveTo(12, y);
      g.lineTo(74, y);
      g.stroke();
      text(g, lbl, 80, y + 5, 16, '#26201a', { font: FONT.hand });
    }
    // Patch's height mark: repeated every year at the exact same line (1.60 m = near top)
    const py = h * 0.14;
    g.strokeStyle = '#7c4c18';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(12, py);
    g.lineTo(94, py);
    g.stroke();
    text(g, 'MOP yr 3', 14, py - 10, 15, '#7c4c18', { font: FONT.marker });
    text(g, 'PATCH yr 5', 14, py + 18, 14, '#5a3a16', { font: FONT.type });
    text(g, 'PATCH yr 7 (STILL SAME)', 14, py + 36, 13, '#5a3a16', { font: FONT.type });
    text(g, 'PATCH yr 200 (STILL)', 14, py + 54, 13, '#5a3a16', { font: FONT.type });
    scuff(g, w, h, rnd, 0.14);
  });
}

/** Lou Bertrand's chalkboard menu with strong opinions */
export function louMenuPrint(variant: number = 0): PrintRef {
  const menus = [
    {
      head: "LOU'S GALLEY",
      items: ['SOUP OF THE WEEK ..... YES', 'BEANS ON TOAST ....... GOOD', "LOU'S CHILLI ......... SIGN HERE", 'TEA (PROPER) ......... FREE', 'COMPLAINTS ........... EAT ELSEWHERE'],
    },
    {
      head: 'TONIGHT ON MAIN',
      items: ['PIE (ASK NO QUESTIONS)', 'NOODLES (NOT THE ORANGE ONES)', 'REMEMBERED MILK PUDDING', 'COFFEE: STRONG ENOUGH TO WELD', 'NO CREDIT FOR EDDO'],
    },
  ];
  const m = menus[Math.abs(variant) % menus.length];
  return once(`lou_menu_${variant % 2}`, 320, 400, (g, w, h, rnd) => {
    g.fillStyle = '#202624';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d4cbb0';
    g.lineWidth = 4;
    g.strokeRect(12, 12, w - 24, h - 24);
    text(g, m.head, w / 2, 58, 32, '#e8d49c', { font: FONT.serif, align: 'center', maxW: w - 40 });
    g.beginPath();
    g.moveTo(32, 74);
    g.lineTo(w - 32, 74);
    g.stroke();
    let y = 118;
    for (const row of m.items) {
      text(g, row, 26, y, 18, '#dcd6c4', { font: FONT.hand, maxW: w - 52 });
      y += 48;
    }
    text(g, 'WASH YOUR OWN MUG. - LOU', w / 2, h - 28, 16, '#d98a54', { font: FONT.hand, align: 'center' });
    scuff(g, w, h, rnd, 0.18);
  });
}

/** Farewell party banner: "See you at the other end" */
export function farewellBannerPrint(): PrintRef {
  return once('farewell_banner', 768, 160, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#dfd5ba', 0.35);
    g.strokeStyle = '#8b3a2e';
    g.lineWidth = 8;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeStyle = '#c89b3e';
    g.lineWidth = 3;
    g.strokeRect(20, 20, w - 40, h - 40);
    text(g, 'SEE YOU AT THE OTHER END', w / 2, 92, 48, '#2b384c', { font: FONT.serif, align: 'center', maxW: w - 68 });
    text(g, 'FIRST WATCH FAREWELL  *  YEAR 12  *  USV AEGIS-IX', w / 2, 130, 18, '#8b3a2e', { font: FONT.sign, align: 'center' });
    scuff(g, w, h, rnd, 0.15);
  });
}

/** Postal chess letter beside Ruth's board */
export function chessLetterPrint(): PrintRef {
  return once('ruth_chess_letter', 220, 260, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#dfd5bc', 0.4);
    creases(g, w, h, 0, 2);
    lines(
      g,
      'Captain,\n\n27...Rd8.\nStill think you\nare a pawn short.\n\nSee you in 328\nyears for the\nendgame.\n\n- Tomas',
      18,
      36,
      w - 36,
      18,
      '#26221d',
      { font: FONT.hand, leading: 1.3 }
    );
    blot(g, w - 42, h - 38, 22, '#6e4a2a', rnd, { ring: true, alpha: 0.35 });
  });
}

/** Personal letter, postcard, diary spread, or shopping list */
export function personalPaperPrint(kind: 'letter' | 'postcard' | 'diary' | 'shopping' | 'clipboard'): PrintRef {
  return once(`paper_${kind}`, 240, 280, (g, w, h, rnd) => {
    paper(g, w, h, rnd, kind === 'postcard' ? '#e5ddc6' : '#ddd4bc', 0.4);
    if (kind === 'shopping') {
      lines(g, 'STORES LIST:\n- Tea (not dust)\n- Blue wool x4\n- Screws M4\n- Chalk (red)\n- Tape for Patch\n- NO MORE BEANS', 18, 36, w - 36, 18, '#2a2620', { font: FONT.hand, leading: 1.32 });
    } else if (kind === 'postcard') {
      g.fillStyle = '#5a8298';
      g.fillRect(14, 14, w - 28, 120);
      g.fillStyle = '#e0b860';
      g.beginPath();
      g.arc(w - 56, 52, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#486c48';
      g.fillRect(14, 96, w - 28, 38);
      text(g, 'KEPLER STATION', w / 2, 124, 18, '#f0e6cc', { font: FONT.sign, align: 'center' });
      lines(g, 'Wish we were\nthere already!\nSave us a bench.\n- Ilse & Eddo', 18, 164, w - 36, 17, '#28241e', { font: FONT.hand, leading: 1.3 });
    } else if (kind === 'diary') {
      g.strokeStyle = 'rgba(70,95,120,0.35)';
      g.lineWidth = 1;
      for (let y = 36; y < h - 18; y += 22) {
        g.beginPath();
        g.moveTo(16, y);
        g.lineTo(w - 16, y);
        g.stroke();
      }
      lines(g, 'Year 11, Day 302\n\nAll lamps steady.\nPim taught the\njanitor to wave.\nEarth quiet again\ntoday.', 18, 36, w - 36, 17, '#262b38', { font: FONT.hand, leading: 1.3 });
    } else if (kind === 'clipboard') {
      text(g, 'DECK TALLY - T. VEL', w / 2, 34, 17, '#201e1b', { font: FONT.type, align: 'center' });
      lines(g, '01 ATRIUM .... OK\n02 BRIDGE .... OK\n03 COMMONS ... OK\n04 HYDROPON .. OK\n05 CRYO ...... OK\n06 SMELTER ... OK\n07 AIRLOCK ... OK\n08 KEEL ...... ??\n   (RECOUNT!)', 16, 62, w - 32, 15, '#22201d', { font: FONT.type, leading: 1.4 });
    } else {
      creases(g, w, h, 0, 2);
      lines(g, 'Dear Ruth,\n\nWe left the key\nunder the red\nthermos. Don\'t\nlet Crane move\nthe chess board.\n\nSleep well,\nOona', 18, 36, w - 36, 18, '#26221e', { font: FONT.hand, leading: 1.3 });
    }
  });
}
