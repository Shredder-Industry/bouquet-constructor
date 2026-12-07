// CLI: node tests/helpers/geometry-json.js <preset> — prints the SHA-1 of everything stageFor builds,
// numbers rounded to 1e-6, so two runs with different switches can be compared.
const crypto = require('crypto');
const { stageFor } = require('./spiral-stage');

const ROUND = 1e6;
const plain = (_, v) => (ArrayBuffer.isView(v) ? Array.from(v) : typeof v === 'number' ? Math.round(v * ROUND) / ROUND : v);
const preset = Number(process.argv[2]);
if (!Number.isInteger(preset)) {
  console.error('usage: geometry-json.js <preset index>');
  process.exit(2);
}
const json = JSON.stringify(stageFor(preset), plain);
console.log(crypto.createHash('sha1').update(json).digest('hex'));
