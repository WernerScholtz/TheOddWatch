import type { CrewNote } from '../notes';

export const nautilus: CrewNote[] = [
  {
    id: 'nautilus_scarf',
    kind: 'paper',
    title: 'Card at the end of a scarf',
    from: 'Inge',
    when: 'Last night of the First Watch',
    body: `For the little yellow one.

It got away from me a bit. I meant to knit one row for every sleeper and stop when I was done, and nobody warned me how long forty thousand rows actually is. It trails out the door now. I just let it.

You're the only one staying up, so you're the only one who'll get cold. I know, I know, you don't feel it. Wear it anyway. That's what it's for.

Ends aren't sewn in. Don't pull.`,
  },
  {
    id: 'nautilus_gas',
    kind: 'printout',
    title: 'Invoice 7731, sleeping gas',
    from: 'Ship supply, copy to Dr. Halloran',
    when: 'Year 9',
    body: `Berths on the list: 40,000
Gas used, in berths: 40,000
Gas used, other: 1 large
Delivered to: under Deck 9
Signed for: A. C.

[In pen] Tomas, this is not mine. I count people for a living and I never ordered "1 large". Large what? Also we have no under Deck 9. Inge

[Typed] That is what I said about the deck. T. V.`,
  },
  {
    id: 'nautilus_queue',
    kind: 'paper',
    title: 'How waking up works',
    from: 'The sleeping deck',
    body: `1. You're awake. Well done.
2. Lie still. Feeling will come back to your feet in a minute.
3. There's a basket beside you with your slippers. You picked them out yourself.
4. Don't ask how long it's been. Someone will be along shortly to tell you, and they'll bring tea.
5. Take a number, and please don't sprint to the windows. The planet isn't going anywhere.

Now serving: nobody yet.`,
  },
  {
    id: 'nautilus_plate',
    kind: 'sticky',
    title: 'Label on a dark berth',
    from: 'PATCH',
    body: `Berth D 417.
Light: never on.
Name: four holes.
Blanket: not used.
I have changed the blanket every year anyway.
It would be rude if he came back and it was dusty.`,
  },
  {
    id: 'nautilus_pim',
    kind: 'drawing',
    title: 'Taped to a small berth',
    from: 'Pim, seven',
    body: `This is so you dont get lonly when I am asleep. I drew you 6 but you can look at them slow. If you do one every hunderd years there is still some left when I get up.`,
    picture: ['patch', 'ship', 'stars'],
  },
  {
    id: 'nautilus_dreams',
    kind: 'paper',
    title: 'Night book of the sleeping deck',
    from: 'Dr. Inge Halloran (and a later hand)',
    when: 'Year 6, and Fridays since',
    body: `One look from the door is enough. If there is a picture, it is a good night.

Ward 3: teeth. The dentist is flattered.
Ward 8: a giraffe, on Fridays. Berth 22,107, aged four. Hers was too large for the ship.
The lake: all of them together. It took me a year to see it was a whale.
Ward 17: a robot with a mop. They were asleep before we built it. Who told them?

[Typed]
GIRAFFE CONFIRMED. I DUST THE REAL ONE THE SAME DAY.
WARD 17: I DO NOT KNOW WHO THAT IS. HE HOLDS THE MOP CORRECTLY.`,
  },
];
