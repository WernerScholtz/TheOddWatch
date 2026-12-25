import { BREAK, GATES, HEART, T, U, V, rim } from '../../game/maps/hill';
import { gateYaw } from '../../game/siege/ground';
import { causewaySpan, gateFrame, gateLeaf, heartWagon, lanternPole, sluiceWheel, wagonWheel } from '../props/hillWorks';
import type { Stage } from '../stage/stage';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';

const RAD = Math.PI / 180;

/** What the siege moves about: the great doors, the piece of the causeway that falls, and the wagon of the heart */
function works(stage: Stage): void {
  const names: Record<string, string> = { lake: 'The lower town', market: 'The upper town', garden: 'To the gardens', north: '', grand: 'The square', back: '' };
  for (const g of GATES) {
    const yaw = gateYaw(g);
    const s = stage.spot(...g.at, yaw / RAD);
    [0, 1].forEach((i) => {
      const p = s.world((i ? 1 : -1) * (g.w / 2), 0, 0);
      stage.puppet(`door_${g.id}_${i}`, gateLeaf(g.w / 2 - 0.02, g.h, i), [p.x, s.world(0, 0, 0).y, p.z], yaw);
    });
    s.put(gateFrame(g.w, g.h, names[g.id], g.id !== 'lake'), 0, 0);
  }
  const [a, b] = BREAK.map((p) => stage.spot(...p).world(0, 0, 0));
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    stage.puppet(`span_${i}`, causewaySpan(17.2, len / n, i), [a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k], yaw);
  }
  stage.puppet('wagon', heartWagon(), [0, -50, 0]);
  for (let i = 0; i < 4; i++) stage.puppet(`wheel_${i}`, wagonWheel(), [0, -50, 0]);
}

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
    works(stage);
    stage.spot(...rim(U, 113.5, -0.9), 180).put(sluiceWheel(), 0, 0);
    for (const [t, n] of [[V, 30], [U, 20], [T, 10]] as const) for (let i = 0; i < n; i++) {
      const [c, r] = rim(t, (i * 360) / n, -0.16);
      stage.spot(c, r, -((i * 360) / n) - 90).put(lanternPole(3.3, i % 7), 0, 0);
    }
    void HEART;
  },
};
