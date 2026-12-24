import type * as THREE from 'three';
import type { LifeLook, LifeName, LifePart } from '../props/creatures';

/** Who lives on a map, and where. Birds have no home: they look for a ledge themselves. */
export interface LifePlan {
  /** Each flock keeps together */
  flocks: LifeName[][];
  /** `home` is something to hide under: its middle, the deck it stands on and how far out its sides are */
  runners: Array<{ look: LifeName; home: { x: number; y: number; z: number; r: number } }>;
  /** Circle round a point */
  flutters: Array<{ look: LifeName; at: [number, number, number]; reach: number }>;
}

export interface LifeSet extends LifePlan {
  group: THREE.Group;
  looks: Map<LifeName, { look: LifeLook; parts: Map<LifePart, THREE.InstancedMesh[]> }>;
}
