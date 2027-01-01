import * as THREE from 'three';
import type { Frame } from '../beasts/kind';
import { clamp01, mix, smoothstep, V } from '../beasts/noise';
import { paint, SKIN, type Look, type Pelt } from '../beasts/pelt';
import { heldAlong, sweep, type Holder } from '../beasts/weave';
import type { Grown, Reed } from './grown';

/**
 * Careful hands, longer than they need to be: a wrist, a palm and five fingers of three joints each. Drawn hanging
 * straight down with the palm towards +z and the thumb on the inside. Auntie has a pair, and so has the First Mother.
 */
export interface HandPlan {
  name: string;
  s: number;
  /** Against the hands of Auntie */
  size: number;
  at: THREE.Vector3;
  wrist: number;
  fingers: Array<{ pts: THREE.Vector3[]; bones: number[] }>;
}

export const FINGERS = 5;
const THUMB = 4;
const TAU = Math.PI * 2;

/** The bones of one. `at` is the wrist. */
export function planHand(frame: Frame, name: string, parent: string, at: THREE.Vector3, s: number, size: number): HandPlan {
  const wrist = frame.add(`${name}wrist`, parent, at.x, at.y, at.z);
  const fingers = Array.from({ length: FINGERS }, (_, i) => {
    const thumb = i === THUMB;
    const q = thumb ? 0 : (1.5 - i) / 1.5;
    const root = (thumb ? V(s * 0.06, -0.035, 0.02) : V(s * q * 0.062, -0.135 - 0.012 * (1 - q * q), 0)).multiplyScalar(size).add(at);
    const long = (thumb ? 0.3 : [0.42, 0.5, 0.48, 0.38][i]) * size;
    const way = thumb ? V(s * 0.75, -0.62, 0.25).normalize() : V(s * q * 0.16, -1, 0.02).normalize();
    const pts = [0, 0.36, 0.7, 1].map((t) => root.clone().addScaledVector(way, long * t));
    const bones = pts.slice(0, 3).map((p, k) => frame.add(`${name}finger${i}_${k}`, k ? `${name}finger${i}_${k - 1}` : `${name}wrist`, p.x, p.y, p.z));
    return { pts, bones };
  });
  return { name, s, size, at, wrist, fingers };
}

/** `dye` paints its skin; `arm` holds the end of the wrist that goes into the sleeve */
export function growHand(skin: Pelt, plan: HandPlan, arm: Holder, dye: (l: Look, p: THREE.Vector3, worn: number) => void, tone: { flesh: number; nail: number }): void {
  const { at, size: k } = plan;
  const fine = k > 1.6 ? 1.4 : 1;
  const tile = 3 / k ** 0.6;
  sweep(skin, {
    path: [V(0, 0.037, 0), V(0, -0.05, 0.004), V(0, -0.14, 0.002)].map((p) => p.multiplyScalar(k).add(at)), rings: 18, sides: Math.round(22 * fine), up: V(0, 0, 1),
    size: (t) => { const e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.8) / 0.2, 2) * 0.5)); return [k * (0.05 + 0.04 * smoothstep(0, 0.75, t)) * e, k * (0.037 - 0.006 * t) * e]; },
    shape: (t, a) => 1 + 0.12 * Math.pow(Math.abs(Math.cos(a * TAU * 2)), 4) * smoothstep(0.4, 0.9, t) * (Math.sin(a * TAU) < 0 ? 1 : 0.2), a: SKIN.smooth, b: SKIN.hide, tile, bump: 0.8,
    hold: (t, o, p) => { if (t < 0.12) arm(t, o, p); else { o.i[0] = plan.wrist; o.w[0] = 1; o.w[1] = o.w[2] = o.w[3] = 0; } },
    paint: (l, t, _a, p) => { dye(l, p, 0.5 * t); l.blend = 0.4; },
  });
  plan.fingers.forEach((f, i) =>
    sweep(skin, {
      path: f.pts, rings: Math.round(24 * fine), sides: Math.round(8 * fine), shut: true, up: V(0, 0, 1),
      // Knuckles, and a long nail
      size: (t) => {
        const bulge = Math.exp(-(((t - 0.36) / 0.05) ** 2)) + Math.exp(-(((t - 0.7) / 0.045) ** 2)) + 0.8 * Math.exp(-((t / 0.06) ** 2));
        const w = k * (i === THUMB ? 0.021 : 0.018) * (1 - 0.35 * t) * (1 + 0.28 * bulge);
        const tip = Math.pow(clamp01((1 - t) / 0.16), 0.6);
        return [w * tip + 0.0008 * k, w * (t > 0.84 ? mix(0.35, 1, tip) * tip : 1) + 0.0008 * k];
      },
      a: SKIN.smooth, b: SKIN.hide, tile: tile * 1.3, bump: 0.7, hold: heldAlong(f.bones, [0, 0.36, 0.7], 0.09), thin: [2, 2],
      paint: (l, t, _a, p) => {
        const nail = smoothstep(0.84, 0.87, t);
        dye(l, p, 0.5);
        paint(l, tone.flesh, 0.35 * (Math.exp(-(((t - 0.36) / 0.06) ** 2)) + Math.exp(-(((t - 0.7) / 0.05) ** 2))));
        paint(l, tone.nail, 0.8 * nail);
        l.coat = mix(l.coat, 1, nail);
        l.rough = mix(l.rough, 0.15, nail);
        l.blend = 0.3;
      },
    })
  );
}

/** The fingers as reeds: a positive curl closes them */
export const fingersOf = (g: Grown, name: string, s: number): Array<{ thumb: boolean; i: number; reed: Reed }> =>
  Array.from({ length: FINGERS }, (_, i) => ({ thumb: i === THUMB, i, reed: g.reed(`${name}finger${i}`, 3, i === THUMB ? V(-0.55, 0, s * -0.83).normalize() : V(-1, 0, 0), 0.25) }));
