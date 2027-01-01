import { clamp01, fbm3, noise3, smoothstep } from './noise';
import { paint, type Look } from './pelt';

const TAU = Math.PI * 2;

/** What an egg is painted with: its skin, the skin of the riper half of a clutch, its vessels, and the young one in it */
export interface EggColours {
  skin: number;
  ripe: number;
  green: number;
  vein: number;
  young: number;
}

/**
 * An egg with somebody in it: curled up, a big head with a dark eye, a tail that thins out round it, and no two alike.
 * `u` and `v` run over its face from the middle, as `orb` hands them out; `i` says which one of the clutch it is.
 */
export function unborn(l: Look, u: number, v: number, i: number, c: EggColours): void {
  const turn = noise3(i * 7.7, 3, 3) * TAU * 2;
  const big = 0.8 + 0.5 * noise3(i * 2.3, 9, 1);
  const x = (u * Math.cos(turn) - v * Math.sin(turn)) / big;
  const w = (u * Math.sin(turn) + v * Math.cos(turn)) / big;
  const rr = Math.hypot(x, w);
  const th = (Math.atan2(w, x) + TAU) % TAU;
  const tail = 1 - th / (TAU * 0.86);
  const ribs = 0.75 + 0.25 * Math.sin(th * 15);
  const curl = tail > 0 ? smoothstep(1, 0.5, Math.abs(rr - 0.34 - 0.14 * tail) / (0.05 + 0.2 * tail * ribs)) * smoothstep(0, 0.1, tail) : 0;
  const skull = smoothstep(1, 0.75, Math.hypot((x - 0.42) / 0.3, (w + 0.06) / 0.24));
  const young = Math.max(curl * 0.85, skull);
  const out = Math.hypot(u, v);
  const vein = smoothstep(0.03, 0.0, Math.abs(fbm3(u * 2.4 + i * 3, v * 2.4, 1) - 0.5)) * smoothstep(0.45, 0.8, out);
  const ripe = noise3(i * 5.9, 2, 2);
  paint(l, c.skin);
  paint(l, ripe > 0.5 ? c.ripe : c.green, 0.6 * clamp01(1 - out * 0.8));
  paint(l, c.young, 0.94 * young);
  paint(l, c.vein, 0.7 * vein);
  const lit = 0.3 + 0.5 * ripe;
  l.glow = lit * (1 - 0.95 * young) * (1 - 0.6 * vein) * smoothstep(1.05, 0.1, out * (0.75 + 0.3 * noise3(u * 3, v * 3, i))) + 0.75 * smoothstep(0.075, 0.03, Math.hypot(x - 0.5, w + 0.02));
  l.rough = 0.4;
  l.coat = 0.25;
  l.blend = 0.4;
  l.thin = 0.2;
  l.swell = 0.012;
  l.phase = i * 1.7;
}
