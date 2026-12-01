// Vẽ icon PWA bằng hình chữ nhật/chấm trên buffer RGBA, mã hoá PNG bằng node:zlib + CRC32 tự viết.
// Chạy: node frontend-react/scripts/make-icons.mjs  (không cần thêm dependency)
// Hình học trên lưới 512, chỉ dùng màu phẳng của giao diện Grafana/Vercel: nền #171717, khối rack trắng #ffffff, đèn LED xanh nhấn #2563eb.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BG = [0x17, 0x17, 0x17];
const WHITE = [0xff, 0xff, 0xff];
const ACCENT = [0x25, 0x63, 0xeb];

// 3 khối rack nằm trong vùng an toàn của icon maskable (vòng tròn bán kính 40%).
const BAR = { x: 116, w: 280, h: 80, ys: [108, 216, 324] };
const LED = { dx: 36, dy: 40, r: 14 };

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function drawIcon(size) {
  const s = 512 / size;
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) * s;
      const y = (py + 0.5) * s;
      let color = BG;
      for (const by of BAR.ys) {
        if (x >= BAR.x && x < BAR.x + BAR.w && y >= by && y < by + BAR.h) {
          color = WHITE;
          const lx = BAR.x + LED.dx;
          const ly = by + LED.dy;
          if ((x - lx) ** 2 + (y - ly) ** 2 <= LED.r ** 2) color = ACCENT;
        }
      }
      const i = (py * size + px) * 4;
      rgba[i] = color[0];
      rgba[i + 1] = color[1];
      rgba[i + 2] = color[2];
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

export function svg() {
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const bars = BAR.ys
    .map(
      (y) =>
        `  <rect x="${BAR.x}" y="${y}" width="${BAR.w}" height="${BAR.h}" fill="${hex(WHITE)}"/>\n` +
        `  <circle cx="${BAR.x + LED.dx}" cy="${y + LED.dy}" r="${LED.r}" fill="${hex(ACCENT)}"/>`
    )
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">\n  <rect width="512" height="512" fill="${hex(BG)}"/>\n${bars}\n</svg>\n`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, 'icon.svg'), svg());
  writeFileSync(path.join(out, 'icon-192.png'), encodePng(192, drawIcon(192)));
  writeFileSync(path.join(out, 'icon-512.png'), encodePng(512, drawIcon(512)));
  writeFileSync(path.join(out, 'icon-maskable-512.png'), encodePng(512, drawIcon(512)));
  console.log('icons written to', out);
}
