import type { CrayonMotif, CrewNote, NoteKind } from '../game/notes';

/**
 * A crew note as the thing it is: a creased sheet, a sticky, a child's drawing, tractor-fed paper, a datapad or
 * a tape with its transcript. Paper, tears, crayon and plastic are all drawn in CSS and SVG (`notes.css`).
 */

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const KIND_NAME: Record<NoteKind, string> = {
  paper: 'Letter',
  sticky: 'Sticky note',
  drawing: 'Drawing',
  printout: 'Printout',
  datapad: 'Datapad',
  recording: 'Tape',
};

function seeded(s: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
}

/** The same person always has the same handwriting */
const hand = (note: CrewNote): string => (note.kind === 'drawing' ? 'hand-child' : `hand-${1 + Math.floor(seeded(note.from.split(',')[0])() * 3)}`);

/** An edge torn or worn by hand: small steps in and out, as a clip path */
function wornEdge(rnd: () => number, depth: number, torn: 'top' | 'bottom' | null): string {
  const pts: string[] = [];
  const side = (n: number, at: (t: number, inward: number) => string, rough: number): void => {
    for (let i = 0; i < n; i++) pts.push(at(i / n, rnd() * rough));
  };
  side(16, (t, d) => `${(t * 100).toFixed(2)}% ${d.toFixed(1)}px`, torn === 'top' ? depth * 4 : depth);
  side(20, (t, d) => `calc(100% - ${d.toFixed(1)}px) ${(t * 100).toFixed(2)}%`, depth);
  side(torn === 'bottom' ? 34 : 16, (t, d) => `${((1 - t) * 100).toFixed(2)}% calc(100% - ${d.toFixed(1)}px)`, torn === 'bottom' ? depth * 4 : depth);
  side(20, (t, d) => `${d.toFixed(1)}px ${((1 - t) * 100).toFixed(2)}%`, depth);
  return `polygon(${pts.join(',')})`;
}

function paragraphs(body: string): string {
  return body
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** Lines that open with 'Name:' are speech; the rest are what else can be heard */
function transcript(body: string): string {
  return body
    .trim()
    .split(/\n+/)
    .map((line) => {
      const said = /^([^:]{1,24}):\s+(.*)$/.exec(line.trim());
      return said ? `<p><b>${esc(said[1])}</b> ${esc(said[2])}</p>` : `<p class="nt-aside">${esc(line.trim())}</p>`;
    })
    .join('');
}

/** A child's line of writing: no two words sit level */
function wobbly(body: string, rnd: () => number): string {
  return body
    .trim()
    .split(/\n+/)
    .map(
      (line) =>
        `<p>${line
          .split(/\s+/)
          .map((w) => `<span style="transform:translateY(${((rnd() - 0.5) * 5).toFixed(1)}px) rotate(${((rnd() - 0.5) * 7).toFixed(1)}deg)">${esc(w)}</span>`)
          .join(' ')}</p>`
    )
    .join('');
}

// ---------- Crayons ----------

const WAX = { yellow: '#f0b51e', orange: '#e8782a', red: '#d33f2e', green: '#3f9a4b', blue: '#2f6fc0', brown: '#7d4a28', pink: '#e2799f', black: '#33323a', grey: '#8b9096' };
type Wax = keyof typeof WAX;
const line = (d: string, c: Wax, w = 2.6): string => `<path d="${d}" fill="none" stroke="${WAX[c]}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** An outline coloured in with quick strokes that miss a little */
const filled = (d: string, c: Wax, rim: Wax = c): string => `<path d="${d}" fill="url(#nt-wax-${c})"/>${line(d, rim, 2.2)}`;
const dot = (x: number, y: number, r: number, c: Wax): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${WAX[c]}"/>`;
const ring = (x: number, y: number, r: number): string => `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 1 a${r} ${r} 0 1 0 ${-r * 2} -1`;

const person = (x: number, h: number, c: Wax, hair: Wax): string => {
  const top = 92 - h;
  const r = h * 0.17;
  return [
    filled(`M${x} ${top + r * 2} L${x - h * 0.2} ${92 - h * 0.28} L${x + h * 0.2} ${92 - h * 0.26} Z`, c),
    line(`M${x - h * 0.08} ${92 - h * 0.27} V92 h-4 M${x + h * 0.08} ${92 - h * 0.27} V92 h4`, 'black'),
    line(`M${x - h * 0.08} ${top + r * 2.7} L${x - h * 0.3} ${top + r * 3.7} M${x + h * 0.08} ${top + r * 2.7} L${x + h * 0.3} ${top + r * 3.6}`, 'black'),
    filled(ring(x, top + r, r), 'pink', 'black'),
    line(`M${x - r} ${top + r * 0.7} q${r} ${-r * 1.7} ${r * 2} 0`, hair, 4),
    dot(x - r * 0.35, top + r, 1.3, 'black'),
    dot(x + r * 0.4, top + r, 1.3, 'black'),
    line(`M${x - r * 0.45} ${top + r * 1.4} q${r * 0.45} ${r * 0.5} ${r * 0.95} 0`, 'red', 1.8),
  ].join('');
};

/** Each in a box of 100 by 100, standing on y = 92 */
const MOTIFS: Record<CrayonMotif, () => string> = {
  patch: () =>
    [
      line('M50 18 Q52 10 56 5', 'grey'),
      dot(57, 5, 3.6, 'red'),
      filled('M30 20 Q50 13 70 20 Q75 32 70 42 Q50 46 30 42 Q25 31 30 20 Z', 'yellow'),
      filled('M36 25 h29 v12 h-29 Z', 'black'),
      dot(44, 31, 3.4, 'blue'),
      dot(57, 31, 3.4, 'blue'),
      filled('M34 48 Q50 44 66 48 L69 72 Q50 77 31 72 Z', 'yellow'),
      line('M42 59 q8 8 17 0', 'red', 2.2),
      line('M40 75 V88 M60 75 V88', 'grey', 5),
      line('M33 91 h12 M55 91 h13', 'black', 5),
      line('M33 53 Q20 57 17 66', 'grey', 4),
      line('M67 53 Q79 50 82 56', 'grey', 4),
      line('M86 24 L79 90', 'brown', 3),
      line('M79 84 L70 94 M79 84 L75 95 M79 85 L80 96 M79 84 L85 95 M79 84 L90 93', 'grey', 2.6),
    ].join(''),
  family: () => person(22, 62, 'blue', 'brown') + person(50, 56, 'red', 'black') + person(77, 36, 'green', 'brown'),
  ship: () =>
    [
      filled('M10 58 Q30 38 62 40 Q86 44 94 56 Q84 68 60 70 Q28 72 10 58 Z', 'grey', 'black'),
      dot(38, 55, 4, 'yellow'),
      dot(54, 54, 4, 'yellow'),
      dot(70, 55, 4, 'yellow'),
      line('M10 52 L-2 46 M9 58 L-6 59 M10 64 L-1 71', 'orange', 3.4),
      line('M46 40 L42 26 L58 40', 'blue'),
    ].join(''),
  cat: () =>
    [
      filled('M26 90 Q20 62 46 60 Q72 58 74 90 Z', 'orange'),
      filled('M32 36 L34 22 L43 31 Q50 28 57 31 L66 21 L68 37 Q71 56 50 58 Q29 57 32 36 Z', 'orange'),
      dot(43, 42, 2.4, 'green'),
      dot(58, 42, 2.4, 'green'),
      line('M48 48 L51 50 L54 48 M51 50 V53', 'black', 1.8),
      line('M39 49 L24 46 M39 52 L25 54 M62 49 L77 45 M62 52 L77 54', 'black', 1.4),
      line('M74 86 Q92 84 88 64', 'orange', 5),
    ].join(''),
  flower: () =>
    [
      line('M50 92 Q47 70 51 48', 'green', 3.6),
      filled('M49 76 Q36 66 30 72 Q36 82 49 79 Z', 'green'),
      ...[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 - 1.4;
        return filled(ring(51 + Math.cos(a) * 12, 38 + Math.sin(a) * 12, 7), i % 2 ? 'pink' : 'red');
      }),
      dot(51, 38, 6, 'yellow'),
    ].join(''),
  house: () => [filled('M22 92 V50 H78 V92 Z', 'red', 'brown'), filled('M14 51 L50 20 L87 52 Z', 'brown'), filled('M44 92 V68 H58 V92 Z', 'blue', 'black'), line('M29 60 h10 v10 h-10 Z M64 60 h9 v10 h-9 Z', 'yellow', 3)].join(''),
  sun: () => [filled(ring(50, 50, 17), 'yellow', 'orange'), ...Array.from({ length: 9 }, (_, i) => line(`M${50 + Math.cos(i * 0.7) * 24} ${50 + Math.sin(i * 0.7) * 24} L${50 + Math.cos(i * 0.7) * (34 + (i % 3) * 3)} ${50 + Math.sin(i * 0.7) * (34 + (i % 3) * 3)}`, 'orange', 3))].join(''),
  stars: () => [[24, 34, 11], [62, 24, 14], [80, 62, 8], [42, 66, 7]].map(([x, y, r]) => line(`M${x - r} ${y - r * 0.3} L${x + r} ${y - r * 0.3} L${x - r * 0.7} ${y + r} L${x} ${y - r} L${x + r * 0.7} ${y + r} Z`, 'yellow', 2.4)).join(''),
  monster: () =>
    [
      filled('M28 90 Q16 46 40 34 Q50 26 62 34 Q86 48 74 90 L64 80 L56 91 L48 80 L38 91 Z', 'green', 'black'),
      filled(ring(43, 50, 6), 'yellow', 'black'),
      filled(ring(61, 50, 6), 'yellow', 'black'),
      dot(44, 51, 2.2, 'black'),
      dot(60, 51, 2.2, 'black'),
      line('M36 66 L42 72 L47 66 L52 72 L58 66 L63 72 L68 66', 'red', 2.6),
    ].join(''),
};

function crayonDrawing(motifs: CrayonMotif[], seed: string): string {
  const rnd = seeded(seed);
  const sky = motifs.filter((m) => m === 'sun' || m === 'stars');
  const ground = motifs.filter((m) => m !== 'sun' && m !== 'stars');
  const put = (m: CrayonMotif, x: number, y: number, k: number): string => `<g transform="translate(${x} ${y}) rotate(${((rnd() - 0.5) * 5).toFixed(1)} ${50 * k} ${90 * k}) scale(${k})">${MOTIFS[m]()}</g>`;
  const waxes = (Object.keys(WAX) as Wax[])
    .map((c, i) => `<pattern id="nt-wax-${c}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(${38 + ((i * 47) % 60)})"><path d="M0 1.6 H5 M0 4 H5" stroke="${WAX[c]}" stroke-width="1.7" opacity="0.82"/></pattern>`)
    .join('');
  return `<svg class="nt-crayon" viewBox="0 0 420 250" aria-hidden="true">
    <defs>${waxes}
      <filter id="nt-wax" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" result="wob"/><feDisplacementMap in="SourceGraphic" in2="wob" scale="5" result="drawn"/><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5.5 3.55"/><feComposite in="drawn" operator="in"/></filter>
    </defs>
    <g filter="url(#nt-wax)">
      ${sky.map((m, i) => put(m, i === 0 ? 312 : 10, -4, 0.95)).join('')}
      ${line('M8 232 Q90 222 180 231 T412 226', 'green', 5)}
      ${line('M20 240 Q140 233 240 239 T400 236', 'green', 4)}
      ${ground[2] ? put(ground[2], 292, 88, 1.55) : ''}
      ${ground[1] ? put(ground[1], ground[2] ? 4 : 292, ground[2] ? 100 : 92, ground[2] ? 1.4 : 1.5) : ''}
      ${ground[0] ? put(ground[0], ground.length > 1 ? 112 : 96, 18, 2.28) : ''}
    </g>
  </svg>`;
}

// ---------- The six kinds ----------

const signed = (note: CrewNote): string => `<footer>${esc(note.from)}</footer>`;
const dated = (note: CrewNote): string => (note.when ? `<time>${esc(note.when)}</time>` : '');

const reel = (x: number): string =>
  `<g transform="translate(${x} 86)"><circle r="25" fill="#3a2a20"/><circle r="17" fill="#ece7da"/><g class="nt-reel">${[0, 60, 120, 180, 240, 300].map((a) => `<rect x="-2.6" y="-15.5" width="5.200" height="7" fill="#1b1e20" transform="rotate(${a})"/>`).join('')}<circle r="8.500" fill="#1b1e20"/></g></g>`;

const cassette = (note: CrewNote): string => `<svg class="nt-tape" viewBox="0 0 400 176" aria-hidden="true">
  <defs><linearGradient id="nt-shell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b5256"/><stop offset="0.12" stop-color="#30363a"/><stop offset="1" stop-color="#1f2427"/></linearGradient></defs>
  <rect x="2" y="2" width="396" height="172" rx="13" fill="url(#nt-shell)" stroke="#14181a" stroke-width="2"/>
  <path d="M84 174 L98 144 H302 L316 174" fill="#262c2f" stroke="#14181a" stroke-width="2"/>
  <rect x="24" y="16" width="352" height="118" rx="5" fill="#ece2c8"/>
  <path d="M24 108 h352 v8 h-352 Z" fill="#cf6a32"/><path d="M24 118 h352 v8 h-352 Z" fill="#e2a23a"/>
  <rect x="96" y="56" width="208" height="60" rx="30" fill="#1b1e20"/><rect x="168" y="66" width="64" height="40" rx="4" fill="#4a3426"/>
  ${reel(134)}${reel(266)}
  ${[[14, 14], [386, 14], [14, 162], [386, 162], [200, 158]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.500" fill="#6d7478"/><path d="M${x - 3} ${y} h6" stroke="#22282a" stroke-width="1.600"/>`).join('')}
</svg><strong class="nt-tape-title">${esc(note.title)}</strong>`;

const KINDS: Record<NoteKind, (note: CrewNote, rnd: () => number) => string> = {
  paper: (n, rnd) => `<div class="nt-sheet" style="clip-path:${wornEdge(rnd, 2.2, rnd() < 0.4 ? 'bottom' : null)}">${rnd() < 0.5 ? `<i class="nt-cup" style="left:${(52 + rnd() * 24).toFixed(0)}%;bottom:${(rnd() * 14 - 6).toFixed(0)}%"></i>` : ''}${dated(n)}<h3>${esc(n.title)}</h3><div class="nt-body">${paragraphs(n.body)}</div>${signed(n)}</div>`,
  sticky: (n) => `<div class="nt-sheet"><div class="nt-body">${paragraphs(n.body)}</div>${signed(n)}${dated(n)}</div>`,
  drawing: (n, rnd) => `<div class="nt-sheet" style="clip-path:${wornEdge(rnd, 1.6, 'top')}">${crayonDrawing(n.picture ?? ['patch'], n.id)}<div class="nt-body">${wobbly(n.body, rnd)}</div>${signed(n)}</div>`,
  printout: (n) => `<div class="nt-sheet"><h3>${esc(n.title)}</h3><p class="nt-meta">${esc(n.from)}${n.when ? `, ${esc(n.when.charAt(0).toLowerCase() + n.when.slice(1))}` : ''}</p><div class="nt-body">${paragraphs(n.body)}</div></div>`,
  datapad: (n) =>
    `<div class="nt-shell"><i></i><i></i><i></i><i></i><div class="nt-sheet"><p class="nt-meta"><span>${esc(n.from)}</span>${dated(n)}</p><h3>${esc(n.title)}</h3><div class="nt-body">${paragraphs(n.body)}</div></div><div class="nt-keys"><b></b><b></b><b></b></div></div>`,
  recording: (n) => `${cassette(n)}<div class="nt-sheet"><p class="nt-meta"><span>${esc(n.from)}</span>${dated(n)}</p><div class="nt-body">${transcript(n.body)}</div></div>`,
};

export function noteMarkup(note: CrewNote): string {
  const rnd = seeded(note.id);
  const tilt = note.kind === 'datapad' || note.kind === 'recording' ? -0.6 : (note.kind === 'sticky' ? -3 : -1.6) + rnd() * 1.4;
  return `<article class="nt nt-${note.kind} ${hand(note)}${note.screen === 'green' ? ' green' : ''}" style="--tilt:${tilt.toFixed(2)}deg" aria-label="${esc(`${KIND_NAME[note.kind]}: ${note.title}`)}">${KINDS[note.kind](note, rnd)}</article>`;
}

/** Writes smaller when there is a lot to say, down to 15 px, until the note fits its slot and leaves `spare` px below it */
export function fitNote(slot: HTMLElement, spare = 0): void {
  const note = slot.querySelector<HTMLElement>('.nt');
  const body = slot.querySelector<HTMLElement>('.nt-body');
  if (!note || !body) return;
  for (let size = parseFloat(getComputedStyle(body).fontSize); size >= 15 && note.offsetHeight > slot.clientHeight - spare; size -= 0.5) body.style.fontSize = `${size}px`;
  // Tractor paper comes in whole rows
  const page = slot.querySelector<HTMLElement>('.nt-printout .nt-sheet');
  if (page) page.style.height = `${Math.ceil(page.offsetHeight / 48) * 48}px`;
}
