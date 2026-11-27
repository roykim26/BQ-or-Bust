import type { RunRecord } from './db.js';

export interface SharedRunPayload {
  id: string;
  seed: string;
  mode: RunRecord['mode'];
  nickname: string;
  status: RunRecord['status'];
  distanceMiles: number;
  finishTimeSec: number;
  hype: number;
  garminStatus: string;
  epitaph: string;
  archetypeId: string;
  shoe: string;
  createdAt?: string;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

function serializeForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function toSharedPayload(run: RunRecord): SharedRunPayload {
  return {
    id: run.id,
    seed: run.seed,
    mode: run.mode,
    nickname: run.nickname,
    status: run.status,
    distanceMiles: run.distanceMiles,
    finishTimeSec: run.finishTimeSec,
    hype: run.hype,
    garminStatus: run.garminStatus,
    epitaph: run.epitaph,
    archetypeId: run.archetypeId,
    shoe: run.shoe,
    createdAt: run.createdAt,
  };
}

/**
 * Injects per-run Open Graph tags and the `__SHARED_RUN__` bootstrap payload
 * into the built SPA shell. All user-controlled strings are HTML-escaped here;
 * the JSON payload escapes `<` so it cannot terminate the script tag.
 */
export function renderSharedHtml(
  template: string,
  run: RunRecord,
  shareUrl: string,
  imageUrl: string,
): string {
  const distance = formatDistance(run.distanceMiles);
  const time = formatTime(run.finishTimeSec);
  const garmin = run.garminStatus || 'UNPRODUCTIVE';

  const isDnf = run.status === 'DNF';
  const title = isDnf
    ? `${run.nickname} DNF'd at Mile ${distance} — Garmin: ${garmin}`
    : `${run.nickname} ran ${distance} mi in ${time} — Garmin: ${garmin}`;
  const description =
    run.status === 'BQ_QUALIFIED'
      ? `Boston Qualifier secured. Garmin says ${garmin}. Challenge this exact seed on BQ or Bust.`
      : isDnf
        ? `The marathon remains undefeated. Garmin says ${garmin}. Challenge this exact seed on BQ or Bust.`
        : `Finished, not qualified. Garmin says ${garmin}. Challenge this exact seed on BQ or Bust.`;

  const payload = toSharedPayload(run);
  const tags = [
    '<meta name="robots" content="noindex, follow" />',
    `<meta name="description" content="${escapeHtml(description)}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(shareUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${escapeHtml(title)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(title)}" />`,
    `<script>window.__SHARED_RUN__ = ${serializeForScript(payload)};</script>`,
  ].join('\n    ');

  const withoutSocialTags = template.replace(
    /[ \t]*<meta\b[^>]*(?:property|name)=["'](?:og|twitter):[^"']*["'][^>]*>\s*/gi,
    '',
  );

  // Shared pages get a per-run description; drop the generic home-page one.
  const withoutDescription = withoutSocialTags.replace(
    /[ \t]*<meta\s+[^>]*name=["']description["'][^>]*>\s*/gi,
    '',
  );

  const withTitle = withoutDescription.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(title)} — BQ or Bust</title>`,
  );

  if (/<\/head>/i.test(withTitle)) {
    return withTitle.replace(/<\/head>/i, `    ${tags}\n  </head>`);
  }

  return `${withTitle}\n${tags}`;
}
