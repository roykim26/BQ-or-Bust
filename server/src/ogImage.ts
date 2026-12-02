import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import type { RunRecord } from './db.js';

/**
 * Renders the per-run social card served at `/r/:id/og.png`.
 *
 * Why SVG + resvg instead of a canvas: this runs inside the Fastify process on a
 * 1-vCPU box with no browser. resvg is a pure Rust rasteriser, produces the exact
 * 1200x630 that Open Graph wants, and keeps the card a pure function of the run
 * row — the same URL always yields the same bytes, which lets us cache hard.
 *
 * Fonts are shipped as TTF under `server/assets/fonts` because resvg cannot read
 * WOFF2 (it renders an empty card, silently). The TTFs are decompressed from the
 * @fontsource packages the client already depends on, so the share card and the
 * site use the same typefaces.
 */

const assetDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/fonts');

const FONT_FILES = [
  'archivo-400.ttf',
  'archivo-700.ttf',
  'archivo-900.ttf',
  'plex-mono-400.ttf',
  'plex-mono-600.ttf',
  'plex-mono-700.ttf',
].map((file) => resolve(assetDirectory, file));

const ORANGE = '#FC4C02';
const INK = '#0F172A';
const PAPER = '#F8FAFC';
const MUTED = '#94A3B8';

const WIDTH = 1200;
const HEIGHT = 630;

const STATUS_LABEL: Record<RunRecord['status'], string> = {
  BQ_QUALIFIED: 'BQ QUALIFIED',
  FINISHED: 'FINISHED',
  DNF: 'DNF',
};

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatDistance(miles: number): string {
  return Number.isInteger(miles) ? String(miles) : miles.toFixed(1);
}

/**
 * Archivo is a wide grotesque; a long nickname at 96px overflows 1200px. Shrink
 * by character count instead of measuring glyphs — deterministic, and the
 * thresholds were tuned against the worst case (all-caps names, which render
 * wider than the average): 20 wide glyphs at 64px still clear the 1136 margin.
 */
function nameFontSize(name: string): number {
  if (name.length <= 14) return 96;
  if (name.length <= 16) return 78;
  if (name.length <= 20) return 64;
  return 52;
}

/** Mono glyphs are 0.6em wide, so gear can be clamped by character budget. */
function fitMono(input: string, maxChars: number): string {
  return input.length <= maxChars ? input : `${input.slice(0, maxChars - 1)}…`;
}

export function renderRunOgSvg(run: RunRecord, siteOrigin: string): string {
  const isDnf = run.status === 'DNF';
  const distance = formatDistance(run.distanceMiles);
  const time = formatTime(run.finishTimeSec);
  const name = escapeXml(run.nickname || 'Anonymous');
  const garmin = escapeXml(run.garminStatus || 'UNPRODUCTIVE');
  const statusLabel = STATUS_LABEL[run.status];
  const nameSize = nameFontSize(run.nickname || 'Anonymous');

  // DNF shows how far they got; finishers show the official 26.2.
  const distanceLine = isDnf ? `OUT AT ${distance} MI` : `${distance} MI`;
  const headline = isDnf ? `MILE ${distance}` : time;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <pattern id="stripes" width="18" height="18" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
      <rect width="18" height="18" fill="${ORANGE}" />
      <rect width="9" height="18" fill="${INK}" />
    </pattern>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="${INK}" />
  <rect width="${WIDTH}" height="10" fill="url(#stripes)" />

  <text x="64" y="96" font-family="IBM Plex Mono" font-weight="600" font-size="22" letter-spacing="6" fill="${ORANGE}">BQ OR BUST // MARATHON ACTIVITY</text>

  <g>
    <rect x="936" y="58" width="200" height="44" rx="22" fill="${isDnf ? 'none' : ORANGE}" stroke="${ORANGE}" stroke-width="2" />
    <text x="1036" y="87" font-family="IBM Plex Mono" font-weight="700" font-size="18" letter-spacing="2" fill="${isDnf ? ORANGE : INK}" text-anchor="middle">${escapeXml(statusLabel)}</text>
  </g>

  <text x="64" y="250" font-family="Archivo" font-weight="900" font-size="${nameSize}" fill="${PAPER}">${name}</text>

  <text x="64" y="392" font-family="Archivo" font-weight="900" font-size="${isDnf ? 96 : 112}" fill="${isDnf ? ORANGE : PAPER}">${escapeXml(headline)}</text>
  <text x="64" y="442" font-family="IBM Plex Mono" font-weight="600" font-size="26" letter-spacing="4" fill="${MUTED}">${escapeXml(isDnf ? 'DID NOT FINISH' : distanceLine)}</text>

  <line x1="64" y1="492" x2="1136" y2="492" stroke="#1E293B" stroke-width="2" />

  <text x="64" y="545" font-family="IBM Plex Mono" font-weight="400" font-size="20" letter-spacing="2" fill="${MUTED}">GARMIN</text>
  <text x="64" y="580" font-family="IBM Plex Mono" font-weight="700" font-size="26" letter-spacing="1" fill="${PAPER}">${garmin}</text>

  <text x="440" y="545" font-family="IBM Plex Mono" font-weight="400" font-size="20" letter-spacing="2" fill="${MUTED}">GEAR</text>
  <text x="440" y="580" font-family="IBM Plex Mono" font-weight="700" font-size="26" letter-spacing="1" fill="${PAPER}">${escapeXml(fitMono(run.shoe || 'MYSTERY', 22))}</text>

  <text x="1136" y="580" text-anchor="end" font-family="IBM Plex Mono" font-weight="600" font-size="20" letter-spacing="2" fill="${ORANGE}">${escapeXml(siteOrigin.replace(/^https?:\/\//, ''))}</text>
</svg>`;
}

let fontsLoaded: boolean | null = null;

function fontsAvailable(): boolean {
  if (fontsLoaded !== null) return fontsLoaded;
  try {
    for (const file of FONT_FILES) readFileSync(file);
    fontsLoaded = true;
  } catch {
    fontsLoaded = false;
  }
  return fontsLoaded;
}

export function renderRunOgPng(run: RunRecord, siteOrigin: string): Buffer | null {
  if (!fontsAvailable()) return null;

  const svg = renderRunOgSvg(run, siteOrigin);
  const resvg = new Resvg(svg, {
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'Archivo',
    },
    fitTo: { mode: 'width', value: WIDTH },
  });

  return resvg.render().asPng();
}
