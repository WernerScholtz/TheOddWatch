import type { Samples } from '../props/library';
import type { Stage } from '../stage/stage';
import { TINT } from '../stage/matter';
import * as lamps from './ceilingsLamps';
import { glowSacs } from './ceilingsResin';
import { skyCeiling } from './ceilingsSky';

/**
 * Ceilings worth looking at, one import for all of them. Every ceiling takes `where` so that halls can differ, and
 * brings its own hall lamps: switch off `worklights` and `ceiling ribs` in the dressing.
 */
export * from './ceilingsLamps';
export { type SkyMood, type SkyOptions, skyCeiling } from './ceilingsSky';
export { type GlassRoofOptions, glassRoof } from './ceilingsGlass';
export { type DuctOptions, type TrussOptions, ductCeiling, trussCeiling } from './ceilingsIron';
export { type ResinOptions, glowSacs, resinCeiling } from './ceilingsResin';
export { type SlabOptions, slabCeiling } from './ceilingsSlab';
export { type VaultOptions, vaultCeiling } from './ceilingsVault';
export type { CeilingOptions, Underside } from './ceilingsPlan';

export const samples = (): Samples => ({
  'dish lamp': lamps.dishLamp(1.6),
  'globe lamp': lamps.globeLamp(1.6),
  'lantern lamp': lamps.lanternLamp(1.8),
  'high bay': lamps.highBay(1.8),
  'tube lamp': lamps.tubeLamp(1.6, 0.8),
  'ring lamp': lamps.ringLamp(1.8),
  'grow lamp': lamps.growLamp(2, 1.4),
  'disc lamp': lamps.discLamp(),
  'hatch lamp': lamps.hatchLamp(),
  'ceiling fan': { width: 2.4, build: (s) => lamps.ceilingFan(s, 0, 0, 2.4) },
  hoist: lamps.railHoist(5, 3),
  'glow sacs': glowSacs(),
  speakers: lamps.speakerCluster(),
  banner: lamps.clothBanner(1.2, 3),
  'banner point': lamps.clothBanner(1, 2.4, TINT.oxide, 0xb8ae94, 2, 3),
  'cable bridge': { width: 5, build: (s) => lamps.cableBridge(s, [-2.4, 2.2, 0], [2.4, 2.4, 0], { sag: 0.6 }) },
});

/** The bench hall under the sky */
export const walls = (stage: Stage): void => void skyCeiling(stage);
