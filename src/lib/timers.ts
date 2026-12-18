// Pure helpers for the timers page (FEATURE-071). Time is always worked out from timestamps, never by counting ticks.

/** Longest countdown: 99 hours, 59 minutes, 59 seconds. */
export const MAX_COUNTDOWN_MS = ((99 * 60 + 59) * 60 + 59) * 1000;

export type DurationResult = { ok: true; ms: number } | { ok: false; error: string };

const wholeNumber = (s: string): number | null => {
  const t = s.trim();
  if (t === '') return 0;
  return /^\d{1,6}$/.test(t) ? Number(t) : null;
};

/** Hours, minutes and seconds typed as text -> milliseconds, or the reason it cannot be used. */
export function parseDuration(h: string, m: string, s: string): DurationResult {
  const parts = [wholeNumber(h), wholeNumber(m), wholeNumber(s)];
  if (parts.some((p) => p === null)) return { ok: false, error: 'Use whole numbers of 0 or more.' };
  const [hh, mm, ss] = parts as number[];
  const ms = ((hh * 60 + mm) * 60 + ss) * 1000;
  if (ms > MAX_COUNTDOWN_MS) return { ok: false, error: 'The longest time is 99:59:59.' };
  return { ok: true, ms };
}

/** Time left, given the time already banked and the clock reading when the current run began. Never below 0. */
export function elapsedMs(banked: number, startedAt: number | null, now: number): number {
  return banked + (startedAt === null ? 0 : Math.max(0, now - startedAt));
}
export const remainingMs = (totalMs: number, elapsed: number) => Math.max(0, totalMs - elapsed);

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** HH:MM:SS (hours grow past two digits only if they have to). A countdown rounds UP so it shows 00:00:01 until it truly ends. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
}

/** HH:MM:SS.cc for the stopwatch: rounds DOWN to hundredths of a second. */
export function formatStopwatch(ms: number): string {
  const cs = Math.floor(Math.max(0, ms) / 10);
  const total = Math.floor(cs / 100);
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}.${pad(cs % 100)}`;
}

export interface Lap { n: number; split: number; total: number }
/** Adds a lap: its split is the time since the previous lap (or since the start). */
export function addLap(laps: Lap[], total: number): Lap[] {
  const prev = laps.length ? laps[laps.length - 1].total : 0;
  return [...laps, { n: laps.length + 1, split: Math.max(0, total - prev), total }];
}

export type PomodoroKind = 'work' | 'short' | 'long';
export interface PomodoroSettings { workMin: number; shortMin: number; longMin: number; rounds: number }
export const POMODORO_DEFAULTS: PomodoroSettings = { workMin: 25, shortMin: 5, longMin: 15, rounds: 4 };
export const POMODORO_LABELS: Record<PomodoroKind, string> = { work: 'Work', short: 'Short break', long: 'Long break' };

/** One full cycle: work, short break, work, short break ... then the last work period is followed by the long break. */
export function pomodoroCycle(s: PomodoroSettings): Array<{ kind: PomodoroKind; round: number; ms: number }> {
  const out: Array<{ kind: PomodoroKind; round: number; ms: number }> = [];
  for (let r = 1; r <= s.rounds; r++) {
    out.push({ kind: 'work', round: r, ms: s.workMin * 60_000 });
    out.push(r === s.rounds ? { kind: 'long', round: r, ms: s.longMin * 60_000 } : { kind: 'short', round: r, ms: s.shortMin * 60_000 });
  }
  return out;
}

export interface PomodoroPoint { index: number; kind: PomodoroKind; round: number; phaseMs: number; remaining: number }
/** Which phase a pomodoro is in after `elapsed` ms of running; the cycle repeats forever. */
export function pomodoroAt(elapsed: number, s: PomodoroSettings): PomodoroPoint {
  const cycle = pomodoroCycle(s);
  const length = cycle.reduce((a, p) => a + p.ms, 0);
  const into = Math.max(0, elapsed);
  const laps = Math.floor(into / length);
  let left = into - laps * length;
  for (let i = 0; i < cycle.length; i++) {
    if (left < cycle[i].ms) return { index: laps * cycle.length + i, kind: cycle[i].kind, round: cycle[i].round, phaseMs: cycle[i].ms, remaining: cycle[i].ms - left };
    left -= cycle[i].ms;
  }
  /* unreachable: left < length by construction */
  const last = cycle[cycle.length - 1];
  return { index: laps * cycle.length + cycle.length - 1, kind: last.kind, round: last.round, phaseMs: last.ms, remaining: 0 };
}

/** A whole number of minutes from 1 to 999, or null. */
export function parseMinutes(v: string): number | null {
  const t = v.trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 ? n : null;
}

/** The page title while a timer runs, e.g. "04:59 · Work | SizeTune". */
export function runningTitle(clock: string, label: string, base: string): string {
  return `${clock} · ${label} | ${base}`;
}
