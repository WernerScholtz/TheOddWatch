import type { CrewNote } from '../notes';

export const airlock: CrewNote[] = [
  {
    id: 'airlock_today',
    kind: 'sticky',
    title: 'List on the cupboard door',
    from: 'PATCH',
    body: `TODAY
1. MOP DECK 1. (DONE)
2. WATER THE PLASTIC PLANT. (DONE)
3. SAY GOOD MORNING TO 40,000 PEOPLE. QUIETLY. (DONE)
4. FIND OUT WHAT THE NOISE AT THE MAIN LOCK IS.

TOMORROW
1. MOP DECK 1.`,
  },
  {
    id: 'airlock_stone',
    kind: 'paper',
    title: 'Card beside the stone',
    from: 'Ruth Strand, captain',
    when: 'Boarding week',
    body: `This is the last piece of home you will be able to touch. It comes from a beach near nowhere special. We asked for one nobody would miss.

You do not have to touch it. Almost everybody does.

Put your hand where the others did. That is where it is smooth.

(Below, in block capitals)
I TOUCH IT ON SUNDAYS. I DO NOT KNOW IF I COUNT. PATCH`,
  },
  {
    id: 'airlock_desk',
    kind: 'printout',
    title: 'Boarding desk, daily count',
    from: 'Tomas Vel',
    when: 'Boarding week, day 6',
    body: `Boarded: 39,998.
Suitcases over the limit: 11,206. Suitcases refused: none. I am not a monster.
Accordions: 31. Declared as "medical equipment": 31.
Goldfish: 1. Declared as "a snack". Let through.

Still to come: two. A family with a small girl, who has gone back for her rocket.
We are holding the ship.`,
  },
  {
    id: 'airlock_grey',
    kind: 'printout',
    title: 'Grey desk, passenger list, one page',
    from: 'Unsigned',
    when: 'Boarding week, day 7',
    body: `Party of one.
Name: A. Crane. Purpose: attendance.
Luggage: one briefcase, eleven suits, one lift key.
Cabin: not required.

He did not stop at the stone.
(This line has been crossed out, and then somebody has typed it again.)`,
  },
  {
    id: 'airlock_window',
    kind: 'sticky',
    title: 'Two worn patches in the deck, and a label',
    from: 'PATCH',
    body: `I STAND HERE WHEN THE FLOORS ARE DRY.

THE DOT ON THE LEFT WAS HOME. I CAN NOT SEE IT ANY MORE. I KNOW WHERE IT IS.

SOLARIS SAYS THE NEW ONE WILL BE ON THE RIGHT.
I HAVE CLEANED THAT SIDE OF THE WINDOW TWICE.`,
  },
];
