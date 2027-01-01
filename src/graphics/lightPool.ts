import * as THREE from 'three';
import { LAMPS, sectorLight } from './sectorLight';

interface VirtualPointLight {
  source: THREE.PointLight;
  anchor: THREE.Object3D;
  isHero: boolean;
  worldPos: THREE.Vector3;
  score: number;
}

/**
 * Replaces dozens of scene PointLights with a fixed-size pool of lamps
 * plus one reserved exclusively for the player weapon muzzle flash.
 *
 * None of them is in the scene: `feed` hands those that burn to the lit materials (`uSlLamps` in `sectorLight.ts`).
 *
 * Benefits:
 * - Cuts per-fragment PBR light evaluations from ~40 down to `poolSize + 1` (default 8 + 1), and to none for dark lamps.
 * - Weapon muzzle flashes never evict environment/pillar lights from the shared pool.
 * - The library never sees a point light in the halls -> zero shader recompiles.
 * - Preserves all existing animations & color/intensity mutations on the original PointLight objects.
 */
export class DynamicPointLightPool {
  private readonly pool: THREE.PointLight[] = [];
  private readonly muzzleHardwareLight: THREE.PointLight;
  private muzzleVirtual: VirtualPointLight | null = null;
  /** One for every body that has been on shift */
  private readonly muzzles = new Map<THREE.PointLight, VirtualPointLight>();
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
  private readonly tmpEye = new THREE.Vector3();

  constructor(poolSize = LAMPS - 1) {
    this.slotBlend = new Float32Array(poolSize);
    this.assignedFlags = new Uint8Array(poolSize);
    this.slotUsedFlags = new Uint8Array(poolSize);
    for (let i = 0; i < poolSize; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 1, 1.3);
      this.pool.push(pl);
      this.slotOwner.push(null);
    }

    // Dedicated muzzle flash slot so firing never competes with or evicts environment lights
    this.muzzleHardwareLight = new THREE.PointLight(0xffffff, 0, 1, 2.0);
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
        if (pl !== this.muzzleHardwareLight && !this.pool.includes(pl) && !pl.castShadow) {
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
      // Whether the light is on is asked of the light itself: many are dark when they are captured, and come on later
      anchor.position.copy(pl.position);
      parent.add(anchor);
      parent.remove(pl);

      const vl: VirtualPointLight = {
        source: pl,
        anchor,
        isHero: pl.distance >= 40,
        worldPos: new THREE.Vector3(),
        score: 0,
      };
      if (pl === muzzleLight) {
        this.muzzleVirtual = vl;
        this.muzzles.set(pl, vl);
      } else {
        this.virtualLights.push(vl);
      }
    }
    return found.length;
  }

  /** Somebody else has the gun now */
  public useMuzzle(light: THREE.PointLight): void {
    this.muzzleVirtual = this.muzzles.get(light) ?? this.muzzleVirtual;
  }

  public get virtualCount(): number {
    return this.virtualLights.length;
  }

  public get poolSize(): number {
    return this.pool.length;
  }

  /** Hands the lamps that burn to the lit materials, as `camera` sees them. Call right before drawing. */
  public feed(camera: THREE.Camera): void {
    let n = 0;
    const put = (lamp: THREE.PointLight): void => {
      if (lamp.intensity <= 0) return;
      const { x, y, z } = this.tmpEye.copy(lamp.position).applyMatrix4(camera.matrixWorldInverse);
      const { r, g, b } = lamp.color;
      const k = lamp.intensity;
      // No distance means no end to it
      sectorLight.uSlLampAt.value.set([x, y, z, lamp.distance || 1e4], n * 4);
      sectorLight.uSlLampColor.value.set([r * k, g * k, b * k, lamp.decay], n * 4);
      n++;
    };
    put(this.muzzleHardwareLight);
    for (const lamp of this.pool) put(lamp);
    sectorLight.uSlLamps.value = n;
  }

  public silenceAll(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].intensity = 0;
      this.slotOwner[i] = null;
      this.slotBlend[i] = 0;
    }
    this.muzzleHardwareLight.intensity = 0;
  }

  /**
   * Releases all virtual lights captured from `root` (or any descendant of `root`)
   * so switching colossal sectors never leaks stale virtual lights.
   */
  public releaseRoot(root: THREE.Object3D): number {
    let removed = 0;
    const isDescendant = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur === root) return true;
        cur = cur.parent;
      }
      return false;
    };
    const keep: VirtualPointLight[] = [];
    for (let i = 0; i < this.virtualLights.length; i++) {
      const vl = this.virtualLights[i];
      if (isDescendant(vl.anchor)) {
        const slotIdx = this.slotOwner.indexOf(vl);
        if (slotIdx >= 0) {
          this.slotOwner[slotIdx] = null;
          this.slotBlend[slotIdx] = 0;
          this.pool[slotIdx].intensity = 0;
        }
        removed++;
      } else {
        keep.push(vl);
      }
    }
    this.virtualLights.length = 0;
    for (let i = 0; i < keep.length; i++) this.virtualLights.push(keep[i]);
    return removed;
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

      const dist = vl.worldPos.distanceTo(this.focusPoint);
      const heroBoost = vl.isHero ? (isOverview ? 3.2 : 1.75) : 1.0;
      const reach = Math.max(10, radius);
      const score = (src.intensity * reach * heroBoost) / Math.pow(dist + 7.5, isOverview ? 0.55 : 1.35);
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
      this.slotBlend[nextSlot] = 0.25;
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
      this.slotBlend[s] = Math.min(1, this.slotBlend[s] + rampStep);
      const src = owner.source;
      pl.position.copy(owner.worldPos);
      pl.color.copy(src.color);
      pl.distance = src.distance;
      pl.decay = src.decay;
      pl.intensity = src.intensity * this.slotBlend[s];
    }

    // Update dedicated weapon muzzle light independently of the shared environment pool
    const mv = this.muzzleVirtual;
    if (!mv || !mv.source.visible || mv.source.intensity <= 0.05 || !this.isAnchorVisible(mv.anchor)) {
      this.muzzleHardwareLight.intensity = 0;
    } else {
      mv.anchor.position.copy(mv.source.position);
      mv.anchor.getWorldPosition(mv.worldPos);
      this.muzzleHardwareLight.position.copy(mv.worldPos);
      this.muzzleHardwareLight.color.copy(mv.source.color);
      this.muzzleHardwareLight.distance = mv.source.distance;
      this.muzzleHardwareLight.decay = mv.source.decay;
      this.muzzleHardwareLight.intensity = mv.source.intensity;
    }
  }
}
