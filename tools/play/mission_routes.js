/**
 * Can everything that is born on a mission reach the bucket on foot? Run it after every change to the layout, the doors
 * or the furniture of a mission: a nest behind a step of a metre looks fine and is a siege nobody can win.
 *
 *   node tools/shoot.mjs --url http://127.0.0.1:5190/ --map gullet --out shots/_m --script tools/play/mission_routes.js "p=now"
 */
await press('Space', 60);
await wait(1500);
const out = [];
const P = E.pathfinder;
const { stages } = E.activeSector.mission;
let bad = 0;
for (let s = 1; s <= stages.length; s++) {
  E.activeSectorWave = s;
  E.mission.prepare(s, true);
  await wait(600);
  const st = stages[s - 1];
  const names = [...st.nests.map((_, i) => `nest ${i + 1}`), ...(st.marks ?? []).map((_, i) => `mark ${i + 1}`)];
  for (const tier of ['small', 'large', 'apex']) {
    const f = P.distanceToCore(tier);
    const far = P.spawnNavIndices.map((i, k) => (f[i] > 1e8 ? (bad++, `${names[k]} SEALED`) : `${names[k]} ${Math.round(f[i])}`));
    out.push(`stage ${s} ${st.goal}, ${tier}: ${far.join(', ')}`);
  }
}
out.push(bad ? `${bad} WAYS ARE SEALED` : 'every way is open');
return out.join('\n');
