import type { CrewNote } from '../notes';

export const quarters: CrewNote[] = [
  {
    id: 'dusting_rota',
    kind: 'paper',
    title: 'Corridor rota',
    from: 'Tomas, cabin 14',
    when: 'Last week before the long sleep',
    body: `Monday: Mags. Tuesday: Eddo. Wednesday: Eddo again, he knows why.

Thursday to Sunday is the little yellow robot, and I want it written down somewhere that nobody asked it to. It just started. It does the skirting boards.

So, house rule. If you pass it in the corridor, you say thank you. I do not care that it beeps. That is it being polite.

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
    body: `1. The line is Oona's. The bootlaces are everybody's, one each, that is why you are all walking like that.
2. Tea goes first. Toast does not wait for eggs.
3. Do not post the cows.
4. Mr Crane gets one cup, black, on the grey wagon. He never says thank you. But he always sends the cup back washed, and nobody else does.
5. The last wagon has the small light on it. It goes past my window so I can see it is all right.

Lou's knee has been better since spring. We kept the railway.

Year 212. Seven twenty-five, on time. That makes 73,014 times round and nobody has got off. I drink nothing, so I send the cups back washed. I hope that is how it is done. Patch`,
  },
];
