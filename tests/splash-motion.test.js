/* The splash intro keeps moving while the page boots behind it: the constructor's 3D stage loads in long main-thread
   tasks (0.2-0.4 s), and an animation of mask-position or background-position stops for each of them (it is repainted on
   the main thread), so the copper script used to pop in whole instead of running in. Only transform and opacity run on
   the compositor, through such tasks. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { logoMarkup } = require('../js/splash.js');

const css = fs.readFileSync('css/splash.css', 'utf8');
const keyframes = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)]
  .map(([, name, body]) => ({ name, body }));

test('no splash keyframes animate a mask or a background, which repaint on the main thread', () => {
  const slow = keyframes.filter(k => /mask-position|background-position|mask-size|background-size/.test(k.body)).map(k => k.name);
  assert.deepEqual(slow, []);
});

test('the script is drawn twice inside wipes: the ink layer and the lit layer of the shine', () => {
  const html = logoMarkup({ top: 'ВВЕРХ', script: 'Vverx', bottom: 'FLOWERS' });
  assert.match(html, /<span class="sp-wipe sp-wipe-ink"><span class="sp-fill">Vverx<\/span><\/span>/);
  assert.match(html, /<span class="sp-wipe sp-wipe-shine"><span class="sp-fill">Vverx<\/span><\/span>/);
});

test('a wipe and its text move by the same distance in opposite directions, with the same timing', () => {
  const rule = sel => (css.match(new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\{([^}]*)\\}`)) || [])[1] || '';
  const outer = rule('.sp-go .sp-wipe-shine'), inner = rule('.sp-go .sp-wipe-shine>.sp-fill');
  assert.match(outer, /animation:sp-wipe /);
  assert.match(inner, /animation:sp-wipe-back /);
  assert.equal(outer.replace('sp-wipe ', ''), inner.replace('sp-wipe-back ', ''));
  const ink = rule('.sp-go.sp-intro-ink .sp-wipe-ink'), inkIn = rule('.sp-go.sp-intro-ink .sp-wipe-ink>.sp-fill');
  assert.equal(ink.replace('sp-wipe ', ''), inkIn.replace('sp-wipe-back ', ''));
  assert.match(ink, /animation:sp-wipe /);
});
