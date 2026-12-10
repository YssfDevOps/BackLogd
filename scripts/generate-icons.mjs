// Rasterizes the current BackLogd mark (sky-to-blue tile + light “B”)
// into the PNG sizes the PWA manifest and Apple touch icon need.
// Uses only Node built-ins (zlib). Run: node scripts/generate-icons.mjs

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [
  Math.round(lerp(c1[0], c2[0], t)),
  Math.round(lerp(c1[1], c2[1], t)),
  Math.round(lerp(c1[2], c2[2], t)),
];

const SKY = [56, 189, 248]; // #38bdf8
const BLUE = [29, 78, 216]; // #1d4ed8
const LETTER = [248, 250, 252]; // #f8fafc
const REF = 512;

function cubic(p0, p1, p2, p3, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return pts;
}

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function inRoundedRect(x, y, size, radius) {
  if (x < 0 || y < 0 || x > size || y > size) return false;
  const rx = Math.min(Math.max(x, radius), size - radius);
  const ry = Math.min(Math.max(y, radius), size - radius);
  const dx = x - rx;
  const dy = y - ry;
  return dx * dx + dy * dy <= radius * radius;
}

// Outer B from public/favicon.svg, cubic segments sampled.
const OUTER = [
  [160, 112],
  [280, 112],
  ...cubic([280, 112], [340, 112], [376, 140], [376, 186], 16).slice(1),
  ...cubic([376, 186], [376, 217], [360, 239], [332, 249], 16).slice(1),
  ...cubic([332, 249], [368, 258], [390, 284], [390, 320], 16).slice(1),
  ...cubic([390, 320], [390, 370], [350, 400], [286, 400], 16).slice(1),
  [160, 400],
];

// The two counters of the B.
const HOLES = [
  [
    [216, 158],
    [216, 231],
    [272, 231],
    ...cubic([272, 231], [302, 231], [318, 218], [318, 194], 12).slice(1),
    ...cubic([318, 194], [318, 170], [302, 158], [272, 158], 12).slice(1),
  ],
  [
    [216, 276],
    [216, 354],
    [280, 354],
    ...cubic([280, 354], [312, 354], [330, 341], [330, 315], 12).slice(1),
    ...cubic([330, 315], [330, 290], [312, 276], [280, 276], 12).slice(1),
  ],
];

function inLetter(x, y) {
  return pointInPolygon(x, y, OUTER) && !HOLES.some((hole) => pointInPolygon(x, y, hole));
}

function sample(rx, ry, { rounded, pad = 0 }) {
  const x = pad ? (rx - pad) * (REF / (REF - pad * 2)) : rx;
  const y = pad ? (ry - pad) * (REF / (REF - pad * 2)) : ry;
  if (rounded && !inRoundedRect(rx, ry, REF, 120)) return null;
  if (pad && (rx < pad || ry < pad || rx > REF - pad || ry > REF - pad)) {
    const t = (rx / REF + ry / REF) / 2;
    return mix(SKY, BLUE, t);
  }
  if (inLetter(x, y)) return LETTER;
  const t = (rx / REF + ry / REF) / 2;
  return mix(SKY, BLUE, t);
}

function render(size, opts) {
  const scale = REF / size;
  const buf = Buffer.alloc(size * size * 4);
  const SS = 3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) * scale;
          const py = (y + (sy + 0.5) / SS) * scale;
          const c = sample(px, py, opts);
          if (c) {
            r += c[0];
            g += c[1];
            b += c[2];
            a += 255;
          }
        }
      }
      const n = SS * SS;
      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(r / n);
      buf[idx + 1] = Math.round(g / n);
      buf[idx + 2] = Math.round(b / n);
      buf[idx + 3] = Math.round(a / n);
    }
  }
  return buf;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(rgba, size) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const targets = [
  ['icon-192.png', 192, { rounded: true }],
  ['icon-512.png', 512, { rounded: true }],
  ['icon-512-maskable.png', 512, { rounded: false, pad: 56 }],
  ['apple-touch-icon.png', 180, { rounded: true }],
];

for (const [name, size, opts] of targets) {
  const png = encodePng(render(size, opts), size);
  writeFileSync(join(outDir, name), png);
  console.log(`generated ${name} (${size}x${size}, ${png.length} bytes)`);
}
