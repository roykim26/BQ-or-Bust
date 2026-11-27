export type AdMode = 'mock' | 'adsense';

const INTERSTITIAL_COOLDOWN_MS = 60_000;

let initialized = false;
let lastInterstitialAt = 0;
let mockAdActive = false;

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

export function initAds(): void {
  if (initialized || getAdMode() !== 'adsense') return;
  initialized = true;

  const client = getAdsenseClientId();
  if (!client) return;

  window.adsbygoogle = window.adsbygoogle || [];

  if (document.querySelector('script[data-bq-adsense]')) return;

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  script.setAttribute('data-bq-adsense', 'true');
  script.setAttribute('data-ad-frequency-hint', '30s');
  document.head.appendChild(script);
}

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

export async function showRewardedAd(): Promise<boolean> {
  if (getAdMode() === 'mock') {
    if (mockAdActive) return false;
    mockAdActive = true;
    await showMockOverlay('SPONSOR BREAK', 'Brewing Emergency Espresso...', 3);
    mockAdActive = false;
    return true;
  }

  return new Promise<boolean>((resolve) => {
    if (!window.adBreak) {
      window.setTimeout(() => resolve(true), 600);
      return;
    }

    let settled = false;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const safety = window.setTimeout(() => finish(true), 15_000);

    try {
      window.adBreak({
        type: 'reward',
        name: 'bonk-rescue',
        beforeReward: (showAdFn) => showAdFn(),
        adViewed: () => {
          window.clearTimeout(safety);
          finish(true);
        },
        adDismissed: () => {
          window.clearTimeout(safety);
          finish(false);
        },
        adBreakDone: () => {
          window.clearTimeout(safety);
          window.setTimeout(() => finish(true), 200);
        },
      });
    } catch {
      window.clearTimeout(safety);
      finish(true);
    }
  });
}

export async function showInterstitial(): Promise<void> {
  if (Date.now() - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return;
  lastInterstitialAt = Date.now();

  if (getAdMode() === 'mock') {
    await showMockOverlay('INTERMISSION', 'Recruiting Fresh Legs...', 2);
    return;
  }

  await new Promise<void>((resolve) => {
    if (!window.adBreak) {
      window.setTimeout(resolve, 400);
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    const safety = window.setTimeout(finish, 5_000);

    try {
      window.adBreak({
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
