// Waits for `interface_check.js` and prints what it found
while (!window.__check.done) await wait(500);
const { maps, errors } = window.__check;
const lines = Object.entries(maps).map(([id, r]) => `${id}: ${r.wrong.length ? r.wrong.join('; ') : 'fine'} (${Object.entries(r).filter(([k, v]) => typeof v === 'number').map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')})`);
return [...lines, ...new Set(errors)].join('\n');
