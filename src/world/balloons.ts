import * as THREE from 'three';

/** A ball of air in the axes of the model: x, y, z, radius */
export type AirBall = [number, number, number, number];

export interface AirBody {
  /** Metres from the knot to the middle */
  up: number;
  /** What a shot meets, roughly */
  balls: readonly AirBall[];
}

const local = new THREE.Vector3();
const way = new THREE.Vector3();
const back = new THREE.Matrix4();

/**
 * Something full of air on a rope. A shot does it no harm: it goes in, the seam closes behind it, and the whole thing
 * nods on its rope and quivers. It never stops a shot, so nothing in the game depends on it.
 */
export class Balloon {
  /** How far the middle has been pushed off its place, in metres along its own X and Z, and how fast it moves */
  private readonly off = new THREE.Vector2();
  private readonly speed = new THREE.Vector2();
  private quiver = 0;
  private since = 9;

  constructor(
    private readonly object: THREE.Object3D,
    private readonly body: AirBody
  ) {}

  /** Called after the balloon has been put where the air of the street wants it */
  settle(dt: number): void {
    const step = Math.min(dt, 0.05);
    const [k, drag] = [2.6, 0.7];
    this.speed.x += (-k * this.off.x - drag * this.speed.x) * step;
    this.speed.y += (-k * this.off.y - drag * this.speed.y) * step;
    this.off.addScaledVector(this.speed, step);
    this.object.rotation.x += this.off.y / this.body.up;
    this.object.rotation.z -= this.off.x / this.body.up;
    this.since += step;
    this.quiver *= Math.exp(-2.4 * step);
    const q = this.quiver > 0.0004 ? Math.sin(this.since * 19) * this.quiver : 0;
    this.object.scale.set(1 + q, 1 - q * 0.7, 1 + q);
  }

  /** How far along `dir` a shot meets it, or -1 */
  hit(from: THREE.Vector3, dir: THREE.Vector3, far: number): number {
    back.copy(this.object.matrixWorld).invert();
    local.copy(from).applyMatrix4(back);
    way.copy(dir).transformDirection(back);
    let best = -1;
    for (const [x, y, z, r] of this.body.balls) {
      const [ox, oy, oz] = [x - local.x, y - local.y, z - local.z];
      const along = ox * way.x + oy * way.y + oz * way.z;
      const deep = r * r - (ox * ox + oy * oy + oz * oz - along * along);
      if (deep < 0) continue;
      const t = along - Math.sqrt(deep);
      if (t >= 0 && t <= far && (best < 0 || t < best)) best = t;
    }
    return best;
  }

  /** `power` about 1 for a pistol, 6 for a grenade */
  push(dir: THREE.Vector3, power: number): void {
    way.copy(dir).transformDirection(back.copy(this.object.matrixWorld).invert());
    this.speed.x += way.x * power * 0.55;
    this.speed.y += way.z * power * 0.55;
    // It cannot be pushed over: the rope gives this much and no more
    this.speed.clampLength(0, 3.8);
    this.quiver = Math.min(0.05, this.quiver + 0.008 * power);
    this.since = 0;
  }

  /** Something goes off at `at`: how hard this one feels it, 0 when it is out of reach */
  blast(at: THREE.Vector3, reach: number, power: number): number {
    const [x, y, z, r] = this.body.balls[0];
    local.set(x, y, z).applyMatrix4(this.object.matrixWorld);
    const gap = Math.max(0, local.distanceTo(at) - r);
    if (gap > reach) return 0;
    const felt = power * (1 - gap / reach);
    this.push(local.sub(at).normalize().clone(), felt);
    return felt;
  }
}
