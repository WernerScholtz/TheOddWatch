/**
 * Goes through every map the way a player does, in real time: deck plan, Deploy, every note and every prop with
 * F, the large map, the first wave with G. Load it as a script in a browser tab with the game, wait for
 * `window.__check.done`, and read `window.__check.maps`: anything under `wrong` is worth a look. Or, without a browser:
 *
 *   node tools/shoot.mjs --url http://127.0.0.1:5191/ --map dock --hud --out shots/_p --script tools/play/interface_check.js \
 *     --script tools/play/interface_wait.js "p=now"
 */
(() => {
  const X = window.__XENOCRYPT;
  const E = X.engine;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const key = async (code, k = '') => {
    for (const type of ['keydown', 'keyup']) { window.dispatchEvent(new KeyboardEvent(type, { code, key: k, bubbles: true })); await wait(60); }
  };
  const out = (window.__check = { done: false, now: '', maps: {}, errors: [] });
  addEventListener('error', (e) => out.errors.push(e.message));
  const say = console.error;
  console.error = (...a) => { out.errors.push(a.map(String).join(' ').slice(0, 300)); say(...a); };
  const only = window.__checkMaps;

  (async () => {
    X.setShowcaseUnlockAllSectors(true);
    const maps = X.listMaps().map((s) => [.../^(\S+) \((\S+)\): ([^,]+)/.exec(s).slice(1, 4), s.endsWith(', retired')]).filter(([id]) => id !== 'bench' && (!only || only.includes(id)));
    for (const [id, sector, name, retired] of maps) {
      out.now = id;
      const wrong = [];
      const errors = out.errors.length;
      const res = (out.maps[id] = { wrong });
      // A retired map is not on the deck plan
      if (retired) X.deployToMap(id);
      else {
        X.setMode('staging');
        await wait(500);
        // The landings are on a page of their own
        if (!document.querySelector(`main [data-select-sector="${sector}"]`)) { document.querySelector('.dp-pages [data-select-sector]:not(.on)')?.click(); await wait(300); }
        document.querySelector(`main [data-select-sector="${sector}"]`)?.click();
        await wait(300);
        document.querySelector(`[data-map="${id}"]`)?.click();
        await wait(400);
        const deploy = [...document.querySelectorAll('main button')].find((b) => /^(Deploy|Resume|Continue|Back|Return)/.test(b.textContent.trim()));
        if (!deploy) { wrong.push('no Deploy button'); continue; }
        deploy.click();
      }
      const t0 = performance.now();
      while (E.mode !== 'play' && performance.now() - t0 < 15000) await wait(100);
      for (let i = 0; i < 40 && E.director.active; i++) { await key('Space', ' '); await wait(120); }
      if (E.activeSector.mapId !== id) wrong.push(`landed on ${E.activeSector.mapId}`);
      await wait(2200);
      const hud = document.querySelector('#hud-root')?.innerText ?? '';
      if (!hud.includes(name) && X.listMaps().filter((s) => s.includes(`(${sector})`)).length > 1) wrong.push('the HUD does not name the map');
      const fps = [];
      for (let i = 0; i < 4; i++) { await wait(500); fps.push(E.fps); }
      res.fpsStart = Math.min(...fps);

      // Notes: reachable, offered, opened with F, put back with Escape
      const notes = X.notes();
      for (const n of notes) {
        if (!n.reachable) { wrong.push(`note ${n.id} out of reach`); continue; }
        X.gotoNote(n.id);
        await wait(450);
        if (E.interactTarget?.kind !== 'note') {
          // From the workbench distance it is just out of reach: one step closer, as anybody would
          const s = E.crewNotes.spots.find((q) => q.id === n.id), p = E.playerPos, d = Math.hypot(s.x - p.x, s.z - p.z);
          const x = p.x + ((s.x - p.x) / d) * Math.max(0, d - 1), z = p.z + ((s.z - p.z) / d) * Math.max(0, d - 1);
          p.set(x, E.terrain.heightAt(x, z), z);
          await wait(450);
        }
        if (E.interactTarget?.kind !== 'note') { wrong.push(`note ${n.id} not offered (${E.interactTarget?.kind ?? 'nothing'})`); continue; }
        await key('KeyF', 'f');
        await wait(350);
        if (!E.openNote) wrong.push(`note ${n.id} did not open`);
        await key('Escape', 'Escape');
        await wait(250);
        if (E.openNote) { wrong.push(`note ${n.id} did not close`); E.closeNote(); }
        if (E.paused) { wrong.push(`Escape on note ${n.id} paused the game`); X.resumeGame(); }
      }
      res.notes = notes.length;

      // Props: a place to stand, offered, and F does something
      const props = E.shipProps.props;
      for (const p of props) {
        const [x, z] = E.sGridToWorld(p.col, p.row);
        let stood = false;
        for (let k = 0; k < 24 && !stood; k++) {
          const a = (k / 12) * Math.PI * 2, d = k < 12 ? 2.4 : 3.6;
          const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
          if (!E.terrain.isWalkable(px, pz) || E.pathfinder.blocksPlayer(px, pz, E.terrain.heightAt(px, pz))) continue;
          E.playerPos.set(px, E.terrain.heightAt(px, pz), pz);
          E.camYaw = Math.atan2(px - x, pz - z); E.camPitch = 0.15; E.snapCameraNextFrame = true;
          await wait(260);
          stood = E.interactTarget?.kind === 'prop' && E.interactTarget.prop.id === p.id;
        }
        if (!stood) { wrong.push(`prop ${p.id} cannot be used`); continue; }
        await key('KeyF', 'f');
        await wait(500);
        if (E.shipProps.getNearestProp(E.playerPos.x, E.playerPos.z, 5.6, ['airlock', 'atrium', 'cryo'])?.ready) wrong.push(`prop ${p.id} did nothing on F`);
      }
      res.props = props.length;
      res.bays = X.droneBays().length;
      if (res.bays === 0 && !E.mission) wrong.push('no drone bay');

      // The large map
      await key('KeyM', 'm');
      await wait(900);
      if (!E.tacticalCam) wrong.push('M does not open the large map');
      res.fpsMap = E.fps;
      await key('KeyM', 'm');
      await wait(500);

      // First wave
      if (!E.mission) X.teleportPlayer(...E.activeSector.playerSpawnTile);
      await key('KeyG', 'g');
      await wait(9000);
      if (!E.waveActive) wrong.push('G does not start the wave');
      if (X.alienCount() === 0) wrong.push('no aliens after nine seconds');
      res.fpsWave = E.fps;
      X.killAllAliensDebug();
      res.errors = [...new Set(out.errors.slice(errors))];
      if (res.errors.length > 0) wrong.push(`${res.errors.length} errors`);
    }
    X.setMode('staging');
    out.now = '';
    out.done = true;
  })().catch((e) => { out.errors.push(String(e.stack ?? e)); out.done = true; });
})();
