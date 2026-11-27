import type { LiveTelemetry } from './types';

const PUBLISH_INTERVAL_MS = 100;

/**
 * Ten-hertz external store. The controller writes at 10Hz at most; React only
 * re-renders the HUD when a new snapshot is flushed, never every animation
 * frame.
 */
export class TelemetryStore {
  private snapshot: LiveTelemetry;
  private listeners = new Set<() => void>();
  private pending: LiveTelemetry | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(initial: LiveTelemetry) {
    this.snapshot = initial;
  }

  getSnapshot = (): LiveTelemetry => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  publish(next: LiveTelemetry, immediate = false): void {
    if (immediate) {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.pending = null;
      this.snapshot = next;
      this.listeners.forEach((listener) => listener());
      return;
    }

    this.pending = next;
    if (this.timer) return;

    this.timer = setTimeout(() => {
      this.timer = null;
      const snapshot = this.pending;
      this.pending = null;
      if (!snapshot) return;
      this.snapshot = snapshot;
      this.listeners.forEach((listener) => listener());
    }, PUBLISH_INTERVAL_MS);
  }

  dispose(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pending = null;
    this.listeners.clear();
  }
}
