import * as THREE from 'three';
import type { Gunner } from './gunner';
import type { RigFrame } from './rig';

/**
 * What the free hand does while the other one holds the gun: throws something, shoots a line and holds on to it, or
 * hangs from it. Call it before the arms are solved. `size` is the length of the arm.
 */
export function freeHand(top: Gunner, size: number): (f: RigFrame) => void {
  const { plan } = top;
  // Shoulder from the middle of the hips
  const sx = plan.spine[0] + plan.chest[0] + plan.shoulder[0];
  const sy = plan.spine[1] + plan.chest[1] + plan.shoulder[1];
  const sz = plan.spine[2] + plan.chest[2] + plan.shoulder[2];
  let fresh = true;
  return (f) => {
    const { act, dt, aim } = f;
    let goal = 0;
    // The arm goes round the shoulder: 0 hangs down, a quarter turn points ahead, a half turn is straight up
    let angle = 0;
    let far = 0.96;
    let out = 0.1;
    if (act.name === 'throw') {
      goal = act.k < 0.72 ? 1 : 0;
      angle = THREE.MathUtils.lerp(3.7, 1.05, THREE.MathUtils.smoothstep(act.k, 0.05, 0.42)) - aim * 0.7;
      far = 0.72 + 0.26 * THREE.MathUtils.smoothstep(act.k, 0.12, 0.36);
      out = 0.16 - act.k * 0.2;
    } else if (act.name === 'hook') {
      goal = act.k < 0.9 ? 1 : 0;
      angle = Math.PI / 2 - aim * 0.95;
      // The shot goes through the arm
      far = 0.97 - 0.2 * Math.max(0, 1 - Math.abs(act.k * act.len - 0.09) / 0.07);
      out = -0.12;
    } else if (act.name === 'hang') {
      goal = 1;
      angle = Math.PI * 0.97;
      far = 0.99;
      out = -0.2;
    }
    const free = top.free;
    free.reach += (goal - free.reach) * (1 - Math.exp(-(goal ? 34 : 11) * dt));
    if (goal === 0) {
      fresh = free.reach < 0.05;
      return;
    }
    at.set(sx + out * size, sy - Math.cos(angle) * far * size, sz + Math.sin(angle) * far * size);
    turn.setFromAxisAngle(X, -angle);
    const k = fresh ? 1 : 1 - Math.exp(-30 * dt);
    free.at.lerp(at, k);
    free.turn.slerp(turn, k);
    fresh = false;
  };
}

const X = new THREE.Vector3(1, 0, 0);
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
