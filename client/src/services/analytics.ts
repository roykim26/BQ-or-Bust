type PropValue = string | number | boolean | null | undefined;
type Props = Record<string, PropValue>;

interface QueuedEvent {
  name: string;
  ts: number;
  path: string;
  route: string;
  props?: Props;
}

interface AnalyticsMeta {
  vid: string;
  sid: string;
  ref_host: string | null;
  ref_path: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  device: string;
  browser: string;
  os: string;
  lang: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
const ENDPOINT = `${API_BASE}/api/track`;
const FLUSH_INTERVAL_MS = 5000;
const MAX_BATCH = 20;
const MAX_QUEUE = 100;

let enabled = false;
let initialized = false;
let meta: AnalyticsMeta | null = null;
let queue: QueuedEvent[] = [];
let flushTimer: number | null = null;
let currentPath = '/';
let currentRoute = 'home';
let pageViews = 0;
let sessionStartedAt = 0;
let lastPageViewPath = '';
let lastPageViewAt = 0;

function readStorage(store: Storage | null, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(store: Storage | null, key: string, value: string): void {
  try {
    store?.setItem(key, value);
  } catch {
    // Private browsing or blocked storage: keep the in-memory value only.
  }
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function readOrCreateId(store: Storage | null, key: string): string {
  const existing = readStorage(store, key);
  if (existing) return existing;
  const id = createId();
  writeStorage(store, key, id);
  return id;
}

function isTrackingAllowed(): boolean {
  if (import.meta.env.VITE_ANALYTICS_MODE === 'off') return false;
  if (new URLSearchParams(window.location.search).get('notrack') === '1') return false;

  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (navigator.doNotTrack === '1' || nav.globalPrivacyControl === true) return false;
  if ((window as Window & { doNotTrack?: string }).doNotTrack === '1') return false;

  return true;
}

function normalizePath(path: string): string {
  const trimmed = path.split('?')[0]?.replace(/\/+$/, '') ?? '';
  return trimmed || '/';
}

function routeFor(path: string): string {
  if (path === '/') return 'home';
  if (path.startsWith('/r/')) return 'share';
  return path.replace(/^\/+/, '').slice(0, 40) || 'home';
}

function detectDevice(): string {
  const ua = navigator.userAgent;
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return 'tablet';
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'mobile';
  return 'desktop';
}

function detectBrowser(): string {
  const ua = navigator.userAgent;
  if (/Edg\//i.test(ua)) return 'edge';
  if (/OPR\//i.test(ua)) return 'opera';
  if (/Firefox\//i.test(ua)) return 'firefox';
  if (/Chrome\//i.test(ua)) return 'chrome';
  if (/Safari\//i.test(ua)) return 'safari';
  return 'other';
}

function detectOs(): string {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return 'windows';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Mac OS X/i.test(ua)) return 'macos';
  if (/Linux/i.test(ua)) return 'linux';
  return 'other';
}

function parseReferrer(referrer: string): { host: string | null; path: string | null } {
  if (!referrer) return { host: null, path: null };
  try {
    const url = new URL(referrer);
    if (url.host === window.location.host) return { host: null, path: null };
    return { host: url.host.slice(0, 120), path: normalizePath(url.pathname) };
  } catch {
    return { host: null, path: null };
  }
}

function readUtm(param: string): string | null {
  const value = new URLSearchParams(window.location.search).get(param)?.trim();
  return value ? value.slice(0, 80) : null;
}

function scheduleFlush(): void {
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    flush(false);
  }, FLUSH_INTERVAL_MS);
}

function flush(useBeacon: boolean): void {
  if (!enabled || !meta || queue.length === 0) return;

  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }

  const batch = queue.splice(0, MAX_BATCH);
  const body = JSON.stringify({
    ...meta,
    events: batch.map((event) => ({
      n: event.name,
      ts: event.ts,
      path: event.path,
      route: event.route,
      props: event.props,
    })),
  });

  if (useBeacon && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([body], { type: 'application/json' });
    if (navigator.sendBeacon(ENDPOINT, blob)) {
      if (queue.length > 0) flush(true);
      return;
    }
  }

  void fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // Analytics is best-effort; never surface failures to the player.
  });

  if (queue.length > 0) scheduleFlush();
}

export function initAnalytics(options: { renderer?: string } = {}): void {
  if (initialized) return;
  initialized = true;

  if (!isTrackingAllowed()) return;

  currentPath = normalizePath(window.location.pathname);
  currentRoute = routeFor(currentPath);

  const vid = readOrCreateId(localStorage, 'bqb:vid');
  const sid = readOrCreateId(sessionStorage, 'bqb:sid');
  const storedStart = Number(readStorage(sessionStorage, 'bqb:sid:start'));
  sessionStartedAt = Number.isFinite(storedStart) && storedStart > 0 ? storedStart : Date.now();
  writeStorage(sessionStorage, 'bqb:sid:start', String(sessionStartedAt));

  const referrer = parseReferrer(document.referrer);
  meta = {
    vid,
    sid,
    ref_host: referrer.host,
    ref_path: referrer.path,
    utm_source: readUtm('utm_source'),
    utm_medium: readUtm('utm_medium'),
    utm_campaign: readUtm('utm_campaign'),
    device: detectDevice(),
    browser: detectBrowser(),
    os: detectOs(),
    lang: (navigator.language || 'unknown').slice(0, 20),
  };

  enabled = true;

  if (readStorage(sessionStorage, 'bqb:sid:started') !== '1') {
    writeStorage(sessionStorage, 'bqb:sid:started', '1');
    enqueue('session_start', { renderer: options.renderer ?? 'unknown' });
  }

  trackPageView(currentPath);

  window.addEventListener('pagehide', () => {
    if (!enabled) return;
    enqueue('session_end', {
      duration_ms: Date.now() - sessionStartedAt,
      pageviews: pageViews,
    });
    flush(true);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush(true);
  });
}

export function trackPageView(path: string): void {
  if (!enabled) return;

  const normalized = normalizePath(path);
  const now = Date.now();
  if (normalized === lastPageViewPath && now - lastPageViewAt < 500) return;

  lastPageViewPath = normalized;
  lastPageViewAt = now;
  currentPath = normalized;
  currentRoute = routeFor(normalized);
  pageViews += 1;
  enqueue('page_view', { title: document.title.slice(0, 80) });
}

export function track(name: string, props?: Props): void {
  if (!enabled) return;
  enqueue(name, props);
}

function enqueue(name: string, props?: Props): void {
  if (queue.length >= MAX_QUEUE) queue.shift();

  queue.push({
    name,
    ts: Date.now(),
    path: currentPath,
    route: currentRoute,
    props,
  });

  if (queue.length >= MAX_BATCH) {
    flush(false);
    return;
  }

  scheduleFlush();
}
