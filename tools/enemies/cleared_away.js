// How the salvage drones get the dead off a deck: kills a crowd of one kind on the way in, lets the drones come, and says for
// how long each of them hung in one spot with its load, and where. Anything over 6 seconds is a drone that is stuck.
// `__cleared = { who, count, seconds, at }` picks others; `at` is how far along the way from the breach they lie (0 to 1).
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map nautilus --size 960x600 --out shots/cleared --script tools/enemies/cleared_away.js now=now
while (E.director.active) { E.skipCinematic(); await wait(50); }
const opt = { who: ['stalker'], count: 8, seconds: 90, ...(window.__cleared ?? {}) };
E.playDefeat = () => {}; E.saveGame = () => {};
const said = [];
const swarm = E.cleanupSwarm;
const keep = setInterval(() => { E.playerHp = E.playerMaxHp; E.coreHp = E.coreMaxHp ?? E.coreHp; }, 100);
for (const species of opt.who) {
  E.seenIntros.add(species);
  const crowd = [];
  const gates = E.dungeon.portals;
  for (let n = 0; n < opt.count; n++) {
    const g = gates[n % gates.length];
    crowd.push(E.spawnAlien(species, g.x, g.z));
    await wait(700);
  }
  await wait(4000);
  for (const it of crowd) if (!it.dead) E.damageAlien(it, 1e9, true, false, 'player');
  await wait(2500);
  const left = () => crowd.filter((it) => it.dead && !it.corpseDeposited && E.aliens.includes(it)).length;
  const seen = new Map();
  const long = [];
  const start = E.elapsed;
  let shots = 0;
  while (E.elapsed - start < opt.seconds && left() > 0) {
    if (!swarm.isAnyActive()) swarm.deploy();
    for (const d of swarm.drones) {
      const i = swarm.drones.indexOf(d);
      const was = seen.get(i);
      if (d.state === 'docked') { seen.delete(i); continue; }
      if (!was || was.at.distanceTo(d.pos) > 1.2) {
        if (was && E.elapsed - was.since > 6) long.push(was);
        seen.set(i, { i, at: d.pos.clone(), since: E.elapsed, states: new Set([d.state]), shot: false, load: d.cargo?.species });
        continue;
      }
      was.states.add(d.state + (d.queued ? ' (queued)' : ''));
      was.long = E.elapsed - was.since;
      was.now = `strain ${d.strain.toFixed(2)} stuck ${d.stuck.toFixed(1)} squeeze ${d.sling?.squeeze.toFixed(2) ?? '-'} tries ${d.tries} to hatch ${d.pos.distanceTo(d.targetHatch.dockPoint).toFixed(1)} m`;
      if (was.long > 6 && !was.shot && shots < 8) {
        was.shot = true;
        shots++;
        const n = d.targetHatch.normal;
        X.setCameraDebug(d.pos.x + n.x * 7 + n.z * 3, d.pos.y + 1, d.pos.z + n.z * 7 - n.x * 3, d.pos.x, d.pos.y - 1, d.pos.z);
        await wait(60);
        await snap(`${species}_${shots}_drone${i}`);
      }
    }
    await wait(50);
  }
  for (const was of seen.values()) if (was.long > 6) long.push(was);
  said.push(`${species}: ${left()} of ${crowd.length} still lie there after ${(E.elapsed - start).toFixed(0)} s`);
  for (const w of long) said.push(`  drone ${w.i} hung ${w.long?.toFixed(1)} s at ${w.at.toArray().map((v) => v.toFixed(1)).join(', ')} with ${w.load ?? 'nothing'}: ${[...w.states].join(', ')}; ${w.now}`);
  for (const it of crowd) if (E.aliens.includes(it) && !it.corpseDeposited) { it.rig.root.removeFromParent(); E.aliens.splice(E.aliens.indexOf(it), 1); }
  swarm.reset?.();
}
clearInterval(keep);
return said.join('\n');
