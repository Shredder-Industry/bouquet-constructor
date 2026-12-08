// Shelf thumbnails of the shop's compositions (docs/superpowers/specs/2026-12-08-vverx-shelf-design.md).
// Input: PNGs taken with the stage's own snapshot (index.html?stand=<i>&splash=0&shot=1, window.stageShot()), the whole
// bouquet framed on white. Output: trimmed, fitted into THUMB_W×THUMB_H on white, webp.
// Usage: node tools/prep-compositions.mjs <in.png> <out.webp> [<in.png> <out.webp> …]
import sharp from 'sharp';

const THUMB_W = 240, THUMB_H = 300;
const QUALITY = 82;
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

const args = process.argv.slice(2);
if (!args.length || args.length % 2) {
  console.error('usage: node tools/prep-compositions.mjs <in.png> <out.webp> [...]');
  process.exit(2);
}
for (let i = 0; i < args.length; i += 2) {
  const [src, out] = [args[i], args[i + 1]];
  const info = await sharp(src).trim({ background: '#ffffff', threshold: 8 })
    .resize(THUMB_W, THUMB_H, { fit: 'contain', background: WHITE })
    .flatten({ background: WHITE }).webp({ quality: QUALITY }).toFile(out);
  console.log(`${out}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
}
