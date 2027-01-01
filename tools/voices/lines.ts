import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { MENDS } from '../../src/game/mending';
import { ORDERS } from '../../src/game/orders';
import { SCENES } from '../../src/game/recordings/scenes';
import { FILM_LINES } from '../../src/game/siege/talk';
import { SECTOR_DEBRIEF, STORY_BEATS } from '../../src/game/story';
import { voiceKey } from '../../src/game/voiceKey';

/**
 * Prints everything that is said aloud in the game as JSON: [{ key, speaker, text, where: [...], fx? }]. `voices.py` calls it.
 * In the old recordings (`src/game/recordings/scenes.ts`), Patch only beeps and keeps no spoken file.
 *
 *   npx esbuild tools/voices/lines.ts --bundle --platform=node --external:typescript --outfile=node_modules/.cache/voices/lines.cjs && node node_modules/.cache/voices/lines.cjs
 */
interface Said {
  key: string;
  speaker: string;
  text: string;
  where: string[];
  fx?: 'reel';
}

const all = new Map<string, Said>();

function add(where: string, speaker: string, text: string, fx?: 'reel'): void {
  const key = voiceKey(speaker, text, fx);
  const known = all.get(key);
  if (known && known.text !== text) throw new Error(`Two lines share the key ${key}: "${known.text}" and "${text}"`);
  if (known) known.where.push(where);
  else all.set(key, { key, speaker, text, where: [where], ...(fx ? { fx } : {}) });
}

for (const [beat, lines] of Object.entries(STORY_BEATS)) for (const l of lines) add(beat, l.speaker, l.text);
for (const [sector, [who, text]] of Object.entries(SECTOR_DEBRIEF)) add(`debrief_${sector}`, who, text);
for (const o of ORDERS) add(`order_${o.id}_done`, o.done[0], o.done[1]);
for (const m of MENDS) {
  add(`film_mending_${m.map}`, 'patch', m.dark);
  for (const { line } of m.said) add(`film_mending_${m.map}`, line[0], line[1]);
}
for (const [who, films] of Object.entries(FILM_LINES)) {
  for (const [film, said] of Object.entries(films)) {
    for (const [speaker, text] of (Array.isArray(said[0]) ? said : [said]) as Array<[string, string]>) add(`film_hill_${film}_${who}`, speaker, text);
  }
}

/** Films written out in code: every `line('patch', 'text')` and `says(['patch', 'text'])`, both sides of a choice included */
function fromCode(file: string, calls: string[]): void {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const words = (n: ts.Expression): string[] =>
    ts.isStringLiteralLike(n) ? [n.text] : ts.isConditionalExpression(n) ? [...words(n.whenTrue), ...words(n.whenFalse)] : ts.isParenthesizedExpression(n) ? words(n.expression) : [];
  let film = '';
  const visit = (n: ts.Node): void => {
    if (ts.isFunctionDeclaration(n) && n.name) film = n.name.text;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && calls.includes(n.expression.text)) {
      const [first] = n.arguments;
      const [who, text] = first && ts.isArrayLiteralExpression(first) ? first.elements : n.arguments;
      if (who && text && ts.isStringLiteralLike(who)) for (const t of words(text)) add(`film_${film}`, who.text, t);
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
}
fromCode('src/game/cinematics.ts', ['line']);
fromCode('src/game/siege/films.ts', ['says']);
for (const r of SCENES) {
  for (const [, who, text] of r.lines) {
    if (who === 'patch') continue;
    add(`reel_${r.map}`, who, text, 'reel');
  }
}

console.log(JSON.stringify([...all.values()]));
