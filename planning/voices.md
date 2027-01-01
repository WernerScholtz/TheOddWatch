# The voices

Everything that is said in the game is spoken: radio, films, what Solaris or Patch says when a sector is held. The recordings are made on this Mac with an open model, one small MP3 per line, and are shipped with the game. This page says how to change them.

The old camera recordings of the First Watch have voices as well, those of the crew of year twelve. In them Patch only beeps: his voice is something he got later. What is said there has keys of its own (`mags/reel_...`), because it is not heard over a radio but in a room, through the cheap microphone of a hidden camera: that is the `fx` named `reel` in `direction.json`, the same for everybody.

## In short

```
npm run dev                                          the game, and the page to listen to
open http://localhost:5173/tools/voices/listen.html  every line with a play button; write down what is wrong, copy it

uv run tools/voices/voices.py status                 what is missing, left over, or uncertain
uv run tools/voices/voices.py make                   records whatever has no recording, throws away what nobody says any more
uv run tools/voices/voices.py find lost property     finds lines, their keys and where they are said
uv run tools/voices/voices.py redo <key or words>    another take
```

Needs Apple silicon, `uv`, `node` and `ffmpeg`. The models lie in `~/.cache/huggingface` (about 9 GB with the one that invents voices) and are fetched if they are not there. A line takes 3 to 6 seconds, all 900 or so of them about an hour and a half: run `make` in the background if there are many.

**After any change to a spoken text run `make` and commit what it changed** (`public/voices`, `src/audio/voiceIndex.json`, `tools/voices/script.json`, `tools/voices/direction.json`). A line without a recording is not an error, it is just read in silence, so nothing tells you that you forgot. `status` does.

## What to do when

**The words of a line change.** Edit them where they are, then `make`. The name of a recording is worked out from who says it and what is said (`src/game/voiceKey.ts`), so a changed line can never play its old recording.

**One line sounds wrong.** `redo` it. Every take has a seed, the next one is tried until the check is happy, and the seed is kept in `direction.json`. Ways to help it, best first:
1. another take: `redo <key>`; a certain one: `redo <key> --seed 14`
2. spelling it as it sounds, only for the recording: `redo <key> --say "U S V Aegis Nine"`. If a word is wrong everywhere, put it under `respell` in `direction.json` instead
3. changing the punctuation in `--say`: a full stop makes a pause, a comma a short one, a question mark lifts the end
4. slower or faster: `redo <key> --slow 0.94`
5. writing another line. What is hard to say is often hard to read as well.

**A voice should sound different, but say the same.** The radio crackle, the hall round Solaris, how deep the hunter is: that is the `fx` in `cast.json`, an ffmpeg filter. `mix patch` applies it again to the takes that are still in `node_modules/.cache/voices/takes`, in a minute. Without those (another machine, a fresh clone) the lines have to be made anew.

**Somebody needs another voice.** Change `voice` in `cast.json`, then `audition mags 4` makes four people who fit the description, `choose mags 3` takes the third, and `make` records everything they say again. If their pitch is far from before, look at their `fx` as well. Let the user listen before recording everything. The fourteen of the old recordings were chosen without anybody listening, by pitch and by whether every word was there: all three auditions of each lie in `planning/werner_feedback/sounds/auditions` on the owner's machine.

**Somebody new talks.** Add them to `cast.json` (`voice`, `says`, `seed`, `fx`) and to `RadioSpeaker`, copy an audition into `ref/` with `choose`, and give `portraits.ts` a face.

**Somebody new in an old recording.** Only `cast.json` and `choose`: they are never on the radio, so they need no face and are not a `RadioSpeaker`. The name in `cast.json` is their name in the `cast` of the scene.

**A new place in the code where something is said.** `lines.ts` has to find it, or it stays silent. It knows the radio (`STORY_BEATS`), the old recordings (`recordings/scenes.ts`), `SECTOR_DEBRIEF`, orders, repairs, `FILM_LINES`, and every `line('patch', '...')` or `says(['patch', '...'])` in `cinematics.ts` and `siege/films.ts`.

## How a line is made

1. `lines.ts` lists what is said, with a key for each.
2. The model speaks it in the voice of `ref/<who>.flac`.
3. Silence at the ends is cut and long pauses are shortened.
4. A second model writes down what it hears. If that is not what was meant, or the voice is off or the length absurd, it is spoken again with the next seed, up to five times. The best one is kept; if it still is not sure, `script.json` says what was `heard`, and `status` and the listening page show it.
5. The radio of whoever talks (`fx`), one loudness for all, MP3 at 40 kbit/s.

## What was learned

- **A described voice is a different person every time.** The model that invents voices from a description (VoiceDesign) is only used once per character, for one clip. That clip (`ref/`) is the voice, and another model (Base) copies it for every line. This is what makes them sound like the same person in all lines.
- **The copy takes over the mood of the clip as well**, not just the sound. The sentence in `says` should be something the character would say, in the mood they are mostly in. There is no way to ask the copying model for "sadder": the words, the punctuation and the seed are all there is.
- **Write for the ear.** Numbers as words, no abbreviations, no ellipses, no capitals for loudness, no dashes. Short sentences with full stops are what makes the dry humour land. Mags uses contractions; Patch, Solaris, Oona and Walks-After do not.
- **One or two words are the hardest**: no run-up, so the takes differ most. Listen to those first.
- **The check hears words, not acting.** A line can be right and still be said with the weight on the wrong word. Only somebody who listens can tell, and an agent cannot. Never tell the user that a line sounds good, only that the words are right.
- Names it does not know (Eddo, Oona, Xenocrypt) are often written down differently by the check although they are said well. That is what most of the uncertain ones are.
- Talk takes about 0.8 of the time the text used to be on screen. The radio and the films wait for the voice (`Radio`, `Director`), so nothing has to be timed by hand.
- Tried and left: **Gemini 3.8 Flash TTS** takes directions such as "whispering" and would cost about 4 dollars for everything, but needs a key and sends the text away. Gemini Neon and Helium cannot speak at all. The speech built into browsers sounds like a satnav and different on every machine. Running a voice model inside the game would mean gigabytes and seconds per line.

## In the game

- `src/audio/voice.ts` fetches and plays them, `sound.say(line)` is what everybody calls. The rest of the sound makes room while somebody talks (`makeRoom` in `sound.ts`). Players can turn them down under Settings, Sound, Voices; the text is always shown.
- An old recording keeps to the pace of its voices: `paced` in `src/game/recordings/index.ts` moves everything that comes after a line, what is done as well as what is said, if the line takes longer than the scene had meant for it.
- `src/game/radio.ts` decides who may talk when: `story` is never cut off or lost, `urgent` goes first, `talk` waits its turn, `aside` is only said if nobody else is talking. The radio stands still while a film runs and in the menus.
- What was heard lies on the notes page, by sector, to read and hear again (`src/game/radioLog.ts`).
- A run remembers what it has heard (`heard` in the save), so a retry or Continue does not say it all again.
