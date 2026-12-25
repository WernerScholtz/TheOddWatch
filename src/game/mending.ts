import type { ComputedModifiers, MapId } from '../types';
import type { RadioLine } from './characters/lines';

/**
 * The big repairs. Every map of the ship has one thing that has been waiting for two hundred years, and Patch has had
 * the list for as long. A job costs a lot of scrap, takes a night, and is done for good: the map is built anew with the
 * thing in order (`stage.mended`), and everybody aboard has something of it from then on, on every map.
 */
/** A slow move of the camera in tiles, and metres above the deck */
interface MendShot {
  from: [number, number, number];
  to: [number, number, number];
  look: [number, number, number];
  fov?: number;
}

export interface MendDef {
  map: MapId;
  name: string;
  cost: number;
  /** The work order, as Patch wrote it. Paragraphs are separated by an empty line */
  order: string;
  /** What everybody has of it, as one sentence, and in a few words for the deck plan */
  gain: string;
  brief: string;
  /** Where the work order stands: tile, and which way it faces */
  at: [number, number, number];
  /** The first look at it when it is done: from, to, looking at. Tile and metres above the deck */
  shot: MendShot;
  /** The last line is said here */
  close?: MendShot;
  /** How long it took, and what was heard in the dark */
  later: string;
  dark: string;
  /** Said once, as soon as there is enough scrap for it */
  nudge: RadioLine[];
  /** Said while the camera looks at it. `if`: somebody who has to be aboard for that, or the line is left out */
  said: Array<{ line: RadioLine; if?: 'mags' | 'oona' | 'hunter' }>;
  /** Only when all the others are done */
  last?: boolean;
}

export const MENDS: MendDef[] = [
  {
    map: 'dock',
    name: "Mags's parlour",
    cost: 2600,
    order:
      "Mags moved into a box, and the box was on the crane when the last whistle blew. I go up twice a year to dust. It sways.\n\nI would like to put it down now. I need one motor, four brake shoes, and somebody to say stop.",
    gain: 'Loads, valves and everything else with a lever are ready again in half the time.',
    brief: 'Levers ready in half the time',
    at: [52.8, 23, 144],
    shot: { from: [56, 21.4, 3], to: [58.2, 20.6, 5.2], look: [60.4, 15.6, 5.6] },
    later: 'Nine hours later',
    dark: 'Left a bit. Left. The other left.',
    nudge: [['patch', 'I have counted. There is enough in the box for the crane. The order stands right next to it.', 'happy'], ['solaris', 'Then put her sofa down, little one.']],
    said: [
      { line: ['solaris', 'Down, and nothing broken. The lamps are still on in there.'] },
      { line: ['mags', 'That is my sofa. That is my actual sofa. Nobody look at me for a minute.'], if: 'mags' },
      { line: ['patch', 'I have put the kettle on. It is what one does.', 'happy'] },
    ],
  },
  {
    map: 'nautilus',
    name: 'The night lights',
    cost: 3000,
    order:
      'The rows have been dark since the big frost. The sleepers do not mind. Pim minded. He said that somebody who wakes up should be able to see that he is awake.\n\nI need four hundred small bulbs and one long ladder.',
    gain: 'The core mends a tenth of its health after every wave.',
    brief: 'The core mends itself between waves',
    at: [21.8, 27, -101],
    shot: { from: [37.4, 26, 2.6], to: [39.6, 26.6, 4.6], look: [50, 26, 6] },
    later: 'One night and four hundred bulbs later',
    dark: 'Three hundred and ninety-eight. Oh. That one was already on.',
    nudge: [['patch', 'Four hundred small bulbs. We could afford four hundred small bulbs.', 'happy'], ['solaris', 'The order is up on the second turn. You put it there in year nine.']],
    said: [
      { line: ['solaris', 'Oh. They look so young with the lights on.'] },
      { line: ['patch', 'Pim has number one. It is not brighter than the others. It is a little brighter.', 'happy'] },
    ],
  },
  {
    map: 'switchback',
    name: 'Ladle three',
    cost: 4200,
    order:
      'The shift bell went in the middle of a pour, and a bell is a bell, so everybody went home. It was going to be a bell, too. Oona made the mould herself and would not tell anybody what for.\n\nI need the furnace for one night, and something for my ears.',
    gain: 'Good metal for everybody: defenses take a third more before they break.',
    brief: 'Defenses last a third longer',
    at: [47.8, 53.8, 167],
    shot: { from: [49.6, 51, 2.8], to: [50.8, 50.2, 4.6], look: [52.6, 43, 8.2] },
    later: 'One pour later',
    dark: 'Stand back, please. It is going to do what it wanted to do for two hundred years.',
    nudge: [['patch', 'We have enough to finish the pour. The order is down by the casting beds.', 'happy'], ['solaris', 'I have put something in my ears. In so far as I have any.']],
    said: [
      { line: ['solaris', 'The whole ship hummed. I felt it in my keel.'] },
      { line: ['oona', 'It is for the day we get there. That is what it says on the inside. Do not ring it yet.'], if: 'oona' },
      { line: ['patch', 'I have only polished it. It went by itself.', 'happy'] },
    ],
  },
  {
    map: 'clover',
    name: 'The rain',
    cost: 3600,
    order:
      'Bashir had it raining every second night at nine. The children ran out to stand in it. Then a valve stuck, and I went on with the can. There are three domes. There is one can.\n\nI need eleven valves, and an evening when nobody needs the ceiling.',
    gain: 'Whoever is on shift recovers twice as fast.',
    brief: 'You recover twice as fast',
    at: [28.8, 35.4, 11],
    shot: { from: [36, 20.6, 3.4], to: [35.6, 18.6, 5], look: [35, 10, 3] },
    later: 'Eleven valves later',
    dark: 'It should start about now. Or now. Now?',
    nudge: [['patch', 'Eleven valves. We have enough for eleven valves. The order is by the pond.', 'happy'], ['solaris', 'The tulips have been leaning towards that pipe for two hundred years.']],
    said: [
      { line: ['solaris', 'Everything that was waiting has come out at once.'] },
      { line: ['patch', 'The plastic ones too. I am almost certain.', 'happy'] },
    ],
  },
  {
    map: 'corner',
    name: 'The picture house',
    cost: 3800,
    order:
      'The front has forty-one dead bulbs, and the projector stops at the gate. I know the film by heart up to there. It is about a horse. I have never found out whether it gets home.\n\nI need bulbs, a drive belt, and ninety minutes.',
    gain: 'Main Street is on time again: everybody is a little quicker on their feet.',
    brief: 'Everybody runs 6% faster',
    at: [56.9, 7.6, -9],
    shot: { from: [53.4, 15.8, 2.2], to: [53, 13.2, 3.2], look: [53, 6.6, 5] },
    later: 'Forty-one bulbs and one film later',
    dark: 'Hush. It has started.',
    nudge: [['patch', 'We could open the picture house. The order is next to the ticket window.', 'happy'], ['solaris', 'I will be late. I always am. Start without me.']],
    said: [
      { line: ['solaris', 'Well? Does it get home?'] },
      { line: ['patch', 'I would rather not say. Somebody may still want to see it.', 'happy'] },
    ],
  },
  {
    map: 'hourglass',
    name: 'The great clock',
    cost: 4000,
    order:
      'It stopped at ten to three in year eleven, and since then it has always been nearly teatime. I have tried two hundred and twelve times. I think now that it was never the big hand.\n\nI need one small hand.',
    gain: 'Whoever is on shift has the ability and the dash ready a fifth sooner.',
    brief: 'Ability and dash ready a fifth sooner',
    at: [41.2, 17.4, -48],
    shot: { from: [39, 24.8, 2.6], to: [40.4, 24.3, 4.6], look: [44, 23, 8.6] },
    later: 'Try two hundred and thirteen',
    dark: 'Tick.',
    nudge: [['patch', 'I have been thinking about the clock again.', 'idle'], ['solaris', 'Of course you have.'], ['patch', 'This time I can pay for the part. The order is up by the stairs.', 'happy']],
    said: [
      { line: ['solaris', 'It is eleven minutes slow, Patch.'] },
      { line: ['patch', 'It is two hundred years slow. I am very proud of it.', 'happy'] },
    ],
  },
  {
    map: 'quarters',
    name: 'Supper',
    cost: 4600,
    order:
      'I lay the table for sixty-four every year. I have never lit the candles, because of the rule: no naked flame without somebody there to watch it.\n\nThere is somebody there now. I need sixty-four candles, and soup.',
    gain: 'After a fall, whoever is on shift is back on their feet in half the time.',
    brief: 'Back on your feet in half the time',
    at: [18.2, 24.8, 120],
    shot: { from: [18.8, 25.2, 1.8], to: [20.4, 24.5, 2.8], look: [23.4, 26, 1.1] },
    later: 'Just before seven',
    dark: 'Sixty-two. Sixty-three. Mind your sleeve.',
    nudge: [['patch', 'Sixty-four candles and soup. We have enough. The order is by the long table.', 'happy'], ['solaris', 'You have been carrying that list since year forty.']],
    said: [
      { line: ['solaris', 'Sixty-four candles. Keep me a place anyway.'] },
      { line: ['patch', 'You have the one at the end. It has always been yours. It has a cushion.', 'happy'] },
    ],
  },
  {
    map: 'horseshoe',
    name: 'The lamp behind the stars',
    cost: 5000,
    order:
      'Ilse wanted a lamp in the middle of it, so that they would shine by themselves. She made a drawing. Then she ran out of evenings, and I have the drawing.\n\nI need one very good lamp and a steady hand. I have two very steady hands.',
    gain: 'Everybody sees better what they are aiming at: 6% more critical hits.',
    brief: '6% more critical hits',
    at: [42.6, 28, 90],
    shot: { from: [44.4, 26.8, 2.6], to: [42.6, 27.3, 4.6], look: [35, 38, 8] },
    later: 'Eight hundred and twenty stars later',
    dark: 'Nobody breathe on anything.',
    nudge: [['patch', 'There is enough for one very good lamp. The order is at the end of the walk, where one can see them all.', 'happy'], ['solaris', 'Do it, please. I have only ever seen the other stars.']],
    said: [
      { line: ['solaris', 'I look at stars all day, little one. Nobody has ever hung any up for me.'] },
      { line: ['patch', 'There were eleven when I started. I had some time.', 'happy'] },
    ],
  },
  {
    map: 'nest',
    name: 'The loudspeaker',
    cost: 5400,
    order:
      'There is a loudspeaker down here that has been stuck on the same bar for years. The wrong bar. I think that is why they are so upset. I would be.\n\nI cannot sing. I can solder. I need copper, and nobody shooting while I am on the ladder.',
    gain: 'They hear the whole song now, and walk a little slower to listen.',
    brief: 'Aliens walk 5% slower',
    at: [20.8, 26.6, 165],
    shot: { from: [17, 18, 2.4], to: [18.2, 18.8, 3.8], look: [22.4, 21.8, 3.4] },
    later: 'One very long solder joint later',
    dark: 'Try it now. From the beginning, please.',
    nudge: [['patch', 'I would like to climb up to that loudspeaker. There is an order for it, near the nests.', 'idle'], ['solaris', 'Up there? With all of them down here?'], ['patch', 'They are only cross because of the song.', 'idle']],
    said: [
      { line: ['solaris', 'All of it? To the end? I had forgotten that it has an end.'] },
      { line: ['hunter', 'It is about a door that is left open. We have the same one.'], if: 'hunter' },
      { line: ['patch', 'They have stopped to listen. I have tucked in the ones that were small.', 'idle'] },
    ],
  },
  {
    map: 'islands',
    name: 'Home',
    cost: 6000,
    order:
      'This is what the other end looks like. The painter went to bed before the last hill was done, and the E has come off HOME. I would not like anybody to arrive and find it like that.\n\nI need paint, numbers one to nine, and a crane for the E.',
    gain: 'The company pays extra for tidy work: 8% more scrap for everything.',
    brief: '8% more scrap',
    at: [65.4, 32, -103],
    shot: { from: [27.4, 41.6, 3.6], to: [24.8, 43.6, 5.4], look: [18.4, 50, 8.2] },
    later: 'Nine tins of paint later',
    dark: 'Seven is green. Seven is green. Seven is also on my foot.',
    nudge: [['patch', 'Nine tins of paint. We could get nine tins of paint! The order is on the show deck.', 'happy'], ['solaris', 'Is there still such a colour as seven?']],
    said: [
      { line: ['solaris', 'Is it really going to look like that?'] },
      { line: ['patch', 'No. But now it is finished.', 'happy'] },
    ],
  },
  {
    map: 'hill',
    name: 'The party',
    cost: 10000,
    last: true,
    order:
      'In year twelve there was a party, and everybody who was awake came to it. There has not been anybody awake for the next one.\n\nI have kept the list of what it takes. A lake. A band. Something to drink that I must not drink. Forty thousand lanterns, all at once, and somebody else to hold the ladder. People. We are four, and a ship, and forty thousand who are asleep. I have decided that it counts.',
    gain: 'It is a party.',
    brief: 'It is a party',
    at: [23.2, 50.4, 100],
    shot: { from: [22.6, 56.2, 4.6], to: [24, 54.7, 2.9], look: [36, 47.6, 6.4] },
    close: { from: [24.7, 54.1, 2.7], to: [25, 53.8, 2.35], look: [26.6, 52.6, 1.35], fov: 46 },
    later: 'That evening',
    dark: 'No, no. Over there. A bit higher. There.',
    nudge: [['patch', 'That was the whole list. There is one thing left on it.', 'happy'], ['solaris', 'I have been practising. Go and read it out.']],
    said: [
      { line: ['solaris', 'I put it in the song. Forty thousand people are dreaming of a party, Patch, and they all want to know who hung up the lanterns.'] },
      { line: ['patch', 'Tell them there is cake. Tell them that it keeps.', 'happy'] },
    ],
  },
];

export const MEND_MAP = Object.fromEntries(MENDS.map((m) => [m.map, m])) as Partial<Record<MapId, MendDef>>;

/** What has been put right in this run. The engine keeps it in the save; a map asks for it while it is built */
const done = new Set<MapId>();

/** There is one party for both maps of the atrium */
export const isMended = (map: MapId): boolean => done.has(map === 'atrium' ? 'hill' : map);
export const mendedMaps = (): MapId[] => MENDS.filter((m) => done.has(m.map)).map((m) => m.map);
export function setMended(maps: readonly MapId[]): void {
  done.clear();
  for (const m of maps) if (MEND_MAP[m]) done.add(m);
}
export const markMended = (map: MapId): void => void done.add(map);
/** The last one has to wait for all the others */
export const mendsLeft = (): number => MENDS.filter((m) => !m.last && !done.has(m.map)).length;

/** What everybody aboard has of the repairs so far; 1 or 0 where nothing has changed */
export interface MendGains {
  /** Times: levers, abilities and dashes, lying on the deck */
  levers: number;
  ability: number;
  down: number;
  /** Share of its health the core gets back after a wave */
  core: number;
  defenseHealth: number;
  recovery: number;
  alienSpeed: number;
}

export function mendGains(): MendGains {
  const has = (map: MapId, yes: number, no = 1): number => (done.has(map) ? yes : no);
  return {
    levers: has('dock', 0.5),
    ability: has('hourglass', 0.8),
    down: has('quarters', 0.5),
    core: has('nautilus', 0.1, 0),
    defenseHealth: has('switchback', 4 / 3),
    recovery: has('clover', 2),
    alienSpeed: has('nest', 0.95),
  };
}

/** The ones that are numbers of the upgrade tree as well */
export function applyMends(m: ComputedModifiers): ComputedModifiers {
  if (done.has('corner')) m.playerMoveSpeedMult *= 1.06;
  if (done.has('horseshoe')) m.critChance += 0.06;
  if (done.has('islands')) m.scrapMult *= 1.08;
  return m;
}
