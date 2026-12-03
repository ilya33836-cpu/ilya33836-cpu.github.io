// Run with node scripts/bake-studio-materials.mjs after changing officePixels.
// Store the exact procedural pixels in palette PNGs, avoiding startup noise
// generation on every visitor's CPU. No image library or lossy compression.
import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { officePixels } from '../public/studio-exact/studio-material-pixels.js';

const directory = new URL('../public/studio-exact/apple-media/generated/', import.meta.url);
await mkdir(directory, { recursive: true });
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function chunk(type, data) {
  const name = Buffer.from(type), result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length); name.copy(result, 4); data.copy(result, 8);
  let crc = 0xffffffff;
  for (const byte of Buffer.concat([name, data])) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, data.length + 8);
  return result;
}
function png(pixels, size) {
  const palette = new Map(), colors = [], rows = Buffer.alloc((size + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const offset = (y * size + x) * 4;
    const color = (pixels[offset] << 16) | (pixels[offset + 1] << 8) | pixels[offset + 2];
    if (!palette.has(color)) { palette.set(color, palette.size); colors.push(pixels[offset], pixels[offset + 1], pixels[offset + 2]); }
    if (palette.size > 256) throw new Error('Material needs more than 256 exact colors');
    rows[y * (size + 1) + x + 1] = palette.get(color);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 3;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header),
    chunk('PLTE', Buffer.from(colors)), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
let bytes = 0;
for (const kind of ['carpet','metal','ceramic','leaf','soil','stoneware','paper','lacquer']) {
  const detail = ['metal','stoneware','ceramic','paper','lacquer'].includes(kind);
  for (const channel of ['color','height','roughness']) {
    const size = channel === 'color' ? ['stoneware','paper'].includes(kind) ? 1024 : 512 : detail ? 512 : 256;
    const pixels = officePixels(kind, size, [channel])[channel];
    const data = png(pixels, size);
    await writeFile(new URL(`${kind}-${channel}.png`, directory), data);
    bytes += data.length;
  }
}
console.log(`Baked 24 exact material maps: ${(bytes / 1024 / 1024).toFixed(2)} MiB`);
