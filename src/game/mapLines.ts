import type { RadioLine } from './characters/lines';

/**
 * What the radio says about one map, by name of the beat: `map_dock_w3` is said when wave 3 of the Long dock starts,
 * before the line of the story (`sector_airlock_w3`). The story belongs to the sector and has to fit every map of it,
 * so anything about doors, ways round and what opens when belongs here. A line is a hint about the thing that makes
 * the map worth having, or a word about a breach that opens for the first time.
 */
export const MAP_LINES: Record<string, RadioLine[]> = {
  // Long dock
  map_dock_w2: [['solaris', 'There are three bays between that hatch and the core. You may lose one. Sentries run dry quickly, so stay close enough to feed them.']],
  map_dock_w3: [['solaris', 'The late shuttle is docking in the middle bay, two centuries behind schedule. Those are not passengers.']],
  // The coil
  map_nautilus_w2: [['solaris', 'The frost door is the short way down. Barricade it and they walk the whole coil. Leave it open and you know where they will be.']],
  map_nautilus_w4: [['patch', 'I have mopped this ramp from the top and from the bottom. It is longer from the top.', 'idle']],
  // Casting line
  map_switchback_w2: [['solaris', 'Those two crane bridges save them half the walk. A barricade on each, and they take the long way past everything you own.']],
  map_switchback_w3: [['solaris', 'The side door has gone. That one skips the top terrace altogether.']],
  // Three domes
  map_clover_w2: [['solaris', 'This time it is the hill. Pond, hill or maze, they all come out at the same stem. If you can only hold one place, hold that.']],
  map_clover_w4: [['patch', 'They have found the hedge maze. It took Bashir nine years to grow. I hope it takes them as long to leave.', 'combat']],
  // Corner of Main
  map_corner_w2: [['solaris', 'Now they are coming up Station Street. Two streets, one corner, and the corner is yours.']],
  map_corner_w4: [['patch', 'The metro is running! I have waited two hundred years to say that. I had hoped for people.', 'hit']],
  // Hourglass
  map_hourglass_w2: [['solaris', 'Hold the neck and you hold the hall. Almost. Two service ducts go round it, so leave something unpleasant in each.']],
  map_hourglass_w4: [['solaris', 'There is somebody in the balcony seats, and nobody has sold a ticket since year 12.']],
  // Crew quarters
  map_quarters_w2: [['patch', 'Please keep the noise down. People live here. They are only asleep.', 'idle']],
  map_quarters_w5: [['solaris', 'That is every door in the corridor. Four ways in, and the table in the middle is still laid.']],
  // Window well
  map_horseshoe_w2: [['solaris', 'They can see the core from the first step, and they still have to walk all the way round. You could try the broken catwalk. They will not.']],
  map_horseshoe_w3: [['solaris', 'A second breach, at the bottom of the bend. Theirs is a much shorter walk, so do not build everything on the far side.']],
  // The burrows
  map_nest_w2: [['solaris', 'A different hole this time. There are five of them, and no front line. Stay near the core and let them come to you.']],
  map_nest_w4: [['patch', 'That is hole number four. I would like to speak to whoever built this floor.', 'combat']],
  // Broken deck
  map_islands_w2: [['solaris', 'There is nothing under these plates for a very long way. Whatever you push, you do not have to shoot.']],
  map_islands_w3: [['solaris', 'That breach opened below us. It is the short way up, so mind your back.']],
  // Lantern hill
  map_hill_intro: [
    ['solaris', 'This is Lantern hill. The night before we left, everybody walked up there and hung up a light with their name on it. All forty thousand.'],
    ['solaris', 'My heart belongs on the square at the top. It is not at the top, Patch. It is in the tram station.'],
    ['patch', 'I only took it down to mop under it.', 'hit'],
  ],
  map_hill_w1: [['solaris', 'They are in the north tunnel. Last stop, everybody change. We hold this shore for as long as we can, and I do not think that will be long.']],
  map_hill_w2: [
    ['solaris', 'Both tunnels now. If we have to go, the wagon goes over the causeway, and you go with it. What you have built here is paid back.'],
    ['patch', 'Carp missing again. Eleven this week. Suspect heron.', 'idle'],
    ['solaris', 'There are no herons aboard, Patch.'],
  ],
  map_hill_w3: [['solaris', 'The gate is shut and the causeway is gone, so they come round by the gardens and by the goods yard. The lanterns down here are lit. I had forgotten how many there are.']],
  map_hill_w4: [['solaris', 'And now over the quay as well. That is three ways into the lower town. If it falls, there is a wheel at the head of the market steps. It opens the sluices.']],
  map_hill_w5: [['solaris', 'They are walking on the aqueducts. And watch the water, little one. It has come up with the lake, and it does not care whom it hits.']],
  map_hill_w6: [['patch', 'I have a lantern for every evening. The first time round took a hundred and nine years. I am at number thirty-three thousand and twelve.', 'idle'], ['solaris', 'Then you will not mind if we do the rest tonight.']],
  map_hill_w7: [['solaris', 'I am home. Everything they still have is on its way up, by the grand stair and by the back stair. There is nowhere further up, Patch. This is the top.']],
  map_hill_w8: [['solaris', 'Three matriarchs. This is the last of them, I promise. Use everything.'], ['patch', 'For the sleepers. And for the floors.', 'combat']],
  // The original freight yard
  map_airlock_w2: [['solaris', 'They are cutting through the other dock now, the south one. Sentries run dry quickly, so stay close enough to feed them.']],
};
