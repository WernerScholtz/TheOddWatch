import type { Samples } from './library';
import * as F from './commandFittings';
import * as M from './commandMachines';
import * as N from './commandNavigation';
import * as S from './commandStations';

/**
 * The bridge: dark blue enamel, brass, walnut, green instrument light. Gathered from `commandStations`,
 * `commandNavigation`, `commandMachines` and `commandFittings`.
 */
export * from './commandStations';
export * from './commandNavigation';
export * from './commandMachines';
export * from './commandFittings';

export const samples = (): Samples => ({
  'console standing': S.consoleStanding(),
  'console seated': S.consoleSeated(),
  'console curved': S.consoleCurved(),
  'console corner': S.consoleCorner(),
  'console wall': S.consoleWall(1.8),
  'console scope': S.consoleScope(),
  'console throttle': S.consoleThrottle(),
  'console island': S.consoleIsland(),
  helm: S.helmStand(),
  telegraph: S.telegraph(),
  "captain's chair": S.captainsChair(),
  "officer's chair": S.officersChair(),
  'bridge stool': S.bridgeStool(),
  thermos: S.thermos(),
  'holo table': {
    width: 3,
    build: (s) => {
      s.put(S.holoTable(), 0, 0);
      s.put(S.holoShip(), 0, 0, 0, { y: 1.45, solid: false });
    },
  },
  'star globe': N.starGlobe(),
  orrery: N.orreryBase(),
  telescope: N.telescope(),
  periscope: N.periscope(),
  'chart table': N.chartTable(),
  'radio desk': M.radioDesk(),
  'status board': M.statusBoard(),
  'sleeper wall': M.sleeperWall(),
  'server rack': M.serverRack(),
  'clock set': M.clockSet(),
  'ship model case': F.shipModelCase(),
  'spiral stair': F.spiralStair(),
  safe: F.safe(true),
  'weapons locker': F.weaponsLocker(),
  'suit locker': F.suitLocker(),
});
