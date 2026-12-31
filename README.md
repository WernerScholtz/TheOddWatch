# The Odd Watch

A 3D third-person tower defense game that runs in the browser. First chapter: **Clear the Decks**.

**[Play it here](https://wernerscholtz.github.io/TheOddWatch/)**

You are PATCH, a maintenance robot that has looked after a sleeping ship on its own for two hundred years. Then something starts coming through the hull. Build defenses, pick up a gun, and keep them away from the core.

It is a free hobby project, inspired by *Orcs Must Die* and *Alien*. The source is public, and free for noncommercial use (see [License](#license)).

## What is in it

- Eight sectors of the ship, with barricades, turrets and traps for floor, wall and ceiling
- Four characters to play, each with their own abilities and story
- Six kinds of alien, hand weapons from a pulse pistol upwards, and an upgrade tree
- A second chapter where you go ashore and attack
- Recorded voices, difficulty levels, endless waves and a photo mode

Progress is saved in your browser. The game is made for a computer, with mouse and keyboard or a controller.

## Controls

| Action | Keys |
|---|---|
| Move, jump, dash | `W` `A` `S` `D`, `Space`, `Shift` |
| Aim, shoot or place | Mouse, left click |
| Ability | `Q` or right click |
| Primary and secondary weapon | `1`, `2` |
| Floor defenses | `Z` `X` `C` `V` `B` `N` `T` `H` `J` `K` |
| Wall and ceiling traps | `7` `8` `9` `0` |
| Rotate, upgrade, sell | `R`, `E`, `Y` |
| Use, rearm, read | `F` |
| Start the next wave | `G` |
| Large map, upgrade tree | `M`, `U` or `Tab` |
| Photo | `P` |
| Close or pause | `Esc` |

Most keys can be changed in the settings. On a controller the game shows the buttons itself.

## Run it yourself

You need [Node.js](https://nodejs.org/) 24.

```sh
npm ci
npm run dev       # http://127.0.0.1:5173
npm run build     # type check and production build in dist/
```

It is written in TypeScript with [Three.js](https://threejs.org/) and Vite. Models, textures, music and sound effects are made in code. The voices are recordings, made with an open speech model (see [planning/voices.md](planning/voices.md)).

## Contributing

Ideas and bug reports are welcome as [issues](https://github.com/WernerScholtz/TheOddWatch/issues). To change something:

1. Fork the repository and make a branch from `develop`.
2. Read [AGENTS.md](AGENTS.md) and the `AGENTS.md` of each folder you change: they hold the conventions, for people as much as for coding agents. "Done means" says when a change is finished.
3. Open a pull request into `develop`. `main` is what is online.

By opening a pull request you agree that your contribution is licensed under the license below, and that Werner Scholtz may also license it to others on other terms, including commercial ones.

The design notes are in [planning/](planning/), and they give away the story. What changed is in the [changelog](CHANGELOG.md).

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md), for everything in this repository: code, story, text and voices. Third-party packages keep their own licenses.

In short, and the license itself is what counts:

- **You may** play it, learn from it, change it and share it for noncommercial purposes: your own enjoyment, study, hobby projects, schools and charities.
- **If you share it,** pass on the license and the `Required Notice:` line at the top of it.
- **To make money from it,** ask first: [open an issue](https://github.com/WernerScholtz/TheOddWatch/issues). That includes selling it or putting it on a site that earns from it.

Because commercial use is limited, this is "source-available" and not "open source" in the strict sense.
