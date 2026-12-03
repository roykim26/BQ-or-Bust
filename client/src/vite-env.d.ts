/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AD_MODE?: 'mock' | 'adsense';
  readonly VITE_ADSENSE_CLIENT?: string;
  readonly VITE_ADSENSE_SLOT_TOP?: string;
  readonly VITE_ADSENSE_SLOT_BOTTOM?: string;
  readonly VITE_AD_REWARD_FALLBACK?: 'grant' | 'deny';
  readonly VITE_AD_MOCK_OVERLAY?: '1';
  readonly VITE_API_BASE?: string;
  readonly VITE_DISABLE_3D?: string;
  readonly VITE_ANALYTICS_MODE?: 'on' | 'off';
}

interface AdBreakOptions {
  type: 'preroll' | 'start' | 'pause' | 'next' | 'browse' | 'reward';
  name?: string;
  beforeReward?: (showAdFn: () => void) => void;
  adViewed?: () => void;
  adDismissed?: () => void;
  adBreakDone?: (placementInfo?: { breakStatus?: string }) => void;
}

interface Window {
  adBreak?: (options: AdBreakOptions) => void;
  adsbygoogle?: unknown[];
  __SHARED_RUN__?: import('./types/game').SharedRun;
  /** Set by the server for pages that have no React screen (see main.tsx). */
  __PRERENDERED_STATIC__?: boolean;
}
