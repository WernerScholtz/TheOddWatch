import * as THREE from 'three';
import type { SurfaceTouch } from './drawnSurfaces';

export interface BellBody {
  /** Metres from where it hangs down to its mouth, and half the width of the mouth */
  drop: number;
  mouth: number;
  /** How far the clapper swings before it meets the bell (radians) */
  play: number;
}

const ray = new THREE.Raycaster();
const way = new THREE.Vector3();
const back = new THREE.Matrix4();
const BRONZE = new THREE.Color(0xa8792e);

/**
 * A bell on its crown, with a clapper on its own pin: two pendulums that meet. A shot rings it there and then, by how hard
 * it was. If that sets it swinging, the clapper stays behind, strikes, and is thrown back: so it goes on ringing by
 * itself, softer and softer, until nothing reaches the rim any more.
 */
export class Bell {
  private readonly at = new THREE.Vector2();
  private readonly speed = new THREE.Vector2();
  private readonly tongue = new THREE.Vector2();
  private readonly tongueSpeed = new THREE.Vector2();
  private readonly gap = new THREE.Vector2();
  private readonly pull: number;
  private loud = 0;
  private asleep = true;
  private clock = Math.random() * 9;

  constructor(
    private readonly object: THREE.Object3D,
    private readonly clapper: THREE.Object3D | null,
    readonly body: BellBody
  ) {
    this.pull = 9.8 / (body.drop * 0.8);
  }

  settle(dt: number): void {
    this.clock += dt;
    // The air of a hall is never quite still
    const draught = Math.sin(this.clock * 0.62) * 0.006;
    if (!this.asleep) {
      const { body } = this;
      const parts = Math.max(1, Math.ceil(Math.min(dt, 0.1) / 0.008));
      const step = Math.min(dt, 0.1) / parts;
      for (let i = 0; i < parts; i++) {
        this.speed.addScaledVector(this.at, -this.pull * step).multiplyScalar(1 - 0.16 * step);
        this.at.addScaledVector(this.speed, step);
        this.tongueSpeed.addScaledVector(this.tongue, -this.pull * 1.35 * step).multiplyScalar(1 - 0.3 * step);
        this.tongue.addScaledVector(this.tongueSpeed, step);
        this.gap.copy(this.tongue).sub(this.at);
        const far = this.gap.length();
        if (far <= body.play) continue;
        this.gap.multiplyScalar(1 / far);
        const meets = (this.tongueSpeed.x - this.speed.x) * this.gap.x + (this.tongueSpeed.y - this.speed.y) * this.gap.y;
        this.tongue.copy(this.at).addScaledVector(this.gap, body.play);
        if (meets <= 0) continue;
        this.tongueSpeed.addScaledVector(this.gap, -1.45 * meets);
        this.speed.addScaledVector(this.gap, 0.05 * meets);
        if (meets > 0.07) this.loud = Math.max(this.loud, Math.min(0.8, meets * 1.1));
      }
      this.asleep = this.speed.length() + this.at.length() * 2 + this.tongueSpeed.length() + this.tongue.length() * 2 < 0.004;
    }
    this.object.rotation.set(this.at.y + draught, 0, -this.at.x);
    this.clapper?.rotation.set(this.tongue.y + draught * 0.5, 0, -this.tongue.x);
  }

  /** Where a shot meets it: what is drawn, not a ball round it */
  hit(origin: THREE.Vector3, dir: THREE.Vector3, far: number): SurfaceTouch | null {
    const { drop, mouth } = this.body;
    this.middle(way);
    const reach = Math.hypot(drop * 0.6, mouth) + 0.1;
    way.sub(origin);
    const along = THREE.MathUtils.clamp(way.dot(dir), 0, far);
    if (way.addScaledVector(dir, -along).lengthSq() > reach * reach) return null;
    ray.set(origin, dir);
    ray.near = 0;
    ray.far = far;
    const h = ray.intersectObject(this.object, true)[0];
    if (!h?.face) return null;
    const normal = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    if (normal.dot(dir) > 0) normal.negate();
    return { point: h.point.clone(), normal, distance: h.distance, stuff: 'metal', color: BRONZE, drawn: true, moving: true };
  }

  /** `power` about 1 for a pistol, 8 for a grenade */
  strike(dir: THREE.Vector3, power: number): void {
    way.copy(dir).transformDirection(back.copy(this.object.matrixWorld).invert());
    // A ton of bronze hardly moves; the one on the wall of the bridge flies up
    const swing = Math.sqrt(this.pull);
    const j = (swing * 0.22 * power) / (1 + Math.pow(this.body.mouth * 3.2, 1.1));
    this.speed.x += way.x * j;
    this.speed.y += way.z * j;
    this.speed.clampLength(0, swing * 0.75);
    this.loud = Math.max(this.loud, Math.min(1, 0.34 + 0.16 * power));
    this.asleep = false;
  }

  /** Something goes off near it */
  blast(from: THREE.Vector3, radius: number, power: number): void {
    const to = this.middle(new THREE.Vector3()).sub(from);
    const gap = Math.max(0, to.length() - this.body.mouth);
    if (gap < radius) this.strike(to.normalize(), power * (1 - gap / radius));
  }

  /** How loud it has been struck since somebody last asked, 0 to 1 */
  rung(): number {
    const l = this.loud;
    this.loud = 0;
    return l;
  }

  middle(into: THREE.Vector3): THREE.Vector3 {
    return into.set(0, -this.body.drop * 0.6, 0).applyMatrix4(this.object.matrixWorld);
  }
}
