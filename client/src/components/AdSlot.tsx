import { useEffect } from 'react';
import { getAdMode, getAdsenseClientId, getAdsenseSlot } from '../services/adService';

interface AdSlotProps {
  position: 'top' | 'bottom';
}

export function AdSlot({ position }: AdSlotProps) {
  const mode = getAdMode();
  const client = getAdsenseClientId();
  const slot = getAdsenseSlot(position);
  const configured = mode === 'adsense' && Boolean(client) && Boolean(slot);
  const minHeight = position === 'top' ? 'min-h-[90px]' : 'min-h-[50px]';

  useEffect(() => {
    if (!configured) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers and missing fills should never break the game.
    }
  }, [configured]);

  return (
    <aside className={`w-full ${configured ? 'mt-4' : ''}`} aria-label="Advertisement">
      <div className={`w-full ${minHeight}`}>
        {configured ? (
          <>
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
          </>
        ) : (
          <div
            className={`flex ${minHeight} w-full items-center justify-between border border-dashed border-slate-300 bg-white/60 px-3 py-2`}
          >
            <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Ad slot // {position}
            </span>
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.16em] text-slate-300 sm:block">
              Sponsor the porta-potty fund
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-slate-300 sm:hidden">
              Mock inventory
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
