/**
 * Lets every character run about, shoot, jump and use everything they have in the middle of a wave, at random, and
 * writes down errors, lost bodies and how often each move did something.
 *
 *   node tools/shoot.mjs --url http://localhost:5190/ --map corner --out shots/_p --script tools/play/crew_check.js
 *
 * Options in window.__crewOptions: { who, seconds, wave }.
 */
const opt = { who: ['patch', 'mags', 'oona', 'hunter'], seconds: 60, wave: 4, ...(window.__crewOptions ?? {}) };
const found = { errors: [] };
const oldError = console.error;
console.error = (...a) => { found.errors.push(a.map(String).join(' ').slice(0, 300)); oldError(...a); };
addEventListener('error', (e) => found.errors.push(String(e.message)));
E.saveGame = () => {};
E.playDefeat = () => {};
const raf = window.requestAnimationFrame.bind(window);
cancelAnimationFrame(E.rafId);
window.requestAnimationFrame = (f) => (f === E.loop ? 0 : raf(f));
let clock = E.lastTime;
let seed = 4711;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const key = (type, code, repeat = false) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, repeat }));
const tap = (code) => { key('keydown', code); key('keyup', code); };
for (const k of ['drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch', 'brood', 'stalk', 'lash', 'mother', 'strain:volatile', 'strain:ghost', 'strain:alpha']) E.seenIntros.add(k);
X.unlockAllWeapons();
const draw = E.renderFrame;
let dealt = 0;
let by = {};
const hurt = E.damageAlien;
E.damageAlien = function (a, ...rest) { const b = Math.max(0, a.hp); const out = hurt.call(this, a, ...rest); dealt += b - Math.max(0, a.hp); const k = rest.find((v) => v && typeof v === 'object' && (v.key || v.kind)); const name = `${rest[3]} ${k?.key ?? k?.kind ?? ''}`; by[name] = (by[name] ?? 0) + Math.round(b - Math.max(0, a.hp)); return out; };
for (const who of opt.who) {
  X.setCharacter(who);
  const wave = Math.min(opt.wave, E.activeSector.waves.length);
  E.activeSectorWave = E.wave = wave;
  E.waveActive = false;
  E.mission?.prepare(wave, true);
  E.startWave(wave);
  // Company from the start, not after a minute's walk
  const crowd = () => { for (let n = 0; n < 9; n++) { const a = rnd() * 6.283, d = 7 + rnd() * 9, x = E.playerPos.x + Math.cos(a) * d, z = E.playerPos.z + Math.sin(a) * d; if (E.terrain.isWalkable(x, z)) E.spawnAlien(['drone', 'drone', 'drone', 'stalker', 'squid', 'juggernaut'][Math.floor(rnd() * 6)], x, z); } };
  const r = (found[who] = { kills: 0, ability: 0, dash: 0, hooked: 0, hung: 0, down: 0, lost: 0, damage: 0, onTarget: 0, near: 0, lowest: 99, farthest: 0, msPerStep: 0 });
  const kills0 = E.kills;
  const held = new Set();
  const start = E.playerPos.clone();
  const t0 = performance.now();
  let wasDown = false;
  let wild = null;
  const steps = opt.seconds * 60;
  for (let i = 0; i < steps; i++) {
    if (i % 700 === 0 && E.aliens.filter((a) => !a.dead).length < 60) crowd();
    if (i % 40 === 0) {
      for (const k of held) key('keyup', k);
      held.clear();
      for (const k of ['KeyW', 'KeyW', 'KeyA', 'KeyD', 'KeyS']) if (rnd() < 0.42) { held.add(k); key('keydown', k); }
      E.leftMouseDown = rnd() < 0.7;
      wild = rnd() < 0.18 ? [rnd() * 6.283, -0.45 + rnd() * 0.8] : null;
      if (rnd() < 0.15) E.selectWeapon(['shotgun', 'plasma', 'laser', 'cryo', 'singularity'][Math.floor(rnd() * 5)]);
      else if (rnd() < 0.5) tap('Digit1');
      if (opt.ownGun && E.activeWeapon !== E.shift.def.weapon) tap('Digit1');
    }
    // Keeps the crosshair on the nearest alien in sight, the way a player does, and now and then looks somewhere else
    if (wild) { E.playerYaw = wild[0]; E.camYaw = wild[0] + Math.PI; E.camPitch = wild[1]; }
    else if (i % 3 === 0) {
      let to = null, best = 45;
      for (const a of E.aliens) { if (a.dead) continue; const d = a.pos.distanceTo(E.playerPos); if (d < best) { best = d; to = a; } }
      if (to) {
        const from = E.camera.position, at = to.pos, dy = at.y + (to.hoverY ?? 0) + to.radius * 0.9 - from.y, flat = Math.hypot(at.x - from.x, at.z - from.z);
        const e = E.camera.matrixWorld.elements, dir = [-e[8], -e[9], -e[10]];
        const turn = (v) => Math.atan2(Math.sin(v), Math.cos(v));
        const y = turn(Math.atan2(at.x - from.x, at.z - from.z) - Math.atan2(dir[0], dir[2]));
        E.playerYaw += y * 0.7; E.camYaw += y * 0.7;
        E.camPitch += (-Math.atan2(dy, flat) + Math.asin(dir[1])) * 0.7;
      }
    }
    // A bow shoots when it is let go
    if (E.activeWeapon === 'thornbow' && E.shift.draw >= 1) E.leftMouseDown = false;
    else if (E.activeWeapon === 'thornbow' && i % 40 > 2) E.leftMouseDown = true;
    if (rnd() < 0.012) { const b = E.shift.abilityState.charges; tap('KeyQ'); if (E.shift.abilityState.charges < b) r.ability++; }
    if (rnd() < 0.012) { const b = E.shift.dashState.charges; tap('ShiftLeft'); if (E.shift.dashState.charges < b) r.dash++; }
    if (rnd() < 0.014) tap('Space');
    if (E.shift.hooked) r.hooked++;
    if (E.shift.hook?.phase === 'hang') r.hung++;
    clock += 1000 / 60;
    if (E.director.active) E.skipCinematic();
    E.renderFrame = i % 8 === 0 ? draw : () => {};
    try { E.loop(clock); } catch (err) { found.errors.push(`${who}: ${String(err.stack ?? err).slice(0, 500)}`); break; }
    E.coreHp = E.coreMaxHp;
    if (E.hitMarker > 0.9) r.onTarget++;
    if (E.aliens.some((a) => !a.dead && a.pos.distanceTo(E.playerPos) < 20)) r.near++;
    const p = E.playerPos;
    if (![p.x, p.y, p.z].every(Number.isFinite)) { found.errors.push(`${who}: position is not a number`); break; }
    if (E.playerDownTimer > 0 && !wasDown) r.down++;
    wasDown = E.playerDownTimer > 0;
    r.lowest = Math.min(r.lowest, +(p.y - (E.terrain.isWalkable(p.x, p.z) ? E.terrain.heightAt(p.x, p.z) : p.y)).toFixed(2));
    if (!E.terrain.isWalkable(p.x, p.z) && E.playerGrounded) {
      r.lost++;
      r.where ??= `${E.terrain.kindAt(p.x, p.z)} at ${p.toArray().map((v) => v.toFixed(1))}, deck ${E.terrain.heightAt(p.x, p.z).toFixed(1)}`;
    }
    r.farthest = Math.max(r.farthest, Math.round(p.distanceTo(start)));
    if (i % 30 === 29) await new Promise((f) => raf(f));
  }
  for (const k of held) key('keyup', k);
  E.leftMouseDown = false;
  r.kills = E.kills - kills0;
  r.damage = Math.round(dealt);
  r.by = by;
  by = {};
  dealt = 0;
  r.msPerStep = +((performance.now() - t0) / steps).toFixed(2);
  E.spawnQueue.length = 0;
  X.killAllAliensDebug();
  dealt = 0;
  by = {};
}
E.renderFrame = draw;
return found;
