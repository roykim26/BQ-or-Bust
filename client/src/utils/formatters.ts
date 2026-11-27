/**
 * Formats a duration in seconds as H:MM:SS.
 */
export function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Returns elapsed seconds per mile, or null when no distance has been covered.
 * Shared by the 3D HUD, Result screen, and share card so all avg-pace displays agree.
 */
export function getAveragePaceSec(elapsedSec: number, distanceMiles: number): number | null {
  if (distanceMiles <= 0) return null;
  return elapsedSec / distanceMiles;
}

/**
 * Formats a pace in seconds per mile as M:SS/mi.
 */
export function formatPace(secPerMile: number): string {
  const safe = Math.max(0, Math.round(secPerMile));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}/mi`;
}

/**
 * Formats a mile marker without trailing ".0" (e.g. 13.1, 25.2, 26.2).
 */
export function formatMile(mile: number): string {
  return Number.isInteger(mile) ? String(mile) : mile.toFixed(1);
}
