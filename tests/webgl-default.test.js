const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

/* The WebGL stage (js/stage3d/) is the bouquet stage for everyone: no URL flag switches it on or off */
const tag = (html, re) => (html.match(re) || [''])[0];

test('the page opens the WebGL stage: the canvas is shown, the SVG stage is hidden', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const canvas = tag(html, /<canvas id="stage3dCanvas"[^>]*>/), svg = tag(html, /<svg id="stage"[^>]*>/);
  assert.ok(canvas && svg, 'both stage elements are on the page');
  assert.doesNotMatch(canvas, /\shidden\b/);
  assert.match(svg, /\shidden\b/);
});

test('the WebGL stage loads without a URL flag', () => {
  assert.doesNotMatch(fs.readFileSync('js/stage3d/boot.js', 'utf8'), /engine/i);
});

test('no ?engine flag is read or written', () => {
  assert.doesNotMatch(fs.readFileSync('js/app.js', 'utf8'), /engine/i);
});
