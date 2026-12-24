// Plays with a made-up controller: title, menus, fight, building, map, notes, camera. Prints what does not work.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map commons --hud --out shots/pad --script tools/play/pad_check.js "p=now"
const out = [];
const say = (ok, what) => out.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
const pad = {
  id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  felt: 0,
  vibrationActuator: { playEffect: async () => { pad.felt++; return 'complete'; } },
};
navigator.getGamepads = () => [pad, null, null, null];
// A window nobody looks at has no focus, and then the pad rests
document.hasFocus = () => true;
const N = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15 };
const set = (b, v) => Object.assign(pad.buttons[N[b]], { pressed: v > 0.1, value: v });
const push = async (b, ms = 70) => { set(b, 1); await wait(ms); set(b, 0); await wait(90); };
const stick = (lx, ly, rx, ry) => (pad.axes = [lx, ly, rx, ry]);

E.hurtPlayer = () => {};
E.damageCore = () => {};
if (E.paused) E.resumeGame();
await wait(400);
await push('ls');
say(document.body.classList.contains('pad-in-hand'), 'a button takes the pad in hand');
await wait(300);
say(document.querySelector('[data-r="kAbility"]')?.textContent === 'LT', `prompts name the pad: ${document.querySelector('[data-r="kAbility"]')?.textContent}, ${document.querySelector('[data-r="pick"]')?.textContent}`);
await snap('01_play');

// Walk half way and all the way over
const from = E.playerPos.clone();
stick(0, -0.55, 0, 0);
await wait(700);
const slow = E.playerPos.distanceTo(from);
const mid = E.playerPos.clone();
stick(0, -1, 0, 0);
await wait(700);
const fast = E.playerPos.distanceTo(mid);
stick(0, 0, 0, 0);
say(slow > 0.3 && fast > slow * 1.3, `walks: half ${slow.toFixed(2)} m, full ${fast.toFixed(2)} m in 0.7 s`);

let yaw = E.camYaw;
stick(0, 0, 1, 0);
await wait(1000);
stick(0, 0, 0, 0);
say(yaw - E.camYaw > 2, `turns right ${((yaw - E.camYaw) * 57.3).toFixed(0)} degrees in a second`);
let pitch = E.camPitch;
stick(0, 0, 0, 0.8);
await wait(300);
stick(0, 0, 0, 0);
say(E.camPitch > pitch, 'stick down looks down');
E.camPitch = 0.1;

const shots = E.fireCooldown;
set('rt', 1);
await wait(300);
say(E.leftMouseDown, 'right trigger fires');
set('rt', 0);
await wait(60);
say(!E.leftMouseDown, 'and stops');
say(pad.felt > 0, `rumble ${pad.felt} times`);

const gun = E.activeWeapon;
await push('rb');
say(E.activeWeapon !== gun, `next weapon: ${gun} to ${E.activeWeapon}`);
await push('lb');
say(E.activeWeapon === gun, 'and back');

await push('a');
say(!E.playerGrounded, 'jumps');
await wait(900);
const at = E.playerPos.clone();
stick(1, 0, 0, 0);
await push('b');
await wait(200);
stick(0, 0, 0, 0);
say(E.playerPos.distanceTo(at) > 1.5, `dash ${E.playerPos.distanceTo(at).toFixed(1)} m`);

await push('right');
const first = E.selectedBuild;
await push('right');
say(first && E.selectedBuild && first !== E.selectedBuild, `builds: ${first}, ${E.selectedBuild}`);
const turn = E.buildRotation ?? E.buildYaw;
await push('rb');
await wait(200);
await snap('02_build');
await push('b');
say(!E.selectedBuild, 'B puts it away');
await push('right');
say(E.selectedBuild !== null, 'the same one comes back');
window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
await wait(100);
say(!E.selectedBuild && !E.paused, 'Escape puts it away and does not pause');
await push('down');
say(E.removeMode, 'sell mode');
await push('b');
say(!E.removeMode, 'and out of it');

// Place one where he looks, on the wide floor before the core
E.playerPos.copy(from);
E.camYaw = yaw;
E.camPitch = 0.3;
await wait(200);
let placed = 0;
const had = E.towers.length;
E.scrap = 5000;
for (let i = 0; i < 10 && !placed; i++) {
  if (E.selectedBuild !== 'spikes') { await push('right'); i--; if (out.tries === undefined) out.tries = 0; if (out.tries++ > 20) break; continue; }
  await push('rt');
  placed = E.towers.length - had;
  if (!placed) { stick(0, 0, 0.7, 0); await wait(250); stick(0, 0, 0, 0); }
}
say(placed > 0, 'places a trap');
await push('b');

await push('view');
await wait(900);
say(E.tacticalCam, 'large map');
stick(0, 0, 0.8, 0.4);
await wait(400);
stick(0, 0, 0, 0);
await push('right');
await wait(200);
await snap('03_map');
await push('b');
await push('b');
await wait(500);
say(!E.tacticalCam, 'B leaves the map');

await push('up');
await wait(700);
say(E.mode === 'upgrades', `a tap on up opens the upgrades (${E.mode})`);
await snap('04_tree');
for (const w of ['right', 'down', 'right']) await push(w);
await wait(200);
await snap('05_tree_moved');
await push('rb');
await wait(400);
await snap('06_tab');
await push('b');
await wait(500);
say(E.mode === 'play', `B goes back (${E.mode})`);

await push('menu');
await wait(500);
say(E.paused, 'Menu pauses');
await snap('07_pause');
const labels = [];
for (let i = 0; i < 6; i++) { labels.push(document.activeElement?.textContent?.slice(0, 14)); await push('down'); }
await wait(100);
const settings = [...document.querySelectorAll('button')].find((b) => /settings/i.test(b.textContent));
settings?.click();
await wait(400);
await push('rb');
await wait(400);
await snap('08_settings');
await push('down'); await push('down');
const slider = document.querySelector('[data-range="controllerSpeed"]');
if (slider) {
  const r = slider.getBoundingClientRect();
  E.pad.cursor.put(r.left + r.width / 2, r.top + r.height / 2);
  await wait(60);
  out.push(E.pad.cursor.over?.outerHTML.slice(0, 120));
  const was = E.settings.controller.speed;
  await push('right');
  say(E.settings.controller.speed > was, `slider ${was} to ${E.settings.controller.speed}`);
  await push('left');
}
await wait(200);
await snap('09_controls');
await push('b');
await wait(300);
say(E.paused, 'B leaves the settings, still paused');
await push('b');
await wait(400);
say(!E.paused, 'B once more goes back to work');

E.openPhoto();
await wait(700);
await snap('10_camera');
const lens = E.photo.pos.clone();
stick(0, -0.9, 0.4, 0);
await wait(500);
stick(0, 0, 0, 0);
say(E.photo.pos.distanceTo(lens) > 0.2, 'the camera flies');
await push('rb');
say(E.photo.look.film !== 'plain', `film ${E.photo.look.film}`);
await push('view');
await wait(200);
await snap('11_dials');
await push('view');
await push('b');
await wait(400);
say(!E.photo, 'B closes the camera');

const wave = E.waveActive;
set('up', 1);
await wait(700);
set('up', 0);
await wait(600);
say(!wave && E.waveActive, 'holding up lets them in');
if (E.director.active) { await push('a'); await wait(300); }
await wait(5000);
await snap('12_fight');

window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
say(document.body.classList.contains('pad-in-hand'), 'made-up keys do not take the pad away');
return out.join('\n');
