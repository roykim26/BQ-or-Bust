/**
 * Self-hosted font bootstrapping.
 *
 * The brand fonts ship from `src/styles/fonts.css` (same-origin woff2), so they
 * are subject to normal `font-display: swap` behaviour: text renders in Arial
 * first and swaps when the woff2 arrives. Canvas drawing does NOT swap — it
 * freezes whatever face is loaded at call time, which is how share cards and the
 * in-world mile-marker signs ended up in Arial.
 *
 * `preloadFonts()` starts the download as early as possible (called from
 * main.tsx); `ensureFontsReady()` is the await point before any canvas work.
 */

const FONT_SPECS = [
  '400 16px Archivo',
  '700 16px Archivo',
  '900 16px Archivo',
  '400 16px "IBM Plex Mono"',
  '500 16px "IBM Plex Mono"',
  '600 16px "IBM Plex Mono"',
  '700 16px "IBM Plex Mono"',
];

function fontFaceSet(): FontFaceSet | null {
  if (typeof document === 'undefined') return null;
  return document.fonts ?? null;
}

/** Kick off the downloads without blocking first paint. */
export function preloadFonts(): void {
  const fonts = fontFaceSet();
  if (!fonts) return;
  for (const spec of FONT_SPECS) {
    void fonts.load(spec).catch(() => undefined);
  }
}

/**
 * Resolve once every face we draw with is usable. Never rejects: a font failure
 * must degrade to the system fallback, not break the screen that draws on canvas.
 */
export async function ensureFontsReady(): Promise<void> {
  const fonts = fontFaceSet();
  if (!fonts) return;
  try {
    await Promise.all(FONT_SPECS.map((spec) => fonts.load(spec).catch(() => undefined)));
    await fonts.ready;
  } catch {
    // Best-effort: keep going with the fallback stack.
  }
}
