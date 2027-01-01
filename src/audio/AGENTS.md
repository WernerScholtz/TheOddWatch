# Audio: music and sounds

- **Music** (`src/audio/music.ts`) is synthesised and follows `updateSoundscape` in the engine.
- **No hum that never stops**: a constant drone under everything was the first sound to be sent back.
- **Every weapon has a sound of its own**: nobody may take a launcher for a shotgun.
- **Weapon sounds must sound like real weapons**: guns bang, steel slams, sparks snap. Never build one from a sine that falls in pitch: that is a kick drum and reads as a cartoon "oomph". Each sound is a recipe in `src/audio/gunfire.ts` made from the parts in `dsp.ts` (blast wave, sonic crack, bursts of filtered noise, struck steel, hall echo). `soundBank.ts` renders several takes of each once, and `sound.ts` plays them through `playTake`. **A gun is heard firing exactly as fast as it fires**: a sentry plays one bang per round (`fireSentry`), never a loop with a rate of its own, and nothing in a take may sound like a second shot. Overload only the first milliseconds of a shot, or the bang turns into a crunch.
