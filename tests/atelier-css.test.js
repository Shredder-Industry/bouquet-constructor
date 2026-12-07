/* The «Ателье» theme layer (docs/superpowers/specs/2026-12-07-atelier-ui-design.md): css/atelier.css over css/app.css */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const read = path => (fs.existsSync(path) ? fs.readFileSync(path, 'utf8') : '');
const css = read('css/atelier.css').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));

const TOKENS = {
  '--bg': '#FAF6F0', '--surface': '#FFFCF7', '--surface2': '#F1E9DE', '--peony': '#EBC3B8', '--peony-soft': '#F6E2DB',
  '--sage-soft': '#E3E8DE', '--stem': '#1E3A2F', '--terra': '#A8502F', '--text': '#1E2A24', '--text2': '#5F6761',
  '--line': '#E6DDD1', '--line-strong': '#CFC2B2',
};

test('the page loads the atelier theme after app.css and no longer the boutique spike', () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">/g)].map(m => m[1]);
  assert.ok(links.includes('css/atelier.css'), 'no atelier.css');
  assert.ok(links.indexOf('css/atelier.css') > links.indexOf('css/app.css'), 'atelier.css must come after app.css');
  assert.ok(!links.includes('css/boutique.css'), 'boutique.css is still linked');
  assert.ok(!fs.existsSync('css/boutique.css'), 'boutique.css is still in the repo');
});

test('fonts: Tenor Sans and Inter Tight for the builder, Cormorant for the splash, no Great Vibes', () => {
  const fonts = (html.match(/fonts\.googleapis\.com\/css2\?[^"]+/) || [''])[0];
  for (const family of ['Tenor+Sans', 'Inter+Tight', 'Cormorant+Garamond']) assert.ok(fonts.includes(family), family);
  assert.ok(!fonts.includes('Great+Vibes'));
});

test('the theme defines every palette token with the spec value', () => {
  const root = rules.find(r => r.sel === ':root');
  assert.ok(root, 'no :root rule');
  for (const [name, value] of Object.entries(TOKENS)) {
    const m = root.body.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`));
    assert.ok(m, `${name} missing`);
    assert.equal(m[1].toUpperCase(), value, name);
  }
  assert.match(root.body, /--f-head:\s*"Tenor Sans"/);
  assert.match(root.body, /--f-ui:\s*"Inter Tight"/);
});

test('the splash keeps its own serif', () => {
  const splash = rules.find(r => r.sel === '#splash');
  assert.ok(splash && /--f-head:\s*"Cormorant Garamond"/.test(splash.body), '#splash must set --f-head to Cormorant Garamond');
});

test('text fields in the theme stay at 16px or more so iOS does not zoom', () => {
  for (const { sel, body } of rules) {
    if (!/textarea|input/.test(sel)) continue;
    const size = body.match(/font-size:\s*(\d+)px/) || body.match(/font:[^;]*?\s(\d+)px/);
    if (size) assert.ok(Number(size[1]) >= 16, `${sel} has ${size[1]}px`);
  }
});

test('the theme animates only transform and opacity', () => {
  const LAYOUT = /\b(width|height|top|left|right|bottom|margin|padding)\b/;
  for (const { sel, body } of rules) {
    const tr = body.match(/transition:([^;]+)/);
    if (tr) assert.ok(!LAYOUT.test(tr[1]) && !/\ball\b/.test(tr[1]), `${sel} transitions ${tr[1]}`);
  }
  for (const [, name, frames] of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
    for (const [, decl] of frames.matchAll(/\{([^{}]*)\}/g)) {
      for (const prop of decl.split(';').map(d => d.split(':')[0].trim()).filter(Boolean)) {
        assert.ok(['transform', 'opacity', 'translate', 'scale'].includes(prop), `@keyframes ${name} animates ${prop}`);
      }
    }
  }
});
