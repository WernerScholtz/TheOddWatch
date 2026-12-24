import type { CrewNote } from '../notes';

export const quarters: CrewNote[] = [
  {
    id: 'dusting_rota',
    kind: 'paper',
    title: 'Corridor rota',
    from: 'Ines, cabin 14',
    when: 'Last week before the long sleep',
    body: `Monday: Ines. Tuesday: Tomas. Wednesday: Tomas again, he knows why.

Thursday to Sunday is the little yellow robot, and I want it written down somewhere that nobody asked it to. It just started. It does the skirting boards.

So, house rule. If you pass it in the corridor, you say thank you. I do not care that it beeps. That is it being polite.

See you all in the morning. Wipe your feet.`,
  },
  {
    id: 'light_on',
    kind: 'sticky',
    title: 'Note on the wall',
    from: 'Dad',
    body: `Bibi,
the big light goes off at ten.
The little one stays on.
I asked the ship and she promised.`,
  },
  {
    id: 'patch_portrait',
    kind: 'drawing',
    title: "A child's drawing",
    from: 'Bibi, 6 and three quarters',
    body: `This is Patch. He is my best friend. He has a mop. When I wake up I will be 6 still and he will be OLD so I will carry the mop.`,
    picture: ['patch', 'flower', 'sun'],
  },
];
