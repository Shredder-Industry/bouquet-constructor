const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

/* The page loads js/*.js as classic scripts that share one global scope, so two files declaring the same top-level
   name break the later one (a const round1 in wrap.js once stopped weight.js loading and emptied the stage).
   Each test file requires one module on its own and cannot see that: compile them together, in the page's order. */
test('the page scripts share the global scope without clashing top-level names', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const sources = [...html.matchAll(/<script src="(js\/[^"]+\.js)"><\/script>/g)].map(m => m[1]);
  assert.ok(sources.length > 10, 'found the page scripts');
  const declared = new Map();
  for (const src of sources) {
    const code = fs.readFileSync(src, 'utf8');
    // top-level declarations only: lines that start at column 0
    for (const m of code.matchAll(/^(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      assert.ok(!declared.has(m[1]), `${m[1]} is declared in both ${declared.get(m[1])} and ${src}`);
      declared.set(m[1], src);
    }
    assert.doesNotThrow(() => new vm.Script(code, { filename: src }), src);
  }
});
