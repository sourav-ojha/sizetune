import { useRef, useState } from 'preact/hooks';
import {
  formatSql, formatHtml, minifyJson, minifyHtml, minifyCss, urlEncode, urlDecode, pxToRem, remToPx, INDENTS, REM_TABLE_PX, MAX_CODE_CHARS,
  type Out, type UrlMode,
} from '../lib/codefmt';
import { btnToggleOff, btnToggleOn, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { Check, Choice, OutputBox } from './tool/controls';

type TabId = 'sql' | 'html' | 'minify' | 'url' | 'rem';
const TABS: Array<[TabId, string]> = [['sql', 'SQL formatter'], ['html', 'HTML formatter'], ['minify', 'Minify'], ['url', 'URL encode and decode'], ['rem', 'px to rem']];
type Lang = 'json' | 'html' | 'css';
const LANGS: Array<[Lang, string]> = [['json', 'JSON'], ['html', 'HTML'], ['css', 'CSS']];
const LANG_FILE: Record<Lang, { ext: string; mime: string }> = { json: { ext: 'json', mime: 'application/json' }, html: { ext: 'html', mime: 'text/plain' }, css: { ext: 'css', mime: 'text/css' } };
const fmt = (n: number) => n.toLocaleString('en-US');

/** SQL and HTML formatters, minifiers, URL encode and decode, and px to rem. Text stays in the page: it is never stored or sent. */
export default function CodeFormatter() {
  const [tab, setTab] = useState<TabId>('sql');
  const [texts, setTexts] = useState<Record<TabId, string>>({ sql: '', html: '', minify: '', url: '', rem: '' });
  const [indent, setIndent] = useState('2');
  const [upper, setUpper] = useState<'upper' | 'keep'>('upper');
  const [lang, setLang] = useState<Lang>('json');
  const [urlAction, setUrlAction] = useState<'encode' | 'decode'>('encode');
  const [urlMode, setUrlMode] = useState<UrlMode>('component');
  const [plus, setPlus] = useState(false);
  const [root, setRoot] = useState('16');
  const [remDir, setRemDir] = useState<'px' | 'rem'>('px');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const text = texts[tab];
  const setText = (v: string) => setTexts({ ...texts, [tab]: v });
  const unit = INDENTS.find((i) => i.id === indent)!.unit;

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i + TABS.length - 1) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setTab(TABS[to][0]);
    tabRefs.current[TABS[to][0]]?.focus();
  };

  let res: Out = { ok: true, output: '' };
  let file = { name: 'formatted.txt', mime: 'text/plain' };
  if (tab === 'sql') { res = formatSql(text, { indent: unit, upper: upper === 'upper' }); file = { name: 'formatted.sql', mime: 'application/sql' }; }
  else if (tab === 'html') { res = formatHtml(text, { indent: unit }); file = { name: 'formatted.html', mime: 'text/plain' }; }
  else if (tab === 'minify') { res = lang === 'json' ? minifyJson(text) : lang === 'html' ? minifyHtml(text) : minifyCss(text); file = { name: `minified.${LANG_FILE[lang].ext}`, mime: LANG_FILE[lang].mime }; }
  else if (tab === 'url') { res = urlAction === 'encode' ? urlEncode(text, urlMode) : urlDecode(text, urlMode, plus); file = { name: urlAction === 'encode' ? 'encoded.txt' : 'decoded.txt', mime: 'text/plain' }; }
  const error = !res.ok ? res.error : '';
  const output = res.ok ? res.output : '';

  const rootN = Number(root);
  const rootErr = root.trim() === '' || !(rootN > 0) || !Number.isFinite(rootN) ? 'The root font size must be a number above 0.' : '';
  const valueN = Number(text);
  const conv = text.trim() === '' ? null : remDir === 'px' ? pxToRem(valueN, rootN) : remToPx(valueN, rootN);

  const sizeNote = tab === 'minify' && output && text ? `${fmt(text.length)} characters became ${fmt(output.length)}, ${Math.max(0, Math.round((1 - output.length / text.length) * 100))}% smaller.` : '';

  const input = (label: string, hint: string) => (
    <div>
      <label htmlFor="fmt-in" className={labelCls}>{label}</label>
      <textarea
        id="fmt-in" data-testid="fmt-in" rows={9} spellcheck={false} value={text} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? 'fmt-error fmt-hint' : 'fmt-hint'}
        className={`${inputCls} resize-y font-mono text-sm`} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
      />
      <p id="fmt-hint" className={hintCls}>{hint} Up to {fmt(MAX_CODE_CHARS)} characters.</p>
    </div>
  );
  const errorEl = <p id="fmt-error" role="alert" data-testid="fmt-error" className={error ? errCls : 'sr-only'}>{error}</p>;
  const indentChoice = (
    <Choice name="indent" legend="Indent" options={INDENTS.map((i) => [i.id, i.label] as [string, string])} value={indent} onPick={setIndent} />
  );
  const outBox = <OutputBox id="fmt-out" label="Result" value={output} filename={file.name} mime={file.mime} describedBy={error ? 'fmt-error' : undefined} />;

  let panel;
  if (tab === 'sql') {
    panel = (
      <>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          {indentChoice}
          <Choice name="kwcase" legend="Keywords" options={[['upper', 'UPPER CASE'], ['keep', 'Leave as typed']]} value={upper} onPick={setUpper} />
        </div>
        {input('SQL', 'Paste a query. Names and text in quotes are never changed.')}
        {errorEl}{outBox}
      </>
    );
  } else if (tab === 'html') {
    panel = (
      <>
        {indentChoice}
        {input('HTML', 'Paste markup. It is shown as text and never run.')}
        {errorEl}{outBox}
      </>
    );
  } else if (tab === 'minify') {
    panel = (
      <>
        <Choice name="lang" legend="Language" options={LANGS} value={lang} onPick={setLang} />
        {input(`${LANGS.find((l) => l[0] === lang)![1]} to minify`, lang === 'json' ? 'JSON is checked first, so an error means it would not parse.' : 'Comments and extra spaces are removed.')}
        {errorEl}
        {sizeNote && <p className={hintCls} data-testid="min-size">{sizeNote}</p>}
        {outBox}
      </>
    );
  } else if (tab === 'url') {
    panel = (
      <>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Choice name="urlaction" legend="Action" options={[['encode', 'Encode'], ['decode', 'Decode']]} value={urlAction} onPick={setUrlAction} />
          <Choice name="urlmode" legend="Mode" options={[['component', 'Component (a part of a URL)'], ['uri', 'Full URI']]} value={urlMode} onPick={setUrlMode} />
        </div>
        {urlAction === 'decode' && urlMode === 'component' && <Check id="url-plus" label="Treat + as a space (form data)" checked={plus} onChange={setPlus} />}
        <p className={hintCls} data-testid="url-rule">
          {urlMode === 'component'
            ? 'Component mode changes every character that is not a letter, digit or - _ . ! ~ * \' ( ). Use it for one value, such as a search term.'
            : 'Full URI mode keeps the characters that give a web address its shape (: / ? # & = and so on) and changes the rest.'}
          {urlAction === 'decode' ? ' A + stays a plus unless the box above is ticked.' : ''}
        </p>
        {input(urlAction === 'encode' ? 'Text to encode' : 'Text to decode', 'Paste text or a URL.')}
        {errorEl}{outBox}
      </>
    );
  } else {
    panel = (
      <>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="rem-root" className={labelCls}>Root font size (px)</label>
            <input id="rem-root" data-testid="rem-root" type="number" inputMode="decimal" min="0" step="any" className={inputCls} value={root} aria-invalid={rootErr ? 'true' : undefined} aria-describedby={rootErr ? 'rem-error' : undefined} onInput={(e) => setRoot((e.target as HTMLInputElement).value)} />
          </div>
          <div>
            <label htmlFor="fmt-in" className={labelCls}>{remDir === 'px' ? 'Pixels (px)' : 'Rem (rem)'}</label>
            <input id="fmt-in" data-testid="fmt-in" type="number" inputMode="decimal" step="any" className={inputCls} value={text} onInput={(e) => setText((e.target as HTMLInputElement).value)} />
          </div>
          <Choice name="remdir" legend="Convert" options={[['px', 'px to rem'], ['rem', 'rem to px']]} value={remDir} onPick={setRemDir} />
        </div>
        <p id="rem-error" role="alert" data-testid="rem-error" className={rootErr || (conv && !conv.ok) ? errCls : 'sr-only'}>{rootErr || (conv && !conv.ok ? conv.error : '')}</p>
        <p role="status" aria-live="polite" data-testid="rem-result" className="text-2xl font-semibold text-slate-950">
          {!rootErr && conv?.ok ? `${fmt(valueN)} ${remDir === 'px' ? 'px' : 'rem'} = ${fmt(conv.value)} ${remDir === 'px' ? 'rem' : 'px'}` : ''}
        </p>
        {!rootErr && (
          <table className="w-full max-w-md border-collapse text-left text-base" data-testid="rem-table">
            <caption className="mb-2 text-left text-sm font-semibold text-slate-900">Common sizes at a root of {fmt(rootN)} px</caption>
            <thead><tr><th scope="col" className="border-b border-slate-300 py-1.5 pr-4 text-sm text-slate-600">Pixels</th><th scope="col" className="border-b border-slate-300 py-1.5 text-sm text-slate-600">Rem</th></tr></thead>
            <tbody>
              {REM_TABLE_PX.map((px) => {
                const r = pxToRem(px, rootN);
                return <tr key={px}><td className="border-b border-slate-200 py-1.5 pr-4">{px} px</td><td className="border-b border-slate-200 py-1.5">{r.ok ? fmt(r.value) : ''} rem</td></tr>;
              })}
            </tbody>
          </table>
        )}
      </>
    );
  }

  return (
    <section data-testid="tool" aria-label="Code formatter" className={`${panelCls} space-y-5 lg:p-8`}>
      <div role="tablist" aria-label="Formatters and converters" className="flex flex-wrap gap-2">
        {TABS.map(([id, label], i) => (
          <button
            key={id} type="button" role="tab" id={`fmt-tab-${id}`} data-testid={`fmt-tab-${id}`} aria-selected={tab === id} aria-controls="fmt-panel"
            tabIndex={tab === id ? 0 : -1} ref={(el) => { tabRefs.current[id] = el; }}
            className={tab === id ? btnToggleOn : btnToggleOff} onClick={() => setTab(id)} onKeyDown={(e) => onTabKey(e, i)}
          >{label}</button>
        ))}
      </div>
      <div role="tabpanel" id="fmt-panel" aria-labelledby={`fmt-tab-${tab}`} data-testid="fmt-panel" className="space-y-4">{panel}</div>
    </section>
  );
}
