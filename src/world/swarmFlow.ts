/**
 * Potential-flow crowd steering.
 *
 * A shortest-path distance field sends every alien down the same few geodesics, so a
 * wide-open deck still turns into a single-file march. This solves a Poisson problem
 * instead: spawns inject "fluid", the core drains it, and walls/barricades are
 * impermeable. Following the flow downhill, aliens fan out over all the floor they
 * have, split across parallel crossings by width, and only bunch up where the
 * geometry (or the player's barricades) actually squeezes them.
 *
 * The solve is time-sliced (SOR, warm-started from the previous solution) so that
 * placing a tower mid-wave never stalls a frame.
 */

export interface SwarmFlowProblem {
  cols: number;
  rows: number;
  /** 1 where aliens of this field's size can stand and still reach the core */
  open: (idx: number) => boolean;
  /** False where a ledge separates two neighbouring cells (0 west, 1 east, 2 north, 3 south) */
  linked: (idx: number, side: number) => boolean;
  /** Relative pull of flow through a row (lane preference); 1 = neutral */
  rowWeight: (row: number) => number;
  sinks: number[];
  /** One cell list per spawn; each spawn injects the same total flow */
  sources: number[][];
}

/** Share of the total inflow spread evenly over the floor, so no pocket is ever directionless */
const AMBIENT_FLOW = 0.18;
/** Over-relaxation: high because the only fixed boundary is the small core drain */
const OMEGA = 1.985;
const TOLERANCE = 2e-4;
const MIN_SWEEPS = 60;
const MAX_SWEEPS = 1500;

export class SwarmFlowField {
  public dirty = true;
  public ready = false;

  private cols = 0;
  private rows = 0;
  private phi = new Float64Array(0);
  private work = new Float64Array(0);
  private gradX = new Float32Array(0);
  private gradZ = new Float32Array(0);
  private valid = new Uint8Array(0);

  // Linear system, rebuilt whenever the floor layout changes
  private cells = new Int32Array(0);
  private cellCount = 0;
  private neighbors = new Int32Array(0);
  private weights = new Float64Array(0);
  private source = new Float64Array(0);
  private built = false;
  private sweeps = 0;

  public invalidate(): void {
    this.dirty = true;
    this.built = false;
  }

  /** Iterates until converged or `deadline` (performance.now ms). Returns true once published. */
  public solve(problem: SwarmFlowProblem, deadline: number): boolean {
    if (!this.built) this.build(problem);
    const { cells, neighbors, weights, source, work, cellCount } = this;

    while (this.sweeps < MAX_SWEEPS) {
      let maxDelta = 0;
      let maxValue = 0;
      for (let i = 0; i < cellCount; i++) {
        const idx = cells[i];
        const o = i * 4;
        let sum = source[i];
        let total = 0;
        for (let k = 0; k < 4; k++) {
          const n = neighbors[o + k];
          if (n < 0) continue;
          const w = weights[o + k];
          sum += w * work[n];
          total += w;
        }
        if (total === 0) continue;
        const delta = OMEGA * (sum / total - work[idx]);
        work[idx] += delta;
        if (Math.abs(delta) > maxDelta) maxDelta = Math.abs(delta);
        if (work[idx] > maxValue) maxValue = work[idx];
      }
      this.sweeps++;
      if (this.sweeps >= MIN_SWEEPS && maxDelta <= maxValue * TOLERANCE) break;
      if ((this.sweeps & 7) === 0 && performance.now() >= deadline) return false;
    }

    this.publish();
    return true;
  }

  private build(problem: SwarmFlowProblem): void {
    const { cols, rows, open, linked, rowWeight, sinks, sources } = problem;
    const n = cols * rows;
    if (cols !== this.cols || rows !== this.rows) {
      this.cols = cols;
      this.rows = rows;
      this.phi = new Float64Array(n);
      this.work = new Float64Array(n);
      this.gradX = new Float32Array(n);
      this.gradZ = new Float32Array(n);
      this.valid = new Uint8Array(n);
      this.cells = new Int32Array(n);
      this.neighbors = new Int32Array(n * 4);
      this.weights = new Float64Array(n * 4);
      this.source = new Float64Array(n);
      this.ready = false;
    }

    const isSink = new Uint8Array(n);
    for (const s of sinks) {
      isSink[s] = 1;
      this.work[s] = 0;
    }

    const slot = new Int32Array(n).fill(-1);
    let count = 0;
    for (let idx = 0; idx < n; idx++) {
      if (!open(idx)) {
        this.work[idx] = 0;
        continue;
      }
      if (isSink[idx]) continue;
      slot[idx] = count;
      this.cells[count++] = idx;
    }
    this.cellCount = count;

    let spawnCount = 0;
    this.source.fill(0);
    for (const group of sources) {
      const usable = group.filter((idx) => slot[idx] >= 0);
      if (usable.length === 0) continue;
      spawnCount++;
      for (const idx of usable) this.source[slot[idx]] += 1 / usable.length;
    }
    const ambient = (Math.max(1, spawnCount) * AMBIENT_FLOW) / Math.max(1, count);

    for (let i = 0; i < count; i++) {
      const idx = this.cells[i];
      const c = idx % cols;
      const r = (idx - c) / cols;
      this.source[i] += ambient;
      const own = rowWeight(r);
      const o = i * 4;
      const adj = [c > 0 ? idx - 1 : -1, c < cols - 1 ? idx + 1 : -1, r > 0 ? idx - cols : -1, r < rows - 1 ? idx + cols : -1];
      for (let k = 0; k < 4; k++) {
        const nb = adj[k];
        const usable = nb >= 0 && (isSink[nb] === 1 || slot[nb] >= 0) && linked(idx, k);
        this.neighbors[o + k] = usable ? nb : -1;
        this.weights[o + k] = usable ? (own + rowWeight(Math.floor(nb / cols))) * 0.5 : 0;
      }
    }

    this.built = true;
    this.sweeps = 0;
  }

  /** Freezes the solved potential into per-cell downhill gradients */
  private publish(): void {
    const { cols, phi, gradX, gradZ, valid, neighbors } = this;
    phi.set(this.work);
    valid.fill(0);
    for (let i = 0; i < this.cellCount; i++) {
      const idx = this.cells[i];
      const o = i * 4;
      const here = phi[idx];
      const w = neighbors[o];
      const e = neighbors[o + 1];
      const n = neighbors[o + 2];
      const s = neighbors[o + 3];
      // Beside a wall, keep only the component that leads away from it
      let gx = 0;
      if (w >= 0 && e >= 0) gx = (phi[e] - phi[w]) * 0.5;
      else if (e >= 0) gx = Math.min(0, phi[e] - here);
      else if (w >= 0) gx = Math.max(0, here - phi[w]);
      let gz = 0;
      if (n >= 0 && s >= 0) gz = (phi[idx + cols] - phi[idx - cols]) * 0.5;
      else if (s >= 0) gz = Math.min(0, phi[s] - here);
      else if (n >= 0) gz = Math.max(0, here - phi[n]);
      const len = Math.hypot(gx, gz);
      if (len < 1e-12) continue;
      gradX[idx] = gx / len;
      gradZ[idx] = gz / len;
      valid[idx] = 1;
    }
    this.ready = true;
    this.dirty = false;
  }

  /**
   * Downhill direction at fractional cell coordinates (cell centres sit on integers),
   * blended bilinearly so paths curve smoothly. Null if the floor there is unsolved.
   * `usable` leaves out cells on another deck level.
   */
  public sample(fc: number, fr: number, usable: (idx: number) => boolean): { dx: number; dz: number } | null {
    if (!this.ready) return null;
    const c0 = Math.floor(fc);
    const r0 = Math.floor(fr);
    const tx = fc - c0;
    const tz = fr - r0;
    let x = 0;
    let z = 0;
    for (let dr = 0; dr <= 1; dr++) {
      const r = r0 + dr;
      if (r < 0 || r >= this.rows) continue;
      for (let dc = 0; dc <= 1; dc++) {
        const c = c0 + dc;
        if (c < 0 || c >= this.cols) continue;
        const idx = r * this.cols + c;
        if (!this.valid[idx] || !usable(idx)) continue;
        const w = (dc ? tx : 1 - tx) * (dr ? tz : 1 - tz);
        x -= this.gradX[idx] * w;
        z -= this.gradZ[idx] * w;
      }
    }
    const len = Math.hypot(x, z);
    return len > 1e-4 ? { dx: x / len, dz: z / len } : null;
  }
}
