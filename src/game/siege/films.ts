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

/** The last wave has begun, and something wants to know who is making that noise. `head`: where it comes out of the water, its eyes `up` metres over it */
export function headFilm(head: THREE.Vector3, up: number, mid: [number, number], floor: number): Cutscene {
  const m = V(mid[0], floor, mid[1]);
  const into = m.clone().sub(head).setY(0).normalize();
  const side = V(-into.z, 0, into.x);
  const roof = m.clone().addScaledVector(into, -12).addScaledVector(side, 6);
  const near = head.clone().addScaledVector(into, 34).addScaledVector(side, -13);
  return film([
    { dur: 3.2, fadeIn: 0.25, cam: (k) => ({ pos: roof.clone().setY(floor + 2.2).addScaledVector(into, 4 - k), look: head.clone().setY(head.y + 6 + ease(k) * up), fov: 56 }) },
    { dur: 3, cam: (k) => ({ pos: near.clone().setY(head.y + up - 1.5 + k * 1.5).addScaledVector(side, k * 6), look: head.clone().setY(head.y + up + 2.4), fov: 58 }), caption: says('patch', 'You used to fit in a tea cup.') },
    { dur: 3, fadeOut: 0.3, cam: (k) => ({ pos: head.clone().addScaledVector(into, -34).addScaledVector(side, 24).setY(head.y + up * 2 + 9 + k * 2), look: m.clone().setY(floor + 2), fov: 50 }), caption: says('solaris', 'Patch. What have you been feeding it?') },
  ]);
}

/** The big lantern is lit: `lamp` is its light, `head` the eyes of what does not like it */
export function dawnFilm({ lamp, head, mid, floor }: { lamp: THREE.Vector3; head: THREE.Vector3; mid: [number, number]; floor: number }): Cutscene {
  const m = V(mid[0], floor, mid[1]);
  const in1 = m.clone().sub(lamp).setY(0).normalize();
  const s1 = V(-in1.z, 0, in1.x);
  const into = m.clone().sub(head).setY(0).normalize();
  const side = V(-into.z, 0, into.x);
  const far = V(m.x - 104, floor + 9, m.z + 66);
  return film([
    // The lamp from the square
    { dur: 3, fadeIn: 0.25, cam: (k) => ({ pos: lamp.clone().addScaledVector(in1, 17 - k * 1.5).addScaledVector(s1, 6).setY(floor + 2.2), look: lamp.clone().setY(lamp.y - 2.4 + k), fov: 54 }) },
    // It sees the light
    { dur: 2.9, cam: (k) => ({ pos: head.clone().addScaledVector(into, 34 - k * 4).addScaledVector(side, -12).setY(head.y + 1), look: head.clone().setY(head.y + 2), fov: 54 }), caption: says('patch', 'Yes. It is past your bedtime as well.') },
    { dur: 3, cam: (k) => ({ pos: V(m.x, floor + 13, m.z).addScaledVector(into, 9).addScaledVector(side, 7 + k * 2), look: head.clone().setY(head.y - 1 - k * 6), fov: 56 }) },
    // Every lantern there is
    { dur: 5, cam: (k) => ({ pos: V(m.x - 9 + k * 4, floor + 2, m.z + 12), look: V(m.x + 2, floor + 6 + ease(k) * 13, m.z - 8), fov: 62 }), caption: says('patch', 'One for everybody who walked up here. I have read out every name. Twice, some of them.') },
    { dur: 6.5, cam: (k) => ({ pos: far.clone().add(V(k * 16, ease(k) * 14, k * 14)), look: V(m.x + 8, floor + 4 + k * 5, m.z - 4), fov: 50 }), caption: says('solaris', 'Forty thousand lights, Patch. There is not one missing.') },
    { dur: 6, fadeOut: 1.1, cam: (k) => ({ pos: V(m.x + 30 - k * 10, floor + 26 + k * 4, m.z + 44 + k * 8), look: V(m.x, floor + 8 + k * 6, m.z - 20), fov: 58 }), caption: says('patch', 'Good night, everybody.') },
  ]);
}
