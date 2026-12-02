/**
 * Local, per-browser progression. The only thing stored is "you have finished a
 * marathon once" — the harder goal brackets stay locked until then, so a first
 * run can end in a finish instead of a guaranteed DNF at mile 22.
 */

const FINISHED_KEY = 'bqb:finishedOnce';

export interface Progress {
  finishedOnce: boolean;
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode / quota: progression is a nicety, never a blocker */
  }
}

export function readProgress(): Progress {
  return { finishedOnce: safeGet(FINISHED_KEY) === '1' };
}

/** Called once a run genuinely reached 26.2 — DNF does not unlock anything. */
export function markFinishedOnce(): void {
  safeSet(FINISHED_KEY, '1');
}