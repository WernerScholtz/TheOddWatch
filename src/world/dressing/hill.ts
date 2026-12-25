import type { Stage } from '../stage/stage';
import { STYLED } from '../walls/kit';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import { T, U, V, rim } from '../../game/maps/hill';
import type { Dressing } from './dressing';

/** Lantern hill */
export const hill: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs', 'ceiling'],
  lanterns: 0xffa04a,
  pits: { lake: { deep: 0x04121c, shallow: 0x1c4a58, dusk: 0x4a6a8a, night: 0x0a1220, windows: { from: 8, to: 42, far: [170, 130] } } },
  mood: {
    hemiSky: 0x5a74a8, hemiGround: 0x1a1e2c, hemi: 0.4,
    keyColor: 0xa8c4f0, key: 0.6, rimColor: 0xff9a50, rim: 0.2,
    fogColor: 0x0c1424, fogDensity: 0.0024, haze: 0.004,
    lampColor: 0xffc080, lampAccent: 0x8cc4f0, lamp: 0.3,
    env: { top: 0x6a80b0, side: 0x3a4258, floor: 0x12141c, intensity: 0.4 },
    grade: { shadows: 0x081226, highlights: 0xffe6c4, saturation: 1.08, contrast: 1.12, exposure: 1 },
  },
  dress(stage: Stage) {
    for (const [t, n] of [[V, 30], [U, 20], [T, 10]] as const) for (let i = 0; i < n; i++) {
      const [c, r] = rim(t, (i * 360) / n, -0.7);
      stage.spot(c, r).put(new Model().tube([[0, 0, 0], [0, 3.2, 0]], 0.05, M.paint(0x20242a)).ball(0.28, M.glow(0xffa04a, 1, 'lantern'), { at: [0, 3.2, 0] }).lantern([0, 3.2, 0], 5, 14), 0, 0);
    }
  },
};
