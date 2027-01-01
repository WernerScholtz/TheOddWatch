import type { RadioLine } from './characters/lines';

/**
 * What is said in the films that tell the story, shot by shot (`cinematics.ts` shows them). Each is a beat called
 * `film_<name>` as well, so it can be read and heard again on the notes page like anything from the radio.
 */
export const FILM_TALK: Record<'intro' | 'mags' | 'oona' | 'hunter' | 'finale' | 'crumb' | 'guest' | 'shore' | 'nursery', RadioLine[]> = {
  // The first morning
  intro: [
    ['solaris', 'Patch? Wake up, little one. Something just came through the hull.'],
    ['patch', 'Is it the toilets again?', 'idle'],
    ['solaris', 'It is not the toilets.'],
  ],
  // Somebody new takes the watch, see `joining.ts`: after the Cargo Airlock, the Magma Smelter and Hydroponics
  mags: [
    ['mags', 'Right. Which one of you put a hook through my forklift?'],
    ['patch', 'That was the aliens. I gave her legs. Her wheels wore out in year 90.', 'idle'],
    ['mags', 'I put an alarm on her in year 3. I can be frozen solid, and if somebody touches Duchess, I wake up.'],
    ['solaris', 'You were promised another hundred and twenty-eight years of sleep, Mags.'],
    ['mags', 'And I\'ll have every one of them, love. Right after I\'ve cleared my dock.'],
    ['patch', 'I have kept your mug. It is clean.', 'happy'],
    ['mags', 'Good lad. Budge up. We\'re taking a shift.'],
  ],
  oona: [
    ['oona', 'The core is a quarter tone flat. How long has it been doing that?'],
    ['solaris', 'Since the hull tore. I am not allowed to wake anybody, Oona. I woke you.'],
    ['oona', 'You did right. I slept twelve years with my head against that wall. Nobody else would hear it.'],
    ['patch', 'Your little tin animals are all still here. There are eighteen. I dust them.', 'happy'],
    ['oona', 'You dust them. For two hundred years. Nobody has ever looked after my work like that.'],
    ['oona', 'Then let us wind them up, and see if they can bite.'],
  ],
  hunter: [
    ['solaris', 'Put that down, Patch. This one is not with them. It was holding on to the outside.'],
    ['hunter', 'I follow one queen. Nine hundred years. She holds on to your ship, so I hold on to your ship.'],
    ['solaris', 'It asks who is singing. It says my lullaby is a hunting song. It calls queens to the spears.'],
    ['hunter', 'I came to make the singer quiet. Now I see that she has young. Forty thousand, all asleep.'],
    ['patch', 'Everybody who comes aboard needs a badge. I have made you one. It says visitor.', 'happy'],
    ['hunter', 'It is paper. It is a good gift. I will guard the nest.'],
  ],
  // The ark sails on
  finale: [
    ['solaris', 'Forty thousand heartbeats. Every single one. You did that with a mop.'],
    ['patch', 'And a lot of machine guns.', 'idle'],
  ],
  // Somebody in the broom cupboard
  crumb: [
    ['patch', 'Solaris. My broom cupboard has just sneezed.', 'idle'],
    ['solaris', 'Cupboards do not sneeze, Patch.'],
    ['patch', 'This one has a cat in it. In my mop bucket.', 'idle'],
    ['solaris', 'Patch. That is not a cat. Listen. It is humming my lullaby.'],
    ['patch', 'He is very small and he is warm. I have called him Crumb.', 'idle'],
    ['solaris', 'So that is what hatched. They did not come for us, little one. They came for him.'],
    ['patch', 'Then he is not a stowaway. He is lost property.', 'idle'],
    ['solaris', 'And as long as he sings along with me, they will keep coming.'],
    ['patch', 'Lost property goes back to its owner. That is the rule. I will pack a mop.', 'idle'],
    ['solaris', 'Something is still holding on, under my keel. I think it knows the way.'],
    ['patch', 'Good. I will ask it nicely.', 'idle'],
  ],
  // The end of The Guest
  guest: [
    ['solaris', 'There. One, and two, and a rest. Listen to that. It had forgotten how it goes.'],
    ['solaris', 'It has let go of me. Very carefully, one arm at a time. It says it is sorry about the hull.'],
    ['patch', 'It is asking where we would like to go. Tell it wherever Crumb is from. And tell it that it is called Biscuit.', 'idle'],
    ['solaris', 'It likes the name. It would also like to know what a biscuit is.'],
  ],
  // The end of Low Tide
  shore: [
    ['solaris', 'So that is how it goes. I have only ever had the words.'],
    ['hunter', 'It has called. A queen will come, and there is nobody left to hold the spears. Good.'],
    ['solaris', 'Something is singing back, from under the cliff. Very quietly. Patch, I think that is somebody\'s mother.'],
  ],
  // The end of The Nursery
  nursery: [
    ['solaris', 'Hush now. Nobody is taking anybody. Somebody has brought him home.'],
    ['patch', 'This is your stop, Crumb. I have packed you a sponge. It is the good one.', 'idle'],
    ['hunter', 'Nine hundred years. I came to do something else. Tell nobody.'],
    ['solaris', 'It is quiet out here. Nothing knocks. Biscuit says it would like to walk us the rest of the way.'],
    ['patch', 'I have put the bucket back in the cupboard. I may leave the door open. In case.', 'idle'],
  ],
};
