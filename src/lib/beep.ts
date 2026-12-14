// A short generated tone through the Web Audio API (no audio file). Every failure is silent: the visible message still shows.
let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx ??= new Ctor();
    return ctx;
  } catch { return null; }
}

/** Call from a click so the browser's autoplay rules let a later beep through. */
export function prepareBeep(): void {
  try { void context()?.resume().catch(() => {}); } catch { /* no audio: nothing to prepare */ }
}

export function beep(): void {
  try {
    const c = context();
    if (!c) return;
    void c.resume().catch(() => {});
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, c.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.5);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.55);
  } catch { /* blocked or unavailable: stay silent */ }
}
