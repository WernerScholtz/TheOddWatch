import * as THREE from 'three';
import { FIELD, cells, clouds, fibres, fract, hash, look, mix, pick, speckle, step, strokes } from './coverings/kit';

/** What lies on every deck and what one sees of it from close by. Painted once for the whole game. */
export interface DeckGrime {
  /** 7.3 m across. Red dirt and wear, green scuffs of boots and dragged crates, blue ropes of resin, alpha dust */
  marks: THREE.Texture;
  /** 0.93 m across. Red and green slope of the fine grain, blue its tone, alpha crumbs */
  grain: THREE.Texture;
}

let made: DeckGrime | null = null;

function texture(data: Uint8Array, px: number, anisotropy: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data, px, px, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** Dirt, scuffs, resin and dust, laid over the whole deck by position */
function paintMarks(): THREE.Texture {
  const PX = 1024;
  const data = new Uint8Array(PX * PX * 4);
  const dirt = clouds(601, 5, 6);
  const dust = clouds(603, 14, 4);
  const lint = fibres(605, 60, 9);
  const bend = clouds(607, 5, 3);
  const web = cells(609, 13, 0.95);
  const skin = clouds(611, 30, 3);
  // Heels turn, crates go straight
  const heels = strokes(PX, 7.3, 260, 0.16, 0.009, 613, 2.4);
  const drags = strokes(PX, 7.3, 26, 1.7, 0.005, 615, 0.12);
  const nicks = strokes(PX, 7.3, 420, 0.07, 0.003, 617, 0.4);
  for (let y = 0, i = 0; y < PX; y++) {
    const v = y / PX;
    for (let x = 0; x < PX; x++, i++) {
      const u = x / PX;
      const p = i * 4;
      const du = (pick(bend, u, v) - 0.5) * 0.09;
      const dv = (pick(bend, u + 0.37, v + 0.61) - 0.5) * 0.09;
      // Resin sets in ropes that branch, with smaller ones between them
      const e = look(web.edge, u + du, v + dv);
      const rope = 1 - step(0, 0.34, e);
      const rib = Math.abs(fract(e * 5 + pick(bend, u, v) * 3) - 0.5) * 2;
      const crust = rope * 0.62 + rib * 0.16 * (1 - rope) + pick(skin, u, v) * 0.22;
      data[p] = pick(dirt, u, v) * 255;
      data[p + 1] = Math.min(1, heels[i] * 0.7 + drags[i] + nicks[i] * 0.6) * 255;
      data[p + 2] = Math.min(1, crust) * 255;
      data[p + 3] = mix(pick(dust, u, v), pick(lint, u, v), 0.3) * 255;
    }
  }
  return texture(data, PX, 4);
}

/** Pores, grit and hair scratches: what keeps a floor from looking like a blurred photograph at one metre */
function paintGrain(): THREE.Texture {
  const PX = 512;
  const data = new Uint8Array(PX * PX * 4);
  const fine = clouds(621, 60, 3);
  const mid = clouds(623, 18, 4);
  const grit = speckle(625);
  const hairs = strokes(PX, 0.93, 90, 0.16, 0.0009, 627, 0.3);
  const high = new Float32Array(PX * PX);
  const crumbs = new Float32Array(PX * PX);
  const wrap = PX - 1;
  for (let n = 0; n < 260; n++) {
    const cx = hash(n, 1, 629) * PX;
    const cy = hash(n, 2, 629) * PX;
    const r = 1 + hash(n, 3, 629) ** 3 * 3.4;
    for (let y = -5; y <= 5; y++) {
      for (let x = -5; x <= 5; x++) {
        const px = Math.floor(cx) + x;
        const py = Math.floor(cy) + y;
        const d = Math.hypot(px + 0.5 - cx, (py + 0.5 - cy) * (0.7 + hash(n, 4, 629) * 0.6)) / r;
        if (d < 1) crumbs[(py & wrap) * PX + (px & wrap)] = Math.sqrt(1 - d * d);
      }
    }
  }
  for (let i = 0; i < PX * PX; i++) {
    const u = (i & wrap) / PX;
    const v = (i / PX | 0) / PX;
    high[i] = pick(fine, u, v) * 0.5 + pick(mid, u, v) * 0.35 + grit[(v * FIELD | 0) * FIELD + (u * FIELD | 0)] * 0.15 - hairs[i] * 0.3 + crumbs[i] * 0.5;
  }
  for (let y = 0, i = 0; y < PX; y++) {
    const up = ((y - 1) & wrap) * PX;
    const down = ((y + 1) & wrap) * PX;
    for (let x = 0; x < PX; x++, i++) {
      const p = i * 4;
      const dx = high[y * PX + ((x + 1) & wrap)] - high[y * PX + ((x - 1) & wrap)];
      const dy = high[down + x] - high[up + x];
      data[p] = Math.min(255, Math.max(0, 128 - dx * 170));
      data[p + 1] = Math.min(255, Math.max(0, 128 - dy * 170));
      data[p + 2] = Math.min(1, Math.max(0, high[i])) * 255;
      data[p + 3] = crumbs[i] * 255;
    }
  }
  return texture(data, PX, 8);
}

/** Hands out the two textures, and paints them the first time */
export function deckGrime(): DeckGrime {
  return (made ??= { marks: paintMarks(), grain: paintGrain() });
}
