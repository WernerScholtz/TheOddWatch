import * as THREE from 'three';

/** Stencilled bulkhead signs, 4 across and 8 down; `uv` picks one */
export const SIGN_COLS = 4;
export const SIGN_ROWS = 8;

type Sign = [title: string, sub: string, style: 'plate' | 'warn' | 'danger' | 'stencil'];

const SIGNS: Record<string, Sign[]> = {
  airlock: [
    ['BAY 01', 'FREIGHT RECEIVING', 'stencil'],
    ['BAY 02', 'BONDED STORES', 'stencil'],
    ['VACUUM', 'CHECK SEAL BEFORE CYCLING', 'danger'],
    ['20 T MAX', 'OVERHEAD LOAD', 'warn'],
  ],
  cryo: [
    ['CRYO 3', 'HYPERSLEEP BERTHS 041-080', 'plate'],
    ['QUIET', 'CREW SLEEPING', 'plate'],
    ['BIOHAZARD', 'QUARANTINE PROTOCOL 7', 'danger'],
    ['-196 C', 'LIQUID NITROGEN', 'warn'],
  ],
  smelter: [
    ['LINE 4', 'ORE REDUCTION', 'stencil'],
    ['HOT METAL', 'SUIT UP PAST THIS POINT', 'danger'],
    ['NO WATER', 'STEAM EXPLOSION RISK', 'warn'],
    ['POUR 2', 'KEEP CLEAR OF LADLE', 'stencil'],
  ],
  hydroponics: [
    ['GARDEN', 'DECK 5 / ARBORETUM', 'plate'],
    ['PEST LOG', 'REPORT ANYTHING THAT MOVES', 'warn'],
    ['WASH DOWN', 'SPORES ARE NOT A SNACK', 'plate'],
    ['UV LAMPS', 'EYE PROTECTION', 'warn'],
  ],
  commons: [
    ['MESS HALL', 'SHIFT B: 18:00', 'plate'],
    ['LAST CALL', 'THE DRY DOCK BAR', 'plate'],
    ['LOST DOG', 'ANSWERS TO BOLT', 'plate'],
    ['WET FLOOR', 'ASK PATCH', 'warn'],
  ],
  bridge: [
    ['COMMAND', 'AUTHORISED CREW ONLY', 'plate'],
    ['NAV', 'STELLAR CARTOGRAPHY', 'plate'],
    ['CLEARANCE 5', 'BADGE REQUIRED', 'danger'],
    ['COMMS', 'LONG RANGE ARRAY', 'plate'],
  ],
  xenocrypt: [
    ['VAULT', 'CONTAINMENT TIER ZERO', 'danger'],
    ['DO NOT', 'WAKE IT', 'danger'],
    ['SURVEY 9', 'ARTEFACT STORAGE', 'stencil'],
    ['NO ENTRY', 'BY ORDER OF THE CAPTAIN', 'danger'],
  ],
  atrium: [
    ['AEGIS IX', 'GRAND ATRIUM', 'plate'],
    ['MUSTER', 'STATION A', 'plate'],
    ['GALLERY', 'UPPER DECKS 7-9', 'plate'],
    ['REACTOR', 'NO UNSHIELDED ACCESS', 'danger'],
  ],
};

const COMMON: Sign[] = [
  ['DECK 04', 'USV AEGIS-IX', 'stencil'],
  ['DANGER', 'HIGH VOLTAGE 4 KV', 'danger'],
  ['CAUTION', 'AUTOMATIC SENTRIES IN USE', 'warn'],
  ['MAINT', 'CUSTODIAL ACCESS M-08', 'stencil'],
  ['EXIT', 'LIFEBOATS C-F', 'plate'],
  ['O2', 'EMERGENCY SUPPLY', 'plate'],
  ['CONDUIT 7', 'DO NOT STAND ON PIPES', 'warn'],
  ['FIRE POINT', 'HOSE + EXTINGUISHER', 'danger'],
  ['PRESSURE', 'DOOR FAILS SHUT', 'warn'],
  ['DECK 05', 'USV AEGIS-IX', 'stencil'],
  ['NO LONE', 'WORKING IN THIS SECTION', 'warn'],
  ['SECTION C', 'BULKHEAD 11', 'stencil'],
];

export function createSignAtlas(sectorId: string): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w * SIGN_COLS;
  canvas.height = h * SIGN_ROWS;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const own = SIGNS[sectorId] ?? SIGNS.atrium;
  const all = [...own, ...own, ...COMMON, ...own, ...COMMON].slice(0, SIGN_COLS * SIGN_ROWS);
  all.forEach(([title, sub, style], i) => {
    const x = (i % SIGN_COLS) * w;
    const y = Math.floor(i / SIGN_COLS) * h;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(3, 3, w - 6, h - 6);
    ctx.clip();
    const ink = style === 'warn' ? '#14130f' : style === 'plate' ? '#dfe7ea' : '#efe9dc';
    ctx.fillStyle = style === 'warn' ? '#d49a1e' : style === 'danger' ? '#8f1d16' : style === 'plate' ? '#1d2a33' : '#2b3136';
    ctx.fillRect(0, 0, w, h);
    if (style === 'warn' || style === 'danger') {
      ctx.fillStyle = style === 'warn' ? '#14130f' : '#efe9dc';
      ctx.fillRect(10, 86, w - 20, 3);
      if (style === 'warn') {
        for (let k = -2; k < 20; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 22, 0);
          ctx.lineTo(k * 22 + 11, 0);
          ctx.lineTo(k * 22 + 1, 14);
          ctx.lineTo(k * 22 - 10, 14);
          ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = 'rgba(223,231,234,0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, w - 20, h - 20);
    }
    ctx.fillStyle = ink;
    let size = 58;
    do {
      ctx.font = `800 ${size}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
      size -= 3;
    } while (ctx.measureText(title).width > w - 34 && size > 18);
    ctx.fillText(title, w / 2, 54);
    ctx.font = '700 14px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(sub, w / 2, 103, w - 26);
    // Chipped and scratched paint
    for (let k = 0; k < 70; k++) {
      const n = Math.abs(Math.sin(i * 91.7 + k * 12.9898) * 43758.5453) % 1;
      const m = Math.abs(Math.sin(i * 17.3 + k * 78.233) * 12543.123) % 1;
      ctx.fillStyle = `rgba(14,16,18,${0.18 + n * 0.4})`;
      ctx.fillRect(n * w, m * h, 1 + ((n * 97) % 5), 1 + ((m * 53) % 3));
    }
    ctx.restore();
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Four monochrome terminal read-outs side by side */
export function createScreenAtlas(ink: string): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w * 4;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#020604';
  ctx.fillRect(0, 0, canvas.width, h);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.font = '700 13px ui-monospace, Menlo, monospace';
  const pages: Array<(x: number) => void> = [
    (x) => {
      const lines = ['SOLARIS 9000 / DECK OPS', '', 'HULL INTEGRITY    61%', 'CREW AWAKE           0', 'CUSTODIANS ACTIVE    1', 'UNREGISTERED LIFE  ###', '', '> SEAL BULKHEADS Y/N', '> _'];
      lines.forEach((l, i) => ctx.fillText(l, x + 14, 26 + i * 18));
    },
    (x) => {
      // Motion tracker sweep
      for (let r = 1; r <= 4; r++) {
        ctx.beginPath();
        ctx.arc(x + w / 2, h - 16, r * 36, Math.PI, 0);
        ctx.globalAlpha = 0.5;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const [a, r] of [[0.9, 96], [1.3, 118], [1.5, 70], [2.2, 130]]) {
        ctx.beginPath();
        ctx.arc(x + w / 2 + Math.cos(-a) * r, h - 16 + Math.sin(-a) * r, 5, 0, 7);
        ctx.fill();
      }
      ctx.fillText('RANGE 19.4 M', x + 14, 22);
    },
    (x) => {
      ctx.fillText('LIFE SUPPORT', x + 14, 22);
      for (let k = 0; k < 11; k++) {
        const v = 24 + Math.abs(Math.sin(k * 1.9)) * 100;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x + 16 + k * 21, h - 18 - v, 13, v);
      }
      ctx.globalAlpha = 1;
    },
    (x) => {
      ctx.fillText('SPECIMEN BIO-RHYTHM', x + 14, 22);
      for (let row = 0; row < 3; row++) {
        ctx.beginPath();
        for (let k = 0; k < 228; k += 2) {
          const spike = k % (46 + row * 13) < 8 ? Math.sin(k * 1.4) * 22 : Math.sin(k * 0.2 + row) * 3;
          ctx.lineTo(x + 14 + k, 66 + row * 46 - spike);
        }
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    },
  ];
  pages.forEach((p, i) => p(i * w));
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, canvas.width, 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
