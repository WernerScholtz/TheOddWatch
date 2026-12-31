import type { RadioLine } from '../characters/lines';
import type { CharacterId } from '../characters/roster';

/**
 * What is said on Lantern hill. The night before the launch forty thousand people walked up there, and each of them hung
 * up a paper lantern with a name on it. Patch lights one every evening and reads out the name. The first round took a
 * hundred and nine years.
 *
 * And there is the matter of the carp. For two hundred years Patch has written "carp missing again, suspect heron" into
 * the log, and Solaris has said that there are no herons aboard.
 */

/** Before the way back is cut, for each of the first three acts; when it is lost; and when the wagon rolls */
type Beats = Record<'hush' | 'lost', [RadioLine[], RadioLine[], RadioLine[]]> & Record<'roll' | 'arm' | 'dusk', RadioLine[]>;

const SAID: Record<CharacterId, Beats> = {
  patch: {
    hush: [
      [['patch', 'It has gone quiet. I do not like quiet. Quiet is when the bucket falls over.', 'idle']],
      [['patch', 'They have stopped. Solaris, why have they stopped?', 'idle'], ['solaris', 'They are waiting for the others.']],
      [['patch', 'I can hear my own feet. I have very loud feet.', 'idle']],
    ],
    lost: [
      [
        ['solaris', 'That was not the wave. This is the wave. We cannot hold the shore, little one. Put me on the wagon.'],
        ['patch', 'You are on the wagon. You have been on the wagon since Tuesday.', 'combat'],
      ],
      [
        ['solaris', 'The lower town is lost. Bring me up the market steps, and then open the sluices.'],
        ['patch', 'All of them? I have only just dried the cellars.', 'hit'],
      ],
      [
        ['solaris', 'They walk over the water, they walk over the roofs. There is only the square left.'],
        ['patch', 'Then we go home. Mind the step.', 'combat'],
      ],
    ],
    roll: [['patch', 'Next stop, further up. Please hold on to the handrail.', 'happy']],
    arm: [
      ['solaris', 'Patch. That arm is as long as a tram.'],
      ['patch', 'It is lying down. When it lies down it is tired. I am the same.', 'hit'],
    ],
    dusk: [
      ['solaris', 'That was the last of the hive. And it is still here. It is putting out the lanterns, one after the other.'],
      ['patch', 'It does not like the light. Well. There is a lantern on the west side that nobody has ever dared to switch on.', 'combat'],
    ],
  },
  mags: {
    hush: [
      [['mags', 'Quiet. In thirty years on a dock, quiet has never once been good news.']],
      [['mags', 'They\'ve gone for reinforcements. I would\'ve done.']],
      [['mags', 'Duchess has her ears back. She hasn\'t got ears. That\'s how bad it is.']],
    ],
    lost: [
      [
        ['mags', 'Right, that\'s more than one forklift can carry. Heart on the wagon, wheels up, everybody walks.'],
        ['patch', 'She says that to me every spring clean.', 'idle'],
      ],
      [
        ['mags', 'Give it up. Up the steps with her. I\'ve pushed heavier than that with a hangover.'],
        ['patch', 'The sluices are at the top, on the left. The big wheel. It sticks.', 'idle'],
      ],
      [['mags', 'One more hill. There\'s always one more hill. Come on, girl, last delivery of the day.']],
    ],
    roll: [['mags', 'Mind your backs! Heart of the ship coming through!']],
    arm: [
      ['mags', 'What in the seven docks is that?'],
      ['patch', 'The heron.', 'idle'],
      ['mags', 'Patch, love. Hit it while it\'s lying there, and we\'ll have a talk about birds.'],
    ],
    dusk: [
      ['mags', 'Bugs are done. Big lad isn\'t. Look at that, it\'s snuffing them out like birthday candles.'],
      ['patch', 'There is a very large lantern on the roof, on the west side. It has a switch. I was never allowed.', 'hit'],
      ['mags', 'You are allowed.'],
    ],
  },
  oona: {
    hush: [
      [['oona', 'Nothing on the hull for eleven seconds. They usually manage four.']],
      [['oona', 'I count no footsteps. I do not trust a number that round.']],
      [['oona', 'Quiet. The heart has gone up by two beats. She has noticed as well.']],
    ],
    lost: [
      [
        ['oona', 'I make that three hundred of them and one of me. The wagon has steam in nine seconds.'],
        ['solaris', 'Go with me, Oona. I do not steer very well.'],
      ],
      [
        ['oona', 'There are forty thousand tonnes of lake behind those sluices. Get her up the steps and I will introduce them.'],
        ['patch', 'It is thirty-one degrees. I have kept it nice.', 'idle'],
      ],
      [['oona', 'They are using my aqueduct. It is rated for water and for one inspector. Up to the square.']],
    ],
    roll: [['oona', 'Two and a half metres a second. That is what she does. Do not ask for three.']],
    arm: [
      ['oona', 'Thirty-four metres, one joint, no bones. Who signed for that?'],
      ['patch', 'It was in a teacup.', 'hit'],
      ['oona', 'It needs three seconds to lift it again. Use them.'],
    ],
    dusk: [
      ['oona', 'The hive is finished. This one is not hive. It is putting my lanterns out, and I wired half of those.'],
      ['patch', 'The big one, Oona. On the west side. You said it would blow every fuse on the ship.', 'idle'],
      ['oona', 'I said it might. Switch it on.'],
    ],
  },
  hunter: {
    hush: [
      [['hunter', 'The grass has stopped moving.'], ['solaris', 'There is no grass. It is being poetic.']],
      [['hunter', 'They hold their breath. So do I.']],
      [['hunter', 'Now.'], ['patch', 'Now what?', 'idle']],
    ],
    lost: [
      [
        ['hunter', 'A good hunter knows when to be the deer. Go.'],
        ['patch', 'It called me a deer.', 'happy'],
      ],
      [
        ['hunter', 'Let the river do it.'],
        ['patch', 'The sluices. At the head of the steps. The wheel sticks, so lean on it.', 'idle'],
      ],
      [['hunter', 'Up. The nest is always up.']],
    ],
    roll: [['solaris', 'It walks beside me. It has put one hand on the wagon. Nobody asked it to.']],
    arm: [
      ['hunter', 'I know this one.'],
      ['solaris', 'Or it owes this one money. Wait until the arm lies down.'],
    ],
    dusk: [
      ['hunter', 'This is not prey. This is something that cannot sleep because the light is on.'],
      ['patch', 'Then we need one light that is brighter than it can bear. I know which. It is on the west side.', 'idle'],
    ],
  },
};

/** By name of the beat: `patch_siege_hush_1`, `mags_siege_roll` */
export const SIEGE_LINES: Record<string, RadioLine[]> = Object.fromEntries(
  Object.entries(SAID).flatMap(([who, b]) => [
    ...(['hush', 'lost'] as const).flatMap((k) => b[k].map((lines, i): [string, RadioLine[]] => [`${who}_siege_${k}_${i + 1}`, lines])),
    ...(['roll', 'arm', 'dusk'] as const).map((k): [string, RadioLine[]] => [`${who}_siege_${k}`, b[k]]),
  ])
);

/** What is said in the films, by whoever has the shift: the words of the ship and of Patch do not change */
export interface FilmLines {
  bridge: RadioLine;
  flood: [RadioLine, RadioLine];
  square: RadioLine;
  head: RadioLine;
  bedtime: RadioLine;
  names: RadioLine;
  night: RadioLine;
}

export const FILM_LINES: Record<CharacterId, FilmLines> = {
  patch: {
    bridge: ['patch', 'That is not a heron.', 'hit'],
    flood: [['patch', 'I have kept that water warm for two hundred years.', 'idle'], ['patch', 'Bath time.', 'happy']],
    square: ['patch', 'Good evening, everybody.', 'happy'],
    head: ['patch', 'You used to fit in a teacup.', 'hit'],
    bedtime: ['patch', 'Yes. It is past your bedtime as well.', 'idle'],
    names: ['patch', 'One for everybody who walked up here. I have read out every name. Most of them twice.', 'happy'],
    night: ['patch', 'Good night, everybody.', 'happy'],
  },
  mags: {
    bridge: ['mags', 'Patch. About your heron.'],
    flood: [['patch', 'I have kept that water warm for two hundred years.', 'idle'], ['mags', 'Then they can have a bath on me.']],
    square: ['mags', 'Would you look at that. He\'s kept every single one.'],
    head: ['mags', 'I\'ve seen smaller shuttles.'],
    bedtime: ['mags', 'Closing time, darling. Drink up.'],
    names: ['patch', 'Yours is the red one, by the steps. It hangs a little crooked. You hung it crooked.', 'happy'],
    night: ['mags', 'Good night, you lovely lot. See you at breakfast.'],
  },
  oona: {
    bridge: ['oona', 'Not a heron. I would like that in the log.'],
    flood: [['patch', 'I have kept that water warm for two hundred years.', 'idle'], ['oona', 'Forty thousand tonnes. Mind your feet.']],
    square: ['oona', 'Every lamp. He has changed every wick. Two hundred years, and not one is missing.'],
    head: ['oona', 'I designed that lake for ducks.'],
    bedtime: ['oona', 'Two hundred thousand candela. Shut your eyes.'],
    names: ['patch', 'Yours has a gear on it. I read it out on a Tuesday. It was a good Tuesday.', 'happy'],
    night: ['oona', 'All circuits closed. Good night.'],
  },
  hunter: {
    bridge: ['hunter', 'What is a heron?'],
    flood: [['patch', 'I have kept that water warm for two hundred years.', 'idle'], ['hunter', 'Good. They like cold.']],
    square: ['hunter', 'So many young.'],
    head: ['hunter', 'Old one. You have grown.'],
    bedtime: ['hunter', 'Sleep, old one. Nobody hunts tonight.'],
    names: ['patch', 'One of them has no name on it. I put it up last week. It is for our visitor.', 'happy'],
    night: ['hunter', 'Good night. I have practised that.'],
  },
};
