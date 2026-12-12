import { createWang } from './dist/index.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const api = await createWang(readFileSync(new URL('./dist/wang.wasm', import.meta.url)));
const text = '// 🐾\nfn main() {\nlet n = 2;\nIo.Println("n {n}");\n}\n';
const use = text.lastIndexOf('n}');
const decl = text.indexOf('n =');
assert.equal(api.definition(text, use), decl);
assert.deepEqual(api.references(text, decl), [use]);
assert.equal(api.format(text), text.replace('let', '    let').replace('Io.', '    Io.'));
assert.equal(api.highlight(text).find(t => t.kind === 'keyword').start, text.indexOf('fn'));
assert.equal(api.rename(text, use, 'score').reduce((s, e) => s.slice(0, e.start) + e.text + s.slice(e.end), text),
    text.replace('n =', 'score =').replace('{n}', '{score}'));
assert.throws(() => api.rename(text, use, 'fn'));
assert.throws(() => api.format('fn main() { let n = ; }'));
assert.equal(api.highlight('fn main(')[0].kind, 'keyword');
