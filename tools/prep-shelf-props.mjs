/* Prepare the picked paper rolls and ribbon spools (from tools/gen-shelf-props.mjs) for the Vverx shelf: trimmed to their own
   outline, fitted into a transparent square, webp with alpha.

   Usage: node tools/prep-shelf-props.mjs <in.png> <out.webp> [<in.png> <out.webp> …] */
import sharp from 'sharp';

const SIDE = 192;   // px: the shelf shows them at 64–80 css px, crisp at 2–3x
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

const args = process.argv.slice(2);
if (!args.length || args.length % 2) {
  console.error('usage: node tools/prep-shelf-props.mjs <in.png> <out.webp> [...]');
  process.exit(2);
}
for (let i = 0; i < args.length; i += 2) {
  const [src, out] = [args[i], args[i + 1]];
  const info = await sharp(src).trim().resize(SIDE, SIDE, { fit: 'contain', background: CLEAR })
    .webp({ quality: 84, alphaQuality: 90 }).toFile(out);
  console.log(`${out}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
}
