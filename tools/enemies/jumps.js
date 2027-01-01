// Looks for bones that jump: every walking enemy goes at 60 pictures a second through walking, attacking, walking on and
// dying, and whatever changes its speed most from one picture to the next is listed, with the moment it happens.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --size 640x360 --out shots/jumps --script tools/enemies/jumps.js now=now
// `__jumps = { who, runs, top }` picks others. Blows are fast: up to 0.8 m for a tip. Anything over 0.35 m outside of a blow is
// a fault. The last line says how long the dead take to lie still, and how fast the fastest bone was when the game stopped it.
const A = await import('/src/entities/aliens.ts');
const opt = { who: ['drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch'], runs: 6, top: 5, ...(window.__jumps ?? {}) };
const out = [];
const DT = 1 / 60;
for (const species of opt.who) {
  const found = [];
  let rest = 0, cut = [0, ''];
  for (let run = 0; run < opt.runs; run++) {
    const rig = A.createAlienRig(species, E.tex ?? E.textures);
    rig.size = 1;
    const { bones, kind } = rig.beast;
    const at = bones.map(() => [0, 0, 0]);
    const was = bones.map(() => [0, 0, 0]);
    let n = 0;
    const look = (t, what) => {
      rig.root.updateMatrixWorld(true);
      bones.forEach((b, i) => {
        const e = b.matrixWorld.elements;
        const v = [e[12] - at[i][0], e[13] - at[i][1], e[14] - at[i][2]];
        if (n > 20) {
          const jerk = Math.hypot(v[0] - was[i][0], v[1] - was[i][1], v[2] - was[i][2]);
          if (jerk > 0.05) found.push({ jerk, bone: kind.frame.names[i], t: t.toFixed(2), what, run });
        }
        was[i] = v;
        at[i] = [e[12], e[13], e[14]];
      });
      n++;
    };
    const speed = { drone: 4, stalker: 3, squid: 2.5, spitter: 2, juggernaut: 1.8, matriarch: 1.3 }[species];
    let t = 0;
    const go = (long, state) => {
      for (let s = 0; s < long; s += DT) {
        t += DT;
        if (state === 'walk') rig.root.position.z += speed * DT;
        const left = 1.4 - (s % 1.4);
        A.updateAlienRigAnimation(rig, t, state, 0, false, DT, state === 'attack' ? { blow: left } : {});
        look(s, state === 'attack' ? `attack ${rig.beast.strikeKind} ${rig.beast.part}` : state);
      }
    };
    go(1.5, 'walk');
    go(4.2, 'attack');
    go(1, 'walk');
    // Some of them die in the middle of a blow
    if (run % 2) go(1.3, 'attack');
    A.triggerAlienDeathPose(rig, run % 3, run % 4 < 2 ? 1 : -1, undefined);
    for (let s = 0; s < 6 && !rig.deathSettled; s += DT) { A.updateAlienRigAnimation(rig, t, 'die', 0, false, DT); look(s, `die ${run % 3}`); rest = Math.max(rest, s); }
    was.forEach((v, i) => { const fast = Math.hypot(...v) / DT; if (fast > cut[0]) cut = [fast, kind.frame.names[i]]; });
  }
  // Only the worst of each bone and state
  const best = new Map();
  for (const f of found) { const k = `${f.bone.replace(/-?\d.*$/, '')} ${f.what}`; if (!best.has(k) || best.get(k).jerk < f.jerk) best.set(k, f); }
  const list = [...best.values()].sort((a, b) => b.jerk - a.jerk).slice(0, opt.top);
  out.push(species, ...list.map((f) => `   ${f.jerk.toFixed(2)} m  ${f.bone}  ${f.what} at ${f.t}`), `   still after ${rest.toFixed(1)} s, stopped at ${cut[0].toFixed(1)} m/s (${cut[1]})`);
}
return out.join('\n');
