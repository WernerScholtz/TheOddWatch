---
name: browser-security
description: The security rules of this static, public browser game. Use when touching browser storage, save loading, innerHTML, network requests, URL parameters or the deploy workflow.
---

# Browser security

## Trust boundaries in this repo
There is no server and there are no secrets. What comes from outside the code:

- `localStorage`, read in `src/game/save.ts`, `settings.ts`, `notes.ts`, `patchwork.ts`, `orders.ts`, `guide.ts`, `album.ts` and `src/ui/hud.ts`. The game is served from `<account>.github.io/TheOddWatch`, an origin it shares with the account's other Pages sites.
- The HUD and menus in `src/ui/`, which are built as `innerHTML` strings.
- `.github/workflows/deploy-pages.yml`, which publishes `main` with `pages: write` and `id-token: write`.

## Rules
- Read storage inside `try`, and check the shape before use, as `isValidSaveData` (`save.ts`) and the `data:image/` filter in `openAlbum` (`album.ts`) do.
- Text from storage does not go into `innerHTML` unescaped. Text written in the source may.
- At run time the game asks only its own origin for files (`voices/` under `BASE_URL`). No CDN, analytics or third-party request.
- `?bench=` and other development switches stay behind `import.meta.env.DEV`.
- The repository is public: `planning/map_revamp/Feedback_From_Werner` stays in `.gitignore`, and no personal notes are committed.
- A workflow that only checks gets `permissions: contents: read`.
