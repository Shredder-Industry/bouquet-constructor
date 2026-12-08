/* The workshop shelf's layout rules that no unit test reaches (final review, docs/superpowers/plans/2026-12-08-vverx-shelf.md) */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');

const css = fs.readFileSync('css/workshop.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('the undo toast sits over the shelf, never on the order button or the bouquet', () =>
  assert.match(css, /\.toast\{[^}]*bottom:calc\(var\(--shelf-h\) \+ var\(--cta-h\)/));

test('the price tag stands in the caption, so a long advice line pushes it up instead of covering it', () => {
  const caption = html.slice(html.indexOf('<div class="stage-caption">'));
  assert.ok(caption.indexOf('id="priceTag"') > 0 && caption.indexOf('id="priceTag"') < caption.indexOf('</div>\n    </div>'));
});
