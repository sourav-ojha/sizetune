import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  STYLES, MAX_INPUT, USERNAME_CAP_RANGE, BIO_LIMITS, applyStyle, clampInput, emojiLetters, usernameIdeas, bioLines, bioCount,
  type EmojiKind, type BioFields,
} from '../lib/fancytext';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';

const fmt = (n: number) => n.toLocaleString('en-US');

type Mode = 'fancy' | 'emoji' | 'username' | 'bio';
const MODES: Array<[Mode, string]> = [['fancy', 'Fancy text'], ['emoji', 'Emoji letters'], ['username', 'Username ideas'], ['bio', 'Bio ideas']];
const EMOJI_KINDS: Array<[EmojiKind, string]> = [['regional', 'Regional letters'], ['squared', 'Squared'], ['circled', 'Circled']];
const WEAK_NOTE = 'may not be readable aloud';

/** Fancy Unicode text, emoji letters, username ideas and bio lines. Everything is worked out in the page: the text is never stored or sent. */
export default function FancyTextTool() {
  const [mode, setMode] = useState<Mode>('fancy');
  const [raw, setRaw] = useState('');
  const [kind, setKind] = useState<EmojiKind>('regional');
  const [keywords, setKeywords] = useState('');
  const [cap, setCap] = useState(String(USERNAME_CAP_RANGE.default));
  const [fields, setFields] = useState<BioFields>({ name: '', work: '', interest: '', place: '' });
  const [platform, setPlatform] = useState(BIO_LIMITS[0].id);
  const [bio, setBio] = useState('');
  const [status, setStatus] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [manual, setManual] = useState('');
  const manualRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (manual) { manualRef.current?.focus(); manualRef.current?.select(); } }, [manual]);

  const switchMode = (m: Mode) => { setMode(m); setStatus(''); setCopiedId(''); setManual(''); };

  /** Copies through a throwaway selected textarea. If the browser refuses, the text is shown selected for the keyboard. */
  const copy = (id: string, label: string, text: string) => {
    if (!text) return;
    const back = document.activeElement as HTMLElement | null;
    const ta = document.createElement('textarea');
    ta.value = text; ta.readOnly = true; ta.tabIndex = -1; ta.className = 'sr-only'; ta.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ta);
    ta.focus({ preventScroll: true }); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    back?.focus?.({ preventScroll: true });
    if (ok) { setManual(''); setCopiedId(id); setStatus(`Copied ${label}.`); }
    else { setCopiedId(''); setManual(text); setStatus('This browser blocked copying. The text is selected below: press Ctrl+C, or Cmd+C on a Mac.'); }
  };

  const clamped = useMemo(() => clampInput(raw), [raw]);
  const text = clamped.text.trim() === '' ? '' : clamped.text;
  const rows = useMemo(() => (text ? STYLES.map((s) => ({ ...s, out: applyStyle(text, s.id) })) : []), [text]);
  const emoji = useMemo(() => emojiLetters(text, kind), [text, kind]);
  const capN = Math.min(USERNAME_CAP_RANGE.max, Math.max(USERNAME_CAP_RANGE.min, Math.floor(Number(cap)) || USERNAME_CAP_RANGE.default));
  const ideas = useMemo(() => usernameIdeas(keywords, capN), [keywords, capN]);
  const lines = useMemo(() => bioLines(fields), [fields]);
  const plat = BIO_LIMITS.find((p) => p.id === platform) ?? BIO_LIMITS[0];
  const count = bioCount(bio, plat.limit);
  const preview = [...text].slice(0, 60).join('');

  const statusEl = <p role="status" aria-live="polite" data-testid="status" className={`${hintCls} min-h-5`}>{status}</p>;
  const manualEl = manual ? (
    <div>
      <label htmlFor="manual-copy" className={labelCls}>Text to copy by hand</label>
      <textarea id="manual-copy" ref={manualRef} data-testid="manual-copy" rows={3} readOnly className={`${inputCls} resize-y bg-slate-50`} value={manual} />
    </div>
  ) : null;
  const textInput = (
    <div>
      <label htmlFor="fancy-in" className={labelCls}>Your text</label>
      <textarea id="fancy-in" data-testid="fancy-in" rows={2} className={`${inputCls} resize-y`} value={raw} spellcheck={false} onInput={(e) => setRaw((e.target as HTMLTextAreaElement).value)} />
      <p className={hintCls}>Styles change Latin letters and digits. Accents, other scripts and emoji are kept as they are. Up to {fmt(MAX_INPUT)} characters.</p>
      {clamped.cut && <p className={hintCls} data-testid="fancy-cut">Only the first {fmt(MAX_INPUT)} characters are used.</p>}
    </div>
  );
  const a11yNote = (
    <p data-testid="a11y-note" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-slate-900">
      <strong>Use sparingly.</strong> Styled text is made of special symbols, not fonts. Screen readers may read it letter by letter or skip it, and some phones and apps
      show empty boxes instead. Do not use it for names, prices, dates or anything people must be able to read. These styles are for decoration, not for imitating other people or brands.
    </p>
  );

  return (
    <section data-testid="tool" aria-label="Fancy text generator" className={`${panelCls} space-y-6 lg:p-8`}>
      <fieldset className={fieldsetCls}>
        <legend className={legendCls}>What do you want to make?</legend>
        <div className="flex flex-wrap gap-2">
          {MODES.map(([m, label]) => (
            <button key={m} type="button" data-testid={`mode-${m}`} aria-pressed={mode === m} className={mode === m ? btnToggleOn : btnToggleOff} onClick={() => switchMode(m)}>{label}</button>
          ))}
        </div>
      </fieldset>

      {mode === 'fancy' && (
        <div className="space-y-4" data-testid="panel-fancy">
          {textInput}
          {a11yNote}
          {statusEl}
          {!text && <p className={hintCls} data-testid="fancy-empty">Type or paste some text above, for example your name, and every style appears here with its own Copy button.</p>}
          {rows.length > 0 && (
            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200" data-testid="fancy-list">
              {rows.map((r) => (
                <li key={r.id} data-testid={`fancy-row-${r.id}`} className="grid gap-2 p-3 sm:grid-cols-[9rem_1fr_auto] sm:items-center">
                  <span className="text-sm font-medium text-slate-900">
                    {r.label}
                    {r.weak && <span className="block text-xs font-normal text-slate-600">{WEAK_NOTE}</span>}
                  </span>
                  <span role="img" aria-label={`${r.label} style of: ${preview}`} data-testid={`fancy-out-${r.id}`} className="min-w-0 whitespace-pre-wrap break-words text-lg text-slate-950">{r.out}</span>
                  <button type="button" data-testid={`fancy-copy-${r.id}`} aria-label={`Copy ${r.label} text`} className={btnSecondary} onClick={() => copy(r.id, r.label, r.out)}>{copiedId === r.id ? 'Copied' : 'Copy'}</button>
                </li>
              ))}
            </ul>
          )}
          {manualEl}
        </div>
      )}

      {mode === 'emoji' && (
        <div className="space-y-4" data-testid="panel-emoji">
          {textInput}
          <fieldset className={fieldsetCls}>
            <legend className={legendCls}>Letter shape</legend>
            <div className="flex flex-wrap gap-2">
              {EMOJI_KINDS.map(([k, label]) => (
                <button key={k} type="button" data-testid={`emoji-kind-${k}`} aria-pressed={kind === k} className={kind === k ? btnToggleOn : btnToggleOff} onClick={() => setKind(k)}>{label}</button>
              ))}
            </div>
          </fieldset>
          {a11yNote}
          {statusEl}
          {!text ? <p className={hintCls} data-testid="emoji-empty">Type some text above to turn its letters into emoji letters and its digits into keycap digits.</p> : (
            <div>
              <label htmlFor="emoji-out" className={labelCls}>Emoji letters</label>
              <textarea id="emoji-out" data-testid="emoji-out" rows={3} readOnly className={`${inputCls} resize-y bg-slate-50 text-lg`} value={emoji} />
              <div className="mt-2"><button type="button" data-testid="emoji-copy" className={btnPrimary} onClick={() => copy('emoji', 'emoji letters', emoji)}>{copiedId === 'emoji' ? 'Copied' : 'Copy emoji letters'}</button></div>
              <p className={hintCls}>Regional letters sit in a zero-width gap so two neighbours do not merge into a country flag.</p>
            </div>
          )}
          {manualEl}
        </div>
      )}

      {mode === 'username' && (
        <div className="space-y-4" data-testid="panel-username">
          <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
            <div>
              <label htmlFor="user-keywords" className={labelCls}>Your keywords</label>
              <input id="user-keywords" data-testid="user-keywords" type="text" autoComplete="off" placeholder="sky, photo" className={inputCls} value={keywords} onInput={(e) => setKeywords((e.target as HTMLInputElement).value)} />
              <p className={hintCls}>One to five words about you or your page, separated by commas or spaces.</p>
            </div>
            <div>
              <label htmlFor="user-cap" className={labelCls}>Longest name</label>
              <input id="user-cap" data-testid="user-cap" type="number" inputMode="numeric" min={USERNAME_CAP_RANGE.min} max={USERNAME_CAP_RANGE.max} className={inputCls} value={cap} onInput={(e) => setCap((e.target as HTMLInputElement).value)} />
              <p className={hintCls}>{USERNAME_CAP_RANGE.min} to {USERNAME_CAP_RANGE.max} characters.</p>
            </div>
          </div>
          <p data-testid="user-note" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-slate-900">
            These are ideas only. This page does not check whether a name is free on any site or app, so look it up there before you rely on it. Do not pick a name that copies someone else or a brand.
          </p>
          {statusEl}
          {ideas.length === 0 ? <p className={hintCls} data-testid="user-empty">{keywords.trim() ? 'No ideas fit. Raise the longest name, or use Latin letters and digits in your keywords.' : 'Type a word or two above to get ideas.'}</p> : (
            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200" data-testid="user-list">
              {ideas.map((u, i) => (
                <li key={u} data-testid="user-item" className="flex items-center justify-between gap-3 p-3">
                  <span className="min-w-0 break-all font-mono text-base text-slate-950">{u}</span>
                  <button type="button" data-testid={`user-copy-${i}`} aria-label={`Copy ${u}`} className={btnSecondary} onClick={() => copy(`u${i}`, u, u)}>{copiedId === `u${i}` ? 'Copied' : 'Copy'}</button>
                </li>
              ))}
            </ul>
          )}
          {manualEl}
        </div>
      )}

      {mode === 'bio' && (
        <div className="space-y-4" data-testid="panel-bio">
          <div className="grid gap-4 sm:grid-cols-2">
            {([['name', 'Your name', 'Asha'], ['work', 'What you do', 'Photographer'], ['interest', 'Something you like', 'street food'], ['place', 'Where you are', 'Pune']] as const).map(([k, label, ph]) => (
              <div key={k}>
                <label htmlFor={`bio-${k}`} className={labelCls}>{label}</label>
                <input id={`bio-${k}`} data-testid={`bio-${k}`} type="text" autoComplete="off" placeholder={ph} className={inputCls} value={fields[k]} onInput={(e) => setFields({ ...fields, [k]: (e.target as HTMLInputElement).value })} />
              </div>
            ))}
          </div>
          {lines.length === 0 ? <p className={hintCls} data-testid="bio-empty">Fill in a few of the boxes above and short bio lines made from your own words appear here.</p> : (
            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200" data-testid="bio-lines">
              {lines.map((l, i) => (
                <li key={i} className="flex items-center justify-between gap-3 p-3">
                  <span className="min-w-0 break-words text-base text-slate-950" data-testid={`bio-line-${i}`}>{l}</span>
                  <button type="button" data-testid={`bio-use-${i}`} aria-label={`Use this line: ${l}`} className={btnSecondary} onClick={() => setBio(l)}>Use</button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
            <div className="sm:col-span-2">
              <label htmlFor="bio-text" className={labelCls}>Your bio</label>
              <textarea id="bio-text" data-testid="bio-text" rows={3} className={`${inputCls} resize-y`} value={bio} aria-describedby="bio-count" onInput={(e) => setBio((e.target as HTMLTextAreaElement).value)} />
            </div>
            <div>
              <label htmlFor="bio-platform" className={labelCls}>Check against</label>
              <select id="bio-platform" data-testid="bio-platform" className={inputCls} value={platform} onChange={(e) => setPlatform((e.target as HTMLSelectElement).value)}>
                {BIO_LIMITS.map((p) => <option key={p.id} value={p.id}>{p.label} ({p.limit})</option>)}
              </select>
            </div>
            <div className="flex items-end"><button type="button" data-testid="bio-copy" className={btnPrimary} disabled={!bio} onClick={() => copy('bio', 'your bio', bio)}>{copiedId === 'bio' ? 'Copied' : 'Copy bio'}</button></div>
          </div>
          <p id="bio-count" role="status" aria-live="polite" data-testid="bio-count" className={count.over ? 'text-sm font-semibold text-red-800' : hintCls}>
            {count.over
              ? `${fmt(count.count)} characters: ${fmt(count.over)} over the ${plat.label} limit of ${plat.limit}.`
              : `${fmt(count.count)} of ${plat.limit} characters used for ${plat.label}.`}
          </p>
          <p className={hintCls}>Platforms change their limits, so check the current figure in the app. An emoji counts as one character here, and some apps count it as two.</p>
          {statusEl}
          {manualEl}
        </div>
      )}
    </section>
  );
}
