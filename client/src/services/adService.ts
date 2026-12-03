export type AdMode = 'mock' | 'adsense';
export type RewardFallbackPolicy = 'grant' | 'deny';
export type RewardSource = 'mock' | 'ads' | 'dismissed' | 'sdk-missing' | 'sdk-error';

const INTERSTITIAL_COOLDOWN_MS = 60_000;

let initialized = false;
let lastInterstitialAt = 0;
let mockAdActive = false;
let lastRewardSource: RewardSource | null = null;

const loggedOnce = new Set<string>();

function logOnce(level: 'info' | 'warn', key: string, message: string): void {
  if (loggedOnce.has(key)) return;
  loggedOnce.add(key);
  if (level === 'warn') {
    console.warn(`[ads] ${message}`);
  } else {
    console.info(`[ads] ${message}`);
  }
}

export function getAdMode(): AdMode {
  return import.meta.env.VITE_AD_MODE === 'adsense' ? 'adsense' : 'mock';
}

export function getAdsenseClientId(): string {
  return import.meta.env.VITE_ADSENSE_CLIENT?.trim() ?? '';
}

export function getAdsenseSlot(position: 'top' | 'bottom'): string {
  return (position === 'top'
    ? import.meta.env.VITE_ADSENSE_SLOT_TOP
    : import.meta.env.VITE_ADSENSE_SLOT_BOTTOM
  )?.trim() ?? '';
}

/**
 * Whether a slot should reserve space on screen.
 *
 * Kept as a pure function of its three inputs so the "no ads configured means
 * no space at all" rule can be unit-tested without a DOM: a half-configured
 * deploy (mode=adsense but no client id, or a client id but no slot) must
 * behave exactly like an unconfigured one. Anything else leaves a blank
 * rectangle in the first screen, which is what the audit found.
 */
export function isAdSlotConfigured(
  mode: AdMode,
  clientId: string,
  slotId: string,
): boolean {
  return mode === 'adsense' && clientId.trim().length > 0 && slotId.trim().length > 0;
}

// H5 Games Ads (rewarded/interstitial) is separate from regular AdSense site approval.
// When it is unavailable the game must be explicit about whether the reward is still granted.
export function isAdBreakAvailable(): boolean {
  return typeof window.adBreak === 'function';
}

export function getRewardFallbackPolicy(): RewardFallbackPolicy {
  return import.meta.env.VITE_AD_REWARD_FALLBACK === 'deny' ? 'deny' : 'grant';
}

export function getLastRewardSource(): RewardSource | null {
  return lastRewardSource;
}

export function initAds(): void {
  if (initialized || getAdMode() !== 'adsense') return;
  initialized = true;

  const client = getAdsenseClientId();
  if (!client) {
    logOnce('warn', 'client-missing', 'VITE_AD_MODE=adsense but VITE_ADSENSE_CLIENT is empty; ads stay disabled.');
    return;
  }

  window.adsbygoogle = window.adsbygoogle || [];

  if (document.querySelector('script[data-bq-adsense]')) return;

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  script.setAttribute('data-bq-adsense', 'true');
  script.setAttribute('data-ad-frequency-hint', '30s');

  script.addEventListener('load', () => {
    if (isAdBreakAvailable()) {
      logOnce('info', 'sdk-ready', 'AdSense SDK loaded; window.adBreak (H5 Games Ads) is available.');
      return;
    }
    logOnce(
      'warn',
      'adbreak-missing',
      `AdSense SDK loaded but window.adBreak is missing (H5 Games Ads not enabled for ${client}). ` +
        `Rewarded/interstitial ads are skipped and rewards fall back to "${getRewardFallbackPolicy()}".`,
    );
  });

  script.addEventListener('error', () => {
    logOnce('warn', 'sdk-blocked', 'AdSense SDK failed to load (blocked or offline); ad slots stay empty.');
  });

  document.head.appendChild(script);
}

// The fake "MOCK AD · NO MONEY CHANGED HANDS" overlay used to be shown to real
// visitors whenever VITE_AD_MODE was unset, which is the default deploy. It made
// the product look unfinished on the very screen where a revive is offered, so
// the mock path now resolves instantly and silently. A dev-only overlay is kept
// behind `VITE_AD_MOCK_OVERLAY=1` for visually checking the ad break flow.
function showMockOverlay(eyebrow: string, title: string, seconds: number): Promise<void> {
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  const overlay = document.createElement('div');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', title);
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,23,42,0.82);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);';

  const card = document.createElement('div');
  card.style.cssText =
    'width:100%;max-width:360px;background:#F8FAFC;border:2px solid #0F172A;box-shadow:8px 8px 0 0 #FC4C02;padding:24px;font-family:Archivo,system-ui,sans-serif;color:#0F172A;';

  const top = document.createElement('div');
  top.textContent = eyebrow;
  top.style.cssText =
    'font-family:"IBM Plex Mono",Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:#C2410C;';

  const heading = document.createElement('div');
  heading.textContent = title;
  heading.style.cssText =
    'margin-top:12px;font-size:22px;line-height:1.08;font-weight:900;letter-spacing:-0.02em;text-transform:uppercase;';

  const countdown = document.createElement('div');
  countdown.style.cssText =
    'margin-top:20px;font-family:"IBM Plex Mono",Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:0.12em;color:#475569;';

  const bar = document.createElement('div');
  bar.style.cssText = 'margin-top:10px;height:8px;background:#E2E8F0;overflow:hidden;';

  const fill = document.createElement('div');
  fill.style.cssText = 'height:100%;width:0%;background:#FC4C02;transition:width 1s linear;';
  bar.appendChild(fill);

  const footer = document.createElement('div');
  footer.textContent = 'MOCK AD · NO MONEY CHANGED HANDS';
  footer.style.cssText =
    'margin-top:14px;font-family:"IBM Plex Mono",Consolas,monospace;font-size:9px;letter-spacing:0.16em;color:#94A3B8;';

  card.append(top, heading, countdown, bar, footer);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  return new Promise((resolve) => {
    let remaining = seconds;

    const render = () => {
      const left = Math.max(0, remaining);
      countdown.textContent = left > 0 ? `REWARD UNLOCKS IN ${left}s` : 'REWARD UNLOCKED';
      fill.style.width = `${((seconds - left) / seconds) * 100}%`;
    };

    render();

    const interval = window.setInterval(() => {
      remaining -= 1;
      render();

      if (remaining <= 0) {
        window.clearInterval(interval);
        window.setTimeout(() => {
          overlay.remove();
          document.body.style.overflow = previousOverflow;
          resolve();
        }, 350);
      }
    }, 1000);
  });
}

function mockOverlayEnabled(): boolean {
  return import.meta.env.VITE_AD_MOCK_OVERLAY === '1';
}

export async function showRewardedAd(): Promise<boolean> {
  if (getAdMode() === 'mock') {
    if (mockAdActive) return false;
    mockAdActive = true;
    lastRewardSource = 'mock';
    if (mockOverlayEnabled()) {
      await showMockOverlay('SPONSOR BREAK', 'Brewing Emergency Espresso...', 3);
    }
    mockAdActive = false;
    return true;
  }

  lastRewardSource = null;

  const adBreak = window.adBreak;
  if (!adBreak) {
    const policy = getRewardFallbackPolicy();
    lastRewardSource = 'sdk-missing';
    logOnce(
      'warn',
      'reward-fallback',
      `window.adBreak unavailable; rewarded ad skipped and the revive reward is ${policy === 'grant' ? 'granted' : 'denied'} ` +
        `(VITE_AD_REWARD_FALLBACK=${policy}).`,
    );
    await new Promise<void>((resolve) => window.setTimeout(resolve, 600));
    return policy === 'grant';
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const safety = window.setTimeout(() => {
      lastRewardSource = 'ads';
      finish(true);
    }, 15_000);

    try {
      adBreak({
        type: 'reward',
        name: 'bonk-rescue',
        beforeReward: (showAdFn) => showAdFn(),
        adViewed: () => {
          window.clearTimeout(safety);
          lastRewardSource = 'ads';
          finish(true);
        },
        adDismissed: () => {
          window.clearTimeout(safety);
          lastRewardSource = 'dismissed';
          finish(false);
        },
        adBreakDone: () => {
          window.clearTimeout(safety);
          if (lastRewardSource === null) lastRewardSource = 'ads';
          window.setTimeout(() => finish(true), 200);
        },
      });
    } catch {
      window.clearTimeout(safety);
      lastRewardSource = 'sdk-error';
      finish(true);
    }
  });
}

export async function showInterstitial(): Promise<void> {
  if (Date.now() - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return;
  lastInterstitialAt = Date.now();

  if (getAdMode() === 'mock') {
    if (mockOverlayEnabled()) {
      await showMockOverlay('INTERMISSION', 'Recruiting Fresh Legs...', 2);
    }
    return;
  }

  const adBreak = window.adBreak;
  if (!adBreak) {
    logOnce('warn', 'interstitial-fallback', 'window.adBreak unavailable; interstitial skipped.');
    await new Promise<void>((resolve) => window.setTimeout(resolve, 300));
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    const safety = window.setTimeout(finish, 5_000);

    try {
      adBreak({
        type: 'next',
        name: 'between-runs',
        adDismissed: () => {
          window.clearTimeout(safety);
          finish();
        },
        adBreakDone: () => {
          window.clearTimeout(safety);
          finish();
        },
      });
    } catch {
      window.clearTimeout(safety);
      finish();
    }
  });
}
