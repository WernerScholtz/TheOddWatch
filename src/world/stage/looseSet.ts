import type * as THREE from 'three';
import type { LooseKind } from '../props/looseKinds';

/** One loose thing where it starts: on what, and which way it lies */
export interface LooseItem {
  x: number;
  /** Height of what it stands on */
  y: number;
  z: number;
  /** Radians */
  yaw: number;
  tip: number;
  /** Number in the simulation, once there is one */
  index: number;
}

/** Something to play with while there is nothing to shoot at */
export interface LooseGame {
  kind: 'skittles' | 'tins' | 'goal';
  /** What has to fall over */
  things: number[];
  ball?: number;
  /** Between the posts: the middle, the way out of the goal, and half its width */
  line?: { x: number; z: number; nx: number; nz: number; half: number };
}

/** A game while the map is being furnished: its things are not numbered yet */
export interface PlannedGame extends Omit<LooseGame, 'things' | 'ball'> {
  items: LooseItem[];
  ballItem?: LooseItem;
}

export interface LooseSet {
  group: THREE.Group;
  sorts: Array<{ kind: LooseKind; items: LooseItem[]; meshes: THREE.InstancedMesh[] }>;
  games: LooseGame[];
}
