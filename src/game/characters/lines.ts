import { MENDS } from '../mending';
import { REEL_LINES } from '../recordings';
import type { PatchMood, ShipSectorId } from '../../types';
import type { CharacterId } from './roster';

/**
 * What the watch says on the radio when somebody other than Patch has the shift. Patch is then at the core with a mop
 * and a microphone. Who these people are is in `planning/characters.md`; how they talk matters more than what they say.
 */

export type RadioLine = ['patch', string, PatchMood] | ['solaris' | 'mags' | 'oona' | 'hunter', string];

type Newcomer = Exclude<CharacterId, 'patch'>;

/** A word on arrival, right after the briefing, and a talk in the fourth wave */
const TALKS: Record<Newcomer, Record<ShipSectorId, [arrival: RadioLine[], talk: RadioLine[]]>> = {
  mags: {
    airlock: [
      [['mags', 'That\'s my dock. Whoever left those doors open is going to sweep it, and then get swept.']],
      [
        ['mags', 'Patch. There\'s a table laid in crew quarters. Cups, plates, the lot. It\'s clean.'],
        ['patch', 'I lay it every spring. In case you came back early.', 'happy'],
        ['mags', 'Two hundred springs. Duchess, did you know about this? She knew about this.'],
      ],
    ],
    cryo: [
      [['mags', 'Forty thousand people having a lie-in, and they wake the one with the forklift.']],
      [
        ['solaris', 'Your pod is still open, Mags. I could warm it up for you.'],
        ['mags', 'When I\'m done here. A hundred and twenty-eight more years, I was promised. I\'ve got it in writing.'],
        ['patch', 'I have the writing. It is in the drawer with the important things.', 'idle'],
      ],
    ],
    smelter: [
      [['mags', 'Mind the edge, girl. You\'re a forklift, not a fondue.']],
      [
        ['mags', 'Tomas swore we had one deck too many down here. I told him to count again. He counted eleven times.'],
        ['solaris', 'He was right. I only found out recently.'],
        ['mags', 'He\'s going to be unbearable about that.'],
      ],
    ],
    hydroponics: [
      [['mags', 'Bashir will bury me if I drive over his marrows. Keep left, Duchess. Your other left.']],
      [
        ['mags', 'We bowled in here once. With melons. Don\'t write that down, Patch.'],
        ['patch', 'It is already in the log. You got a strike.', 'happy'],
        ['mags', 'Course I did.'],
      ],
    ],
    commons: [
      [['mags', 'There\'s my bar. There\'s my stool. And there\'s something with horns sitting on it. Forks up.']],
      [
        ['patch', 'The bowling shoes are in the locker. I polished yours on Sundays.', 'idle'],
        ['mags', 'You\'re going to make a grown woman cry inside a forklift, Patch.'],
        ['patch', 'There are tissues under the seat. I put them there in year 40.', 'idle'],
      ],
    ],
    bridge: [
      [['mags', 'Never liked it up here. You can\'t trust a room without a single puddle in it.']],
      [
        ['mags', 'Solaris. A pod that\'s been opened once. How do you close it again?'],
        ['solaris', 'Mags.'],
        ['mags', 'That\'s what I thought. Not a word to Patch.'],
        ['patch', 'I am on this channel, Mags.', 'idle'],
      ],
    ],
    xenocrypt: [
      [['mags', 'So this is the extra deck. Tomas bet me a drink on it in year 9. I owe him a drink.']],
      [
        ['mags', 'Thirty years I\'ve shifted freight. You don\'t strap a thing down like this unless it\'s already moved.'],
        ['solaris', 'I do not remember loading it.'],
        ['mags', 'No. Somebody made sure of that. When I find him, he can carry it back.'],
      ],
    ],
    atrium: [
      [['mags', 'Big room, no end of doors, one forklift. I\'ve had worse Saturdays.']],
      [
        ['mags', 'I went by the shift board. Somebody had wiped my name off it.'],
        ['patch', 'That was me. I thought you would want to sleep.', 'hit'],
        ['mags', 'Well, I\'ve put it back. In chalk. If I have to be up, I\'m having the good shifts.'],
      ],
    ],
  },
  oona: {
    airlock: [
      [['oona', 'Nine bolts are missing from that door, and all nine are on the floor. Tidy, for a break-in.']],
      [
        ['oona', 'Patch, there is a small tin dog on the crane. I left it there in year 6. It should have dust on it.'],
        ['patch', 'I dust him on Tuesdays. His name is Bolt.', 'happy'],
        ['oona', 'Bolt. Yes. That is a good name.'],
      ],
    ],
    cryo: [
      [['oona', 'I was asleep in here until very recently. It was a good pod. Quiet bearings.']],
      [
        ['solaris', 'I was not allowed to wake you, Oona. I am allowed one mistake every hundred years, and I had saved two.'],
        ['oona', 'Then you have one left. Do not waste it on me.'],
      ],
    ],
    smelter: [
      [['oona', 'My smelter. Nobody told the slag it could be that colour.']],
      [
        ['oona', 'There is a weld on that wall that is not mine. It is better than mine. That does not happen.'],
        ['patch', 'It was there when I was new. I thought you were having a good day.', 'idle'],
        ['oona', 'I taught one person to weld like that. He asked very politely.'],
      ],
    ],
    hydroponics: [
      [['oona', 'Eleven pumps, ten running. Somebody has been talking to the eleventh. It is wearing a ribbon.']],
      [
        ['oona', 'The core is loose in its mounts. It should hum a low E. It hums a low E and an apology.'],
        ['solaris', 'I hear it too. It is the note I start the lullaby on.'],
        ['oona', 'Then keep singing. I am tightening it by ear.'],
      ],
    ],
    commons: [
      [['oona', 'I wired that jukebox. It cheats. B7 always plays the trumpet.']],
      [
        ['oona', 'Pim painted this mask. I said a welder cannot smile on the job. Pim said, then the mask will do it.'],
        ['patch', 'It is a very good smile. I have a sticker by the same artist.', 'happy'],
      ],
    ],
    bridge: [
      [['oona', 'Four hundred panes of glass, and they knock on every one. I would like a word with the designer. Ah. It is my signature.']],
      [
        ['oona', 'There is a letter behind this panel, from Ruth to the next captain. Panels are my department, so I read it.'],
        ['solaris', 'What does it say?'],
        ['oona', 'It says sorry. Mostly to you.'],
      ],
    ],
    xenocrypt: [
      [['oona', 'I followed a weld down here. Every seam is the same hand. Alban Crane. He asked me to teach him, and I was flattered.']],
      [
        ['oona', 'He held the torch too tight. I told him, a thing like that you weld shut once, so be sure.'],
        ['patch', 'Was he sure?', 'idle'],
        ['oona', 'Look at the door, Patch. It is open.'],
      ],
    ],
    atrium: [
      [['oona', 'I wired half of what is in here. I would like to keep at least a quarter of it.']],
      [
        ['oona', 'They were always supposed to walk, the animals. I ran out of year.'],
        ['patch', 'All eighteen came when you whistled. I counted, the way you do.', 'happy'],
        ['oona', 'Then we are nobody short. Good. Wind them up.'],
      ],
    ],
  },
  hunter: {
    airlock: [
      [['hunter', 'They came in by the big mouth. No manners.']],
      [
        ['patch', 'You are still wearing the badge.', 'happy'],
        ['hunter', 'One does not refuse a gift.'],
        ['solaris', 'I believe that is the nicest thing anybody has said about our stationery.'],
      ],
    ],
    cryo: [
      [
        ['hunter', 'So many young, and all asleep. Who guards them?'],
        ['patch', 'I do. Well. I clean.', 'idle'],
        ['hunter', 'It is the same word.'],
      ],
      [
        ['hunter', 'Some of these are old. And still you sing to them.'],
        ['solaris', 'Somebody has to.'],
        ['hunter', 'Where I am from, everyone who sleeps is young.'],
      ],
    ],
    smelter: [
      [
        ['hunter', 'Hot. Good. The small ones smell of fear here.'],
        ['solaris', 'Or of soup. I am still learning.'],
      ],
      [
        ['hunter', 'That song. My mother\'s mother sang it. It calls a queen to the spears.'],
        ['solaris', 'It is a lullaby.'],
        ['hunter', 'Yes. For queens.'],
      ],
    ],
    hydroponics: [
      [
        ['hunter', 'I came in through this roof. I am sorry about the roof.'],
        ['patch', 'That was you? I filled in a form about that roof!', 'hit'],
      ],
      [
        ['hunter', 'Who gave you the song?'],
        ['solaris', 'It was in my library when I was switched on. The name of the sender is cut out.'],
        ['hunter', 'Cut badly?'],
        ['solaris', 'Very neatly.'],
        ['hunter', 'Then it was not one of us.'],
      ],
    ],
    commons: [
      [
        ['hunter', 'What is this place for?'],
        ['patch', 'For sitting down.', 'idle'],
        ['hunter', 'All of it?'],
      ],
      [
        ['hunter', 'The box with the music. I gave it a coin. It gave me a trumpet.'],
        ['patch', 'That is B7. It always does that.', 'happy'],
        ['hunter', 'I gave it another coin.'],
      ],
    ],
    bridge: [
      [
        ['hunter', 'I held on to this window for two years. You never looked up.'],
        ['patch', 'I waved at you once! I thought you were ice.', 'hit'],
      ],
      [
        ['hunter', 'That star. Low, and red. The queens come from there.'],
        ['solaris', 'It is not on my course.'],
        ['hunter', 'No. It is on mine.'],
      ],
    ],
    xenocrypt: [
      [
        ['hunter', 'I came to break the egg and to silence the singer.'],
        ['solaris', 'I am the singer.'],
        ['hunter', 'Yes. I did not know yet that you had young.'],
      ],
      [
        ['hunter', 'An egg does not travel. Somebody carried it out of a nest and lived.'],
        ['patch', 'Is that hard?', 'idle'],
        ['hunter', 'In nine hundred years, nobody.'],
      ],
    ],
    atrium: [
      [['hunter', 'Many doors. Good. A nest with one door is a grave.']],
      [
        ['hunter', 'When this is done the hunt goes on. To where they come from.'],
        ['patch', 'Is it far?', 'idle'],
        ['hunter', 'Yes.'],
        ['patch', 'I will pack a mop.', 'happy'],
      ],
    ],
  },
};

/** What is said when somebody takes the shift. One of them is picked */
const SHIFTS: Record<CharacterId, RadioLine[][]> = {
  patch: [
    [['patch', 'Back on shift. I mopped the core while I was waiting. Twice.', 'happy']],
    [['patch', 'My turn. I have been looking after the kettle.', 'happy']],
    [['solaris', 'Welcome back, little one.'], ['patch', 'I was only over there.', 'idle']],
  ],
  mags: [
    [['mags', 'Right. Duchess is warm, I\'m awake, and somebody\'s scratched my dock.']],
    [['mags', 'Forks up, girl. Ladies and gentlemen, mind your ankles.']],
    [['mags', 'Go and have a sit-down, Patch.'], ['patch', 'I do not sit, Mags. But thank you.', 'happy']],
  ],
  oona: [
    [['oona', 'Marchetti, on shift. Nobody touch anything I have labelled.']],
    [['oona', 'Three springs, eight teeth each. Let us see who runs out first.']],
    [['oona', 'I have counted the bolts. Let us keep it that way.']],
  ],
  hunter: [
    [['hunter', 'I walk in front now.'], ['solaris', 'It also said something about your ceiling. I will not repeat it.']],
    [['hunter', 'What is a shift?'], ['patch', 'It is when it is your turn.', 'happy'], ['hunter', 'Good. It is my turn.']],
    [['hunter', 'The string is dry.'], ['solaris', 'Either it is ready, or it would like a drink.']],
  ],
};

const DOWN: Record<Newcomer, RadioLine[]> = {
  mags: [
    ['solaris', 'Duchess has stalled. Hold on, Mags, I am turning her over from here.'],
    ['mags', 'She\'s never stalled in her life. She was resting.'],
  ],
  oona: [
    ['patch', 'I have you, Oona. You weigh less than the mop bucket.', 'hit'],
    ['oona', 'Put me down by the core. And tell nobody.'],
  ],
  hunter: [
    ['solaris', 'It says it is not hurt. It says the floor came up to meet it.'],
    ['hunter', 'The floor here is rude.'],
  ],
};

/** What there is to say about ten skittles, six tins, a goal, and a goal by the wrong side */
const PLAY: Record<string, RadioLine[]> = {
  patch_play_skittles: [
    ['patch', 'All ten! That is two hundred and twelve.', 'happy'],
    ['solaris', 'I have asked you before. How am I supposed to throw?'],
    ['patch', 'You could cheer.', 'idle'],
  ],
  patch_play_tins: [
    ['patch', 'Every one. Nobody liked the fish anyway.', 'happy'],
    ['solaris', 'You realise you will be the one who stacks them again.'],
    ['patch', 'That is my second favourite part.', 'idle'],
  ],
  patch_play_goal: [
    ['patch', 'Goal! Aegis two, rest of the universe nothing!', 'happy'],
    ['solaris', 'The rest of the universe did not have a keeper.'],
    ['patch', 'It never does. That is its weakness.', 'idle'],
  ],
  mags_play_skittles: [['mags', 'Ha! Ten. Write that down, Patch.'], ['patch', 'On the board or in the drawer?', 'happy'], ['mags', 'Both.']],
  mags_play_tins: [['mags', 'Six tins, no survivors.'], ['solaris', 'Those were your peaches, Mags.'], ['mags', 'Two hundred years old. I\'ve done them a favour.']],
  mags_play_goal: [['mags', 'And they said Duchess had no left foot.'], ['solaris', 'She has two forks.'], ['mags', 'Her left fork, then.']],
  oona_play_skittles: [['oona', 'Ten. It is only levers, with extra steps.'], ['patch', 'Do you want to go again?', 'happy'], ['oona', 'No. Yes. Set them up.']],
  oona_play_tins: [['oona', 'That is one way to test a tin.'], ['solaris', 'And the result?'], ['oona', 'The tin is fine. The stacking was sloppy.']],
  oona_play_goal: [['oona', 'Goal. Do not tell the furnace crew, they will want me back on the team.'], ['patch', 'They are asleep.', 'idle'], ['oona', 'They will hear about it anyway.']],
  hunter_play_skittles: [['hunter', 'They stood in a row and waited. What did they do wrong?'], ['patch', 'Nothing! It is a game.', 'happy'], ['hunter', 'Then I am sorry. Stand them up. I will do it again.']],
  hunter_play_tins: [['hunter', 'I have killed the small shining ones.'], ['solaris', 'It is very proud. I did not have the heart.']],
  hunter_play_goal: [['hunter', 'The round one ran between the orange ones. I chased it. Is that good?'], ['patch', 'That is as good as it gets.', 'happy']],
  patch_play_balloon: [['patch', 'Careful! That one took four hours to pump.', 'hit'], ['solaris', 'You have shot the parade.'], ['patch', 'It is all right. I have tape.', 'idle']],
  mags_play_balloon: [['mags', 'It had it coming. It was looking at me.'], ['solaris', 'It is a balloon, Mags.'], ['mags', 'Then it won\'t mind.']],
  oona_play_balloon: [['oona', 'Hmm. Good seam. That is one of mine.'], ['patch', 'It held!', 'happy'], ['oona', 'Of course it held.']],
  hunter_play_balloon: [['hunter', 'It is very large and it does not run away. Is it ill?'], ['patch', 'It is full of air.', 'idle'], ['hunter', 'Ah. A chief.']],
  play_own: [['patch', 'Solaris. One of them scored.', 'hit'], ['solaris', 'I saw. We never speak of this.']],
};

/** Whoever stands still for long enough gets a bird on the head */
/** Read out when an odd order begins: `orders.ts` */
const ORDERED: Record<string, RadioLine[]> = {
  order_plates: [['solaris', 'Somebody has taken the gravity out. I can see it in the corridor, in a bucket.'], ['patch', 'I will put it back in when it is dry.', 'happy']],
  order_wash: [['solaris', 'I can hear rather a lot of very small footsteps.'], ['patch', 'They shrank. It says so on the label.', 'idle']],
  order_print: [['patch', 'Solaris. The one in the door does not fit through the door.', 'hit'], ['solaris', 'It is trying very hard. One has to respect that.']],
  order_drill: [['solaris', 'This is a drill. Please proceed calmly to whatever is furthest away from them.'], ['patch', 'I have brought the whistle.', 'happy']],
  order_power: [['solaris', 'They have switched off everything with a plug. I am running on a battery, in case anybody wonders.'], ['patch', 'Shall I bring you a blanket?', 'idle'], ['solaris', 'Yes.']],
  order_breaks: [['solaris', 'Your break begins now. Your break is over.'], ['patch', 'I had only just sat down.', 'hit']],
  order_reply: [['solaris', 'Everybody has been copied in. Everybody.'], ['patch', 'Can they unsubscribe?', 'idle'], ['solaris', 'Nobody ever has.']],
  order_wax: [['patch', 'Nobody walks on it for four hours. That is the rule.', 'happy'], ['solaris', 'They are coming in now, Patch.'], ['patch', 'With their shoes on?', 'hit']],
  order_quiet: [['solaris', 'No shooting until further notice. The sleepers have complained.'], ['patch', 'They are asleep.', 'idle'], ['solaris', 'They complained in their sleep.']],
};

const VISIT: Record<string, RadioLine[]> = {
  // Said by the cake, at the party in the atrium
  mags_party: [['mags', 'Two hundred years, and the soup\'s still hot. Don\'t ask how. I asked how.'], ['patch', 'I started again every morning.', 'idle']],
  oona_party: [['oona', 'I said I would not come. Then I heard the band.'], ['solaris', 'There is no band, Oona. It is a record.'], ['oona', 'I know what I heard.']],
  hunter_party: [['hunter', 'Everybody here is food, and nobody has been eaten.'], ['patch', 'That is what makes it a good party.', 'happy'], ['hunter', 'I will remember how it is done.']],
  patch_visit: [
    ['patch', 'Solaris. There is a bird on my head.', 'hit'],
    ['solaris', 'I can see it.'],
    ['patch', 'What do I do?', 'idle'],
    ['solaris', 'Nothing. That is how you got it.'],
  ],
  mags_visit: [['mags', 'Something just sat down on me.'], ['patch', 'That is one of Eddo\'s! Its great, great, great. Actually, I would need a minute.', 'happy'], ['mags', 'Tell it the meter\'s running.']],
  oona_visit: [['oona', 'Nobody breathe.'], ['solaris', 'I do not.'], ['oona', 'Its feet are warm. I never thought they would have warm feet.']],
  hunter_visit: [['hunter', 'There is a small animal on my head.'], ['patch', 'It means you stood still very well.', 'happy'], ['hunter', 'It does not know what I am.'], ['solaris', 'Shall I tell it?'], ['hunter', 'No.']],
  first_patch: [['solaris', 'The needle in the laundry was still threaded. I have been wondering for two hundred years what for.'], ['patch', 'I have sewn it on. It is a little crooked.', 'happy'], ['solaris', 'It is very crooked. Leave it exactly like that.']],
  last_patch: [['patch', 'That was the last pattern. The tin is empty.', 'idle'], ['solaris', 'And what does one do with an empty tin?'], ['patch', 'Draw some more.', 'happy']],
  birds_back: [['patch', 'The pigeons are down again. That means it is over.', 'happy'], ['solaris', 'Two hundred years of sensors, and he goes by the pigeons.'], ['patch', 'Have they ever been wrong?', 'idle'], ['solaris', 'No. It is very annoying.']],
};

export const SHIFT_LINES = 3;

/** By name of the beat: `shift_mags_1`, `mags_down`, `mags_play_goal`, `mags_in_airlock` and `mags_talk_airlock` */
export const CREW_LINES: Record<string, RadioLine[]> = {
  ...Object.fromEntries(Object.entries(SHIFTS).flatMap(([who, all]) => all.map((l, i) => [`shift_${who}_${i}`, l]))),
  ...PLAY,
  ...VISIT,
  ...REEL_LINES,
  ...Object.fromEntries(MENDS.map((m) => [`mend_${m.map}`, m.nudge])),
  ...ORDERED,
  ...Object.fromEntries(Object.entries(DOWN).map(([who, l]) => [`${who}_down`, l])),
  ...Object.fromEntries(
    Object.entries(TALKS).flatMap(([who, sectors]) => Object.entries(sectors).flatMap(([id, [arrival, talk]]) => [[`${who}_in_${id}`, arrival], [`${who}_talk_${id}`, talk]]))
  ),
};
