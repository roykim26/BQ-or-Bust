/**
 * Regenerates every raster icon the site ships:
 *
 *   client/public/favicon.ico          16 / 32 / 48 (PNG-compressed ICO)
 *   client/public/apple-touch-icon.png 180x180, full-bleed (iOS masks it itself)
 *   client/public/icon-192.png         manifest icon
 *   client/public/icon-512.png         manifest icon
 *
 * The vector source is client/public/favicon.svg — edit that and re-run:
 *
 *   node scripts/make-icons.mjs
 *
 * resvg only reads TTF/WOFF, never WOFF2, but nothing here draws text, so no
 * font file is needed.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(here, '..', 'client', 'public');

const ORANGE = '#FC4C02';
const INK = '#0F172A';
const PAPER = '#F8FAFC';

/**
 * The 64px favicon mark redrawn at an arbitrary size.
 * `bleed` paints the background edge to edge (what iOS and Android maskable
 * icons want); otherwise the mark keeps the rounded-square shape of favicon.svg.
 * `inset` is the fraction of the tile kept clear on each side: Android masks
 * icons down to the inner 80%, iOS rounds the corners, so the mark is fitted
 * into what is left instead of being drawn at favicon.svg's proportions (which
 * leave a lot of orange for a 16px tab, but look lost on a home screen).
 */
function markSvg(size, { bleed = false, radius = 10, inset = 0 } = {}) {
  const scale = size / 64;
  const background = bleed
    ? `<rect width="${size}" height="${size}" fill="${ORANGE}" />`
    : `<rect width="${size}" height="${size}" rx="${radius * scale}" fill="${ORANGE}" />`;

  // Bounding box of the two slashes in favicon.svg's 64-unit space.
  const ART = { x: 10, y: 12, w: 44, h: 38 };
  const pad = inset * size;
  const available = size - pad * 2;
  const fit = available / Math.max(ART.w, ART.h);
  const offsetX = size / 2 - (ART.x + ART.w / 2) * fit;
  const offsetY = size / 2 - (ART.y + ART.h / 2) * fit;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${background}
  <g transform="translate(${offsetX.toFixed(2)} ${offsetY.toFixed(2)}) scale(${fit.toFixed(4)})">
    <path d="M10 50 28 12h10L20 50z" fill="${INK}" />
    <path d="M26 50 44 12h10L36 50z" fill="${PAPER}" />
  </g>
</svg>`;
}

function renderPng(svg, size) {
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: size } });
  return resvg.render().asPng();
}

/**
 * ICO container with PNG payloads (supported everywhere that matters since
 * Vista). Each entry is [width, height, pngBuffer]; 0 means 256 in the format,
 * which we do not use.
 */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = icon
  header.writeUInt16LE(images.length, 4);

  const directory = Buffer.alloc(16 * images.length);
  let offset = header.length + directory.length;

  images.forEach(([width, height, png], index) => {
    const entry = index * 16;
    directory.writeUInt8(width, entry + 0);
    directory.writeUInt8(height, entry + 1);
    directory.writeUInt8(0, entry + 2); // palette size
    directory.writeUInt8(0, entry + 3); // reserved
    directory.writeUInt16LE(1, entry + 4); // colour planes
    directory.writeUInt16LE(32, entry + 6); // bits per pixel
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });

  return Buffer.concat([header, directory, ...images.map(([, , png]) => png)]);
}

const written = [];
function write(name, buffer) {
  const target = resolve(publicDir, name);
  writeFileSync(target, buffer);
  written.push(`${name} (${buffer.length} B)`);
}

// A browser-tab ico: the mark shrinks badly at 16px, so give it the same
// rounded square without extra inset.
write(
  'favicon.ico',
  buildIco(
    [16, 32, 48].map((size) => [size, size, renderPng(markSvg(size, { radius: 10 }), size)]),
  ),
);

// iOS ignores transparency and applies its own corner radius: solid bleed, and
// the mark is fitted well inside the tile so the rounded mask cannot clip it.
write('apple-touch-icon.png', renderPng(markSvg(180, { bleed: true, inset: 0.16 }), 180));

// Android/PWA icons. `any` can use the whole tile; the maskable variant keeps
// its art inside the inner-80% safe circle Android crops to.
write('icon-192.png', renderPng(markSvg(192, { bleed: true, inset: 0.14 }), 192));
write('icon-512.png', renderPng(markSvg(512, { bleed: true, inset: 0.14 }), 512));
write('icon-maskable-512.png', renderPng(markSvg(512, { bleed: true, inset: 0.22 }), 512));

// The SVG stays the source of truth; keep it in sync for anyone editing by hand.
const svg = readFileSync(resolve(publicDir, 'favicon.svg'), 'utf8');
if (!svg.includes('#FC4C02')) {
  throw new Error('favicon.svg no longer uses the brand orange — icons would drift.');
}

console.log(`wrote:\n  ${written.join('\n  ')}`);
