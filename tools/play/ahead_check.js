/**
 * Whether a map that was built behind the deck plan is the same as one that was built at once, and whether the map that
 * stands takes no harm when the player changes his mind.
 *
 *   node tools/shoot.mjs --url http://localhost:5191/ --wait 9000 --script tools/play/ahead_check.js
 *
 * Other maps with `--eval "window.__ahead = ['gullet', 'cradle']"`, all from one page of the deck plan.
 */
const sectorOf = Object.fromEntries(X.listMaps().map((l) => /^(\w+) \((\w+)\)/.exec(l).slice(1)));
const mix = (h, v) => Math.imul(h ^ v, 16777619) >>> 0;
const look = () => {
  let h = 2166136261;
  E.dungeon.group.traverse((o) => {
    if (!o.geometry?.attributes?.aTint || o.isInstancedMesh) return;
    for (const k of ['position', 'aTint']) for (const v of o.geometry.attributes[k].array) h = mix(h, Math.round(v * 1000));
  });
  return h;
};
const floor = () => {
  const s = JSON.stringify(E.terrain.listObstacles());
  let h = s.length;
  for (let i = 0; i < s.length; i++) h = mix(h, s.charCodeAt(i));
  return h;
};
const choose = async (map) => {
  await wait(200);
  const sector = () => document.querySelector(`[data-select-sector="${sectorOf[map]}"]`);
  for (let i = 0; i < 40 && !sector(); i++) await wait(50);
  if (!sector()) throw new Error(`${map}: not on the deck plan`);
  sector().click();
  await wait(200);
  document.querySelector(`[data-map="${map}"]`)?.click();
};
const built = async () => {
  for (let i = 0; i < 200 && !E.ahead.done; i++) await wait(100);
  return Boolean(E.ahead.done);
};
const settle = async () => {
  await wait(400);
  while (E.director.active) { E.skipCinematic(); await wait(50); }
};
const bad = [];
const must = (ok, what) => void (ok || bad.push(what));
X.setShowcaseUnlockAllSectors(true);

const maps = window.__ahead ?? ['nest', 'hill', 'dock', 'corner'];
const plain = {};
for (const map of maps) {
  X.deployToMap(map);
  plain[map] = [look(), floor()].join();
  await settle();
}
for (const map of maps) {
  X.openStagingMenu();
  await choose(map);
  must(await built(), `${map}: never got ready`);
  const { dungeon } = E.ahead.done;
  document.querySelector('[data-act="deploy-selected"]').click();
  must(E.sectorDungeon === dungeon, `${map}: what was built ahead was not used`);
  must([look(), floor()].join() === plain[map], `${map}: not the same map`);
  must(E.activeSector.mapId === map && E.mode === 'play', `${map}: not there`);
  await settle();
}

const home = maps[maps.length - 1];
// Another choice while the first is on its way, then deploying at once
X.openStagingMenu();
await choose(maps[0]);
await wait(700);
await choose(home);
await wait(300);
document.querySelector('[data-act="deploy-selected"]').click();
must([look(), floor()].join() === plain[home], 'a second choice: not the same map');
await settle();

// Back to the game that stands, at every stage of building the very same map
for (const ms of [300, 700, 1200, 1700, 2200, 3000]) {
  X.openStagingMenu();
  await choose(home);
  await wait(ms);
  const at = E.ahead.done ? 'done' : 'on its way';
  X.setMode('play');
  await wait(120);
  must(E.ahead.key === '' && !E.ahead.work && !E.ahead.done, `back after ${ms} ms (${at}): still building`);
  must([look(), floor()].join() === plain[home], `back after ${ms} ms (${at}): the map has changed`);
}
return bad.length ? bad.join('\n') : 'all is well';
