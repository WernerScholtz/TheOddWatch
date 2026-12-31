# Graphics: what a picture costs

**Performance** ([planning/performance.md](../../planning/performance.md): what is done, how to measure it, what was tried in vain).

- What stands behind walls is left out of the picture (`src/graphics/outOfSight.ts`), going by the depth of the last one. Anything see-through that writes depth needs `material.userData.clearSheet` set to the metres its waves go up and down, like the lake, or what lies behind it vanishes. `tools/play/hidden_check.js` tells.
- The picture may be smaller than the canvas (`src/graphics/relief.ts`): whatever is measured in dots asks `pictureHeight(renderer)`, never `domElement.height`.
- Nothing may be built, compiled or drawn for the first time in the middle of a fight. New species and defenses are rehearsed by themselves behind the title (`src/graphics/rehearsal.ts`), a new kind of effect belongs in `effectsAct` in the engine. What takes more than a few milliseconds is done with the map, in a worker, or in slices.
- After a change that might cost something: `tools/play/frame_times.js` for the fight, `tools/play/hitch_check.js` for single actions.
- **Icons** are photographed from the real 3D rigs at start-up (`src/graphics/iconStudio.ts`), so a changed model updates its own icon.
