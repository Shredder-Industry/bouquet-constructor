// The sheet paper and the live stems are on by default wherever the spiral is; each has its own =0 switch,
// and with all of them off the bouquet is exactly what the spiral builds without the two files.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { execFileSync } = require('child_process');

const CLI = path.join(__dirname, 'helpers', 'geometry-json.js');
const PRESETS = [0, 1, 2, 4, 8];
const ALL_OFF = '?spiral=1&sheets=0&swirl=0&stemform=0&stemdetail=0';

function hash(preset, search, bare) {
  const env = { ...process.env, SPIRAL_SEARCH: search };
  delete env.BARE;
  if (bare) env.BARE = '1';
  return execFileSync(process.execPath, [CLI, String(preset)], { env, encoding: 'utf8' }).trim();
}

test('all four off switches give the bare geometry', () => {
  for (const p of PRESETS) assert.strictEqual(hash(p, ALL_OFF, false), hash(p, '?spiral=1', true), `preset ${p}`);
});

test('with the spiral off the two files change nothing', () => {
  for (const p of PRESETS) assert.strictEqual(hash(p, '?spiral=0', false), hash(p, '?spiral=0', true), `preset ${p}`);
});

test('by default the sheets and stems are on', () => {
  for (const p of PRESETS) assert.notStrictEqual(hash(p, '?spiral=1', false), hash(p, '?spiral=1', true), `preset ${p}`);
});
