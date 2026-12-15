import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

type IconSize = 16 | 32 | 48 | 96 | 128 | 512;

const ICON_SIZES: IconSize[] = [16, 32, 48, 96, 128, 512];
const ICO_SIZES: IconSize[] = [16, 32, 48];

const root = process.cwd();
const publicDir = path.join(root, 'public');
const iconDir = path.join(publicDir, 'icon');
const brandDir = path.join(root, 'assets/brand');

async function renderPng(source: Buffer, size: number): Promise<Buffer> {
  return sharp(source, { density: 384 })
    .resize(size, size, { fit: 'contain' })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function buildIco(entries: { size: IconSize; data: Buffer }[]): Buffer {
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

  return Buffer.concat([header, directory, ...entries.map((entry) => entry.data)]);
}

async function main(): Promise<void> {
  const [fullSvg, smallSvg, squareSvg] = await Promise.all([
    readFile(path.join(brandDir, 'icon.svg')),
    readFile(path.join(brandDir, 'icon-small.svg')),
    readFile(path.join(brandDir, 'icon-square.svg')),
  ]);

  await mkdir(iconDir, { recursive: true });

  const pngs = new Map<IconSize, Buffer>();
  for (const size of ICON_SIZES) {
    const buffer = await renderPng(size === 16 ? smallSvg : fullSvg, size);
    pngs.set(size, buffer);
    await writeFile(path.join(iconDir, `${size}.png`), buffer);
    console.log(`icon/${size}.png  ${buffer.length} bytes`);
  }

  const apple = await renderPng(squareSvg, 180);
  await writeFile(path.join(publicDir, 'apple-touch-icon.png'), apple);

  await Promise.all([
    writeFile(path.join(publicDir, 'favicon.svg'), fullSvg),
    writeFile(path.join(iconDir, 'icon.svg'), fullSvg),
  ]);

  const ico = buildIco(
    ICO_SIZES.map((size) => {
      const data = pngs.get(size);
      if (!data) throw new Error(`Missing rendered icon for size ${size}`);
      return { size, data };
    }),
  );
  await writeFile(path.join(publicDir, 'favicon.ico'), ico);
  console.log(`favicon.ico  ${ico.length} bytes`);
}

await main();
