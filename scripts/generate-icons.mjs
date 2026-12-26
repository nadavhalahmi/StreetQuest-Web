// Generates PWA icons (192/512 PNG) into public/icons/ with no dependencies.
// Run automatically before `expo export` via the export:web script.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'icons');
mkdirSync(outDir, { recursive: true });

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x / size, y / size);
      const i = row + 1 + x * 4;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}
// Teal rounded square, gold ring, white map-pin dot.
function pixel(u, v) {
  const inRounded = (x, y, r) => {
    const dx = Math.max(r - x, x - (1 - r), 0);
    const dy = Math.max(r - y, y - (1 - r), 0);
    return dx * dx + dy * dy <= r * r;
  };
  if (!inRounded(u, v, 0.18)) return [0, 0, 0, 0];
  const d = Math.hypot(u - 0.5, v - 0.46);
  if (d < 0.09) return [15, 92, 120, 255];
  if (d < 0.20) return [255, 255, 255, 255];
  if (d < 0.27) return [212, 160, 32, 255];
  // pin tail
  if (v > 0.62 && v < 0.82 && Math.abs(u - 0.5) < (0.82 - v) * 0.55)
    return [212, 160, 32, 255];
  return [15, 92, 120, 255];
}
for (const size of [192, 512]) {
  writeFileSync(join(outDir, `icon-${size}.png`), png(size, pixel));
  console.log(`wrote public/icons/icon-${size}.png`);
}
