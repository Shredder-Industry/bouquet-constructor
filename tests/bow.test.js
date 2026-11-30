const test = require('node:test');
const assert = require('node:assert/strict');
const { bowSvg } = require('../js/bow.js');
const { shade } = require('../js/wrap.js');

const sage = { name: 'Шалфей', color: '#8DA58F', dark: '#667F69' };
const jute = { name: 'Джут', color: '#B99868', dark: '#8E7145', matte: true };

test('a bow is two loops, a knot and two hanging tails, shaded from the ribbon colour', () => {
  const svg = bowSvg(sage);
  assert.doesNotMatch(svg, /NaN|undefined/);
  assert.equal(svg.match(/class="bow-loop"/g).length, 2);
  assert.equal(svg.match(/class="bow-tail"/g).length, 2);
  assert.match(svg, /class="bow-knot"/);
  assert.match(svg, /id="bowLoop"/);
  assert.match(svg, new RegExp(shade(sage.color, .28)), 'lit side of the loop is the ribbon colour, lighter');
  assert.match(svg, new RegExp(shade(sage.color, -.22)), 'shaded side is the ribbon colour, darker');
});

test('tails hang below the knot and end in a dovetail cut', () => {
  const tails = bowSvg(sage).match(/<g class="bow-tail"[\s\S]*?<\/g>/g);
  for (const t of tails) {
    const ys = [...t.matchAll(/ (-?[\d.]+)(?=[LCZ"])/g)].map(m => Number(m[1]));
    assert.ok(Math.max(...ys) > 40, 'tail reaches well below the knot');
  }
});

test('on bare stems the ribbon wraps the bundle as wide as it is; over a wrap there is no band', () => {
  const svg = bowSvg(sage, 30);
  assert.equal(svg.match(/class="bow-band"/g).length, 1);
  assert.match(svg, /M-15 /, 'the band starts at the bundle edge');
  assert.doesNotMatch(bowSvg(sage), /class="bow-band"/);
  assert.doesNotMatch(bowSvg(sage, 30), /NaN|undefined/);
});

test('a tail twists once: below the twist it shows the ribbon back, darker', () => {
  const svg = bowSvg(sage);
  assert.equal(svg.match(/url\(#bowTailBack/g).length, 2);
  assert.match(svg, new RegExp(`id="bowTailBack"[^>]*><stop offset="0" stop-color="${shade(sage.color, -.18)}"`));
});

test('loops are pinched at the knot: each has creases running into it', () => {
  const loops = bowSvg(sage).match(/<g class="bow-loop"[\s\S]*?<\/g>/g);
  loops.forEach(l => assert.ok((l.match(/class="bow-crease"/g) || []).length >= 2));
});

test('satin has a sheen, matte jute does not', () => {
  assert.match(bowSvg(sage), /class="bow-sheen"/);
  assert.doesNotMatch(bowSvg(jute), /class="bow-sheen"/);
});

test('both halves are lit from the top left: the right half has its own gradients, not mirrored ones', () => {
  const svg = bowSvg(sage);
  const right = svg.match(/<g class="bow-loop" transform="scale\(-1 1\)">[\s\S]*?<\/g>/)[0];
  assert.match(right, /url\(#bowLoopR\)/);
  assert.match(svg, /<linearGradient id="bowLoopR" x1="1" y1="0" x2="0" y2="1">/);
  assert.match(svg, /<linearGradient id="bowTailR" x1="1"/);
});
