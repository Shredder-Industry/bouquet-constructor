const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('css/app.css', 'utf8');

test('the page does not zoom on double tap', () => {
  assert.match(css, /html\s*\{[^}]*touch-action:\s*manipulation/);
});

test('text fields are at least 16px so iOS does not zoom on focus', () => {
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/textarea|input\[type=text\]/.test(selector)) continue;
    const size = body.match(/font-size:\s*(\d+)px/);
    if (size) assert.ok(Number(size[1]) >= 16, `${selector.trim()} has font-size ${size[1]}px`);
  }
});
