import type { CrewNote } from '../notes';

export const quarters: CrewNote[] = [
  {
    id: 'dusting_rota',
    kind: 'paper',
    title: 'Corridor rota',
    from: 'Tomas, cabin 14',
    when: 'Last week before the long sleep',
    body: `Monday: Mags. Tuesday: Eddo. Wednesday: Eddo again, he knows why.

Thursday through Sunday is the little yellow robot, and I want it on the record that nobody asked him to. He just started. He even does the baseboards.

So, house rule: if you pass him in the hall, say thank you. I don't care that he only beeps back. That's him being polite.

See you all in the morning. Wipe your feet.`,
  },
  {
    id: 'light_on',
    kind: 'sticky',
    title: 'Note on the wall',
    from: 'Mum',
    body: `Pim,
the big light goes off at ten.
The little one stays on.
I asked the ship and she promised.`,
  },
  {
    id: 'patch_portrait',
    kind: 'drawing',
    title: "A child's drawing",
    from: 'Pim, seven',
    body: `This is Mop. His real name is Patch, I gave it to him. He is my best frend. When I wake up I will still be 7 and he will be OLD so I will carry the mop.`,
    picture: ['patch', 'flower', 'sun'],
  },
  {
    id: 'quarters_railway',
    kind: 'paper',
    title: 'Aegis Breakfast Railway: rules',
    from: 'Pim, station master',
    when: 'Year 12, with a line from Patch',
    body: `1. The track is Oona's. The bootlaces are everyone's, one each, which is why you're all walking funny.
2. Tea goes first. Toast doesn't wait for eggs.
3. Don't mail the cows.
4. Mr Crane gets one cup, black, on the grey car. He never says thank you, but he always sends the cup back washed, and nobody else does.
5. The last car has the little light on it. It passes my window so I know it's all right.

Lou's knee has been better since spring, and we kept the railway anyway.

Year 212. Seven twenty-five, right on time. That makes 73,014 trips around and nobody has gotten off. I do not drink, so I send the cups back washed. I hope that is how it is done. Patch`,
  },
];
