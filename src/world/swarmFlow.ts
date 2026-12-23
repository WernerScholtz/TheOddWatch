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
 * The equations are solved exactly (envelope Cholesky). The cells are numbered in one
 * sweep from the far end of the floor, so the matrix is hardly wider than the roads are,
 * and lanes that pull a hundred times harder than the rest cost nothing extra. The
 * solve is time-sliced, so that placing a tower mid-wave never stalls a frame.
 */

export interface SwarmFlowProblem {
  cols: number;
  rows: number;
  /** 1 where aliens of this field's size can stand and still reach the core */
  open: (idx: number) => boolean;
  /** False where a ledge separates two neighbouring cells (0 west, 1 east, 2 north, 3 south) */
  linked: (idx: number, side: number) => boolean;
  /**
   * How easily flow passes a cell; only the ratios count. Where the road forks, more of it takes the easier
   * way. However steep the ratios, it never runs backwards or in circles: it always goes from spawn to core.
   */
  ease: (idx: number) => number;
  sinks: number[];
  /** One cell list per spawn; each spawn injects the same total flow */
  sources: number[][];
}

/** Share of the total inflow spread evenly over the floor, so no pocket is ever directionless */
const AMBIENT_FLOW = 0.18;
/** Matrix rows solved between two looks at the clock */
const ROWS_PER_CHECK = 32;

/** The equations of the field that is being solved. One at a time, so all fields share the memory. */
class FlowSystem {
  public owner: SwarmFlowField | null = null;
  /** Cell of each row, and row of each cell or -1 */
  public cells = new Int32Array(0);
  public slot = new Int32Array(0);
  public count = 0;
  public isSink = new Uint8Array(0);

  /** Lower triangle: every row from its first filled column to the diagonal, one after the other */
  private values = new Float64Array(0);
  private first = new Int32Array(0);
  /** Where column 0 of a row would be in `values` */
  private origin = new Int32Array(0);
  private flow = new Float64Array(0);
  private row = 0;

  public build(problem: SwarmFlowProblem): void {
    const { cols, rows, open, linked, ease, sinks, sources } = problem;
    const n = cols * rows;
    if (this.slot.length !== n) {
      this.slot = new Int32Array(n);
      this.cells = new Int32Array(n);
      this.isSink = new Uint8Array(n);
      this.first = new Int32Array(n);
      this.origin = new Int32Array(n);
      this.flow = new Float64Array(n);
    }
    const { slot, cells, isSink, first, origin } = this;
    isSink.fill(0);
    for (const s of sinks) isSink[s] = 1;
    const beside = (idx: number, side: number): number => {
      const c = idx % cols;
      if (side === 0 ? c === 0 : side === 1 ? c === cols - 1 : side === 2 ? idx < cols : idx >= n - cols) return -1;
      return linked(idx, side) ? idx + (side === 0 ? -1 : side === 1 ? 1 : side === 2 ? -cols : cols) : -1;
    };

    // Everything the core can drain, found outwards from it
    const FOUND = -2;
    slot.fill(-1);
    let count = 0;
    const find = (idx: number): void => {
      for (let side = 0; side < 4; side++) {
        const nb = beside(idx, side);
        if (nb < 0 || isSink[nb] || slot[nb] !== -1 || !open(nb)) continue;
        slot[nb] = FOUND;
        cells[count++] = nb;
      }
    };
    for (const s of sinks) find(s);
    for (let i = 0; i < count; i++) find(cells[i]);

    // Numbered in one sweep over the floor, from the far end: neighbours get numbers close together
    const found = cells.slice(0, count);
    const sweep: number[] = [];
    const swept = new Uint8Array(n);
    count = 0;
    for (let i = found.length - 1; i >= 0; i--) {
      if (swept[found[i]]) continue;
      swept[found[i]] = 1;
      sweep.push(found[i]);
      for (let at = sweep.length - 1; at < sweep.length; at++) {
        const idx = sweep[at];
        if (!isSink[idx]) {
          slot[idx] = count;
          cells[count++] = idx;
        }
        for (let side = 0; side < 4; side++) {
          const nb = beside(idx, side);
          if (nb < 0 || swept[nb] || (slot[nb] === -1 && !isSink[nb])) continue;
          swept[nb] = 1;
          sweep.push(nb);
        }
      }
    }
    this.count = count;

    let size = 0;
    for (let i = 0; i < count; i++) {
      let low = i;
      for (let side = 0; side < 4; side++) {
        const nb = beside(cells[i], side);
        if (nb >= 0 && slot[nb] >= 0 && slot[nb] < low) low = slot[nb];
      }
      first[i] = low;
      origin[i] = size - low;
      size += i - low + 1;
    }
    if (this.values.length < size) this.values = new Float64Array(Math.ceil(size * 1.2));
    else this.values.fill(0, 0, size);

    const usable = sources.map((group) => group.filter((idx) => slot[idx] >= 0)).filter((group) => group.length > 0);
    this.flow.fill((Math.max(1, usable.length) * AMBIENT_FLOW) / Math.max(1, count));
    for (const group of usable) for (const idx of group) this.flow[slot[idx]] += 1 / group.length;
    for (let i = 0; i < count; i++) {
      const own = ease(cells[i]);
      for (let side = 0; side < 4; side++) {
        const nb = beside(cells[i], side);
        if (nb < 0 || (slot[nb] < 0 && !isSink[nb])) continue;
        const w = (own + ease(nb)) * 0.5;
        this.values[origin[i] + i] += w;
        if (slot[nb] >= 0 && slot[nb] < i) this.values[origin[i] + slot[nb]] = -w;
      }
    }
    this.row = 0;
  }

  /** Works through the rows until done or out of time. Returns the solution, by row, once there is one. */
  public solve(deadline: number): Float64Array | null {
    const { values, first, origin, flow, count } = this;
    while (this.row < count) {
      const i = this.row++;
      const oi = origin[i];
      let square = values[oi + i];
      let rest = flow[i];
      for (let j = first[i]; j < i; j++) {
        const oj = origin[j];
        let v = values[oi + j];
        for (let k = Math.max(first[i], first[j]); k < j; k++) v -= values[oi + k] * values[oj + k];
        v /= values[oj + j];
        values[oi + j] = v;
        square -= v * v;
        rest -= v * flow[j];
      }
      const pivot = Math.sqrt(square);
      values[oi + i] = pivot;
      flow[i] = rest / pivot;
      if (this.row % ROWS_PER_CHECK === 0 && performance.now() >= deadline) return null;
    }
    for (let i = count - 1; i >= 0; i--) {
      const oi = origin[i];
      const v = flow[i] / values[oi + i];
      flow[i] = v;
      for (let k = first[i]; k < i; k++) flow[k] -= values[oi + k] * v;
    }
    return flow;
  }
}

const system = new FlowSystem();

export class SwarmFlowField {
  public dirty = true;
  public ready = false;
  /** Solved potential per cell: 0 at the core, higher towards the spawns, infinite off the floor */
  public potential = new Float64Array(0);

  private cols = 0;
  private rows = 0;
  private gradX = new Float32Array(0);
  private gradZ = new Float32Array(0);
  private valid = new Uint8Array(0);

  public invalidate(): void {
    this.dirty = true;
    if (this.underway) system.owner = null;
  }

  /** Half solved; starting on another field now would throw that work away */
  public get underway(): boolean {
    return system.owner === this;
  }

  /** Works until solved or `deadline` (performance.now ms). Returns true once published. */
  public solve(problem: SwarmFlowProblem, deadline: number): boolean {
    if (!this.underway) {
      system.build(problem);
      system.owner = this;
    }
    const solution = system.solve(deadline);
    if (!solution) return false;
    system.owner = null;
    this.publish(problem, solution);
    return true;
  }

  /** Freezes the solved potential into per-cell downhill gradients */
  private publish({ cols, rows, sinks, linked }: SwarmFlowProblem, solution: Float64Array): void {
    const n = cols * rows;
    if (n !== this.potential.length) {
      this.potential = new Float64Array(n);
      this.gradX = new Float32Array(n);
      this.gradZ = new Float32Array(n);
      this.valid = new Uint8Array(n);
    }
    this.cols = cols;
    this.rows = rows;
    const { potential, gradX, gradZ, valid } = this;
    potential.fill(Infinity);
    valid.fill(0);
    for (const s of sinks) potential[s] = 0;
    for (let i = 0; i < system.count; i++) potential[system.cells[i]] = solution[i];
    for (let i = 0; i < system.count; i++) {
      const idx = system.cells[i];
      const c = idx % cols;
      const here = potential[idx];
      const west = c > 0 && linked(idx, 0) ? potential[idx - 1] : Infinity;
      const east = c < cols - 1 && linked(idx, 1) ? potential[idx + 1] : Infinity;
      const north = idx >= cols && linked(idx, 2) ? potential[idx - cols] : Infinity;
      const south = idx < n - cols && linked(idx, 3) ? potential[idx + cols] : Infinity;
      // Beside a wall, keep only the component that leads away from it
      const slope = (low: number, high: number): number => {
        if (low < Infinity && high < Infinity) return (high - low) * 0.5;
        if (high < Infinity) return Math.min(0, high - here);
        return low < Infinity ? Math.max(0, here - low) : 0;
      };
      const gx = slope(west, east);
      const gz = slope(north, south);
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
