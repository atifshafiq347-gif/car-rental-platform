/**
 * Generates the PWA icons (192/512 PNG) without external image tooling.
 * Run: node scripts/generate-icons.mjs
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.resolve(__dirname, "../public/icons");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const mix = (a, b, t) => a + (b - a) * t;

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const radius = size * 0.22;
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    const alpha = a / 255;
    rgba[i] = Math.round(r * alpha + rgba[i] * (1 - alpha));
    rgba[i + 1] = Math.round(g * alpha + rgba[i + 1] * (1 - alpha));
    rgba[i + 2] = Math.round(b * alpha + rgba[i + 2] * (1 - alpha));
    rgba[i + 3] = Math.max(rgba[i + 3], a);
  };
  const roundedInside = (x, y) => {
    const cx = Math.min(Math.max(x, radius), size - radius);
    const cy = Math.min(Math.max(y, radius), size - radius);
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
  };

  // Rounded gradient background.
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!roundedInside(x + 0.5, y + 0.5)) continue;
      const t = (x / size) * 0.55 + (y / size) * 0.45;
      set(x, y, mix(37, 124, t), mix(99, 58, t), mix(235, 237, t));
    }
  }

  const w = size;
  const h = size;
  // Soft glow behind the car.
  for (let y = Math.round(h * 0.3); y < h * 0.78; y += 1) {
    for (let x = Math.round(w * 0.1); x < w * 0.9; x += 1) {
      const d = Math.hypot((x - w / 2) / (w * 0.42), (y - h * 0.56) / (h * 0.22));
      if (d < 1) set(x, y, 255, 255, 255, Math.round(24 * (1 - d)));
    }
  }

  const insideRoundRect = (x, y, x0, y0, x1, y1, r) => {
    if (x < x0 || y < y0 || x > x1 || y > y1) return false;
    const cx = Math.min(Math.max(x, x0 + r), x1 - r);
    const cy = Math.min(Math.max(y, y0 + r), y1 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };

  // Car body.
  for (let y = Math.round(h * 0.5); y < h * 0.7; y += 1) {
    for (let x = Math.round(w * 0.14); x < w * 0.86; x += 1) {
      if (insideRoundRect(x, y, w * 0.14, h * 0.5, w * 0.86, h * 0.7, h * 0.06)) {
        set(x, y, 255, 255, 255);
      }
    }
  }
  // Cabin.
  for (let y = Math.round(h * 0.38); y < h * 0.52; y += 1) {
    for (let x = Math.round(w * 0.3); x < w * 0.7; x += 1) {
      const slope = (y - h * 0.38) / (h * 0.14);
      const left = w * (0.34 - slope * 0.05);
      const right = w * (0.66 + slope * 0.05);
      if (x >= left && x <= right) set(x, y, 255, 255, 255);
    }
  }
  // Windows (subtle blue).
  for (let y = Math.round(h * 0.41); y < h * 0.5; y += 1) {
    for (let x = Math.round(w * 0.34); x < w * 0.66; x += 1) {
      const inWindow = y > h * 0.42 && x > w * 0.35 && x < w * 0.65;
      if (inWindow && Math.floor(x / (w * 0.08)) % 2 === 0) set(x, y, 191, 219, 254);
    }
  }
  // Wheels.
  for (const cx of [w * 0.3, w * 0.7]) {
    const cy = h * 0.71;
    const r = w * 0.085;
    for (let y = Math.round(cy - r); y <= cy + r; y += 1) {
      for (let x = Math.round(cx - r); x <= cx + r; x += 1) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r) set(x, y, 15, 23, 42);
        else if (d <= r + 1.5) set(x, y, 15, 23, 42, 160);
        if (d <= r * 0.42) set(x, y, 203, 213, 225);
      }
    }
  }
  // Road line.
  for (let y = Math.round(h * 0.79); y < h * 0.81; y += 1) {
    for (let x = Math.round(w * 0.2); x < w * 0.8; x += 1) {
      if (Math.floor(x / (w * 0.1)) % 2 === 0) set(x, y, 255, 255, 255, 120);
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(outputDir, { recursive: true });
for (const size of [192, 512]) {
  const file = path.join(outputDir, `icon-${size}.png`);
  writeFileSync(file, drawIcon(size));
  console.log(`Wrote ${file}`);
}
