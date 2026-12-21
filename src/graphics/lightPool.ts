import * as THREE from 'three';

interface VirtualPointLight {
  source: THREE.PointLight;
  anchor: THREE.Object3D;
  isMuzzle: boolean;
  isHero: boolean;
  worldPos: THREE.Vector3;
  score: number;
}

/**
 * Replaces dozens of scene PointLights with a fixed-size pool of real THREE.PointLights.
 *
 * Benefits:
 * - Cuts per-fragment PBR light evaluations from ~40 down to `poolSize` (default 8).
 * - Keeps NUM_POINT_LIGHTS constant across Title/Play/Tactical cameras -> zero shader recompiles.
 * - Preserves all existing animations & color/intensity mutations on the original PointLight objects.
 */
export class DynamicPointLightPool {
  private readonly pool: THREE.PointLight[] = [];
  private readonly slotOwner: Array<VirtualPointLight | null> = [];
  private readonly slotBlend: Float32Array;
  private readonly assignedFlags: Uint8Array;
  private readonly slotUsedFlags: Uint8Array;
  private readonly virtualLights: VirtualPointLight[] = [];
  private readonly selected: VirtualPointLight[] = [];

  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly tmpSphere = new THREE.Sphere();
  private readonly tmpForward = new THREE.Vector3();
  private readonly focusPoint = new THREE.Vector3();

  constructor(scene: THREE.Scene, poolSize = 8) {
    this.slotBlend = new Float32Array(poolSize);
    this.assignedFlags = new Uint8Array(poolSize);
    this.slotUsedFlags = new Uint8Array(poolSize);
    for (let i = 0; i < poolSize; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 1, 1.3);
      pl.castShadow = false;
      pl.visible = true;
      pl.position.set(0, -100, 0);
      scene.add(pl);
      this.pool.push(pl);
      this.slotOwner.push(null);
    }
  }

  /**
   * Detaches every non-shadow-casting PointLight under `root` (skipping `excludeRoot` if given),
   * leaves a lightweight Object3D anchor in its parent so world transforms keep tracking,
   * and registers the original PointLight as a virtual light source.
   */
  public captureLights(
    root: THREE.Object3D,
    options?: { excludeRoot?: THREE.Object3D; muzzleLight?: THREE.PointLight }
  ): number {
    const excludeRoot = options?.excludeRoot;
    const muzzleLight = options?.muzzleLight;
    const found: THREE.PointLight[] = [];

    const walk = (obj: THREE.Object3D) => {
      if (obj === excludeRoot) return;
      if ((obj as THREE.PointLight).isPointLight) {
        const pl = obj as THREE.PointLight;
        if (!this.pool.includes(pl) && !pl.castShadow) {
          found.push(pl);
        }
      }
      for (let i = 0; i < obj.children.length; i++) {
        walk(obj.children[i]);
      }
    };
    walk(root);

    for (const pl of found) {
      const parent = pl.parent;
      if (!parent) continue;
      const anchor = new THREE.Object3D();
      anchor.position.copy(pl.position);
      anchor.visible = pl.visible;
      parent.add(anchor);
      parent.remove(pl);

      this.virtualLights.push({
        source: pl,
        anchor,
        isMuzzle: pl === muzzleLight,
        isHero: pl.distance >= 40,
        worldPos: new THREE.Vector3(),
        score: 0,
      });
    }
    return found.length;
  }

  public get virtualCount(): number {
    return this.virtualLights.length;
  }

  public get poolSize(): number {
    return this.pool.length;
  }

  public silenceAll(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].intensity = 0;
      this.slotOwner[i] = null;
      this.slotBlend[i] = 0;
    }
  }

  private isAnchorVisible(anchor: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = anchor;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  /**
   * Ranks virtual lights by visual contribution to the current view and maps the top K
   * onto the fixed hardware PointLight pool with sticky slot assignment.
   */
  public update(camera: THREE.PerspectiveCamera, focusTarget: THREE.Vector3 | null, isOverview: boolean, dt: number): void {
    camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    if (focusTarget && !isOverview) {
      this.tmpForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      this.focusPoint.copy(focusTarget).addScaledVector(this.tmpForward, 10);
    } else {
      this.focusPoint.set(0, 2, 0);
    }

    const k = this.pool.length;
    this.selected.length = 0;

    for (let i = 0; i < this.virtualLights.length; i++) {
      const vl = this.virtualLights[i];
      const src = vl.source;
      if (!src.visible || src.intensity <= 0.05 || !this.isAnchorVisible(vl.anchor)) {
        vl.score = 0;
        continue;
      }

      // Keep anchor synced if source local position was mutated
      vl.anchor.position.copy(src.position);
      vl.anchor.getWorldPosition(vl.worldPos);

      const radius = src.distance > 0 ? src.distance : 30;
      this.tmpSphere.center.copy(vl.worldPos);
      this.tmpSphere.radius = radius;
      if (!this.frustum.intersectsSphere(this.tmpSphere)) {
        vl.score = 0;
        continue;
      }

      let score: number;
      if (vl.isMuzzle) {
        // Always prioritize active weapon muzzle flash
        score = 1e6 + src.intensity;
      } else {
        const dist = vl.worldPos.distanceTo(this.focusPoint);
        const heroBoost = vl.isHero ? (isOverview ? 3.2 : 1.75) : 1.0;
        const reach = Math.max(10, radius);
        score = (src.intensity * reach * heroBoost) / Math.pow(dist + 7.5, isOverview ? 0.55 : 1.35);
      }
      vl.score = score;

      // Maintain top-K sorted descending without allocating
      if (this.selected.length < k) {
        this.selected.push(vl);
        let j = this.selected.length - 1;
        while (j > 0 && this.selected[j].score > this.selected[j - 1].score) {
          const tmp = this.selected[j - 1];
          this.selected[j - 1] = this.selected[j];
          this.selected[j] = tmp;
          j--;
        }
      } else if (score > this.selected[k - 1].score) {
        this.selected[k - 1] = vl;
        let j = k - 1;
        while (j > 0 && this.selected[j].score > this.selected[j - 1].score) {
          const tmp = this.selected[j - 1];
          this.selected[j - 1] = this.selected[j];
          this.selected[j] = tmp;
          j--;
        }
      }
    }

    // Sticky slot assignment: keep existing owners in their slots to avoid popping (zero-alloc)
    const assigned = this.assignedFlags;
    const slotUsed = this.slotUsedFlags;
    assigned.fill(0);
    slotUsed.fill(0);

    for (let s = 0; s < k; s++) {
      const owner = this.slotOwner[s];
      if (!owner) continue;
      const idx = this.selected.indexOf(owner);
      if (idx >= 0) {
        assigned[idx] = 1;
        slotUsed[s] = 1;
      } else {
        this.slotOwner[s] = null;
        this.slotBlend[s] = 0;
      }
    }

    // Fill free slots with newly promoted virtual lights
    let nextSlot = 0;
    for (let i = 0; i < this.selected.length; i++) {
      if (assigned[i]) continue;
      while (nextSlot < k && slotUsed[nextSlot]) nextSlot++;
      if (nextSlot >= k) break;
      this.slotOwner[nextSlot] = this.selected[i];
      this.slotBlend[nextSlot] = this.selected[i].isMuzzle ? 1 : 0.25;
      slotUsed[nextSlot] = 1;
    }

    const rampStep = Math.min(1, dt * 7.5);
    for (let s = 0; s < k; s++) {
      const pl = this.pool[s];
      const owner = this.slotOwner[s];
      if (!owner) {
        pl.intensity = 0;
        continue;
      }
      this.slotBlend[s] = owner.isMuzzle ? 1 : Math.min(1, this.slotBlend[s] + rampStep);
      const src = owner.source;
      pl.position.copy(owner.worldPos);
      pl.color.copy(src.color);
      pl.distance = src.distance;
      pl.decay = src.decay;
      pl.intensity = src.intensity * this.slotBlend[s];
    }
  }
}
