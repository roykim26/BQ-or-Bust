import { describe, expect, it } from 'vitest';
import { isAdSlotConfigured } from './adService';

/**
 * The audit's P0-2 was a "Mock inventory" placeholder occupying the first
 * screen. R-02 removed it by rendering nothing when no ad is configured. This
 * suite pins the rule down so a future "just make it look busy" change cannot
 * quietly bring the empty frame back.
 */
describe('isAdSlotConfigured', () => {
  it('is false by default: no AdSense mode means no ad and no space', () => {
    expect(isAdSlotConfigured('mock', '', '')).toBe(false);
    expect(isAdSlotConfigured('mock', 'ca-pub-1234567890123456', '1234567890')).toBe(false);
  });

  it('is false when the mode is right but ids are missing', () => {
    expect(isAdSlotConfigured('adsense', '', '')).toBe(false);
    expect(isAdSlotConfigured('adsense', 'ca-pub-1234567890123456', '')).toBe(false);
    expect(isAdSlotConfigured('adsense', '', '1234567890')).toBe(false);
  });

  it('treats whitespace-only ids as missing', () => {
    expect(isAdSlotConfigured('adsense', '   ', '   ')).toBe(false);
    expect(isAdSlotConfigured('adsense', 'ca-pub-1', '\t\n')).toBe(false);
  });

  it('is true only when mode, client id and slot id are all present', () => {
    expect(isAdSlotConfigured('adsense', 'ca-pub-1234567890123456', '1234567890')).toBe(true);
  });
});
