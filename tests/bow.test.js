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
