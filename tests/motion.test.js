const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* js/motion.js is a browser IIFE: run it in a context with a fake frame clock and a fake svg */
function loadMotion() {
  const frames = [];
  let now = 0;
  const ctx = {
    window: {},
    matchMedia: () => ({ matches: false }),
    performance: { now: () => now },
    requestAnimationFrame: cb => frames.push(cb) && frames.length,
    cancelAnimationFrame: id => { if (id) frames[id - 1] = null; },
  };
  vm.createContext(ctx);
  for (const file of ['js/frame.js', 'js/motion.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), ctx);
  }
  const flush = () => {
    for (let guard = 0; guard < 1000 && frames.some(Boolean); guard++) {
      now += 50;
      const due = frames.splice(0).map(f => f);
      frames.length = 0;
      due.forEach(cb => cb && cb(now));
    }
  };
  return { motion: ctx.window.stageMotion, flush };
}

const fakeSvg = viewBox => ({ attrs: { viewBox }, getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; } });

test('a glide ends on its target', () => {
  const { motion, flush } = loadMotion(), svg = fakeSvg('0 0 400 510');
  motion.tweenViewBox(svg, { x: 50, y: 60, w: 300, h: 382 });
  flush();
  assert.equal(svg.getAttribute('viewBox'), '50 60 300 382');
});

test('setting the frame directly stops a running glide', () => {
  const { motion, flush } = loadMotion(), svg = fakeSvg('0 0 400 510');
  motion.tweenViewBox(svg, { x: 50, y: 60, w: 300, h: 382 });
  motion.setViewBox(svg, { x: 0, y: 0, w: 400, h: 440 });
  flush();
  assert.equal(svg.getAttribute('viewBox'), '0 0 400 440');
});
