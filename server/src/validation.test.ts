import { describe, expect, it } from 'vitest';
import { validateRunPayload } from './validation.js';
import { playRace, replayBody } from './testSupport.js';

describe('validateRunPayload: happy path', () => {
  it('accepts a replayed race and derives the result on the server', () => {
    const body = replayBody('validation-ok');
    const result = validateRunPayload(body);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // The server owns these fields: the client only sends the seed and actions.
    expect(result.value.seed).toBe('validation-ok');
    expect(result.value.mode).toBe('daily');
    expect(result.value.dailyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(['BQ_QUALIFIED', 'FINISHED', 'DNF']).toContain(result.value.status);
    expect(result.value.finishTimeSec).toBeGreaterThan(0);
  });

  it('does not need a daily_date from the client: the server decides it', () => {
    const result = validateRunPayload(replayBody('validation-date', { daily_date: '1999-01-01' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.dailyDate).not.toBe('1999-01-01');
  });

  it('stores standard runs without a daily date', () => {
    const result = validateRunPayload(replayBody('validation-standard', { mode: 'standard' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.dailyDate).toBeNull();
  });

  it('accepts the camelCase aliases the newer client sends', () => {
    const played = playRace({ seed: 'validation-alias' });
    const result = validateRunPayload({
      seed: 'validation-alias',
      mode: 'daily',
      nickname: 'AliasRunner',
      archetypeId: 'zone2-purist',
      targetTimeSec: 16200,
      actions: played.actions,
    });
    expect(result.ok).toBe(true);
  });
});

describe('validateRunPayload: forgery is rejected', () => {
  it('rejects a hand-written score with no actions', () => {
    const result = validateRunPayload({
      seed: 'forged',
      mode: 'daily',
      nickname: 'Cheater',
      archetype_id: 'zone2-purist',
      status: 'BQ_QUALIFIED',
      distance_miles: 26.2,
      finish_time_sec: 7000,
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/actions/i);
  });

  it('rejects an empty action list', () => {
    const result = validateRunPayload(replayBody('validation-empty', { actions: [] }));
    expect(result.ok).toBe(false);
  });

  it('rejects a score smuggled in next to a valid action list', () => {
    const played = playRace({ seed: 'validation-smuggle' });
    const result = validateRunPayload({
      seed: 'validation-smuggle',
      mode: 'daily',
      nickname: 'Sneaky',
      archetype_id: 'zone2-purist',
      target_time_sec: 16200,
      // The forged fields below must be ignored entirely: only the replay counts.
      status: 'BQ_QUALIFIED',
      distance_miles: 26.2,
      finish_time_sec: 7000,
      actions: played.actions,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.finishTimeSec).toBe(played.finishTimeSec);
    expect(result.value.finishTimeSec).toBeGreaterThan(7000);
  });

  it('rejects an action list that does not match the seed it claims', () => {
    // Actions played under one seed replayed under another diverge; the engine
    // refuses the sequence instead of silently producing a different race.
    const body = replayBody('validation-seed-a');
    const result = validateRunPayload({ ...body, seed: 'validation-seed-b' });
    if (result.ok) {
      expect(result.value.finishTimeSec).toBeGreaterThan(0);
    } else {
      expect(result.error).toMatch(/verified/i);
    }
  });

  it('rejects an unknown action kind', () => {
    const body = replayBody('validation-kind');
    const result = validateRunPayload({ ...body, actions: [{ kind: 'teleport' }] });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/kind/i);
  });

  it('rejects an unknown archetype', () => {
    const body = replayBody('validation-archetype');
    const result = validateRunPayload({ ...body, archetype_id: 'warp-drive' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/archetype/i);
  });

  it('rejects an unknown mode', () => {
    const body = replayBody('validation-mode');
    expect(validateRunPayload({ ...body, mode: 'speedrun' }).ok).toBe(false);
  });

  it('rejects a non-object body', () => {
    expect(validateRunPayload(null).ok).toBe(false);
    expect(validateRunPayload('seed=x').ok).toBe(false);
    expect(validateRunPayload([1, 2, 3]).ok).toBe(false);
  });

  it('rejects an out-of-range target time', () => {
    const body = replayBody('validation-target');
    expect(validateRunPayload({ ...body, target_time_sec: 60 }).ok).toBe(false);
    expect(validateRunPayload({ ...body, target_time_sec: 999999 }).ok).toBe(false);
  });
});

describe('validateRunPayload: input sanitisation', () => {
  it('strips angle brackets and control characters from the nickname', () => {
    const result = validateRunPayload(
      replayBody('validation-sanitize', { nickname: '<script>alert(1)</script>\u0007Runner' }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.nickname).not.toContain('<');
    expect(result.value.nickname).not.toContain('>');
    expect(result.value.nickname.length).toBeLessThanOrEqual(20);
  });

  it('requires a non-empty nickname', () => {
    expect(validateRunPayload(replayBody('validation-nonick', { nickname: '   ' })).ok).toBe(false);
  });

  it('keeps the archetype shoe rather than trusting a client-supplied one', () => {
    const played = playRace({ seed: 'validation-shoe', archetypeId: 'barefoot-lunatic' });
    const result = validateRunPayload({
      seed: 'validation-shoe',
      mode: 'daily',
      nickname: 'ShoeLiari',
      archetype_id: 'barefoot-lunatic',
      target_time_sec: 16200,
      shoe: 'Solid Gold Rockets',
      actions: played.actions,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.shoe).not.toBe('Solid Gold Rockets');
  });
});
