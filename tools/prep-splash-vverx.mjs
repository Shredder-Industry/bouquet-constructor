/* Prepare the picked Vverx splash pictures (from tools/gen-splash-vverx.mjs) for the page: the sky as webp in the sizes the
   splash serves, the band of flowers trimmed to its own outline and kept transparent.

   Usage: node tools/prep-splash-vverx.mjs SKY_WIDE.png SKY_TALL.png BAND.png
   Writes assets/splash/vverx/{sky-wide-1600,sky-wide,sky-tall,band}.webp */

import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const OUT = 'assets/splash/vverx';
const BAND_WIDTH = 2048;   // px: the band spans the screen; a phone shows its middle, crisp at 2x

async function main() {
  const [wide, tall, band] = process.argv.slice(2);
  if (!band) throw new Error('usage: node tools/prep-splash-vverx.mjs SKY_WIDE.png SKY_TALL.png BAND.png');
  await mkdir(OUT, { recursive: true });
  await sharp(wide).resize({ width: 1600 }).webp({ quality: 78 }).toFile(`${OUT}/sky-wide-1600.webp`);
  await sharp(wide).webp({ quality: 80 }).toFile(`${OUT}/sky-wide.webp`);
  await sharp(tall).resize({ width: 1080 }).webp({ quality: 78 }).toFile(`${OUT}/sky-tall.webp`);
  await sharp(band).trim().resize({ width: BAND_WIDTH }).webp({ quality: 82, alphaQuality: 90 }).toFile(`${OUT}/band.webp`);
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
