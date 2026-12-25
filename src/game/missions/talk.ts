import type { MissionId } from '../../types';
import type { RadioLine } from '../characters/lines';
import type { CharacterId } from '../characters/roster';

/**
 * Everything that is said on the radio in chapter two. The story is in `planning/shore_leave.md`; how the four of them
 * talk is in `planning/characters.md`. Every stage has its own talk for each of them, and each tells the player, by the
 * way, what the stage is about: when to shoot a nest, where to stand, when a lash is tired.
 */

type Talk = {
  /** Solaris and Patch, whoever has the shift */
  intro: RadioLine[];
  /** First the landing, then one for each stage */
  by: Record<CharacterId, RadioLine[][]>;
  /** While the bucket walks on, after stage one, two and three */
  won: RadioLine[][];
};

const TALK: Record<MissionId, Talk> = {
  guest: {
    intro: [
      ['solaris', 'This is the underside of it. I can feel where it is holding on to me. It is holding on very tightly.'],
      ['patch', 'Crumb is strapped in. The parasol is up. The mouth is open. That is their mouth, not mine.', 'happy'],
    ],
    by: {
      patch: [
        [
          ['patch', 'Good evening. We are from the ship you are eating.', 'idle'],
          ['solaris', 'It is not eating, Patch. I would know. It is only holding on.'],
        ],
        [
          ['patch', 'Those are nests. Somebody has put them on a wet floor without a sign.', 'hit'],
          ['solaris', 'Shoot them when they open. Closed, they hardly notice. And when a nest goes, everything it had goes with it.'],
        ],
        [
          ['patch', 'Three hooks. I have seen them from the inside. I thought they were roots. I have been watering them.', 'hit'],
          ['solaris', 'That explains a good deal about deck nine.'],
        ],
        [
          ['patch', 'There is a tram down here. So that is what happened to the late one.', 'idle'],
          ['solaris', 'That one is not ours. That one has been here for nine hundred years.'],
          ['patch', 'Then it is very late.', 'hit'],
        ],
        [
          ['patch', 'That is its heart. It is trying. You can see that it is trying.', 'hit'],
          ['solaris', 'There are four nests on it. Be quick, little one.'],
        ],
      ],
      mags: [
        [['mags', 'Thirty years I have wondered what is on the other side of my dock doors. It is a throat.']],
        [
          ['mags', 'So that is where the little beggars get delivered. Right. Dock is closed.'],
          ['solaris', 'Wait until a nest opens, Mags. Closed, it hardly notices you.'],
          ['mags', 'Everybody notices me.'],
        ],
        [
          ['mags', 'Those are the hooks that went through my bay. One charge each, and then we all stand back and enjoy it.'],
          ['patch', 'How far back?', 'idle'],
          ['mags', 'Further than that.'],
        ],
        [
          ['mags', 'A lake of acid, two bridges, and not one railing. I want the name of whoever signed this off.'],
          ['solaris', 'I believe it grew, Mags.'],
          ['mags', 'That is what they all say.'],
        ],
        [
          ['mags', 'I have had engines like that. Nobody looks after them, and then everybody is surprised.'],
          ['mags', 'Four of those things sitting on it. Get off her!'],
        ],
      ],
      oona: [
        [['oona', 'No seams. No rivets. Somebody has made a ship and never once picked up a tool. I do not know whether to salute or be sick.']],
        [
          ['oona', 'It opens every six and a half seconds. Shoot it then. The rest of the time you are only polishing it.'],
          ['patch', 'I do not mind polishing.', 'happy'],
        ],
        [
          ['oona', 'Look at the pads on that hook. That is not how you hold a meal. That is how you hold a hand.'],
          ['solaris', 'It is hurting me, Oona.'],
          ['oona', 'People do that, too, when they are frightened. Charges on all three. Small ones.'],
        ],
        [
          ['oona', 'There is a lighthouse in here, and the lamp still has a wick. I could get that going.'],
          ['patch', 'Afterwards, Oona?', 'idle'],
          ['oona', 'Afterwards. Yes. Obviously.'],
        ],
        [
          ['oona', 'It is a pump. It wants to do one beat in four seconds and it manages one in twenty. I have kept worse alive with wire.'],
          ['oona', 'Take those four things off it, and it will do the rest. It is well made.'],
        ],
      ],
      hunter: [
        [
          ['hunter', 'I know this skin. I have slept on it. I have never been asked inside.'],
          ['solaris', 'I do not think anybody is asking us now.'],
        ],
        [
          ['hunter', 'A nest breathes out, and is soft. Then.'],
          ['patch', 'Then what?', 'idle'],
          ['hunter', 'Then.'],
        ],
        [
          ['hunter', 'I have seen this one bite. This is not biting.'],
          ['solaris', 'What is it, then?'],
          ['hunter', 'You are warm, and you sing. I also held on.'],
        ],
        [
          ['hunter', 'The tall one throws far. It cannot throw near. Stand at its foot. It does not like that.'],
          ['patch', 'We had a plant like that in the canteen. We called him Gerald.', 'happy'],
        ],
        [
          ['hunter', 'I did not know that it has a heart. I have lain on it for nine hundred years.'],
          ['solaris', 'Did you never hear it?'],
          ['hunter', 'I thought that was mine.'],
        ],
      ],
    },
    won: [
      [
        ['patch', 'Crumb is humming. He does that when it gets quiet.', 'happy'],
        ['solaris', 'He is not the only one. Put your hand on the wall.'],
        ['patch', 'Solaris, there are letters stuck to it. They say USV Aegis-IX. There must be thousands.', 'idle'],
        ['solaris', 'Eleven years. I asked them every evening whether anybody was there. I thought they had stopped.'],
        ['patch', 'They did not stop. It ate the post.', 'happy'],
      ],
      [
        ['solaris', 'That was the last hook. It could leave now. It is staying.'],
        ['patch', 'Maybe nobody has told it that it may.', 'idle'],
      ],
      [
        ['patch', 'Something hiccuped. I think it was the floor.', 'hit'],
        ['solaris', 'It is feeling a little better, and it is embarrassed about it.'],
      ],
    ],
  },

  shore: {
    intro: [
      ['solaris', 'This is as far as Biscuit goes. It does not like sand. I will be up here if you need me, and also if you do not.'],
      ['patch', 'Solaris. There is no ceiling. Somebody has taken the whole ceiling.', 'hit'],
    ],
    by: {
      patch: [
        [['patch', 'I have brought the wet floor sign. I did not know that the floor would be wet all the way to the edge.', 'idle']],
        [
          ['patch', 'Somebody with a lot of feet has been here. And here. And over there.', 'idle'],
          ['solaris', 'There are two nests between the rock pools. The sea goes round them. It has more sense than we do.'],
        ],
        [
          ['patch', 'That is a harp? I have dusted a harp once. I did not need a crane for it.', 'hit'],
          ['solaris', 'Stand in its ring until it is in tune. It slips back when nobody is there.'],
          ['patch', 'I know somebody like that.', 'idle'],
        ],
        [
          ['patch', 'Crumb, this is the sea. Sea, this is Crumb. Nobody is to touch anybody.', 'happy'],
          ['solaris', 'The bucket only walks when it has company. The lashes strike once and then they lie down. Go then.'],
        ],
        [
          ['patch', 'The last one. It is the same song, only with a whole cliff to sing it.', 'idle'],
          ['solaris', 'I think I will be quiet for this. I have never heard how it really goes.'],
        ],
      ],
      mags: [
        [
          ['mags', 'Thirty years I have been packing crates for a planet. Nobody said they come this big.'],
          ['patch', 'Do you like it?', 'happy'],
          ['mags', 'It wants sweeping.'],
        ],
        [
          ['mags', 'Black beach, red sun, no bar. This is the worst holiday I have ever had.'],
          ['patch', 'It is the only one you have ever had, Mags.', 'idle'],
          ['mags', 'Then it is also the best.'],
        ],
        [
          ['mags', 'That is not a harp, that is a crane with strings on. I can work a crane.'],
          ['solaris', 'You only have to stand in the ring, Mags. It wants to know that somebody is there.'],
          ['mags', 'So did my first husband.'],
        ],
        [
          ['mags', 'Narrow road, low tide, one small passenger. That is a Tuesday. Stay by the bucket, and nobody looks at the water.'],
          ['patch', 'I looked at the water.', 'hit'],
        ],
        [
          ['mags', 'When that thing starts playing, every set of claws on this beach comes to complain about the noise. I have lived over a bar. Forks up.'],
        ],
      ],
      oona: [
        [['oona', 'Sand. It will be in everything by tonight. I can hear my bearings thinking about it.']],
        [
          ['oona', 'The water glows where something moves in it. So do not look at the pretty parts. Look at the ones that are getting closer.'],
        ],
        [
          ['oona', 'Bone for a frame, one string, low E. That is the note my core hums in.'],
          ['solaris', 'It is the note I start on.'],
          ['oona', 'Then somebody tuned a whole ship to this beach, and forgot to put it in the manual.'],
        ],
        [
          ['oona', 'I welded those legs for a deck, not for a causeway. If the bucket trips, nobody laughs. I would know.'],
          ['oona', 'And watch the lashes. One swing, then two seconds of nothing. I timed it.'],
        ],
        [
          ['oona', 'The big one is out by less than a hair. After nine hundred years of salt. I would like to shake that person by the hand.'],
          ['hunter', 'That was my mother\'s mother.'],
          ['oona', 'Of course it was.'],
        ],
      ],
      hunter: [
        [
          ['hunter', 'Here I learned to walk.'],
          ['patch', 'Is that why you are called Walks-After?', 'happy'],
          ['hunter', 'No. That is because of what I did next.'],
        ],
        [
          ['hunter', 'The great bones are queens. That one, that one, and the two over there: my mother\'s mother.'],
          ['solaris', 'All of them?'],
          ['hunter', 'Afterwards she was tired.'],
        ],
        [
          ['hunter', 'Stand in the ring. Do not touch the string. It has to hear that somebody is there.'],
          ['patch', 'And then it plays?', 'idle'],
          ['hunter', 'Then it stops being alone. The rest it knows.'],
        ],
        [
          ['hunter', 'The arms in the water strike once. Then they are tired. Walk when they are tired.'],
          ['patch', 'And if they are not tired?', 'hit'],
          ['hunter', 'Then you are the one who is tired.'],
        ],
        [
          ['hunter', 'When the last one sings, a queen comes. It is what they are for.'],
          ['solaris', 'And then?'],
          ['hunter', 'There used to be more of us for that part.'],
        ],
      ],
    },
    won: [
      [
        ['patch', 'Crumb found a shell. There was somebody in it. He said sorry and put it back.', 'happy'],
        ['solaris', 'He said sorry?'],
        ['patch', 'He hummed it. It was very clear.', 'idle'],
        ['patch', 'There is a light on the other side of the water, Solaris. It goes on, and then it goes off.', 'idle'],
        ['solaris', 'Every six seconds. I have been counting since we landed. Somebody is getting up to look after that.'],
      ],
      [
        ['solaris', 'That is my song. But it stops in the middle.'],
        ['hunter', 'It stops where it stops. The rest is not ours. Somebody has put that on, to make it kind.'],
        ['solaris', 'Oh. I think I know her handwriting.'],
      ],
      [
        ['patch', 'The tide is coming in again. It waited for us. I said thank you.', 'happy'],
      ],
    ],
  },

  nursery: {
    intro: [
      ['solaris', 'Whisper, please, all of you. There are ten thousand cradles in here, and nobody in them has done anything yet.'],
      ['patch', 'I have put felt under my boots.', 'idle'],
    ],
    by: {
      patch: [
        [
          ['patch', 'It is all made of soft things. That is a curtain. That is a mitten. That is one of Mags\'s socks.', 'hit'],
          ['mags', 'So that is where they go.'],
        ],
        [
          ['patch', 'Sorry. Excuse me. So sorry. One moment. Sorry.', 'idle'],
          ['solaris', 'Are you apologising to every one of them?'],
          ['patch', 'There are only ten thousand.', 'happy'],
        ],
        [
          ['patch', 'Three loudspeakers, so that she can hear who it is. I have tested them. One two. One two. Hello, madam.', 'happy'],
        ],
        [
          ['patch', 'Madam? It is about your child.', 'hit'],
          ['solaris', 'She cannot hear you, little one. She is too frightened. Get her to hold still, and I will sing.'],
        ],
      ],
      mags: [
        [['mags', 'That is my scarf. That is my other scarf. I have been blaming the laundry for that since year 6.']],
        [
          ['mags', 'Right. We do this quietly.'],
          ['solaris', 'Duchess beeps when she goes backwards, Mags.'],
          ['mags', 'Then she will not be going backwards.'],
        ],
        [
          ['mags', 'So we are plugging in a stereo, in the one place in the world where everybody is asleep. Whose idea was that?'],
          ['patch', 'Mine!', 'happy'],
          ['mags', 'Of course it was.'],
        ],
        [
          ['mags', 'One mother, one of hers missing, and strangers in the hall. I would be swinging as well.'],
          ['mags', 'We hold her still. We do not hurt her more than that. Duchess, you heard me.'],
        ],
      ],
      oona: [
        [['oona', 'They have lined them. Every single one, with whatever was warm. I did not want to know that.']],
        [
          ['oona', 'Aim at the nests, not at the cradles. I have counted the cradles on the way in, and I am going to count them on the way out.'],
        ],
        [
          ['oona', 'Three speakers, one song. No echo, if they stand where I marked it.'],
          ['patch', 'I have moved one a little. It was in the way of a cradle.', 'idle'],
          ['oona', 'Then there will be an echo. Good. Leave it.'],
        ],
        [
          ['oona', 'She is not attacking. She is standing in front of something. There is a difference, and I would like us to be exact about it.'],
        ],
      ],
      hunter: [
        [
          ['hunter', 'Nobody has ever come in here and gone out again.'],
          ['patch', 'Somebody did. Somebody carried Crumb out.', 'idle'],
          ['hunter', 'Yes. That one I would like to meet, too.'],
        ],
        [
          ['hunter', 'I was going to burn this.'],
          ['patch', 'Was?', 'hit'],
          ['hunter', 'I am thinking.'],
        ],
        [
          ['hunter', 'With this song we killed her daughters.'],
          ['solaris', 'I know. I am going to sing her the other half.'],
        ],
        [
          ['hunter', 'Nine hundred years. There she is. Here I am.'],
          ['solaris', 'And?'],
          ['hunter', 'She looks as tired as I do.'],
        ],
      ],
    },
    won: [
      [
        ['solaris', 'Nobody has woken up. One of them turned over.'],
        ['patch', 'I tucked it in again.', 'happy'],
        ['patch', 'There are drawings on the wall, Solaris. One of them is me. I have a great many teeth.', 'idle'],
        ['solaris', 'All sorts of people tell their children about you, Patch. It seems to depend on who is telling it.'],
      ],
      [
        ['patch', 'Crumb has stopped humming. He is listening.', 'idle'],
        ['solaris', 'So is she.'],
      ],
    ],
  },
};

/** Falling over a long way from the core */
const DOWN_AWAY: Record<string, RadioLine[]> = {
  patch_down_away: [
    ['solaris', 'Patch? Patch! The bucket has your spare parts. Hold on, I am talking it through.'],
    ['patch', 'I am back. I was put together by a bucket. I do not know how to feel about that.', 'hit'],
  ],
  mags_down_away: [
    ['solaris', 'Duchess has stalled. It is a long way to tow her, Mags.'],
    ['mags', 'Nobody is towing anybody. She was admiring the view.'],
  ],
  oona_down_away: [
    ['patch', 'I have you, Oona. The bucket says you can lean on it.', 'hit'],
    ['oona', 'I have been rescued by a mop bucket. Leave that out of the log.'],
  ],
  hunter_down_away: [
    ['hunter', 'I was lying down on purpose.'],
    ['solaris', 'Of course you were. Come back when you are finished.'],
  ],
};

/** The one who comes for the bucket: when she is first seen, has him, has put him down, has got home with him */
const AUNTIE: Record<string, RadioLine[]> = {
  patch_auntie_comes: [
    ['patch', 'A lady has come out of the floor. She has an apron and a lamp. She looks as if she knows what she is doing.', 'idle'],
    ['solaris', 'She is not looking at you, Patch. She is looking at the bucket.'],
    ['patch', 'I shall call her Auntie.', 'happy'],
  ],
  patch_auntie_takes: [
    ['patch', 'Excuse me. Excuse me! That is my bucket!', 'hit'],
    ['solaris', 'She is taking him to her nest. Shoot her until she puts him down. Or shut the nest, and she has nowhere to go.'],
  ],
  patch_auntie_back: [
    ['patch', 'She put him down. She straightened the cloth first. I saw it.', 'idle'],
    ['solaris', 'She will be back. I would be.'],
  ],
  patch_auntie_home: [
    ['patch', 'He is in a nest. He is in a nest, and he is waving.', 'hit'],
    ['solaris', 'He is on his way back, and he has had a fright. He cannot take that twice, little one.'],
  ],
  mags_auntie_comes: [
    ['mags', 'Who is this, then? Apron, lamp, face like a wet Monday. I know the sort. The sort ran my school.'],
    ['solaris', 'I think she wants the bucket, Mags.'],
    ['mags', 'Auntie can want.'],
  ],
  mags_auntie_takes: [
    ['mags', 'Oi! Auntie! Put the lad down!'],
    ['solaris', 'Shoot her, or shut the nest she is walking to. Then she has nowhere to put him.'],
  ],
  mags_auntie_back: [['mags', 'Set him down like an egg, she did. I have had dockers with twenty years in who could not do that.']],
  mags_auntie_home: [
    ['mags', 'She got him home. Right. That one is on me.'],
    ['solaris', 'He is walking back. Be nice to him.'],
    ['mags', 'I am always nice.'],
  ],
  oona_auntie_comes: [
    ['oona', 'No teeth, no claws, no interest in us at all. Keep an eye on her. That is the only one here with a plan.'],
    ['patch', 'She looks like an auntie.', 'happy'],
  ],
  oona_auntie_takes: [
    ['oona', 'She has picked up fifty kilos of bucket as if it were a cup of tea. Stop her before the nest.'],
    ['oona', 'Or take the nest away from her. That would do as well.'],
  ],
  oona_auntie_back: [['oona', 'She had a look at my welds before she put him down. I am not offended. I am a little offended.']],
  oona_auntie_home: [
    ['oona', 'He is back on his feet. Shaken. So am I.'],
    ['solaris', 'She must not get that far again, Oona.'],
  ],
  hunter_auntie_comes: [
    ['hunter', 'That one I do not hunt.'],
    ['solaris', 'Why not?'],
    ['hunter', 'I was lost once. I was this tall. She carried me home. To the wrong home, but she carried me.'],
  ],
  hunter_auntie_takes: [
    ['solaris', 'She has Crumb!'],
    ['hunter', 'Make her arms tired. She will put him down before she drops him. She always does.'],
  ],
  hunter_auntie_back: [
    ['hunter', 'She looked at me. She knew me.'],
    ['solaris', 'What did she say?'],
    ['hunter', 'That I have grown.'],
  ],
  hunter_auntie_home: [['hunter', 'He is not hurt. She has never hurt anybody. But he was afraid, and I was not there.']],
};

/** The first time the hive calls */
const CALL: Record<string, RadioLine[]> = {
  patch_call: [
    ['patch', 'They are singing. All of them. Is it somebody\'s birthday?', 'idle'],
    ['solaris', 'They are calling Crumb, and whoever comes out now will run straight past you to get him.'],
    ['patch', 'Their doors are open, though. That is bad manners. I shall go in.', 'happy'],
  ],
  mags_call: [
    ['mags', 'That will be the shift whistle.'],
    ['solaris', 'They are all coming for the bucket at once, Mags. They will not stop to fight you.'],
    ['mags', 'Then nobody is minding the shop, are they?'],
  ],
  oona_call: [
    ['oona', 'Listen to that. Six voices and not one in tune.'],
    ['solaris', 'It is a call, Oona. A pack is on its way to Crumb, and it will not stop for you.'],
    ['oona', 'And every nest open as wide as it goes. Now, that is what I call an inspection hatch.'],
  ],
  hunter_call: [
    ['hunter', 'I know this song. It means: he is there, run.'],
    ['solaris', 'And what does one do about it?'],
    ['hunter', 'One goes where they have come from. While they sing, they do not close.'],
  ],
};

/** By name of the beat: `sector_guest_intro`, `mags_in_guest`, `mags_guest_s2`, `guest_won_2` */
export const MISSION_LINES: Record<string, RadioLine[]> = {
  ...DOWN_AWAY,
  ...AUNTIE,
  ...CALL,
  ...Object.fromEntries(
    Object.entries(TALK).flatMap(([id, talk]) => [
      [`sector_${id}_intro`, talk.intro],
      ...Object.entries(talk.by).flatMap(([who, all]) => all.map((lines, i) => [i ? `${who}_${id}_s${i}` : `${who}_in_${id}`, lines])),
      ...talk.won.map((lines, i) => [`${id}_won_${i + 1}`, lines]),
    ])
  ),
};
