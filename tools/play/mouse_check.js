// Goes through the game with a real mouse and real keys and says where the pointer is seen or missing. Prints what does not work.
// Without --map, because it starts on the title:
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --front --hud --out shots/mouse --script tools/play/mouse_check.js "p=now"
const out = [];
const seen = () => getComputedStyle(document.elementFromPoint(innerWidth / 2, innerHeight / 2) ?? document.body).cursor !== 'none';
const held = () => document.pointerLockElement === E.canvas;
const till = async (f, ms = 4000) => { for (const t = performance.now(); performance.now() - t < ms; await wait(30)) if (f()) return true; return false; };
const say = (ok, what) => out.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
const played = async (what) => say((await till(() => !seen() && held())), `${what}: hidden and held (seen ${seen()}, held ${held()})`);
const pointing = async (what) => say((await till(() => seen() && !held())), `${what}: there to point with (seen ${seen()}, held ${held()})`);
E.hurtPlayer = () => {};
E.damageCore = () => {};

await wait(1500);
await pointing('title');
await click('[data-title-view="new"]');
await wait(300);
await click('[data-new-game="cadet"]');
await till(() => E.mode === 'play', 30000);
say(E.director.active, 'the film of the beginning runs');
await played('film, without another click');
for (let i = 0; i < 40 && E.director.active; i++) { await press('Space'); await wait(150); }
await wait(500);
await played('on the map, without another click');
await snap('01_play');
const yaw = E.camYaw;
await mouse(700, 420); await mouse(760, 420);
await wait(100);
say(E.camYaw !== yaw, 'the mouse turns the camera');

for (const [key, what] of [['KeyM', 'large map'], ['KeyU', 'upgrades']]) {
  await press(key); await pointing(what);
  if (key === 'KeyM') await snap('02_map');
  await press(key); await played(`after the ${what}`);
}

// Escape: the browser lets go of the mouse by itself, before or after it tells of the key
document.exitPointerLock();
await till(() => E.paused);
await pointing('pause menu');
await click('[data-act="pause-resume"]');
await played('after Resume');
await press('KeyZ');
await wait(200);
say(!!E.selectedBuild, 'a trap in the hand');
document.exitPointerLock();
await wait(200);
say(!E.selectedBuild && !E.paused, 'Escape puts the trap away and does not pause');
await played('after a trap was put away');

// Another window in front, and back
const focus = document.hasFocus;
await press('KeyZ');
document.hasFocus = () => false;
E.intentionalPointerUnlock = true;
document.exitPointerLock();
window.dispatchEvent(new Event('blur'));
await wait(400);
say(seen(), 'another window: the pointer is there');
document.hasFocus = focus;
window.dispatchEvent(new Event('focus'));
say(!seen(), 'back in front: hidden at once');
const { scrap } = E, towers = E.towers.length;
E.canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
say(E.scrap === scrap && E.towers.length === towers, 'the click that brings it back builds nothing');
await press('KeyW');
await played('after the first key');
if (E.selectedBuild) E.selectBuild(null);

await press('KeyP'); await wait(500); await pointing('souvenir camera');
await press('Escape'); await wait(300); await played('after the souvenir camera');
await press('KeyM'); await wait(500);
await click('[data-act="open-staging"]'); await wait(500); await pointing('deck plan');
await click('.mbtn[data-act="resume-play"], .mbtn[data-act="deploy-selected"]'); await wait(1500);
if (E.tacticalCam) { await pointing('large map again'); await press('KeyM'); }
await played('back from the deck plan');
// Escape shuts whatever is open and no more. The mouse is taken only when the key is up again, or the browser takes it straight back
await press('Escape'); await wait(300); await pointing('pause menu by the key');
await click('[data-act="open-staging"]'); await wait(500);
window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
await wait(600);
say(E.mode === 'play' && !E.paused && !held(), `Escape on the deck plan: back in the game, the mouse not yet taken (mode ${E.mode}, paused ${E.paused}, held ${held()})`);
window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape' }));
await played('Escape let go of');
say(!E.paused, 'and no pause menu after it');
await press('KeyM'); await pointing('large map');
await press('Escape'); await wait(300);
say(!E.tacticalCam && !E.paused, 'Escape shuts the large map and does not pause');
await played('after the large map by Escape');

E.gameOver = true; await wait(300); await pointing('lost');

// From the title there is no fight to go back to
E.gameOver = false;
E.exitToMainMenu(); await wait(1500);
await click('[data-title-settings]'); await wait(500);
await press('Escape'); await wait(500);
say(E.mode === 'title', `Escape on the settings of the title goes back to it (mode ${E.mode})`);
return out.join('\n');
