import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { applyWallWear } from '../graphics/surfaceWear';
import { SIGN_COLS, SIGN_ROWS, createScreenAtlas, createSignAtlas } from '../graphics/signage';
import { type SectorDef, sectorGridToWorld } from '../game/sectors';
import type { ShipSectorId } from '../types';
import { Kit, placeAt, seededRandom, tubeThrough } from './kit';
import type { WallAnchor } from './sectorArchitecture';
import type { SectorTerrain } from './terrain';

type Mat = 'paint' | 'metal' | 'glow' | 'screen' | 'sign' | 'resin';
type Item = (k: (mat: Mat, geo: THREE.BufferGeometry, m: THREE.Matrix4, color?: THREE.ColorRepresentation) => void, room: number) => void;

export interface SectorDressing {
  group: THREE.Group;
  overhead: THREE.Group;
  /** Steam leaks: world positions for ambient puffs and hisses */
  vents: Array<{ x: number; y: number; z: number; nx: number; nz: number }>;
}

type ItemName = 'intake' | 'lockers' | 'terminal' | 'cabinet' | 'pipes' | 'door' | 'barrels' | 'hose' | 'sign' | 'crates' | 'tanks' | 'bench' | 'resin';

/** What the crew bolted to the walls, by sector */
const MIX: Record<ShipSectorId, Partial<Record<ItemName, number>>> = {
  airlock: { intake: 2, lockers: 2, terminal: 2, cabinet: 2, pipes: 3, door: 2, barrels: 3, hose: 2, sign: 2, crates: 4 },
  cryo: { intake: 2, lockers: 2, terminal: 4, cabinet: 2, pipes: 2, door: 2, tanks: 5, hose: 1, sign: 2 },
  smelter: { intake: 4, terminal: 1, cabinet: 3, pipes: 6, door: 1, barrels: 4, hose: 2, sign: 2, crates: 2, tanks: 2 },
  hydroponics: { intake: 3, terminal: 2, cabinet: 1, pipes: 4, door: 1, barrels: 2, hose: 3, sign: 2, tanks: 4 },
  commons: { intake: 1, lockers: 4, terminal: 2, cabinet: 1, pipes: 1, door: 3, hose: 1, sign: 4, bench: 5 },
  bridge: { intake: 1, lockers: 2, terminal: 6, cabinet: 4, pipes: 1, door: 2, sign: 3, bench: 1 },
  xenocrypt: { intake: 2, terminal: 1, cabinet: 1, pipes: 2, crates: 2, sign: 2, resin: 7 },
  atrium: { intake: 2, lockers: 1, terminal: 3, cabinet: 2, pipes: 1, door: 3, sign: 3, bench: 4 },
};

const INK: Record<ShipSectorId, string> = {
  airlock: '#ffb347', cryo: '#8fe6ff', smelter: '#ff9340', hydroponics: '#8dffb0',
  commons: '#ff9ad8', bridge: '#8fd0ff', xenocrypt: '#c9a0ff', atrium: '#ffdf9a',
};

/** Bolts everyday ship clutter to the bays between wall ribs and strings pipes and cables overhead */
export function buildSectorDressing(
  tex: TextureLibrary,
  sector: SectorDef,
  terrain: SectorTerrain,
  bays: WallAnchor[],
  /** World positions of the breaches; bays nearby are swallowed by resin */
  breaches: Array<{ x: number; z: number }>,
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
): SectorDressing {
  const group = new THREE.Group();
  group.name = `SectorDressing_${sector.id}`;
  const overhead = new THREE.Group();
  const rnd = seededRandom(sector.index * 57 + 23);
  const pick = <T,>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const accent = new THREE.Color(sector.accentColor);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
  const thin = new THREE.CylinderGeometry(1, 1, 1, 8);
  const ring = new THREE.TorusGeometry(1, 0.13, 6, 18);
  const ball = new THREE.SphereGeometry(1, 12, 8);
  const plane = new THREE.PlaneGeometry(1, 1);
  const flat: THREE.BufferGeometry[] = [plane, box, cyl, thin, ring, ball];
  const signGeo = (i: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(1, 1);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const c = i % SIGN_COLS;
    const r = Math.floor(i / SIGN_COLS) % SIGN_ROWS;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (c + uv.getX(k)) / SIGN_COLS, 1 - (r + 1 - uv.getY(k)) / SIGN_ROWS);
    flat.push(g);
    return g;
  };
  const screenGeo = (i: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(1, 1);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, ((i % 4) + uv.getX(k)) / 4);
    flat.push(g);
    return g;
  };
  const tube = (pts: Array<[number, number, number]>, r0: number, r1 = r0, seg = 10): THREE.BufferGeometry => {
    const g = tubeThrough(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), r0, r1, seg, 6);
    flat.push(g);
    return g;
  };

  const HERE = new THREE.Matrix4();
  const vents: SectorDressing['vents'] = [];
  const IRON = 0x23292f;
  const STEEL = 0x59636d;
  const PALE = 0x8e979c;
  const PAINTS = [0x6b4a22, 0x2f4a58, 0x4a5230, 0x6a2f26, 0x3a4048];

  // Local frame: X along the wall, Y up from the deck, Z out of the wall
  const items: Record<ItemName, Item> = {
    intake: (k) => {
      const y = 1.15;
      k('metal', box, placeAt(0, y, 0.12, 2.9, 1.7, 0.24), IRON);
      k('metal', box, placeAt(0, y, 0.2, 2.5, 1.32, 0.2), 0x050607);
      for (let i = 0; i < 7; i++) k('metal', box, placeAt(0, y - 0.54 + i * 0.18, 0.3, 2.5, 0.05, 0.16, 0.6), STEEL);
      for (const x of [-1.32, 1.32]) for (const dy of [-0.72, 0.72]) k('metal', thin, placeAt(x, y + dy, 0.25, 0.05, 0.05, 0.05, Math.PI / 2), PALE);
    },
    lockers: (k) => {
      const n = 4 + Math.floor(rnd() * 2);
      const paint = pick(PAINTS);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.72;
        const ajar = rnd() < 0.2;
        k('paint', box, placeAt(x, 1.14, 0.24, 0.7, 2.2, 0.48), ajar ? 0x0a0c0e : paint);
        k('paint', box, placeAt(ajar ? x - 0.3 : x, 1.16, ajar ? 0.78 : 0.5, 0.64, 2.06, 0.05, 0, ajar ? -1.15 : 0), paint);
        if (!ajar) {
          for (let s = 0; s < 3; s++) k('metal', box, placeAt(x, 1.86 + s * 0.09, 0.53, 0.36, 0.03, 0.02), 0x0b0d0f);
          k('metal', box, placeAt(x + 0.22, 1.1, 0.55, 0.05, 0.2, 0.05), PALE);
        }
      }
      k('metal', box, placeAt(0, 0.05, 0.25, n * 0.72 + 0.06, 0.1, 0.52), IRON);
    },
    terminal: (k) => {
      k('metal', box, placeAt(0, 1.62, 0.16, 1.9, 1.3, 0.32), IRON);
      k('screen', screenGeo(Math.floor(rnd() * 4)), placeAt(-0.28, 1.72, 0.335, 1.16, 0.86));
      k('metal', box, placeAt(0, 0.98, 0.42, 1.9, 0.1, 0.62, 0.22), STEEL);
      k('metal', box, placeAt(0, 0.5, 0.2, 0.7, 0.96, 0.34), IRON);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) k('paint', box, placeAt(-0.62 + c * 0.155, 1.05 - r * 0.028, 0.32 + r * 0.13, 0.11, 0.04, 0.09, 0.22), r === 1 && c === 7 ? 0xa03020 : 0x9aa2a0);
      for (let i = 0; i < 5; i++) k('glow', box, placeAt(0.6 + (i % 2) * 0.17, 2.05 - Math.floor(i / 2) * 0.2, 0.335, 0.07, 0.07, 0.03), i === 1 ? 0xff3018 : i === 3 ? 0x40ff70 : accent);
      k('metal', tube([[0.82, 2.2, 0.2], [1.3, 2.9, 0.22], [1.2, 3.8, 0.1]], 0.04), HERE, 0x111417);
    },
    cabinet: (k) => {
      k('paint', box, placeAt(0, 1.3, 0.24, 1.3, 2.0, 0.48), 0x59635f);
      k('metal', box, placeAt(0, 1.3, 0.49, 1.14, 1.84, 0.03), 0x474f4c);
      k('metal', box, placeAt(0.44, 1.3, 0.52, 0.06, 0.34, 0.06), PALE);
      k('sign', signGeo(rnd() < 0.5 ? 9 : 14), placeAt(-0.05, 1.86, 0.512, 0.74, 0.37));
      k('glow', box, placeAt(-0.4, 0.72, 0.51, 0.06, 0.06, 0.02), 0x40ff70);
      for (const x of [-0.36, -0.12, 0.14, 0.38]) {
        k('metal', tube([[x, 2.28, 0.24], [x * 1.4, 2.8, 0.3 + rnd() * 0.12], [x * 2.6 + 0.4, 3.5, 0.2], [x * 3 + 0.5, 4.3, 0.06]], 0.045), HERE, pick([0x16191c, 0x2b1712, 0x16202a]));
      }
    },
    pipes: (k, room) => {
      const h = Math.min(room - 0.2, 7.5);
      const n = 3 + Math.floor(rnd() * 3);
      let x = -n * 0.2;
      for (let i = 0; i < n; i++) {
        const r = 0.09 + rnd() * 0.15;
        x += r + 0.05;
        const c = pick([STEEL, 0x6b5138, IRON, 0x55605a, 0x7a2f22]);
        k('metal', cyl, placeAt(x, h / 2, 0.12 + r, r, h, r), c);
        for (const y of [0.35, 2.2, 4.4, 6.6]) if (y < h) k('metal', cyl, placeAt(x, y, 0.12 + r, r + 0.045, 0.1, r + 0.045), IRON);
        if (r > 0.17) {
          k('paint', ring, placeAt(x, 1.35, 0.2 + r * 2 + 0.16, 0.24, 0.24, 0.24), 0x9c2a1c);
          k('metal', thin, placeAt(x, 1.35, 0.1 + r * 2 + 0.08, 0.04, 0.26, 0.04, Math.PI / 2), PALE);
          k('metal', box, placeAt(x, 1.35, 0.2 + r * 2 + 0.16, 0.44, 0.04, 0.04), 0x9c2a1c);
        }
        x += r;
      }
    },
    door: (k, room) => {
      if (room < 4) return items.sign(k, room);
      k('metal', box, placeAt(0, 1.75, 0.1, 3.7, 3.5, 0.2), IRON);
      for (const s of [-1, 1]) {
        k('paint', box, placeAt(s * 0.72, 1.6, 0.17, 1.4, 3.0, 0.16), 0x4d565c);
        k('metal', box, placeAt(s * 0.72, 1.0, 0.27, 1.0, 0.09, 0.06), STEEL);
        k('metal', box, placeAt(s * 0.72, 2.3, 0.27, 1.0, 0.09, 0.06), STEEL);
        k('paint', box, placeAt(s * 1.66, 1.75, 0.24, 0.22, 3.4, 0.16), 0xb58a1c);
        for (let i = 0; i < 5; i++) k('paint', box, placeAt(s * 1.66, 0.4 + i * 0.7, 0.325, 0.225, 0.2, 0.01, 0, 0, 0.5), 0x101214);
      }
      k('metal', box, placeAt(0, 3.42, 0.24, 3.7, 0.36, 0.3), STEEL);
      k('glow', box, placeAt(0, 3.42, 0.4, 0.9, 0.1, 0.03), 0xff2a14);
      k('sign', signGeo(Math.floor(rnd() * 4)), placeAt(0.72, 1.66, 0.262, 0.86, 0.43));
    },
    barrels: (k) => {
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.86 + rnd() * 0.1;
        const c = pick(PAINTS);
        const z = 0.44 + rnd() * 0.12;
        k('paint', cyl, placeAt(x, 0.52, z, 0.36, 1.02, 0.36), c);
        for (const y of [0.06, 0.36, 0.7, 1.0]) k('metal', cyl, placeAt(x, y, z, 0.385, 0.05, 0.385), IRON);
      }
    },
    hose: (k) => {
      k('paint', box, placeAt(0, 1.4, 0.13, 1.15, 1.15, 0.26), 0x7a1c14);
      for (const r of [0.42, 0.33, 0.24]) k('paint', ring, placeAt(0, 1.4, 0.3, r, r, 0.5), 0x9a8a68);
      k('metal', thin, placeAt(0, 1.4, 0.32, 0.12, 0.16, 0.12, Math.PI / 2), PALE);
      k('paint', cyl, placeAt(0.95, 1.05, 0.2, 0.13, 0.7, 0.13), 0xa02418);
      k('metal', thin, placeAt(0.95, 1.48, 0.2, 0.05, 0.16, 0.05), 0x111111);
      k('sign', signGeo(15), placeAt(0, 2.28, 0.04, 0.9, 0.45));
    },
    sign: (k) => {
      const i = Math.floor(rnd() * 28);
      k('metal', box, placeAt(0, 2.0, 0.03, 2.1, 1.06, 0.06), IRON);
      k('sign', signGeo(i), placeAt(0, 2.0, 0.07, 1.98, 0.99));
    },
    crates: (k) => {
      const stack: Array<[number, number, number]> = [[-0.75, 0, 0.9], [0.35, 0, 1.0], [-0.3, 1, 0.8]];
      for (const [x, lvl, s] of stack.slice(0, 2 + Math.floor(rnd() * 2))) {
        const y = lvl === 0 ? s / 2 : 1.36;
        const yaw = (rnd() - 0.5) * 0.3;
        const c = pick(PAINTS);
        k('paint', box, placeAt(x, y, 0.62, s, s, s * 0.92, 0, yaw), c);
        for (const e of [-1, 1]) {
          k('metal', box, placeAt(x, y + e * s * 0.46, 0.62, s + 0.05, 0.08, s * 0.92 + 0.05, 0, yaw), IRON);
        }
      }
    },
    tanks: (k) => {
      for (const x of [-0.6, 0.6]) {
        k('paint', cyl, placeAt(x, 1.35, 0.52, 0.44, 1.9, 0.44), x < 0 ? 0xa9b2b4 : 0x788488);
        k('paint', ball, placeAt(x, 2.3, 0.52, 0.44, 0.3, 0.44), 0x9aa4a6);
        k('metal', box, placeAt(x, 0.9, 0.3, 0.98, 0.08, 0.6), IRON);
        k('metal', box, placeAt(x, 1.9, 0.3, 0.98, 0.08, 0.6), IRON);
        k('metal', cyl, placeAt(x, 0.22, 0.52, 0.34, 0.44, 0.34), IRON);
        k('glow', box, placeAt(x, 1.42, 0.965, 0.06, 0.6, 0.02), accent);
      }
      k('metal', tube([[-0.6, 2.56, 0.5], [0, 2.95, 0.5], [0.6, 2.56, 0.5]], 0.05), HERE, STEEL);
      k('metal', tube([[0.6, 2.56, 0.5], [0.9, 3.2, 0.3], [0.9, 4.2, 0.08]], 0.05), HERE, STEEL);
    },
    bench: (k) => {
      k('paint', box, placeAt(0, 0.5, 0.42, 3.0, 0.12, 0.7), 0x4a3a30);
      k('paint', box, placeAt(0, 0.98, 0.12, 3.0, 0.62, 0.12, -0.1), 0x4a3a30);
      for (const x of [-1.25, 0, 1.25]) k('metal', box, placeAt(x, 0.24, 0.4, 0.09, 0.46, 0.6), IRON);
      k('sign', signGeo(Math.floor(rnd() * 8)), placeAt(0, 2.15, 0.04, 1.7, 0.85));
    },
    resin: (k, room) => {
      const h = Math.min(room, 6.5);
      const n = 5 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const x = -2.5 + (i / (n - 1)) * 5 + (rnd() - 0.5) * 0.5;
        const top = h * (0.55 + rnd() * 0.45);
        const lean = (rnd() - 0.5) * 1.6;
        const out = 0.16 + rnd() * 0.4;
        k('resin', tube([[x + lean * 0.3, -0.15, out + 0.6], [x, top * 0.22, out * 0.7], [x + lean * 0.5, top * 0.62, out * 0.5], [x + lean, top, 0]], 0.2 + rnd() * 0.16, 0.05, 14), HERE, 0xffffff);
      }
      for (let i = 0; i < 4; i++) {
        const y = 0.6 + rnd() * (h - 1.5);
        k('resin', tube([[-2.7, y, 0.05], [-0.8, y + (rnd() - 0.5) * 1.6, 0.22], [1, y + (rnd() - 0.5) * 1.6, 0.2], [2.7, y + rnd() * 0.8, 0.05]], 0.12, 0.08, 12), HERE, 0xffffff);
      }
      for (let i = 0; i < 4; i++) {
        const s = 0.25 + rnd() * 0.5;
        k('resin', ball, placeAt((rnd() - 0.5) * 4.4, rnd() * h * 0.7, 0.02, s, s * 1.3, s * 0.6), 0xffffff);
      }
    },
  };

  // ---------------------------------------------------------------- fill the bays
  const kit = new Kit<Mat>();
  const deckNames: ItemName[] = Object.entries(MIX[sector.id as ShipSectorId]).flatMap(([n, w]) => Array<ItemName>(w ?? 0).fill(n as ItemName));
  let last: ItemName | null = null;
  const [coreC, coreR] = sector.coreTiles[0];
  const [coreX, coreZ] = sectorGridToWorld(sector, coreC, coreR);
  for (const a of bays) {
    const room = a.topY - a.baseY;
    if (room < 3.3 || !terrain.isWalkable(a.x + a.nx * 0.9, a.z + a.nz * 0.9)) continue;
    // Needs a flat stretch of deck to stand on
    const along: [number, number] = [a.nz, -a.nx];
    const flatDeck = [-2, 2].every((s) => {
      const x = a.x + along[0] * s + a.nx * 0.9;
      const z = a.z + along[1] * s + a.nz * 0.9;
      return terrain.isWalkable(x, z) && Math.abs(terrain.heightAt(x, z) - a.baseY) < 0.1;
    });
    if (!flatDeck) continue;
    const hive = Math.min(...breaches.map((b) => Math.hypot(b.x - a.x, b.z - a.z)));
    if (hive < 5.5) continue;
    let name: ItemName;
    if (hive < 15) name = 'resin';
    else {
      if (rnd() < 0.16) continue;
      if (Math.hypot(a.x - coreX, a.z - coreZ) < 6) continue;
      do name = pick(deckNames);
      while (name === last && deckNames.length > 1);
    }
    last = name;
    const frame = placeAt(a.x, a.baseY, a.z, 1, 1, 1, 0, Math.atan2(a.nx, a.nz), 0);
    items[name]((mat, geo, m, color) => kit.add(mat, geo, frame.clone().multiply(m), color), room);
    if ((name === 'pipes' || name === 'intake') && rnd() < 0.4) vents.push({ x: a.x + a.nx * 0.5, y: a.baseY + 1.2, z: a.z + a.nz * 0.5, nx: a.nx, nz: a.nz });
  }

  // ---------------------------------------------------------------- overhead: mains, ducts, hanging cables
  const over = new Kit<Mat>(72);
  const ceil = terrain.ceilingY;
  const runs = sector.isFinale ? 4 : 7;
  for (let i = 0; i < runs; i++) {
    const alongX = i % 2 === 0;
    const span = alongX ? terrain.halfW * 2 : terrain.halfD * 2;
    const off = ((i + 0.5) / runs - 0.5) * (alongX ? terrain.halfD : terrain.halfW) * 1.8 + (rnd() - 0.5) * 6;
    const y = ceil - 2.1 - rnd() * 0.9 - (alongX ? 0 : 0.9);
    const r = 0.34 + rnd() * 0.42;
    const put = (d: number, geo: THREE.BufferGeometry, w: number, len: number, color: number) =>
      over.add('metal', geo, alongX ? placeAt(d, y, off, w, len, w, 0, 0, Math.PI / 2) : placeAt(off, y, d, w, len, w, Math.PI / 2), color);
    const seg = 12;
    const color = pick([0x4a5259, 0x5c4a38, 0x3a444c]);
    for (let d = -span / 2; d < span / 2; d += seg) {
      put(d + seg / 2, cyl, r, seg, color);
      put(d, cyl, r + 0.1, 0.3, 0x22282d);
    }
    const r2 = r * 0.45;
    for (let d = -span / 2; d < span / 2; d += seg * 2) {
      over.add('metal', thin, alongX ? placeAt(d + seg, y + 0.35, off + r + 0.4, r2, seg * 2, r2, 0, 0, Math.PI / 2) : placeAt(off + r + 0.4, y + 0.35, d + seg, r2, seg * 2, r2, Math.PI / 2), 0x6a4a32);
    }
  }
  const hanging = sector.isFinale ? 34 : 46;
  for (let i = 0, guard = 0; i < hanging && guard < 600; guard++) {
    const x = (rnd() - 0.5) * terrain.halfW * 1.9;
    const z = (rnd() - 0.5) * terrain.halfD * 1.9;
    if (!terrain.isWalkable(x, z) || terrain.ceilingAt(x, z) < ceil) continue;
    i++;
    const drop = Math.min(ceil - terrain.heightAt(x, z) - 6.4, 2 + rnd() * (ceil * 0.45));
    if (drop < 1) continue;
    const mat: Mat = sector.id === 'xenocrypt' || sector.id === 'hydroponics' ? 'resin' : 'metal';
    const color = sector.id === 'hydroponics' ? 0x9fe08a : mat === 'resin' ? 0xffffff : 0x14181c;
    if (rnd() < 0.55) {
      const dx = (rnd() - 0.5) * 10;
      const dz = (rnd() - 0.5) * 10;
      over.add(mat, tube([[x, ceil, z], [x + dx * 0.5, ceil - drop * 0.7, z + dz * 0.5], [x + dx, ceil, z + dz]], 0.05 + rnd() * 0.05, undefined, 14), placeAt(0, 0, 0), color);
    } else {
      over.add(mat, tube([[x, ceil, z], [x + 0.2, ceil - drop * 0.5, z - 0.1], [x + (rnd() - 0.5), ceil - drop, z]], 0.06, mat === 'resin' ? 0.015 : 0.05, 8), placeAt(0, 0, 0), color);
      if (mat === 'metal') over.add('metal', ring, placeAt(x, ceil - drop - 0.3, z, 0.24, 0.32, 0.3, 0, rnd() * 3), 0x8a6a1c);
    }
  }

  // ---------------------------------------------------------------- materials
  const keep = <M extends THREE.Material>(m: M): M => {
    track.mat(m);
    return m;
  };
  const paint = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.18 }));
  const metal = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.78 }));
  applyWallWear(paint, tex.noise, 0.95);
  applyWallWear(metal, tex.noise, 0.8);
  const signs = createSignAtlas(sector.id);
  const screens = createScreenAtlas(INK[sector.id as ShipSectorId]);
  track.tex(signs);
  track.tex(screens);
  const signMat = keep(new THREE.MeshStandardMaterial({ map: signs, roughness: 0.7, metalness: 0.1 }));
  applyWallWear(signMat, tex.noise, 0.6);
  const mats: Record<Mat, THREE.Material> = {
    paint,
    metal,
    glow: keep(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) })),
    screen: keep(new THREE.MeshBasicMaterial({ map: screens, color: new THREE.Color(1.35, 1.35, 1.35) })),
    sign: signMat,
    resin: keep(createResinMaterial(tex)),
  };
  kit.build(mats, group, track.geo, { castShadow: ['paint', 'metal', 'resin'] });
  over.build(mats, overhead, track.geo);
  for (const g of flat) g.dispose();
  return { group, overhead, vents };
}

/** Secreted resin: near-black, ribbed and wet */
export function createResinMaterial(tex: TextureLibrary): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: tex.obsidianChitin.map,
    normalMap: tex.obsidianChitin.normalMap,
    normalScale: new THREE.Vector2(1.6, 1.6),
    color: 0x9a8f86,
    vertexColors: true,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.16,
  });
}
