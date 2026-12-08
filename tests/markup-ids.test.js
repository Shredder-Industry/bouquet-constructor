/* Every element the page scripts look up by id is in index.html: a removed element whose lookup stayed would throw at
   load and leave the builder dead (docs/superpowers/plans/2026-12-08-vverx-shelf.md, Review Focus 1) */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');

const SCRIPTS = ['js/app.js', 'js/workshop-ui.js', 'js/tilt-ui.js'];
const LOOKUP = /(?:\$|getElementById)\(\s*'([\w-]+)'\s*\)/g;

test('every id the builder scripts look up exists in index.html', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const ids = new Set([...html.matchAll(/\bid="([\w-]+)"/g)].map(m => m[1]));
  const missing = SCRIPTS.flatMap(src => [...fs.readFileSync(src, 'utf8').matchAll(LOOKUP)]
    .map(m => m[1]).filter(id => !ids.has(id)).map(id => `${src}: ${id}`));
  assert.deepEqual([...new Set(missing)], []);
});

test('the card picture stands beside the card switch, hidden until a shop gives one', () =>
  assert.match(fs.readFileSync('index.html', 'utf8'),
    /<div class="card-head">\s*<img class="card-art" id="cardArt" alt="" width="96" height="96" hidden>\s*<div class="seg wide" id="cardMode"/));
