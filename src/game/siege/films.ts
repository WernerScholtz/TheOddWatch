import * as THREE from 'three';
import type { Cutscene, Shot } from '../cinematics';

/**
 * Three looks at what is happening anyway. The siege does the work by its own clock and these only point the camera at
 * it, so skipping one loses nothing.
 */
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ease = (k: number): number => k * k * (3 - 2 * k);
const mix = (a: THREE.Vector3, b: THREE.Vector3, k: number): THREE.Vector3 => a.clone().lerp(b, k);

interface Gate {
  at: THREE.Vector3;
  into: THREE.Vector3;
}

const says = (speaker: 'patch' | 'solaris', text: string): Shot['caption'] => ({ kind: 'line', speaker, lines: [text] });
const film = (shots: Shot[]): Cutscene => ({ id: 'siege', simScale: 1, skippable: true, shots });

/** What lives in the lake takes the bridge. The blow falls 4.3 seconds in. */
export function bridgeFilm(mid: THREE.Vector3, gate: Gate): Cutscene {
  const side = V(-gate.into.z, 0, gate.into.x);
  // From the top of the gate, over the causeway: they come running
  const high = gate.at.clone().addScaledVector(gate.into, -2.4).setY(gate.at.y + 8.5);
  const low = mid.clone().addScaledVector(gate.into, 13).addScaledVector(side, 14).setY(mid.y + 1.6);
  const back = gate.at.clone().addScaledVector(gate.into, 13).addScaledVector(side, 3).setY(gate.at.y + 5.4);
  return film([
    { dur: 2, fadeIn: 0.25, cam: (k) => ({ pos: mix(high, high.clone().addScaledVector(gate.into, -3).setY(high.y - 0.8), ease(k)), look: mid.clone().setY(mid.y + 1 + k * 3), fov: 52 }) },
    { dur: 2.3, cam: (k) => ({ pos: low.clone().addScaledVector(side, k * 1.5), look: mid.clone().setY(mid.y + 4 + ease(k) * 6), fov: 62 }) },
    { dur: 1.7, cam: (k) => ({ pos: high.clone().addScaledVector(gate.into, -1).setY(high.y + k * 0.6), look: mid.clone().setY(mid.y + 2 - k * 2), fov: 50 }), caption: says('solaris', 'The causeway is gone.') },
    { dur: 2.6, fadeOut: 0.3, cam: (k) => ({ pos: back.clone().addScaledVector(gate.into, k * 1.4), look: gate.at.clone().setY(gate.at.y + 3.4), fov: 54 }), caption: says('patch', 'That is not a heron.') },
  ]);
}

/** The sluices are open, and the lake comes up through the streets */
export function floodFilm(mid: [number, number], gate: Gate, who: THREE.Vector3): Cutscene {
  const out = gate.into.clone().multiplyScalar(-1);
  const side = V(-out.z, 0, out.x);
  const head = gate.at.clone();
  const eye = who.clone().setY(who.y + 2.6).addScaledVector(out, 2.4).addScaledVector(side, 2);
  const street = head.clone().addScaledVector(out, 21).addScaledVector(side, 16).setY(head.y + 3.4);
  const far = V(mid[0], head.y + 13, mid[1]).addScaledVector(out, 74).addScaledVector(side, -26);
  return film([
    { dur: 2.2, fadeIn: 0.25, cam: (k) => ({ pos: eye.clone().addScaledVector(side, k * 0.8), look: who.clone().setY(who.y + 1.1), fov: 46 }), caption: says('patch', 'I have kept that water warm for two hundred years.') },
    { dur: 2.6, cam: (k) => ({ pos: far.clone().addScaledVector(side, k * 9), look: V(mid[0], head.y - 2, mid[1]), fov: 46 }), caption: says('patch', 'Bath time.') },
    { dur: 3, cam: (k) => ({ pos: street.clone().addScaledVector(side, -k * 3).setY(street.y + ease(k) * 1.4), look: head.clone().addScaledVector(out, 11).setY(head.y - 3.4), fov: 58 }) },
    { dur: 2.8, fadeOut: 0.3, cam: (k) => ({ pos: far.clone().addScaledVector(side, 14 + k * 8).setY(far.y + 5), look: V(mid[0], head.y - 1, mid[1]), fov: 44 }), caption: says('solaris', 'You have given it the whole lower town, Patch.') },
  ]);
}

/** The heart is back where it belongs, and the hill lights up */
export function lanternFilm(mid: [number, number], floor: number): Cutscene {
  const m = V(mid[0], floor, mid[1]);
  return film([
    { dur: 2.2, fadeIn: 0.25, cam: (k) => ({ pos: V(m.x - 9 + k * 1.5, floor + 2.2, m.z + 9 - k * 2), look: V(m.x, floor + 3.4, m.z), fov: 46 }) },
    { dur: 2.4, cam: (k) => ({ pos: V(m.x - 30 - ease(k) * 34, floor + 16 + k * 10, m.z + 26 + ease(k) * 22), look: V(m.x, floor - 4, m.z), fov: 50 }) },
    { dur: 3.4, fadeOut: 0.4, cam: (k) => ({ pos: V(m.x - 100 - k * 8, floor + 13 - k * 2, m.z + 62 + k * 4), look: V(m.x + 6, floor - 6, m.z), fov: 48 }), caption: says('patch', 'Good evening, everybody.') },
  ]);
}
