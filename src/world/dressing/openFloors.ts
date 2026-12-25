import type { MapId } from '../../types';
import type { OpenFloor } from './openFloor';
import * as o from './openScenes';
import { armchair, bookcase, chestOfDrawers, coffeeTable, crewBed, diningTable, floorLamp, nightstand, rug as homeRug, sofa, tableLamp, woodChair } from '../props/home';
import { cooker, fridge, kitchenUnit, plate } from '../props/homeKitchen';
import { housePlant, washBasin } from '../props/homeRooms';
import { deckChair } from '../props/foundry';
import { blueKnitting, crewMug, personalBit, redThermos } from '../props/people';

/**
 * What stands and lies in the middle of the floor of every map: scenes from `openScenes.ts`, most important first.
 * Order matters: the first ones get the widest gaps. A scene that belongs to one place only is written in that
 * map's own file, not here.
 */
const seat = { y: 0.47, solid: false } as const;

export const OPEN_FLOORS: Partial<Record<MapId, OpenFloor>> = {
  // Everybody came through here with one case each
  airlock: {
    start: [o.barrow, o.kioskIsland('Questions', 'answers from year 340', 0x6a3a24)],
    islands: [
      ...o.core(o.roundTheTree(5, 'green', 0x27384e), o.stillInLine, o.kioskIsland('Lost keys', 'the ship has locks for 9 of them', 0x27384e), o.palletStop('crates'), o.roundTheTree(4.6, 'green', 0x6a3a24), o.boxInTheOpen(2, 'ajar'), o.waitingBenches()),
      o.block(o.boxes(2, 4), [o.palletStop('cartons'), o.weighIn, o.barrow, o.forkliftStop(0xb86a24, '4'), o.palletStop('sacks')]),
      o.block(o.palmHouse, [o.waitingBenches((s) => s.put(personalBit('postcard'), 0.3, 0.3, 20, seat)), o.kioskIsland('Questions', 'answers from year 340', 0x6a3a24), o.suitcaseBed, o.waitingBenches()], { lights: 'lamps' }),
      o.block(o.dockOffice, [o.stillInLine, o.porter, o.lostChild, o.barrow]),
      o.block(o.hallOfPrints(['atrium', 'pond', 'skating'], 0x6a3a24), [o.cafe(0xa85a24, 0xb8a987, 0x27384e, 'Eddo'), o.papers, o.callHome], { lights: 'bulbs' }),
      o.block(o.boxes(1, 9), [o.cardsOnCrates(['Mags', 'Tomas']), o.cableDrums, o.drums, o.palletStop('crates')]),
      o.kioskIsland('Questions', 'answers from year 340', 0x6a3a24), o.stillInLine, o.waitingBenches((s) => s.put(personalBit('postcard'), 0.3, 0.3, 20, seat)), o.palletStop('cartons'), o.barrow, o.weighIn, o.deckUp('DOOR FELL IN. ON IT.'),
      o.lostChild, o.swallowed, o.oldSkin, o.cafe(0xa85a24, 0xb8a987, 0x27384e, 'Eddo'), o.suitcaseBed, o.drums, o.benches((s) => s.put(redThermos(), 0.5, 0.45, 0, seat), 0x5a3c22), o.porter, o.palletStop('sacks'), o.waterStop, o.callHome, o.cardsOnCrates(['Mags', 'Tomas']), o.recycling, o.cableDrums, o.mopping,
    ],
    flats: [o.litter('tickets'), o.spill('coffee', 1), o.lostThing, o.lostToo, o.drain, o.cover('LOCK 1'), o.puddle, o.spill('oil'), o.grit(), o.chalked, ...o.hiveFlats],
  },
  // A harbour: heavy things, put down where there was room
  dock: {
    start: [o.forkliftStop(0xb07c22, '5'), o.cardsOnCrates(['Mags', 'Tomas'])],
    islands: [
      ...o.core(o.boxInTheOpen(2, 'open'), o.trailer, o.forkliftStop(0xb07c22, '9'), o.beltToNowhere, o.palletStop('cartons'), o.dockOffice),
      o.block(o.boxes(3, 3), [o.palletStop('drums'), o.forkliftStop(0x3f6a6a, '12'), o.cableDrums, o.palletStop('crates'), o.cardsOnCrates(['Mags', 'Oona', 'Lou'])]),
      o.block(o.dockOffice, [o.weighIn, o.beltToNowhere, o.palletStop('tins'), o.barrow]),
      o.block(o.boxes(2, 8), [o.craneAtRest, o.drums, o.palletStop('sacks'), o.weldingSpot, o.cableDrums]),
      o.block(o.waterTower, [o.teaBreak('Mags'), o.palletStop('cartons'), o.trailer]),
      o.boxInTheOpen(3, 'open'), o.forkliftStop(0x3f6a6a, '12'), o.trailer, o.boxInTheOpen(1, 'ajar'), o.beltToNowhere, o.cableDrums, o.swallowed, o.palletStop('drums'), o.cardsOnCrates(['Mags', 'Oona', 'Lou']), o.craneAtRest, o.palletStop('crates'), o.weighIn, o.deckUp('RATTLES. NOT ME.'), o.oldSkin,
      o.boxInTheOpen(5, 'closed'), o.teaBreak('Mags'), o.drums, o.palletStop('tins'), o.weldingSpot, o.barrow, o.greyBoxes, o.mopping, o.palletStop('sacks'), o.suitcaseBed,
    ],
    flats: [o.spill('oil', 1.8), o.spill('rust', 1.6), o.puddle, o.shavings, o.cover('HOLD 2'), o.drain, o.lostThing, o.grit(), o.litter('office'), o.spill('paint', 1.2, 0xa8842e), ...o.hiveFlats],
  },
  // Beds, trolleys and people who waited for people in beds
  cryo: {
    start: [o.knittingCircle, o.gurneyStop],
    islands: [
      ...o.core(o.roundTheTree(4.4, 'blossom', 0x4a7a72), o.firstAidClass, o.berthOnTheWay(41), o.roundTheTree(4.8, 'blossom', 0x3f5f7a), o.wheelchairRace, o.greenRoom(), o.nurses),
      o.block(o.nurses, [o.gurneyStop, o.waitingRow, o.gurneyStop, o.waitingRow]),
      o.block(o.bigTree(5, 'blossom', 0x4a7a72), [o.knittingCircle, o.benches(), o.wheelchairRace, o.chess]),
      o.block(o.palmHouse, [o.checkUp, o.laundryRound, o.firstAidClass, o.coldStore]),
      o.block(o.waterTower, [o.berthOnTheWay(12), o.theatreOverflow, o.coldStore]),
      o.waitingRow, o.gurneyStop, o.roundTheTree(4.2, 'blossom', 0x4a7a72), o.wheelchairRace, o.knittingCircle, o.checkUp, o.laundryRound, o.swallowed, o.firstAidClass, o.coldStore, o.deckUp('DRIP. FOUND IT.'), o.berthOnTheWay(12), o.oldSkin, o.theatreOverflow, o.waterStop, o.mopping, o.chess, o.gurneyStop, o.waitingRow,
    ],
    flats: [o.drain, o.lostThing, o.puddle, o.spill('coffee', 0.9), o.litter('office'), o.lostToo, o.cover('OXYGEN'), o.chalked, ...o.hiveFlats],
  },
  // The road into the cold is narrow and has its own furniture; this is for the wide ends of it
  nautilus: {
    start: [o.berthOnTheWay(8, 0x5a6a86), o.knittingCircle],
    islands: [
      ...o.core(o.roundTheTree(4, 'blossom', 0x3f5f7a), o.berthOnTheWay(17, 0x5a6a86), o.wheelchairRace),
      o.knittingCircle, o.berthOnTheWay(21, 0x5a6a86), o.emptyBerth, o.coldStore, o.swallowed, o.waitingRow, o.laundryRound, o.deckUp('PIPE 9 SINGS.'), o.berthOnTheWay(33), o.oldSkin, o.mopping,
    ],
    flats: [o.drain, o.lostThing, o.lostToo, o.cover('COOLANT'), o.puddle, ...o.hiveFlats],
    every: 8,
  },
  // Hot work, and where people sat down from it
  smelter: {
    start: [o.weldingSpot, o.teaBreak('Oona')],
    islands: [
      ...o.core(o.spareTurbine, o.kilnStack, o.mouldTrain, o.craneAtRest, o.benchIsland, o.palletStop('tins'), o.trailer),
      o.block(o.turbineHeart, [o.weldingSpot, o.benchIsland, o.palletStop('crates'), o.teaBreak('Oona'), o.drums]),
      o.block(o.kilnStack, [o.ingotStack, o.mouldTrain, o.cableDrums, o.weldingSpot]),
      o.block(o.glowingFurnace, [o.ingotStack, o.mouldTrain, o.ingotStack, o.palletStop('drums'), o.teaBreak('Mags')]),
      o.block(o.waterTower, [o.cardsOnCrates(['Oona', 'Mags']), o.waterStop, o.jigsaw]),
      o.spareTurbine, o.ingotStack, o.weldingSpot, o.teaBreak('Oona'), o.benchIsland, o.craneAtRest, o.mouldTrain, o.swallowed, o.drums, o.deckUp('WARM. TOO WARM.'), o.cardsOnCrates(['Oona', 'Mags']), o.palletStop('crates'), o.oldSkin, o.cableDrums, o.mendingDay, o.palletStop('drums'), o.waterStop, o.ingotStack, o.mopping, o.jigsaw,
    ],
    flats: [o.spill('oil', 1.8), o.spill('rust', 1.6), o.shavings, o.drain, o.cover('SLAG'), o.lostThing, o.grit(0x3a3633), o.litter('newspaper'), o.lostToo, ...o.hiveFlats],
  },
  switchback: {
    start: [o.teaBreak('Oona'), o.mouldTrain],
    islands: [
      ...o.core(o.kilnStack, o.trailer, o.craneAtRest, o.benchIsland, o.mouldTrain, o.boxInTheOpen(4, 'ajar'), o.waterStop),
      o.block(o.kilnStack, [o.mouldTrain, o.ingotStack, o.weldingSpot, o.benchIsland]),
      o.block(o.boxes(1, 6), [o.palletStop('tins'), o.craneAtRest, o.drums, o.ingotStack]),
      o.block(o.waterTower, [o.teaBreak('Mags'), o.cardsOnCrates(['Oona', 'Tomas', 'Eddo']), o.lostThings]),
      o.block(o.turbineHeart, [o.weldingSpot, o.mendingDay, o.cableDrums, o.palletStop('crates')]),
      o.mouldTrain, o.ingotStack, o.weldingSpot, o.craneAtRest, o.teaBreak('Mags'), o.swallowed, o.benchIsland, o.drums, o.spareTurbine, o.palletStop('tins'), o.cardsOnCrates(['Oona', 'Tomas', 'Eddo']), o.oldSkin, o.deckUp('GLOWS. SHOULD NOT.'), o.ingotStack, o.cableDrums, o.mendingDay, o.mouldTrain, o.weldingSpot, o.lostThings, o.mopping,
    ],
    flats: [o.spill('oil', 1.8), o.spill('rust', 1.8), o.grit(0x2f2b28), o.shavings, o.drain, o.cover('SLAG'), o.lostThing, o.litter('office'), ...o.hiveFlats],
  },
  // A farm at the end of the season
  hydroponics: {
    start: [o.beehives, o.harvest(5)],
    islands: [
      ...o.core(o.oldApple, o.greenRoom(), o.field, o.beds('chard'), o.roundTheTree(4.6, 'blossom', 0x5a5444), o.harvest(4), o.swing),
      o.block(o.rackRow, [o.beds('cabbage'), o.harvest(1), o.beds('carrot'), o.waterWorks]),
      o.block(o.oldApple, [o.beehives, o.picnic(), o.strawMan, o.harvest(2)]),
      o.block(o.field, [o.strawMan, o.pottingDay, o.beds('lettuce'), o.waterWorks]),
      o.block(o.waterTower, [o.birdTable, o.beds('chard'), o.wildCorner(), o.pottingDay]),
      o.block(o.rackRow, [o.harvest(3), o.beds('carrot'), o.canes, o.beds('cabbage')]),
      o.harvest(1), o.beehives, o.strawMan, o.waterWorks, o.beds('cabbage'), o.pottingDay, o.birdTable, o.swallowed, o.wildCorner(), o.beds('carrot'), o.picnic(), o.harvest(2), o.clipped('mop'), o.beds('lettuce'), o.oldSkin, o.deckUp('ROOTS. EVERYWHERE.'), o.teaInTheGreen, o.strawMan, o.waterWorks, o.canes, o.mopping,
    ],
    flats: [o.dryLeaves('garden'), o.straw, o.tufts, o.shroomPatch, o.puddle, o.drain, o.lostThing, o.grit(0x5a4a34), o.cover('WATER'), ...o.hiveFlats],
    every: 5,
  },
  clover: {
    start: [o.teaInTheGreen, o.swing],
    islands: [
      ...o.core(o.wildCorner(true), o.oldApple, o.greenRoom(), o.clipped('robot'), o.wildCorner(true), o.swing),
      o.block(o.oldApple, [o.swing, o.beehives, o.wildCorner(), o.birdTable]),
      o.block(o.bigTree(6, 'copper', 0x5a5444), [o.teaInTheGreen, o.roseSeat, o.wildCorner(), o.picnic((s) => s.put(blueKnitting('progress'), -0.6, 0.3))], { lights: 'lanterns' }),
      o.wildCorner(true), o.swing, o.birdTable, o.beehives, o.clipped('robot'), o.picnic((s) => s.put(blueKnitting('progress'), -0.6, 0.3)), o.roseSeat, o.wildCorner(true), o.clipped('swan'), o.teaInTheGreen, o.swallowed, o.mossyKing, o.canes, o.greenRoom(), o.strawMan, o.clipped('spiral'), o.oldSkin, o.pottingDay, o.wildCorner(), o.waterWorks, o.beds('chard'), o.wildCorner(),
    ],
    flats: [o.tufts, o.dryLeaves('garden'), o.shroomPatch, o.dryLeaves('autumn'), o.grit(0x6a6458), o.lostThing, o.puddle, o.tufts, ...o.hiveFlats],
    every: 4.6,
    years: false,
  },
  // The promenade, one hour after the band stopped
  commons: {
    start: [o.cafe(0x8a3a30, 0xb8a987, 0x7a3428, 'Lou'), o.busker],
    islands: [
      ...o.core(o.loft('commons_loft'), o.roundTheTree(5, 'copper', 0x3f5f7a), o.fountainHeart, o.cafe(0x8a3a30, 0xb8a987, 0x27384e, 'Eddo'), o.stall('books', 0x3a5a5c), o.roundTheTree(4.6, 'gold', 0x7a3428), o.greenRoom(), o.kioskIsland('Sweets', 'one each', 0x3f5f7a)),
      o.block(o.pavilion('Evening market', 0x5a2a24), [o.cafe(0x8a3a30, 0xb8a987, 0x7a3428, 'Lou'), o.popcorn, o.papers, o.cafe(0x3f5f57, 0xb8a987, 0x3f5f7a, 'Ruth'), o.flowersForSale, o.bakersTrike]),
      o.block(o.bigTree(6, 'gold', 0x3f5f7a), [o.pingPong, o.chess, o.busker, o.benches((s) => s.put(personalBit('letter'), 0.4, 0.45, 30, seat))], { lights: 'bulbs' }),
      o.block(o.hallOfPrints(['band night', 'skating', 'atrium'], 0x5a2a24), [o.callHome, o.bikes, o.cafe(0x7a5a34, 0xb0a07c, 0x4a6a62, 'Mags'), o.smile], { lights: 'bulbs' }),
      o.block(o.bigTree(5, 'blossom', 0x3f5f7a), [o.pramStop, o.kioskIsland('Programmes', 'three and a half pieces', 0x7a3428), o.waitingBenches()], { lights: 'lanterns' }),
      o.trio, o.cafe(0x8a3a30, 0xb8a987, 0x7a3428, 'Lou'), o.popcorn, o.roundTheTree(5, 'gold', 0x3f5f7a), o.kioskIsland('Programmes', 'three and a half pieces', 0x7a3428), o.pingPong, o.benches((s) => s.put(personalBit('letter'), 0.4, 0.45, 30, seat)), o.column(['band night', 'skating', 'atrium'], 0x5a2a24), o.flowersForSale, o.swallowed, o.chess, o.bikes,
      o.cafe(0x3f5f57, 0xb8a987, 0x3f5f7a, 'Ruth'), o.busker, o.smile, o.papers, o.oldSkin, o.pramStop, o.callHome, o.bakersTrike, o.deckUp('TRAM PIPE. NOT THE TRAM.'), o.recycling, o.waterStop, o.birthday, o.mopping,
    ],
    flats: [o.litter('tickets'), o.confetti, o.litter('newspaper'), o.lostThing, o.chalked, o.hops, o.cover('MAIN'), o.spill('coffee', 1), o.dryLeaves('autumn'), o.lostToo, ...o.hiveFlats],
  },
  corner: {
    start: [o.papers, o.cafe(0x3f5f57, 0xb8a987, 0x4a6a62, 'Lou')],
    islands: [
      ...o.core(o.roundTheTree(5, 'gold', 0x3a5a5c), o.stall('pots', 0x3a5a5c), o.kioskIsland('Tickets', 'to everywhere on board', 0x7a3428), o.greenRoom()),
      o.block(o.fountainHeart, [o.cafe(0x3f5f57, 0xb8a987, 0x4a6a62, 'Lou'), o.benches(), o.papers, o.cafe(0x8a3a30, 0xb0a07c, 0x27384e, 'Dray'), o.flowersForSale], { lights: 'bulbs' }),
      o.block(o.hallOfPrints(['film laundry', 'band night', 'bowling'], 0x2c4038), [o.bikes, o.callHome, o.stall('books', 0x3a5a5c)], { lights: 'bulbs' }),
      o.smallFountain, o.cafe(0x3f5f57, 0xb8a987, 0x4a6a62, 'Lou'), o.papers, o.bikes, o.stall('books', 0x3a5a5c), o.callHome, o.column(['film laundry', 'band night', 'bowling'], 0x2c4038), o.bakersTrike, o.swallowed, o.busker, o.benches(), o.hairOutside, o.cafe(0x8a3a30, 0xb0a07c, 0x27384e, 'Dray'), o.pramStop, o.oldSkin, o.smile, o.recycling, o.flowersForSale, o.deckUp('SMELLS OF SOUP.'), o.mopping,
    ],
    flats: [o.litter('newspaper'), o.cover('MAIN ST'), o.puddle, o.dryLeaves('autumn'), o.litter('tickets'), o.lostThing, o.chalked, o.drain, o.hops, o.spill('coffee', 1), ...o.hiveFlats],
  },
  hourglass: {
    start: [o.popcorn, o.suitcaseBed],
    islands: [
      ...o.core(o.roundTheTree(5, 'green', 0x4a4438), o.stall('books', 0x3a5a5c), o.kioskIsland('Left luggage', 'come back in 340', 0x2c4038), o.greenRoom(), o.stillInLine, o.iceRest),
      o.block(o.hallOfPrints(['skating', 'bowling', 'lost cat'], 0x2c4038), [o.skaters, o.popcorn, o.waitingBenches(), o.porter], { lights: 'bulbs' }),
      o.block(o.bigTree(6, 'green', 0x4a4438), [o.suitcaseBed, o.barrow, o.waitingBenches((s) => s.put(redThermos(), 0.4, 0.3, 0, seat)), o.stillInLine]),
      o.block(o.dockOffice, [o.weighIn, o.porter, o.lostChild, o.lostThings]),
      o.iceRest, o.stall('fruit'), o.porter, o.skaters, o.column(['skating', 'bowling', 'lost cat'], 0x2c4038), o.stillInLine, o.stall('pots', 0x3a5a5c), o.suitcaseBed, o.swallowed, o.waitingBenches(), o.cafe(0x7a5a34, 0xb8a987, 0x7a3428, 'Mags'), o.popcorn, o.barrow, o.smile, o.oldSkin, o.stall('cloth', 0x46543a), o.weighIn, o.papers, o.lostThings, o.pingPong, o.deckUp('CLOCK PIPE. TICKS.'), o.mopping,
    ],
    flats: [o.litter('tickets'), o.litter('newspaper'), o.confetti, o.lostThing, o.lostToo, o.cover('STATION'), o.spill('coffee', 1), o.puddle, o.chalked, ...o.hiveFlats],
  },
  // The street was one large living room, so it is furnished like one
  quarters: {
    start: [o.parlour(0x5a6a4a), o.toysOut],
    islands: [
      ...o.core(o.roundTheTree(4.2, 'green', 0x54606a), o.parlour(0x46627a), o.washDay, o.telly, o.records),
      o.block(o.bigTree(4.6, 'green', 0x54606a), [o.parlour(0x5a6a4a), o.records, o.jigsaw, o.toysOut]),
      o.parlour(0x5a6a4a), o.washDay, o.pingPong, o.toysOut, o.records, o.shelves, o.swallowed, o.ironing, o.telly, o.jigsaw, o.pramStop, o.dinner, o.oldSkin, o.bikes, o.parlour(0x7a4a3a), o.lostThings, o.deckUp('KNOCKS TWICE. POLITE.'), o.mopping, o.hoovering,
    ],
    flats: [o.oldRug([0x5d2320, 0x2f4a5a, 0x5a5a34]), o.lostThing, o.chalked, o.hops, o.lostToo, o.spill('coffee', 1), o.litter('newspaper'), o.cover('HEATING'), ...o.hiveFlats],
  },
  // People who drew stars for a living
  bridge: {
    start: [o.globe, o.charts],
    islands: [
      ...o.core(o.shipInGlass, o.settees(), o.deskRing, o.roundTheTree(4.2, 'green', 0x26384a), o.globe, o.settees(), o.charts),
      o.block(o.holoRound, [o.deskRing, o.charts, o.deskRing, o.spareConsole]),
      o.block(o.orrery, [o.globe, o.lookout, o.settees(), o.shipInGlass]),
      o.block(o.pillarOfTapes, [o.telex, o.spareConsole, o.paperwork, o.starsToFold]),
      o.block(o.stairToNothing, [o.chess, o.prizes, o.settees(), o.telex]),
      o.charts, o.globe, o.deskRing, o.shipInGlass, o.settees(), o.lookout, o.spareConsole, o.swallowed, o.chess, o.clockwork, o.telex, o.paperwork, o.oldSkin, o.periscopeSpot, o.deckUp('HUMS IN B FLAT.'), o.starsToFold, o.prizes, o.settees(), o.mopping,
    ],
    flats: [o.litter('office'), o.oldRug([0x26384a, 0x4c1712]), o.lostThing, o.spill('coffee', 0.9), o.strewnStars, o.cover('SIGNALS'), o.lostToo, o.drain, ...o.hiveFlats],
  },
  horseshoe: {
    start: [o.lookout, o.settees()],
    islands: [
      ...o.core(o.settees(), o.greenRoom(), o.globe, o.roundTheTree(4.4, 'green', 0x26384a), o.shipInGlass),
      o.block(o.orrery, [o.globe, o.settees(), o.starsToFold, o.charts]),
      o.block(o.palmHouse, [o.shipInGlass, o.lookout, o.chess, o.benches((s) => s.put(redThermos(), -0.5, 0.45, 0, seat), 0x4a2e1a)]),
      o.shipInGlass, o.lookout, o.settees(), o.globe, o.charts, o.greenRoom(), o.clockwork, o.swallowed, o.starsToFold, o.chess, o.prizes, o.trio, o.benches((s) => s.put(redThermos(), -0.5, 0.45, 0, seat), 0x4a2e1a), o.oldSkin, o.periscopeSpot, o.lookout, o.deckUp('DO NOT LOOK DOWN. I DID.'), o.mopping,
    ],
    flats: [o.strewnStars, o.oldRug([0x26384a, 0x4c1712, 0x2f3f34]), o.lostThing, o.litter('office'), o.spill('coffee', 0.8), o.lostToo, ...o.hiveFlats],
  },
  // Always tidy, always a little too new
  xenocrypt: {
    start: [o.greyBoxes, o.interview],
    islands: [
      ...o.core(o.tank('whole'), o.greyBoxes, o.emitters, o.labTable, o.stones, o.tank('empty'), o.interview),
      o.block(o.threeTanks, [o.labTable, o.greyBoxes, o.interview, o.emitters]),
      o.block(o.pillarOfTapes, [o.greyOffice, o.greyBoxes, o.telex, o.interview]),
      o.block(o.columnOfResin, [o.swallowed, o.oldSkin, o.littleNest], { where: 'hive' }),
      o.tank('cracked'), o.greyBoxes, o.interview, o.labTable, o.emitters, o.swallowed, o.greyOffice, o.stones, o.tank('empty'), o.oldSkin, o.littleNest, o.palletStop('company'), o.deckUp('NOT ON MY MAP.'), o.greyBoxes, o.telex, o.mopping,
    ],
    flats: [o.litter('office'), o.lostThing, o.shroomPatch, o.cover('NO ENTRY'), ...o.hiveFlats, o.drain],
  },
  nest: {
    start: [o.greyOffice, o.waitingRow],
    islands: [
      ...o.core(o.tank('empty'), o.waitingRow, o.greyOffice, o.stones, o.labTable, o.greyBoxes),
      o.block(o.greatNestHere, [o.littleNest, o.swallowed, o.littleNest, o.oldSkin], { where: 'hive' }),
      o.block(o.threeTanks, [o.labTable, o.greyBoxes, o.theatreOverflow, o.interview]),
      o.block(o.pillarOfTapes, [o.greyOffice, o.waitingRow, o.greyBoxes]),
      o.block(o.columnOfResin, [o.dinnerInResin, o.littleNest, o.oldSkin, o.swallowed], { where: 'hive' }),
      o.littleNest, o.interview, o.swallowed, o.greyOffice, o.dinnerInResin, o.labTable, o.littleNest, o.oldSkin, o.greyBoxes, o.tank('cracked'), o.waitingRow, o.dinnerInResin, o.littleNest, o.theatreOverflow, o.palletStop('company'), o.oldSkin, o.deckUp('WHO DUG THIS.'), o.mopping,
    ],
    flats: [...o.hiveFlats, o.litter('office'), o.shroomPatch, o.lostThing, o.lostToo, o.drain, o.cover('NOT LISTED')],
  },
  // The square of the ship
  atrium: {
    start: [o.chess, o.roseSeat],
    islands: [
      ...o.core(o.roundTheTree(5.4, 'blossom', 0x54606a), o.greenRoom(), o.clipped('swan'), o.roundTheTree(5, 'green', 0x54606a), o.fountainHeart, o.birdTable, o.mossyKing),
      o.block(o.fountainHeart, [o.benches(), o.birdTable, o.roseSeat, o.benches((s) => s.put(personalBit('letter'), -0.4, 0.45, 20, seat)), o.greenRoom()], { lights: 'lamps' }),
      o.block(o.bigTree(6.5, 'blossom'), [o.cafe(0x4a5a6a, 0xb8a987, 0x27384e, 'Bashir'), o.chess, o.flowersForSale, o.picnic()], { lights: 'lanterns' }),
      o.block(o.bigTree(6.5, 'green'), [o.clipped('robot'), o.birdTable, o.clipped('spiral'), o.roseSeat]),
      o.block(o.palmHouse, [o.globe, o.lookout, o.waitingBenches(), o.busker], { lights: 'lamps' }),
      o.block(o.bigTree(6, 'gold'), [o.wildCorner(), o.pramStop, o.canes, o.picnic()]),
      o.roundTheTree(5.4, 'blossom', 0x54606a), o.clipped('robot'), o.birdTable, o.waitingBenches(), o.greenRoom(), o.cafe(0x4a5a6a, 0xb8a987, 0x27384e, 'Bashir'), o.roseSeat, o.chess, o.swallowed, o.globe, o.flowersForSale, o.benches((s) => s.put(personalBit('letter'), -0.4, 0.45, 20, seat)), o.roundTheTree(5, 'green', 0x54606a), o.picnic(), o.pramStop, o.oldSkin, o.mossyKing, o.busker, o.clipped('spiral'), o.deckUp('PENNY IN IT. PUT IT BACK.'), o.lookout, o.waterStop, o.canes, o.mopping,
    ],
    flats: [o.dryLeaves('autumn'), o.lostThing, o.confetti, o.dryLeaves('garden'), o.strewnStars, o.chalked, o.cover('GARDENS'), o.lostToo, o.puddle, ...o.hiveFlats],
  },
  // A town that was built for one evening and then kept
  hill: {
    islands: [
      o.block(o.hallOfPrints(['atrium', 'pond', 'skating'], 0x1d4646), [o.waitingBenches(), o.porter, o.lostChild, o.waitingBenches((s) => s.put(personalBit('postcard'), 0.3, 0.3, 20, seat))], { lights: 'bulbs' }),
      o.block(o.bigTree(6.4, 'blossom'), [o.cafe(0x5e1c16, 0xb8a987, 0x1d4646, 'Lou'), o.waitingBenches(), o.busker, o.stillInLine], { lights: 'lanterns' }),
      o.fountainHeart, o.roundTheTree(5, 'copper', 0x1d4646), o.stillInLine, o.kioskIsland('Programmes', 'one hill, one evening', 0x5e1c16), o.barrow, o.roundTheTree(4.6, 'blossom', 0x5e1c16), o.stall('fruit'), o.flowersForSale,
      o.busker, o.porter, o.chess, o.trio, o.waitingBenches(), o.popcorn, o.bikes, o.pramStop, o.benches(), o.roundTheTree(4.6, 'gold', 0x1d4646), o.lostChild, o.bakersTrike, o.canes, o.clipped('swan'), o.mopping, o.birdTable, o.swallowed, o.waterStop, o.hoovering, o.suitcaseBed,
    ],
    flats: [o.litter('tickets'), o.puddle, o.confetti, o.lostThing, o.drain, o.chalked, o.cover('SLUICE'), o.lostToo, o.dryLeaves('autumn'), o.strewnStars, o.puddle, ...o.hiveFlats],
  },
  // Rooms without walls, with a card that says what they will be
  islands: {
    start: [o.picnic(), o.parlour(0x8a5a3a)],
    islands: [
      ...o.core(o.roundTheTree(4.6, 'green', 0x8a7a5a), o.records, o.toysOut, o.dinner),
      o.block(o.oldApple, [o.picnic(), o.swing, o.birdTable, o.teaInTheGreen]),
      o.showSet('Living room', 'Seats four, or two and a dog', (s) => {
        s.put(homeRug(3, 2.2, 'kilim'), 0, 0.1, 90).put(sofa(0x8a5a3a, 2), 0, -0.8).put(armchair(0x5a7a72), -1.3, 0.5, 70).put(coffeeTable(0x5a3c22), 0, 0.2).put(floorLamp(0xb08a4a), 1.35, -0.8).put(housePlant('plastic', 0x9b5336, 2), 1.3, 0.1);
      }, 2.2),
      o.showSet('Bedroom', 'Wake up to a real morning', (s) => {
        s.put(crewBed(0xa8a08c, 0x5a7a8a, 'made'), 0, -0.3).put(nightstand(0x6a4a2c), -0.85, -1).put(tableLamp(0xb08a4a), -0.85, -1, 0, { y: 0.6, solid: false }).put(chestOfDrawers(0x6a4a2c, 0), 1.25, -0.8, -20);
      }),
      o.showSet('Kitchen', 'Everything works, except the oven', (s) => {
        s.put(cooker(0xa8a48f), -0.8, -0.6).put(kitchenUnit(0.8, 'sink', 0x7f8f82), 0, -0.6).put(fridge(0xa8b0a4, false), 0.85, -0.6).put(diningTable(1.3, 0.8, 0x8a6a44), 0, 0.75).put(woodChair(0x7a4a3a), -0.9, 0.75, 90).put(plate(), -0.3, 0.75, 0, { y: 0.757, solid: false });
      }),
      o.picnic(), o.roundTheTree(4.6, 'green', 0x8a7a5a), o.swallowed,
      o.showSet('Balcony', 'With weather', (s) => {
        s.put(deckChair(), -0.7, 0, 10).put(deckChair(0x2f5a58, 0xb8ae94), 0.6, -0.1, -8).put(housePlant('plastic', 0x8a5a44, 1), -1.5, -0.5).put(crewMug('Pim', false), 0, 0.3, 20);
      }, 1.9),
      o.showSet('Study', 'For all the letters you will write', (s) => {
        s.put(bookcase(1.2, 1.5, 0x5a3c22, 'half', 2), -0.8, -0.8).put(armchair(0x6a4a3a, true, true), 0.7, -0.1, -40).put(washBasin(), 1.5, -0.8, -60);
      }, 2.1),
      o.clipped('ball'), o.oldSkin, o.toysOut, o.birdTable, o.greyBoxes, o.telly, o.washDay, o.deckUp('NOTHING UNDER HERE. NOTHING.'), o.bikes, o.mopping,
    ],
    flats: [o.dryLeaves('garden'), o.lostThing, o.grit(), o.litter('office'), o.tufts, o.lostToo, o.chalked, ...o.hiveFlats],
    years: false,
  },
};
