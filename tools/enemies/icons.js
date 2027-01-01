// The icons of all enemies, four times as large, in the order of the lab's list.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/icons --script tools/enemies/icons.js now=now
while (E.director.active) { E.skipCinematic(); await wait(50); }
// Under the address the game itself used: after an edit vite adds a time to it, and the bare one is a second, empty copy
const { ICONS } = await import(performance.getEntriesByType('resource').map((r) => r.name).find((n) => n.includes('/graphics/iconStudio.ts')) ?? '/src/graphics/iconStudio.ts');
const ids = ['drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch', 'brood', 'stalk', 'lash', 'auntie', 'mother'];
const from = performance.now();
while (!ids.every((id) => ICONS.has(id)) && performance.now() - from < 60000) await wait(200);
const sheet = document.createElement('div');
sheet.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#1b2126;display:flex;flex-wrap:wrap;gap:12px;padding:12px;align-content:flex-start;color:#fff;font:14px sans-serif';
for (const id of ids) sheet.innerHTML += `<div>${id}<br><img src="${ICONS.get(id) ?? ''}" style="width:240px;height:240px;background:#2a333a"><img src="${ICONS.get(id) ?? ''}" style="width:40px;height:40px;background:#2a333a"></div>`;
document.body.append(sheet);
await wait(300);
return { waited: Math.round(performance.now() - from), missing: ids.filter((id) => !ICONS.has(id)) };
