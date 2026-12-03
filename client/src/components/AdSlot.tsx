import { useEffect } from 'react';
import { getAdMode, getAdsenseClientId, getAdsenseSlot, isAdSlotConfigured } from '../services/adService';

interface AdSlotProps {
  position: 'top' | 'bottom';
}

/**
 * Renders an AdSense unit when one is actually configured.
 *
 * When it is not (the default deploy), this returns `null` instead of the old
 * dashed "AD SLOT // TOP · MOCK INVENTORY · Sponsor the porta-potty fund"
 * placeholder. That placeholder sat directly under the H1 on a 390x844 first
 * screen, so every cold visitor's first impression was "this site is not
 * finished". No ad configured means no visual space, not a mock frame.
 */
export function AdSlot({ position }: AdSlotProps) {
  const mode = getAdMode();
  const client = getAdsenseClientId();
  const slot = getAdsenseSlot(position);
  const configured = isAdSlotConfigured(mode, client, slot);
  const minHeight = position === 'top' ? 'min-h-[90px]' : 'min-h-[50px]';

  useEffect(() => {
    if (!configured) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers and missing fills should never break the game.
    }
  }, [configured]);

  if (!configured) return null;

  return (
    <aside className="mt-4 w-full" aria-label="Advertisement">
      <div className={`w-full ${minHeight}`}>
        <span className="mb-1 block font-mono text-[8px] font-semibold uppercase tracking-[0.24em] text-slate-400">
          Advertisement
        </span>
        <ins
          className="adsbygoogle block w-full"
          style={{ display: 'block' }}
          data-ad-client={client}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
