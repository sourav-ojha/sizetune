import { describe, it, expect } from 'vitest';
import { parseDuration, elapsedMs, remainingMs, formatCountdown, formatStopwatch, addLap, pomodoroAt, pomodoroCycle, POMODORO_DEFAULTS, parseMinutes, MAX_COUNTDOWN_MS } from '../src/lib/timers';
import { NOTE_KEY, NOTE_LIMIT, clampNote, loadNote, saveNote, clearNote } from '../src/lib/notepad';

describe('countdown maths (AC-3, AC-7)', () => {
  it('00:00:03 reaches 0 after 3 seconds and shows 00:00:00', () => {
    const d = parseDuration('0', '0', '3');
    expect(d).toEqual({ ok: true, ms: 3000 });
    const left = remainingMs(3000, elapsedMs(0, 1000, 4000));
    expect(left).toBe(0);
    expect(formatCountdown(left)).toBe('00:00:00');
  });
  it('a 60 second timer whose clock jumps 60 seconds is at 0, not 59 (timestamps, not ticks)', () => {
    expect(remainingMs(60_000, elapsedMs(0, 5000, 5000 + 60_000))).toBe(0);
    expect(remainingMs(60_000, elapsedMs(0, 5000, 5000 + 90_000))).toBe(0); // never negative
  });
  it('paused time is banked and a later run continues from it', () => {
    const banked = elapsedMs(0, 0, 1500); // ran 1.5 s, then paused
    expect(remainingMs(10_000, elapsedMs(banked, 9000, 9500))).toBe(8000);
  });
  it('a clock that steps backwards cannot add time', () => expect(elapsedMs(1000, 5000, 4000)).toBe(1000));
  it('rounds the readout up so it never shows 0 while time remains', () => {
    expect(formatCountdown(1)).toBe('00:00:01');
    expect(formatCountdown(61_000)).toBe('00:01:01');
    expect(formatCountdown(MAX_COUNTDOWN_MS)).toBe('99:59:59');
  });
});

describe('parseDuration edge cases (FR-3, section 11)', () => {
  it.each([['', '', '', 0], ['1', '2', '3', 3723_000], ['0', '90', '0', 5400_000], [' 2 ', '', '', 7200_000]] as const)('%s:%s:%s', (h, m, s, ms) => expect(parseDuration(h, m, s)).toEqual({ ok: true, ms }));
  it('accepts exactly 99:59:59 and rejects anything above it', () => {
    expect(parseDuration('99', '59', '59')).toEqual({ ok: true, ms: MAX_COUNTDOWN_MS });
    expect(parseDuration('100', '0', '0')).toMatchObject({ ok: false, error: expect.stringContaining('99:59:59') });
    expect(parseDuration('0', '0', '360000')).toMatchObject({ ok: false });
  });
  it.each(['-1', '1.5', 'abc', '1e3'])('rejects %s', (bad) => expect(parseDuration(bad, '0', '0').ok).toBe(false));
});

describe('stopwatch and laps (AC-6)', () => {
  it('shows hundredths, rounded down', () => {
    expect(formatStopwatch(0)).toBe('00:00:00.00');
    expect(formatStopwatch(61_239)).toBe('00:01:01.23');
    expect(formatStopwatch(3_600_009)).toBe('01:00:00.00');
  });
  it('two laps are listed in order with split and total', () => {
    const laps = addLap(addLap([], 1500), 4000);
    expect(laps).toEqual([{ n: 1, split: 1500, total: 1500 }, { n: 2, split: 2500, total: 4000 }]);
  });
});

describe('pomodoro phases (AC-5)', () => {
  const MIN = 60_000;
  const d = POMODORO_DEFAULTS;
  it('starts with 25 minutes of work', () => expect(pomodoroAt(0, d)).toMatchObject({ kind: 'work', round: 1, remaining: 25 * MIN }));
  it('after the first work phase a 5 minute short break starts', () => expect(pomodoroAt(25 * MIN, d)).toMatchObject({ kind: 'short', phaseMs: 5 * MIN, remaining: 5 * MIN }));
  it('the break ends and work round 2 begins', () => expect(pomodoroAt(30 * MIN, d)).toMatchObject({ kind: 'work', round: 2 }));
  it('after the fourth work phase the break is the 15 minute long one', () => {
    const fourthWorkEnds = 3 * 30 * MIN + 25 * MIN;
    expect(pomodoroAt(fourthWorkEnds - 1, d)).toMatchObject({ kind: 'work', round: 4 });
    expect(pomodoroAt(fourthWorkEnds, d)).toMatchObject({ kind: 'long', phaseMs: 15 * MIN });
  });
  it('then the cycle starts again with the phase index still rising', () => {
    const cycleMs = pomodoroCycle(d).reduce((a, p) => a + p.ms, 0);
    expect(cycleMs).toBe(4 * 25 * MIN + 3 * 5 * MIN + 15 * MIN);
    expect(pomodoroAt(cycleMs, d)).toMatchObject({ kind: 'work', round: 1, index: 8 });
  });
  it('edited lengths are used, and a big clock jump lands in the right phase', () => {
    const s = { workMin: 1, shortMin: 2, longMin: 3, rounds: 2 };
    expect(pomodoroAt(60_000, s)).toMatchObject({ kind: 'short', remaining: 120_000 });
    expect(pomodoroAt(60_000 + 120_000 + 60_000, s)).toMatchObject({ kind: 'long', remaining: 180_000 });
  });
  it('parseMinutes takes 1 to 999 only', () => {
    expect(parseMinutes('25')).toBe(25);
    for (const bad of ['0', '', '1000', '2.5', '-3', 'x']) expect(parseMinutes(bad)).toBeNull();
  });
});

describe('notepad storage rules (FR-2, FR-8, section 12)', () => {
  const fake = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('saves under the one key, loads it back and clearing removes the key', () => {
    const s = fake();
    expect(saveNote(s, 'buy milk')).toBe(true);
    expect([...s.m.keys()]).toEqual([NOTE_KEY]);
    expect(loadNote(s)).toBe('buy milk');
    expect(clearNote(s)).toBe(true);
    expect(s.m.size).toBe(0);
    expect(loadNote(s)).toBe('');
  });
  it('a missing, blocked or full store reports failure instead of throwing', () => {
    expect(saveNote(null, 'x')).toBe(false);
    expect(loadNote(null)).toBe('');
    const full = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => { throw new Error('blocked'); } };
    expect(saveNote(full, 'x')).toBe(false);
    expect(loadNote(full)).toBe('');
    expect(clearNote(full)).toBe(false);
  });
  it('text over the limit is cut to the limit when saved and loaded', () => {
    const s = fake();
    saveNote(s, 'a'.repeat(NOTE_LIMIT + 50));
    expect(s.m.get(NOTE_KEY)!.length).toBe(NOTE_LIMIT);
    expect(clampNote('b'.repeat(NOTE_LIMIT + 1)).length).toBe(NOTE_LIMIT);
  });
});
