import { useRef, useState } from 'preact/hooks';
import { countText } from '../lib/textcalc';
import {
  dedupeLines, sortLines, diffLines, findReplace, repeatText, reverseText, slugify, readingTime,
  DIFF_MAX_CHARS, REGEX_INPUT_MAX, REPEAT_MAX_CHARS, REPEAT_MAX_COUNT, WPM_ALOUD, WPM_SILENT,
  type ReverseMode, type Separator, type SortMode,
} from '../lib/textlines';
import { btnSecondary, btnToggleOff, btnToggleOn, errCls, fieldsetCls, hintCls, inputCls, labelCls, legendCls } from './tool/ui';

const fmt = (n: number) => n.toLocaleString('en-US');
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

type TabId = 'dedupe' | 'sort' | 'diff' | 'replace' | 'repeat' | 'reverse' | 'slug' | 'time';
const TABS: Array<[TabId, string]> = [
  ['dedupe', 'Remove duplicate lines'], ['sort', 'Sort lines'], ['diff', 'Compare text'], ['replace', 'Find and replace'],
  ['repeat', 'Repeat text'], ['reverse', 'Reverse text'], ['slug', 'Slug'], ['time', 'Reading time'],
];

const SORTS: Array<[SortMode, string]> = [['az', 'A to Z'], ['za', 'Z to A'], ['numeric', 'Numeric'], ['length', 'By length'], ['reverse', 'Reverse order']];
const REVERSES: Array<[ReverseMode, string]> = [['chars', 'Characters'], ['words', 'Words'], ['lines', 'Line order']];
const SEPS: Array<[Separator, string]> = [['none', 'None'], ['space', 'Space'], ['newline', 'New line']];

function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-base text-slate-900">
      <input id={id} data-testid={id} type="checkbox" className="h-5 w-5 accent-teal-700" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      {label}
    </label>
  );
}

function Choice<T extends string>({ name, legend, options, value, onPick }: { name: string; legend: string; options: Array<[T, string]>; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset className={fieldsetCls}>
      <legend className={legendCls}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([k, label]) => (
          <button key={k} type="button" data-testid={`${name}-${k}`} aria-pressed={value === k} className={value === k ? btnToggleOn : btnToggleOff} onClick={() => onPick(k)}>{label}</button>
        ))}
      </div>
    </fieldset>
  );
}

function Output({ id, label, value, rows = 8 }: { id: string; label: string; value: string; rows?: number }) {
  const [copied, setCopied] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  const copy = () => {
    const el = ref.current;
    if (!el) return;
    el.focus(); el.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    setCopied(ok ? 'Copied.' : 'This browser blocked copying. The text is selected: press Ctrl+C, or Cmd+C on a Mac.');
  };
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <textarea id={id} ref={ref} data-testid={id} rows={rows} readOnly className={`${inputCls} resize-y bg-slate-50`} value={value} />
      <div className="mt-2 flex items-center gap-3">
        <button type="button" className={btnSecondary} data-testid={`${id}-copy`} disabled={value === ''} onClick={copy}>Copy</button>
        <span role="status" aria-live="polite" className={hintCls} data-testid={`${id}-copied`}>{copied}</span>
      </div>
    </div>
  );
}

/** Eight more text tools as tabs on the text workbench. Text stays in the page: it is never stored or sent. */
export default function TextToolkit() {
  const [tab, setTab] = useState<TabId>('dedupe');
  const [src, setSrc] = useState('');
  const [other, setOther] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(true);
  const [trim, setTrim] = useState(false);
  const [ignoreEmpty, setIgnoreEmpty] = useState(false);
  const [sort, setSort] = useState<SortMode>('az');
  const [find, setFind] = useState('');
  const [repl, setRepl] = useState('');
  const [wholeWord, setWholeWord] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [times, setTimes] = useState('3');
  const [sep, setSep] = useState<Separator>('space');
  const [rev, setRev] = useState<ReverseMode>('chars');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i + TABS.length - 1) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setTab(TABS[to][0]);
    tabRefs.current[TABS[to][0]]?.focus();
  };

  const srcField = (label: string, hint: string) => (
    <div>
      <label htmlFor="kit-in" className={labelCls}>{label}</label>
      <textarea id="kit-in" data-testid="kit-in" rows={8} className={`${inputCls} resize-y`} value={src} onInput={(e) => setSrc((e.target as HTMLTextAreaElement).value)} spellcheck={false} />
      <p className={hintCls}>{hint}</p>
    </div>
  );
  const note = (id: string, text: string, error = false) => <p role="status" aria-live="polite" className={error ? errCls : hintCls} data-testid={id}>{text}</p>;

  let panel;
  if (tab === 'dedupe') {
    const r = dedupeLines(src, { caseSensitive, trim, ignoreEmpty });
    panel = (
      <>
        {srcField('Lines to clean', 'One item per line. The first copy of each line is kept, in the original order.')}
        <div className="flex flex-wrap gap-x-6">
          <Check id="dedupe-case" label="Match upper and lower case" checked={caseSensitive} onChange={setCaseSensitive} />
          <Check id="dedupe-trim" label="Trim spaces around lines" checked={trim} onChange={setTrim} />
          <Check id="dedupe-empty" label="Ignore empty lines" checked={ignoreEmpty} onChange={setIgnoreEmpty} />
        </div>
        {note('dedupe-note', src === '' ? 'Paste some lines to begin.' : `${plural(r.removed, 'line')} removed.`)}
        <Output id="dedupe-out" label="Result" value={r.text} />
      </>
    );
  } else if (tab === 'sort') {
    panel = (
      <>
        {srcField('Lines to sort', 'One item per line.')}
        <Choice name="sort" legend="Order" options={SORTS} value={sort} onPick={setSort} />
        <Output id="sort-out" label="Sorted lines" value={sortLines(src, sort)} />
      </>
    );
  } else if (tab === 'diff') {
    const r = diffLines(src, other);
    const changed = r.ops.filter((o) => o.type !== 'same').length;
    const mark = { same: '  ', add: '+ ', remove: '- ' } as const;
    const cls = { same: 'text-slate-700', add: 'bg-green-50 text-green-900', remove: 'bg-red-50 text-red-900' } as const;
    panel = (
      <>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="kit-in" className={labelCls}>Original text</label>
            <textarea id="kit-in" data-testid="kit-in" rows={8} className={`${inputCls} resize-y`} value={src} onInput={(e) => setSrc((e.target as HTMLTextAreaElement).value)} spellcheck={false} />
          </div>
          <div>
            <label htmlFor="diff-b" className={labelCls}>Changed text</label>
            <textarea id="diff-b" data-testid="diff-b" rows={8} className={`${inputCls} resize-y`} value={other} onInput={(e) => setOther((e.target as HTMLTextAreaElement).value)} spellcheck={false} />
          </div>
        </div>
        <p className={hintCls}>Compared line by line. Each side can be up to {fmt(DIFF_MAX_CHARS)} characters.</p>
        <div role="status" aria-live="polite" data-testid="diff-note" className={r.tooLarge ? errCls : hintCls}>
          {r.tooLarge ? `These texts are too large to compare here (limit ${fmt(DIFF_MAX_CHARS)} characters each, and a few thousand lines that differ). Shorten them and try again.`
            : src === '' && other === '' ? 'Paste two texts to compare them.'
            : changed === 0 ? 'No differences' : `${plural(r.ops.filter((o) => o.type === 'remove').length, 'line')} removed, ${plural(r.ops.filter((o) => o.type === 'add').length, 'line')} added.`}
        </div>
        {!r.tooLarge && changed > 0 && (
          <ul className="max-h-96 overflow-auto rounded-xl border border-slate-300 bg-white font-mono text-sm" data-testid="diff-out" aria-label="Differences, removed lines marked minus and added lines marked plus">
            {r.ops.map((o, i) => <li key={i} className={`whitespace-pre-wrap break-words px-3 py-0.5 ${cls[o.type]}`} data-diff={o.type}>{mark[o.type]}{o.line}</li>)}
          </ul>
        )}
      </>
    );
  } else if (tab === 'replace') {
    const r = findReplace(src, find, repl, { caseSensitive, wholeWord, regex: useRegex });
    const empty = find === '';
    panel = (
      <>
        {srcField('Text', 'Paste the text to change.')}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="replace-find" className={labelCls}>Find</label>
            <input id="replace-find" data-testid="replace-find" type="text" className={inputCls} value={find} onInput={(e) => setFind((e.target as HTMLInputElement).value)} spellcheck={false} aria-invalid={r.error !== null && !empty} />
          </div>
          <div>
            <label htmlFor="replace-with" className={labelCls}>Replace with</label>
            <input id="replace-with" data-testid="replace-with" type="text" className={inputCls} value={repl} onInput={(e) => setRepl((e.target as HTMLInputElement).value)} spellcheck={false} />
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6">
          <Check id="replace-case" label="Match upper and lower case" checked={caseSensitive} onChange={setCaseSensitive} />
          <Check id="replace-word" label="Whole words only" checked={wholeWord} onChange={setWholeWord} />
          <Check id="replace-regex" label={`Regular expression (text up to ${fmt(REGEX_INPUT_MAX)} characters)`} checked={useRegex} onChange={setUseRegex} />
        </div>
        {note('replace-note', empty ? 'Enter text to find.' : r.error ?? `${plural(r.count, 'replacement')} made.`, !empty && r.error !== null)}
        <Output id="replace-out" label="Result" value={r.error ? src : r.text} />
      </>
    );
  } else if (tab === 'repeat') {
    const n = Math.floor(Number(times));
    const valid = Number.isFinite(n) && n >= 1;
    const r = repeatText(src, valid ? n : 0, sep);
    panel = (
      <>
        {srcField('Text to repeat', 'A word, a line or a paragraph.')}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="repeat-times" className={labelCls}>How many times</label>
            <input id="repeat-times" data-testid="repeat-times" type="number" min={1} step={1} inputMode="numeric" className={inputCls} value={times} onInput={(e) => setTimes((e.target as HTMLInputElement).value)} />
          </div>
          <Choice name="repeat-sep" legend="Put between copies" options={SEPS} value={sep} onPick={setSep} />
        </div>
        {note('repeat-note', !valid ? 'Enter a whole number of 1 or more.' : src === '' ? 'Enter some text to repeat.'
          : r.capped ? `Shortened to ${plural(r.used, 'copy', 'copies')}: the limit is ${fmt(REPEAT_MAX_COUNT)} copies or ${fmt(REPEAT_MAX_CHARS)} characters.` : `Repeated ${plural(r.used, 'time')}.`, valid && r.capped)}
        <Output id="repeat-out" label="Repeated text" value={r.text} />
      </>
    );
  } else if (tab === 'reverse') {
    panel = (
      <>
        {srcField('Text to reverse', 'Characters are reversed as a reader sees them, so emoji and accented letters stay whole.')}
        <Choice name="reverse" legend="Reverse" options={REVERSES} value={rev} onPick={setRev} />
        <Output id="reverse-out" label="Reversed text" value={reverseText(src, rev)} />
      </>
    );
  } else if (tab === 'slug') {
    const slug = slugify(src);
    panel = (
      <>
        <div>
          <label htmlFor="kit-in" className={labelCls}>Title or phrase</label>
          <input id="kit-in" data-testid="kit-in" type="text" className={inputCls} value={src} onInput={(e) => setSrc((e.target as HTMLInputElement).value)} spellcheck={false} />
          <p className={hintCls}>Accents are removed and anything other than letters and digits becomes a single hyphen.</p>
        </div>
        {note('slug-note', src === '' ? 'Type a title to make a slug.' : slug === '' ? 'Nothing usable is left: the slug only keeps the letters a to z and digits.' : '')}
        <Output id="slug-out" label="Slug" value={slug} rows={2} />
      </>
    );
  } else {
    const words = countText(src).words;
    const silent = readingTime(words, WPM_SILENT), aloud = readingTime(words, WPM_ALOUD);
    panel = (
      <>
        {srcField('Your text', 'Paste a text to find out how long it takes to read.')}
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-live="polite" data-testid="time-result">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center"><dt className="text-sm text-slate-600">Words</dt><dd className="mt-1 text-2xl font-semibold text-slate-950" data-testid="time-words">{fmt(words)}</dd></div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center"><dt className="text-sm text-slate-600">Read silently ({WPM_SILENT} words a minute)</dt><dd className="mt-1 text-2xl font-semibold text-slate-950" data-testid="time-silent">{plural(silent.minutes, 'minute')}</dd></div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center"><dt className="text-sm text-slate-600">Read aloud ({WPM_ALOUD} words a minute)</dt><dd className="mt-1 text-2xl font-semibold text-slate-950" data-testid="time-aloud">{plural(aloud.minutes, 'minute')}</dd></div>
        </dl>
        <p className={hintCls}>Rounded up to a whole minute. These rates are common averages, so your own pace may differ.</p>
      </>
    );
  }

  return (
    <section aria-labelledby="kit-h" className="space-y-4" data-testid="kit-section">
      <h2 id="kit-h" className="text-xl font-semibold text-slate-950">More text tools</h2>
      <div role="tablist" aria-label="More text tools" className="flex flex-wrap gap-2">
        {TABS.map(([id, label], i) => (
          <button
            key={id} type="button" role="tab" id={`kit-tab-${id}`} data-testid={`kit-tab-${id}`} aria-selected={tab === id} aria-controls="kit-panel"
            tabIndex={tab === id ? 0 : -1} ref={(el) => { tabRefs.current[id] = el; }}
            className={tab === id ? btnToggleOn : btnToggleOff} onClick={() => setTab(id)} onKeyDown={(e) => onTabKey(e, i)}
          >{label}</button>
        ))}
      </div>
      <div role="tabpanel" id="kit-panel" aria-labelledby={`kit-tab-${tab}`} data-testid="kit-panel" className="space-y-4">{panel}</div>
    </section>
  );
}
