import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const fullSvg = await readFile(path.join(root, 'assets/brand/icon.svg'));
const smallSvg = await readFile(path.join(root, 'assets/brand/icon-small.svg'));
const squareSvg = await readFile(path.join(root, 'assets/brand/icon-square.svg'));
const outDir = path.join(root, 'public/icon');
await mkdir(outDir, { recursive: true });

const sizes = [16, 32, 48, 96, 128, 512];
const pngs = new Map();

for (const size of sizes) {
  const source = size === 16 ? smallSvg : fullSvg;
  const buffer = await sharp(source, { density: 384 })
    .resize(size, size, { fit: 'contain' })
    .png({ compressionLevel: 9 })
    .toBuffer();
  pngs.set(size, buffer);
  await writeFile(path.join(outDir, `${size}.png`), buffer);
  console.log(`icon/${size}.png  ${buffer.length} bytes`);
}

const apple = await sharp(squareSvg, { density: 384 })
  .resize(180, 180, { fit: 'contain' })
  .png({ compressionLevel: 9 })
  .toBuffer();
await writeFile(path.join(root, 'public/apple-touch-icon.png'), apple);

await writeFile(path.join(root, 'public/favicon.svg'), fullSvg);
await writeFile(path.join(outDir, 'icon.svg'), fullSvg);

function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  const directory = Buffer.alloc(16 * entries.length);
  let offset = 6 + directory.length;

  entries.forEach(({ size, data }, index) => {
    const entry = directory.subarray(index * 16, (index + 1) * 16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
  });

  return Buffer.concat([
    header,
    directory,
    ...entries.map((entry) => entry.data),
  ]);
}

const ico = buildIco(
  [16, 32, 48].map((size) => ({ size, data: pngs.get(size) })),
);
await writeFile(path.join(root, 'public/favicon.ico'), ico);
console.log(`favicon.ico  ${ico.length} bytes`);
