/**
 * Whether anything is left out of the picture that can be seen (`src/graphics/outOfSight.ts`). Runs during a fight of
 * `frame_times.js`: every few frames the picture is drawn once more with everything in it, and the dots that differ
 * are counted. Where there are any, all that was left out is painted in a colour of its own, to tell what it was.
 *
 *   node tools/shoot.mjs --url http://localhost:5191/ --perf --size 1600x900 --map corner --script tools/play/hidden_check.js \
 *     --eval "window.__frameOptions = { map: 'corner' }" --script tools/play/frame_times.js --eval "await window.__frameRun; return window.__hiddenReport()"
 */
(() => {
  const E = window.__XENOCRYPT.engine;
  const O = E.outOfSight;
  const EVERY = 7;
  const found = [];
  const differ = [];
  let n = 0;
  let checked = 0;
  let left = 0;
  let Basic = null;
  E.scene.traverse((o) => { const m = [o.material].flat()[0]; if (o.isMesh && m?.isMeshBasicMaterial) Basic ??= m.constructor; });
  const Target = E.composer.renderTarget1.constructor;
  const W = 1600, H = 900;
  const rt = new Target(W, H);
  const px = new Uint8Array(W * H * 4);
  const without = new Uint8Array(W * H * 4);
  const plain = (into) => {
    const r = E.renderer;
    const auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(rt);
    r.clear();
    r.render(E.scene, E.camera);
    r.readRenderTargetPixels(rt, 0, 0, W, H, into);
    r.setRenderTarget(null);
    r.shadowMap.autoUpdate = auto;
  };
  const paints = new Map();
  const paint = (id, side) => {
    const key = `${id}|${side}`;
    if (!paints.has(key)) {
      const m = new Basic({ side, toneMapped: false, fog: false });
      m.color.setRGB((id & 255) / 255, (id >> 8) / 255, 0, 'srgb-linear');
      paints.set(key, m);
    }
    return paints.get(key);
  };
  const show = O.show.bind(O);
  O.show = () => {
    const out = new Set(O.hidden);
    const look = n++ % EVERY === 0 && out.size > 0;
    if (look) plain(without);
    show();
    if (!look) return;
    checked++;
    left += out.size;
    plain(px);
    let other = 0;
    for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - without[i]) + Math.abs(px[i + 1] - without[i + 1]) + Math.abs(px[i + 2] - without[i + 2]) > 9) other++;
    if (other === 0) return;
    differ.push(other);
    const names = [null];
    const swapped = [];
    const gone = [];
    const walk = (o, id) => {
      if (!o.visible) return;
      if (out.has(o)) {
        names.push(o);
        id = names.length - 1;
      }
      const m = [o.material].flat()[0];
      if (m) {
        if (!o.isMesh || (!id && (m.transparent || m.depthWrite === false || !m.isMeshStandardMaterial))) gone.push(o);
        else {
          swapped.push([o, o.material]);
          o.material = Array.isArray(o.material) ? o.material.map(() => paint(id, m.side)) : paint(id, m.side);
        }
      }
      for (const c of o.children) walk(c, id);
    };
    walk(E.scene, 0);
    for (const o of gone) o.layers.disable(0);
    const r = E.renderer;
    const auto = r.shadowMap.autoUpdate;
    const { background, fog } = E.scene;
    r.shadowMap.autoUpdate = false;
    E.scene.background = E.scene.fog = null;
    r.setRenderTarget(rt);
    r.clear();
    r.render(E.scene, E.camera);
    r.readRenderTargetPixels(rt, 0, 0, W, H, px);
    r.setRenderTarget(null);
    r.shadowMap.autoUpdate = auto;
    E.scene.background = background;
    E.scene.fog = fog;
    for (const [o, m] of swapped) o.material = m;
    for (const o of gone) o.layers.enable(0);
    const seen = new Map();
    for (let i = 0; i < px.length; i += 4) {
      const id = px[i] | (px[i + 1] << 8);
      if (id) seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    for (const [id, dots] of seen) {
      const path = [];
      for (let o = names[id]; o && o !== E.scene; o = o.parent) path.unshift(o.name || o.type);
      found.push({ frame: window.__frameNo, other, dots, what: path.slice(0, 4).join('/') });
    }
  };
  window.__hiddenReport = () => {
    found.sort((a, b) => b.dots - a.dots);
    const sum = new Map();
    for (const f of found) sum.set(f.what, (sum.get(f.what) ?? 0) + 1);
    return [
      `${checked} pictures, ${(left / checked).toFixed(0)} things left out of each. ${differ.length} pictures differ, ${differ.filter((d) => d > 20).length} of them in more than 20 dots, the worst in ${Math.max(0, ...differ)}`,
      ...found.slice(0, 12).map((f) => `  #${f.frame} differs in ${f.other}: ${f.dots} dots of ${f.what}`),
      ...[...sum].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `  ${v}x ${k}`),
    ].join('\n');
  };
})();
