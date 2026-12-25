import type { SectorTerrain } from '../terrain';
import { type ChainSegment, buildChains } from '../wallChains';

/** A stretch of an edge one could fall over, for parapets and railings: metres, `nx`, `nz` points out over the drop */
export interface Ledge {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Height of the deck in the middle, and how much it rises from the left end to the right, seen from the deck looking out */
  y: number;
  rise: number;
  /** Length, measured flat */
  w: number;
  /** How far down it goes */
  drop: number;
  /** Water or worse below, not another street */
  pit: boolean;
  /** Counted along its edge, from 0; `last` is the end of it or a corner */
  index: number;
  last: boolean;
}

/** Cuts every edge with more than `min` metres below it into pieces of about `length` metres, corners left whole */
export function ledges(terrain: SectorTerrain, length: number, min = 1.1): Ledge[] {
  const out: Ledge[] = [];
  const faces = terrain.faces.filter((f) => (f.kind === 'cliff' || f.kind === 'pit') && Math.max(f.t0 - f.b0, f.t1 - f.b1) > min);
  for (const chain of buildChains(faces, () => null)) {
    let run: ChainSegment[] = [];
    const flush = (): void => {
      if (run.length > 0) cut(run);
      run = [];
    };
    for (const s of chain.segments) {
      const p = run[run.length - 1];
      if (p) {
        const bend = p.face.nx * s.face.nx + p.face.nz * s.face.nz;
        if (bend < 0.86 || Math.abs(p.face.t1 - s.face.t0) > 0.5 || p.face.kind !== s.face.kind) flush();
      }
      run.push(s);
    }
    flush();
  }
  return out;

  function cut(run: ChainSegment[]): void {
    const from = run[0].a.s;
    const total = run[run.length - 1].b.s - from;
    if (total < 0.5) return;
    const n = Math.max(1, Math.round(total / length));
    const at = (s: number): { x: number; z: number; y: number; low: number } => {
      const g = run.find((q) => q.b.s >= s - 1e-6) ?? run[run.length - 1];
      const u = Math.min(1, Math.max(0, (s - g.a.s) / Math.max(1e-6, g.b.s - g.a.s)));
      const f = g.face;
      return { x: g.a.x + (g.b.x - g.a.x) * u, z: g.a.z + (g.b.z - g.a.z) * u, y: f.t0 + (f.t1 - f.t0) * u, low: f.b0 + (f.b1 - f.b0) * u };
    };
    for (let i = 0; i < n; i++) {
      const [a, b] = [at(from + (total * i) / n), at(from + (total * (i + 1)) / n)];
      const w = Math.hypot(b.x - a.x, b.z - a.z);
      if (w < 0.2) continue;
      const g = run.find((q) => q.b.s >= from + (total * (i + 0.5)) / n - 1e-6)!;
      let [nx, nz] = [(b.z - a.z) / w, -(b.x - a.x) / w];
      const flip = nx * g.face.nx + nz * g.face.nz < 0;
      if (flip) [nx, nz] = [-nx, -nz];
      out.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx, nz, y: (a.y + b.y) / 2, rise: flip ? a.y - b.y : b.y - a.y, w, drop: (a.y + b.y) / 2 - (a.low + b.low) / 2, pit: g.face.kind === 'pit', index: i, last: i === n - 1 });
    }
  }
}
