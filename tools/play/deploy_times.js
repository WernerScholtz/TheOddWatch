/**
 * How long "Deploy" takes. Goes through the deck plan as a player does: chooses a map, looks at it for a while, presses
 * the button. `click` is how long the press itself blocks, `still` the longest wait between two pictures after it,
 * `until` when ten pictures in a row have come in time. `menu` is the longest wait while the deck plan was open.
 *
 *   node tools/shoot.mjs --url http://localhost:5191/ --size 2560x1440 --wait 9000 --script tools/play/deploy_times.js
 *
 * An --eval before it chooses: `window.__deploy = { maps: ['nautilus'], ponder: 0 }`. `ponder` is how many milliseconds
 * the player looks at the deck plan (4000).
 */
const opt = { maps: ['nautilus', 'switchback', 'clover', 'corner', 'hourglass', 'quarters', 'horseshoe', 'nest', 'islands', 'hill', 'dock'], ponder: 4000, ...(window.__deploy ?? {}) };
const sectorOf = Object.fromEntries(X.listMaps().map((l) => /^(\w+) \((\w+)\)/.exec(l).slice(1)));
const frame = () => new Promise((r) => requestAnimationFrame(r));
const el = async (sel) => {
  for (let i = 0; i < 40; i++) {
    const e = document.querySelector(sel);
    if (e) return e;
    await wait(50);
  }
  throw new Error(`Not on the deck plan: ${sel}`);
};
X.setShowcaseUnlockAllSectors(true);
const rows = [];
for (const map of opt.maps) {
  X.openStagingMenu();
  await wait(150);
  (await el(`[data-select-sector="${sectorOf[map]}"]`)).click();
  await wait(150);
  document.querySelector(`[data-map="${map}"]`)?.click();
  let menu = 0;
  for (let t0 = performance.now(), last = t0; last - t0 < opt.ponder; ) {
    await frame();
    menu = Math.max(menu, performance.now() - last);
    last = performance.now();
  }
  const button = await el('[data-act="deploy-selected"]');
  const t = performance.now();
  button.click();
  const click = performance.now() - t;
  let last = t, still = 0, calm = 0, until = 0;
  while (calm < 10 && performance.now() - t < 20000) {
    await frame();
    const now = performance.now();
    still = Math.max(still, now - last);
    calm = now - last < 40 ? calm + 1 : 0;
    if (calm === 1) until = now - t;
    last = now;
  }
  const n = (v) => v.toFixed(0).padStart(5);
  rows.push(`${E.activeSector.mapId.padEnd(12)} click ${n(click)}  still ${n(still)}  until ${n(until)}  menu ${n(menu)}`);
  await wait(800);
  while (E.director.active) { E.skipCinematic(); await wait(50); }
}
return rows.join('\n');
