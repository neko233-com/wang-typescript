# Wang language API for TypeScript

Browser and Node.js ESM package. Build the local npm tarball via the [Wang parent checkout](https://github.com/neko233-com/wang/blob/main/docs/editor-plugins.md). It supplies the exact compiler and formatter revision; no registry publication is assumed.

Install the generated .tgz with npm. Serve the package's `dist/wang.wasm` as a static asset:

```ts
import { createWang } from '@neko233-com/wang';
const wang = await createWang(await (await fetch('/wang.wasm')).arrayBuffer());
const text = 'fn main() {\nlet n = 1;\nIo.Println("{n}");\n}';
const at = text.indexOf('n}');
console.log(wang.highlight(text), wang.symbols(text), wang.format(text));
console.log(wang.definition(text, at), wang.references(text, at));
const changed = wang.rename(text, at, 'score').reduce(
    (s, edit) => s.slice(0, edit.start) + edit.text + s.slice(edit.end), text);
```

Offsets are zero-based UTF-16 code units. Edits are returned in descending order.
The parser checks syntax before formatting and indexing. Rename rejects invalid or occupied names and is limited to local bindings. No network or filesystem operations in the API. The WebAssembly editor bridge is experimental, not a Wang runtime. MIT.
