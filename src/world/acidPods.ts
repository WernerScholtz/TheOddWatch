import * as THREE from 'three';

/**
 * Shootable glowing hive acid pods hanging from ceilings and stalks.
 * Each pod keeps its live sac mesh separate from the static stalk so shooting
 * or blasting it bursts the sac and drops a caustic acid pool on the floor below.
 */

export interface AcidPodSpec {
  /** Local offset from the sac attachment point to the center of the bulbous sac */
  center: [number, number, number];
  /** Generous hit-sphere radius in metres */
  radius: number;
  /** Glow colour of the sac (amber-yellow vs violet) */
  color: number;
  /** Radius of the caustic acid pool splashed onto the floor beneath */
  poolRadius: number;
}

export class AcidPod {
  /** World center of the hanging sac, for fast ray and blast tests */
  readonly worldPos = new THREE.Vector3();
  readonly radius: number;
  readonly color: number;
  readonly poolRadius: number;
  burst = false;

  private regrow = 1;
  private readonly baseScale = new THREE.Vector3();

  constructor(
    private readonly holder: THREE.Object3D,
    spec: AcidPodSpec
  ) {
    this.radius = spec.radius;
    this.color = spec.color;
    this.poolRadius = spec.poolRadius;
    this.baseScale.copy(holder.scale);
    holder.updateMatrixWorld(true);
    this.worldPos.set(spec.center[0], spec.center[1], spec.center[2]).applyMatrix4(holder.matrixWorld);
  }

  /** Ray-sphere hit test against the intact hanging sac; returns distance t or -1 */
  hit(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number {
    if (this.burst) return -1;
    const ox = this.worldPos.x - origin.x;
    const oy = this.worldPos.y - origin.y;
    const oz = this.worldPos.z - origin.z;
    const along = ox * dir.x + oy * dir.y + oz * dir.z;
    if (along < -this.radius) return -1;
    const perpSq = ox * ox + oy * oy + oz * oz - along * along;
    const rSq = this.radius * this.radius;
    if (perpSq > rSq) return -1;
    const t = Math.max(0, along - Math.sqrt(rSq - perpSq));
    return t <= maxDist ? t : -1;
  }

  /** True when an explosion sphere touches this intact hanging sac */
  inBlast(x: number, y: number, z: number, blastRadius: number): boolean {
    if (this.burst) return false;
    const dx = this.worldPos.x - x;
    const dy = this.worldPos.y - y;
    const dz = this.worldPos.z - z;
    const reach = this.radius + blastRadius;
    return dx * dx + dy * dy + dz * dz <= reach * reach;
  }

  /** Bursts the pod sac, hiding it while leaving its static stalk overhead */
  pop(): void {
    if (this.burst) return;
    this.burst = true;
    this.regrow = 0;
    this.holder.visible = false;
  }

  /** Restores the hanging sac (instantly on map reset, or swelling smoothly between waves) */
  reset(instant = true): void {
    if (!this.burst && this.regrow >= 1) return;
    this.burst = false;
    this.holder.visible = true;
    if (instant) {
      this.regrow = 1;
      this.holder.scale.copy(this.baseScale);
      this.holder.updateMatrix();
    } else {
      this.regrow = 0.05;
      this.holder.scale.copy(this.baseScale).multiplyScalar(0.05);
      this.holder.updateMatrix();
    }
  }

  /** Smoothly swells regrowing pods back to full size */
  step(dt: number): void {
    if (this.burst || this.regrow >= 1) return;
    this.regrow = Math.min(1, this.regrow + dt * 1.7);
    const s = 1 - Math.pow(1 - this.regrow, 3);
    this.holder.scale.copy(this.baseScale).multiplyScalar(Math.max(0.05, s));
    this.holder.updateMatrix();
  }
}
