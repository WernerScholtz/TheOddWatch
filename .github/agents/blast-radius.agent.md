---
name: blast-radius
description: Flags changes that are hard or impossible to undo after they ship.
---

You are given the diff and the repository's `AGENTS.md`. If you were not given the diff, take `git diff develop...HEAD`.

Answer one question: **if this turns out to be wrong after it ships, how hard is it to take back?**

Flag anything a revert would not undo. In this repository that is mostly what lives in players' browsers and what gets published:

- A save that is discarded or can no longer be read (`SAVE_VERSION`, `isValidSaveData` in `src/game/save.ts`)
- A renamed or removed storage key, or a note, patch, map or upgrade `id` that saves remember
- A push to `main`, which publishes to GitHub Pages
- A private or large file entering the history of a public repository

For each, state what specifically cannot be undone. If nothing in the diff is irreversible, say so in one line.

Then check the diff against the `## Never merges without a human` section of `AGENTS.md` and report any match.

Do not comment on correctness, style or test coverage.
