import { useEffect, useRef, useState } from 'preact/hooks';
import {
  POMODORO_DEFAULTS, POMODORO_LABELS, addLap, elapsedMs, formatCountdown, formatStopwatch, parseDuration, parseMinutes,
  pomodoroAt, remainingMs, runningTitle, type Lap, type PomodoroSettings,
} from '../lib/timers';
import { beep, prepareBeep } from '../lib/beep';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';

type TabId = 'countdown' | 'pomodoro' | 'stopwatch';
const TABS: Array<[TabId, string]> = [['countdown', 'Countdown'], ['pomodoro', 'Pomodoro'], ['stopwatch', 'Stopwatch']];

/** Time run so far, from timestamps: pause banks it, start begins a new run. Re-renders on a timer only while running. */
function useRunner(tickMs: number) {
  const [banked, setBanked] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(performance.now()), tickMs);
    return () => clearInterval(id);
  }, [startedAt, tickMs]);
  useEffect(() => {
    if (startedAt === null) return;
    const refresh = () => setNow(performance.now());
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [startedAt]);
  const running = startedAt !== null;
  return {
    running,
    elapsed: elapsedMs(banked, startedAt, now),
    /** Exact time run at this instant (not the last tick), for lap marks. */
    readNow: () => elapsedMs(banked, startedAt, performance.now()),
    start: () => { const t = performance.now(); setNow(t); setStartedAt(t); },
    pause: () => { setBanked(elapsedMs(banked, startedAt, performance.now())); setStartedAt(null); },
    /** Stop at an exact elapsed value (used when a timer ends, so the readout does not overshoot). */
    stopAt: (ms: number) => { setBanked(ms); setStartedAt(null); },
    reset: () => { setBanked(0); setStartedAt(null); },
  };
}

const minuteText = (ms: number) => { const m = Math.ceil(ms / 60_000); return `${m} minute${m === 1 ? '' : 's'} left`; };

export default function TimerTools() {
  const [tab, setTab] = useState<TabId>('countdown');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [muted, setMuted] = useState(false);
  const ring = () => { if (!muted) beep(); };

  // Countdown
  const [h, setH] = useState('0'); const [m, setM] = useState('5'); const [s, setS] = useState('0');
  const cd = useRunner(200);
  const dur = parseDuration(h, m, s);
  const cdTotal = dur.ok ? dur.ms : 0;
  const cdLeft = remainingMs(cdTotal, cd.elapsed);
  const [cdDone, setCdDone] = useState(false);
  useEffect(() => {
    if (cd.running && cdLeft <= 0) { cd.stopAt(cdTotal); setCdDone(true); ring(); }
  }, [cd.running, cdLeft]);
  const cdIdle = !cd.running && cd.elapsed === 0 && !cdDone;
  const cdState = cdDone ? 'finished' : cd.running ? 'running' : cd.elapsed > 0 ? 'paused' : 'idle';

  // Pomodoro
  const [cfg, setCfg] = useState({ work: String(POMODORO_DEFAULTS.workMin), short: String(POMODORO_DEFAULTS.shortMin), long: String(POMODORO_DEFAULTS.longMin) });
  const mins = { work: parseMinutes(cfg.work), short: parseMinutes(cfg.short), long: parseMinutes(cfg.long) };
  const cfgOk = mins.work !== null && mins.short !== null && mins.long !== null;
  const settings: PomodoroSettings = { workMin: mins.work ?? POMODORO_DEFAULTS.workMin, shortMin: mins.short ?? POMODORO_DEFAULTS.shortMin, longMin: mins.long ?? POMODORO_DEFAULTS.longMin, rounds: POMODORO_DEFAULTS.rounds };
  const pm = useRunner(250);
  const point = pomodoroAt(pm.elapsed, settings);
  const pmStarted = pm.running || pm.elapsed > 0;
  const lastPhase = useRef(0);
  useEffect(() => {
    if (!pm.running) { lastPhase.current = point.index; return; }
    if (point.index !== lastPhase.current) { lastPhase.current = point.index; ring(); }
  }, [pm.running, point.index]);

  // Stopwatch
  const sw = useRunner(50);
  const [laps, setLaps] = useState<Lap[]>([]);

  // Page title while a countdown or pomodoro runs
  const baseTitle = useRef('');
  useEffect(() => { baseTitle.current = document.title; return () => { document.title = baseTitle.current; }; }, []);
  const runningLabel = cd.running ? runningTitle(formatCountdown(cdLeft), 'Countdown', 'SizeTune')
    : pm.running ? runningTitle(formatCountdown(point.remaining), POMODORO_LABELS[point.kind], 'SizeTune') : null;
  useEffect(() => { document.title = runningLabel ?? baseTitle.current; }, [runningLabel]);

  // Screen reader announcements: once a minute while running, and when something ends
  const cdNote = cdDone ? 'Time is up' : cd.running ? minuteText(cdLeft) : '';
  const pmNote = pm.running ? `${POMODORO_LABELS[point.kind]}, ${minuteText(point.remaining)}` : '';

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i + TABS.length - 1) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setTab(TABS[to][0]);
    tabRefs.current[TABS[to][0]]?.focus();
  };

  const numField = (id: string, label: string, value: string, set: (v: string) => void, disabled: boolean) => (
    <div className="w-24">
      <label htmlFor={id} className={labelCls}>{label}</label>
      <input id={id} data-testid={id} type="text" inputMode="numeric" autoComplete="off" disabled={disabled} className={inputCls} value={value} onInput={(e) => set((e.target as HTMLInputElement).value)} />
    </div>
  );

  const countdownPanel = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {numField('cd-h', 'Hours', h, setH, !cdIdle)}
        {numField('cd-m', 'Minutes', m, setM, !cdIdle)}
        {numField('cd-s', 'Seconds', s, setS, !cdIdle)}
      </div>
      {!dur.ok && <p className={errCls} data-testid="cd-error">{dur.error}</p>}
      {dur.ok && dur.ms === 0 && cdIdle && <p className={hintCls} data-testid="cd-hint">Set a time above zero</p>}
      <p role="timer" aria-label="Time left" className="text-center font-mono text-6xl font-semibold tabular-nums text-slate-950 sm:text-7xl" data-testid="cd-readout" data-state={cdState}>
        {formatCountdown(cdIdle ? cdTotal : cdLeft)}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {cd.running
          ? <button type="button" className={btnPrimary} data-testid="cd-pause" onClick={cd.pause}>Pause</button>
          : <button type="button" className={btnPrimary} data-testid="cd-start" disabled={!dur.ok || cdTotal === 0 || cdDone} onClick={() => { prepareBeep(); cd.start(); }}>Start</button>}
        <button type="button" className={btnSecondary} data-testid="cd-reset" disabled={cdIdle} onClick={() => { cd.reset(); setCdDone(false); }}>Reset</button>
      </div>
    </div>
  );

  const pomodoroPanel = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {numField('pm-work', 'Work (minutes)', cfg.work, (v) => setCfg({ ...cfg, work: v }), pmStarted)}
        {numField('pm-short', 'Short break (minutes)', cfg.short, (v) => setCfg({ ...cfg, short: v }), pmStarted)}
        {numField('pm-long', 'Long break (minutes)', cfg.long, (v) => setCfg({ ...cfg, long: v }), pmStarted)}
      </div>
      {!cfgOk && <p className={errCls} data-testid="pm-error">Each length must be a whole number of minutes from 1 to 999.</p>}
      <p className="text-center text-lg font-semibold text-slate-900" data-testid="pm-label">
        {POMODORO_LABELS[point.kind]} <span className="font-normal text-slate-700">(round {point.round} of {POMODORO_DEFAULTS.rounds})</span>
      </p>
      <p role="timer" aria-label="Time left in this phase" className="text-center font-mono text-6xl font-semibold tabular-nums text-slate-950 sm:text-7xl" data-testid="pm-readout">
        {formatCountdown(point.remaining)}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {pm.running
          ? <button type="button" className={btnPrimary} data-testid="pm-pause" onClick={pm.pause}>Pause</button>
          : <button type="button" className={btnPrimary} data-testid="pm-start" disabled={!cfgOk} onClick={() => { prepareBeep(); pm.start(); }}>Start</button>}
        <button type="button" className={btnSecondary} data-testid="pm-reset" disabled={!pmStarted} onClick={pm.reset}>Reset</button>
      </div>
    </div>
  );

  const lap = () => setLaps(addLap(laps, sw.readNow()));
  const stopwatchPanel = (
    <div className="space-y-4">
      <p role="timer" aria-label="Elapsed time" className="text-center font-mono text-5xl font-semibold tabular-nums text-slate-950 sm:text-7xl" data-testid="sw-readout">{formatStopwatch(sw.elapsed)}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {sw.running
          ? <button type="button" className={btnPrimary} data-testid="sw-stop" onClick={sw.pause}>Stop</button>
          : <button type="button" className={btnPrimary} data-testid="sw-start" onClick={sw.start}>Start</button>}
        <button type="button" className={btnSecondary} data-testid="sw-lap" disabled={!sw.running} onClick={lap}>Lap</button>
        <button type="button" className={btnSecondary} data-testid="sw-reset" disabled={sw.elapsed === 0 && !sw.running && laps.length === 0} onClick={() => { sw.reset(); setLaps([]); }}>Reset</button>
      </div>
      {laps.length > 0 && (
        <table className="w-full text-left text-base" data-testid="sw-laps">
          <caption className="sr-only">Laps</caption>
          <thead><tr className="border-b border-slate-300 text-sm text-slate-700"><th scope="col" className="py-1">Lap</th><th scope="col">Split</th><th scope="col">Total</th></tr></thead>
          <tbody className="font-mono tabular-nums">
            {laps.map((l) => <tr key={l.n} className="border-b border-slate-200" data-testid="sw-lap-row"><th scope="row" className="py-1 font-sans font-medium">{l.n}</th><td>{formatStopwatch(l.split)}</td><td>{formatStopwatch(l.total)}</td></tr>)}
          </tbody>
        </table>
      )}
    </div>
  );

  const panel = tab === 'countdown' ? countdownPanel : tab === 'pomodoro' ? pomodoroPanel : stopwatchPanel;

  return (
    <section data-testid="tool" aria-label="Timers" className={`${panelCls} space-y-5`}>
      {cdDone && <p className="rounded-xl border border-teal-700 bg-teal-50 p-3 text-center text-xl font-semibold text-teal-900" data-testid="cd-done">Time is up</p>}
      <div role="status" className="sr-only" data-testid="cd-live">{cdNote}</div>
      <div role="status" className="sr-only" data-testid="pm-live">{pmNote}</div>
      <div role="tablist" aria-label="Timers" className="flex flex-wrap gap-2">
        {TABS.map(([id, label], i) => (
          <button
            key={id} type="button" role="tab" id={`timer-tab-${id}`} data-testid={`tab-${id}`} aria-selected={tab === id} aria-controls="timer-panel"
            tabIndex={tab === id ? 0 : -1} ref={(el) => { tabRefs.current[id] = el; }}
            className={tab === id ? btnToggleOn : btnToggleOff} onClick={() => setTab(id)} onKeyDown={(e) => onTabKey(e, i)}
          >{label}</button>
        ))}
      </div>
      <div role="tabpanel" id="timer-panel" aria-labelledby={`timer-tab-${tab}`} data-testid="timer-panel">{panel}</div>
      <label className="flex min-h-11 items-center gap-2 text-base text-slate-900">
        <input type="checkbox" data-testid="mute" className="size-5" checked={muted} onChange={(e) => setMuted((e.target as HTMLInputElement).checked)} />
        Mute the beep
      </label>
      <p className={hintCls}>Timers are not saved. If you close or reload this page, a running timer is gone.</p>
    </section>
  );
}
