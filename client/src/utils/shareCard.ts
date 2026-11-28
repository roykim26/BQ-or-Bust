import { createSeededRng } from '../engine/rng';
import type { GarminStatus, RunStatus } from '../types/game';
import { formatPace, formatTime } from './formatters';

export interface ShareCardData {
  nickname: string;
  seed: string;
  status: Extract<RunStatus, 'BQ_QUALIFIED' | 'FINISHED' | 'DNF'>;
  distanceMiles: number;
  elapsedSec: number;
  avgPaceSec: number;
  garminStatus: GarminStatus;
  shoe: string;
  epitaph: string;
  dateLabel: string;
}

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

const INK = '#0F172A';
const ORANGE = '#FC4C02';
const BG = '#F1F5F9';
const WHITE = '#FFFFFF';
const MUTED = '#64748B';
const LINE = '#E2E8F0';
const GREEN = '#16A34A';
const AMBER = '#D97706';
const RED = '#DC2626';

const GARMIN_COLOR: Record<GarminStatus, string> = {
  UNPRODUCTIVE: RED,
  STRAINED: AMBER,
  PEAKING: GREEN,
  RECOVERY: MUTED,
};

interface Point {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }

  if (current) lines.push(current);
  return lines;
}

/**
 * Hard-clips text to a pixel width with a trailing ellipsis. Used as a final
 * guard for names that stay wider than the header slot even at the minimum
 * font size, so long strings can never cross into the status pill.
 */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;

  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = `${text.slice(0, mid)}…`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  return low > 0 ? `${text.slice(0, low)}…` : '…';
}

function drawCheckeredFlag(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 62);
  ctx.stroke();

  const cell = 12;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? INK : WHITE;
      ctx.fillRect(x + 4 + col * cell, y - 62 + row * cell, cell, cell);
    }
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 4, y - 62, cell * 4, cell * 3);
  ctx.restore();
}

function drawDnfMarker(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 27, 0, Math.PI * 2);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 10, y - 10);
  ctx.lineTo(x + 10, y + 10);
  ctx.moveTo(x + 10, y - 10);
  ctx.lineTo(x - 10, y + 10);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawFinishPhoto(
  ctx: CanvasRenderingContext2D,
  photo: HTMLImageElement,
  mapX: number,
  mapY: number,
  mapWidth: number,
  mapHeight: number,
): void {
  if (photo.naturalWidth === 0 || photo.naturalHeight === 0) return;

  const width = 216;
  const height = 270;
  const x = mapX + mapWidth - width - 26;
  const y = mapY + mapHeight - height - 26;

  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(-0.025);

  roundedRect(ctx, -width / 2, -height / 2, width, height, 16);
  ctx.fillStyle = WHITE;
  ctx.fill();

  const inset = 7;
  const innerWidth = width - inset * 2;
  const innerHeight = height - inset * 2;
  ctx.save();
  roundedRect(ctx, -innerWidth / 2, -innerHeight / 2, innerWidth, innerHeight, 11);
  ctx.clip();

  const scale = Math.max(
    innerWidth / photo.naturalWidth,
    innerHeight / photo.naturalHeight,
  );
  const drawWidth = photo.naturalWidth * scale;
  const drawHeight = photo.naturalHeight * scale;
  ctx.drawImage(photo, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  ctx.restore();

  roundedRect(ctx, -width / 2, -height / 2, width, height, 16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  roundedRect(ctx, -width / 2 + inset, -height / 2 + inset, 112, 28, 6);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  ctx.fillStyle = WHITE;
  ctx.font = '700 13px "IBM Plex Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH CAM', -width / 2 + inset + 56, -height / 2 + inset + 15);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

function drawRouteMap(
  ctx: CanvasRenderingContext2D,
  data: ShareCardData,
  finishPhoto: HTMLImageElement | null,
): void {
  const x = 64;
  const y = 232;
  const width = 952;
  const height = 460;

  ctx.save();
  roundedRect(ctx, x, y, width, height, 34);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.save();
  ctx.clip();

  ctx.strokeStyle = '#EEF2F7';
  ctx.lineWidth = 2;
  for (let gx = x + 24; gx < x + width; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + height);
    ctx.stroke();
  }
  for (let gy = y + 24; gy < y + height; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + width, gy);
    ctx.stroke();
  }

  const roadRng = createSeededRng(`roads:${data.seed}`);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    const startY = y + 70 + roadRng.next() * (height - 140);
    ctx.beginPath();
    ctx.moveTo(x - 40, startY);
    ctx.bezierCurveTo(
      x + width * 0.25,
      startY + (roadRng.next() - 0.5) * 180,
      x + width * 0.66,
      startY + (roadRng.next() - 0.5) * 180,
      x + width + 40,
      startY + (roadRng.next() - 0.5) * 110,
    );
    ctx.stroke();
  }

  const rng = createSeededRng(`route:${data.seed}`);
  const phaseA = rng.next() * Math.PI * 2;
  const phaseB = rng.next() * Math.PI * 2;
  const amplitude = 14 + rng.next() * 20;
  const padX = 92;
  const padTop = 82;
  const padBottom = 92;
  const innerWidth = width - padX * 2;
  const innerHeight = height - padTop - padBottom;
  const samples = 90;
  const points: Point[] = [];

  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const px =
      x +
      padX +
      innerWidth * (0.03 + 0.91 * t) +
      Math.sin(t * Math.PI * 6 + phaseA) * amplitude;
    const py =
      y +
      padTop +
      innerHeight * (0.88 - 0.76 * t) +
      Math.sin(t * Math.PI * 8 + phaseB) * innerHeight * 0.09 +
      Math.cos(t * Math.PI * 3 + phaseA) * innerHeight * 0.04;

    points.push({
      x: clamp(px, x + 34, x + width - 34),
      y: clamp(py, y + 46, y + height - 46),
    });
  }

  const ratio = data.status === 'DNF' ? clamp(data.distanceMiles / 26.2, 0.06, 1) : 1;
  const lastIndex = Math.max(1, Math.round((points.length - 1) * ratio));
  const drawn = points.slice(0, lastIndex + 1);

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(drawn[0].x, drawn[0].y);
    for (let i = 1; i < drawn.length; i += 1) {
      ctx.lineTo(drawn[i].x, drawn[i].y);
    }
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 20;
  ctx.stroke();

  tracePath();
  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 12;
  ctx.stroke();

  for (const fraction of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    if (fraction > ratio) continue;
    const point = points[Math.min(points.length - 1, Math.round(fraction * (points.length - 1)))];
    ctx.beginPath();
    ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = WHITE;
    ctx.fill();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const start = points[0];
  ctx.beginPath();
  ctx.arc(start.x, start.y, 16, 0, Math.PI * 2);
  ctx.fillStyle = GREEN;
  ctx.fill();
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 5;
  ctx.stroke();

  const end = drawn[drawn.length - 1];
  if (data.status === 'DNF') {
    drawDnfMarker(ctx, end.x, end.y);
  } else {
    drawCheckeredFlag(ctx, end.x, end.y);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = MUTED;
  ctx.font = '700 17px "IBM Plex Mono", Consolas, monospace';
  ctx.fillText('GPS // SEED-ART ROUTE', x + 28, y + 42);

  ctx.textAlign = 'right';
  ctx.fillText(
    data.status === 'DNF' ? `DNF @ ${data.distanceMiles.toFixed(1)} MI` : '26.22 MI / ROUTE',
    x + width - 28,
    y + 42,
  );

  ctx.textAlign = 'left';
  ctx.font = '700 15px "IBM Plex Mono", Consolas, monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText('START', start.x + 26, start.y + 6);

  ctx.textAlign = 'right';
  ctx.fillText(data.status === 'DNF' ? 'DNF' : 'FINISH', end.x - 30, end.y + 34);

  if (finishPhoto) {
    drawFinishPhoto(ctx, finishPhoto, x, y, width, height);
  }

  ctx.restore();

  roundedRect(ctx, x, y, width, height, 34);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawStats(ctx: CanvasRenderingContext2D, data: ShareCardData): void {
  const x = 64;
  const y = 724;
  const width = 952;
  const height = 340;

  roundedRect(ctx, x, y, width, height, 32);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y + 28);
  ctx.lineTo(x + width / 2, y + height - 28);
  ctx.moveTo(x + 28, y + height / 2);
  ctx.lineTo(x + width - 28, y + height / 2);
  ctx.stroke();

  const label = (text: string, lx: number, ly: number) => {
    ctx.fillStyle = MUTED;
    ctx.font = '700 17px "IBM Plex Mono", Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(text, lx, ly);
  };

  const value = (text: string, vx: number, vy: number, size = 44) => {
    ctx.fillStyle = INK;
    ctx.font = `700 ${size}px "IBM Plex Mono", Consolas, monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(text, vx, vy);
  };

  const leftX = x + 40;
  const rightX = x + width / 2 + 40;

  label('DISTANCE', leftX, y + 48);
  value(
    `${(data.status === 'DNF' ? data.distanceMiles : 26.22).toFixed(2)} mi`,
    leftX,
    y + 106,
  );

  label('MOVING TIME', rightX, y + 48);
  value(formatTime(data.elapsedSec), rightX, y + 106);

  label('AVG PACE', leftX, y + 218);
  value(data.distanceMiles > 0 ? formatPace(data.avgPaceSec) : '—', leftX, y + 276);

  label('GARMIN STATUS', rightX, y + 218);
  const pillWidth = 228;
  const pillHeight = 50;
  const pillY = y + 242;
  roundedRect(ctx, rightX, pillY, pillWidth, pillHeight, pillHeight / 2);
  ctx.fillStyle = GARMIN_COLOR[data.garminStatus];
  ctx.fill();
  ctx.fillStyle = WHITE;
  ctx.font = '700 22px "IBM Plex Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(data.garminStatus, rightX + pillWidth / 2, pillY + pillHeight / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawQuote(ctx: CanvasRenderingContext2D, data: ShareCardData): void {
  const x = 64;
  const y = 1092;
  const width = 952;
  const height = 150;

  roundedRect(ctx, x, y, width, height, 28);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  roundedRect(ctx, x + 22, y + 22, 8, height - 44, 4);
  ctx.fillStyle = ORANGE;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = '700 16px "IBM Plex Mono", Consolas, monospace';
  ctx.fillText(`GEAR // ${data.shoe.toUpperCase()}`, x + 52, y + 38);

  ctx.fillStyle = INK;
  ctx.font = '700 26px Archivo, Arial, sans-serif';
  const quote = `“${data.epitaph || 'No thoughts. Just miles.'}”`;
  const lines = wrapLines(ctx, quote, 840);

  if (lines.length > 2) {
    lines.length = 2;
    lines[1] = `${lines[1].replace(/\s+\S*$/, '')}…`;
  }

  lines.forEach((line, index) => {
    ctx.fillText(line, x + 52, y + 84 + index * 32);
  });
}

function drawFooter(ctx: CanvasRenderingContext2D, data: ShareCardData): void {
  const y = 1250;
  ctx.fillStyle = INK;
  ctx.fillRect(0, y, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT - y);

  ctx.textAlign = 'left';
  ctx.fillStyle = WHITE;
  ctx.font = '900 26px Archivo, Arial, sans-serif';
  ctx.fillText('CAN YOU SURVIVE THIS EXACT RACE?', 64, 1294);

  ctx.fillStyle = ORANGE;
  ctx.font = '700 17px "IBM Plex Mono", Consolas, monospace';
  ctx.fillText('PLAY AT GAME.WAYSTONEAI.ONLINE', 64, 1324);

  const seedText = `SEED ${truncate(data.seed, 14)}`;
  ctx.font = '700 16px "IBM Plex Mono", Consolas, monospace';
  const textWidth = ctx.measureText(seedText).width;
  const pillWidth = textWidth + 36;
  const pillHeight = 40;
  const pillX = SHARE_CARD_WIDTH - 64 - pillWidth;
  const pillY = 1284;

  roundedRect(ctx, pillX, pillY, pillWidth, pillHeight, pillHeight / 2);
  ctx.fillStyle = ORANGE;
  ctx.fill();

  ctx.fillStyle = WHITE;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(seedText, pillX + pillWidth / 2, pillY + pillHeight / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

export function generateShareCard(
  data: ShareCardData,
  finishPhoto: HTMLImageElement | null = null,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, 200);

  ctx.save();
  ctx.fillStyle = WHITE;
  ctx.globalAlpha = 0.06;
  for (let stripeX = -220; stripeX < SHARE_CARD_WIDTH + 220; stripeX += 52) {
    ctx.beginPath();
    ctx.moveTo(stripeX, 0);
    ctx.lineTo(stripeX + 22, 0);
    ctx.lineTo(stripeX + 22 - 210, 200);
    ctx.lineTo(stripeX - 210, 200);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '700 21px "IBM Plex Mono", Consolas, monospace';
  ctx.fillText('BQ OR BUST // MARATHON ACTIVITY', 64, 60);

  const displayName = truncate(data.nickname || 'Anonymous Runner', 20);
  let nameSize = 62;
  while (nameSize > 40) {
    ctx.font = `900 ${nameSize}px Archivo, Arial, sans-serif`;
    if (ctx.measureText(displayName).width <= 620) break;
    nameSize -= 2;
  }
  ctx.font = `900 ${nameSize}px Archivo, Arial, sans-serif`;
  ctx.fillStyle = WHITE;
  ctx.fillText(fitText(ctx, displayName, 620), 64, 132);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = '500 21px "IBM Plex Mono", Consolas, monospace';
  ctx.fillText(data.dateLabel.toUpperCase(), 64, 170);

  const statusLabel =
    data.status === 'BQ_QUALIFIED' ? 'BQ QUALIFIED' : data.status === 'DNF' ? 'DNF' : 'FINISHED';
  const statusWidth = 242;
  const statusHeight = 54;
  const statusX = SHARE_CARD_WIDTH - 64 - statusWidth;
  const statusY = 76;

  roundedRect(ctx, statusX, statusY, statusWidth, statusHeight, statusHeight / 2);
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = WHITE;
  ctx.font = '800 22px "IBM Plex Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(statusLabel, statusX + statusWidth / 2, statusY + statusHeight / 2 + 1);
  ctx.textBaseline = 'alphabetic';

  drawRouteMap(ctx, data, finishPhoto);
  drawStats(ctx, data);
  drawQuote(ctx, data);
  drawFooter(ctx, data);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, SHARE_CARD_WIDTH - 5, SHARE_CARD_HEIGHT - 5);

  return canvas.toDataURL('image/png');
}

export function downloadShareCard(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
