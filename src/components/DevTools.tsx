import { useEffect, useRef, useState } from 'preact/hooks';
import {
  encodeBase64Text, decodeBase64Text, decodeImageBase64, splitDataUrl, parseHex, rgbaToHex, runJson, makeUuids, hashText,
  HASHES, MAX_UUIDS, LONG_IMAGE_BYTES, type HashName, type JsonMode, type JsonOut, type Res,
} from '../lib/devconv';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { Check, Choice, OutputBox } from './tool/controls';
import Dropzone from './tool/Dropzone';

type TabId = 'b64' | 'image' | 'hex' | 'json' | 'uuid' | 'hash';
const TABS: Array<[TabId, string]> = [['b64', 'Base64 text'], ['image', 'Base64 image'], ['hex', 'Hex and RGBA'], ['json', 'JSON formatter'], ['uuid', 'UUID'], ['hash', 'Hash']];
const fmt = (n: number) => n.toLocaleString('en-US');
const msg = (r: Res<unknown>) => (r.ok ? '' : r.error);
const linkBtn = 'inline-flex min-h-11 items-center font-medium text-teal-800 underline underline-offset-4';

/** A polite status that stays mounted, so a screen reader announces the text when it changes. */
function Announce({ id, text }: { id: string; text: string }) {
  return <p id={id} role="status" aria-live="polite" data-testid={id} className="sr-only">{text}</p>;
}
const ready = (s: string) => (s ? `Result ready, ${fmt(s.length)} characters.` : '');

function TextField({ id, label, value, onInput, hint, rows = 6, error, placeholder }: {
  id: string; label: string; value: string; onInput: (v: string) => void; hint?: string; rows?: number; error?: string; placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <textarea
        id={id} data-testid={id} rows={rows} spellcheck={false} value={value} placeholder={placeholder} aria-invalid={error ? 'true' : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`} className={`${inputCls} resize-y font-mono text-sm`} onInput={(e) => onInput((e.target as HTMLTextAreaElement).value)}
      />
      <p id={`${id}-hint`} className={hintCls}>{hint}</p>
      <p id={`${id}-error`} role="alert" data-testid={`${id}-error`} className={error ? errCls : 'sr-only'}>{error ?? ''}</p>
    </div>
  );
}

function Base64Text() {
  const [action, setAction] = useState<'encode' | 'decode'>('encode');
  const [urlSafe, setUrlSafe] = useState(false);
  const [text, setText] = useState('');
  const dec = action === 'decode' && text.trim() !== '' ? decodeBase64Text(text) : null;
  const output = action === 'encode' ? encodeBase64Text(text, urlSafe) : dec?.ok ? dec.value : '';
  const error = dec ? msg(dec) : '';
  return (
    <>
      <Choice name="b64action" legend="Action" options={[['encode', 'Encode text'], ['decode', 'Decode base64']]} value={action} onPick={setAction} />
      {action === 'encode' && <Check id="b64-urlsafe" label="URL-safe alphabet (- and _, no =)" checked={urlSafe} onChange={setUrlSafe} />}
      <TextField
        id="b64-in" label={action === 'encode' ? 'Text to encode' : 'Base64 to decode'} value={text} onInput={setText} error={error}
        hint={action === 'encode' ? 'Any text, including accents and symbols, is encoded as UTF-8.' : 'Line breaks, missing = padding and the URL-safe alphabet are accepted.'}
      />
      {text === '' && (
        <p className={hintCls} data-testid="b64-empty">
          Nothing to convert yet.{' '}
          <button type="button" className={linkBtn} onClick={() => setText(action === 'encode' ? 'héllo ✓' : 'aMOpbGxvIOKckw==')}>Use an example</button>
        </p>
      )}
      <Announce id="b64-announce" text={ready(output)} />
      <OutputBox id="b64-out" label="Result" value={output} filename={action === 'encode' ? 'encoded.txt' : 'decoded.txt'} mime="text/plain" rows={5} describedBy={error ? 'b64-in-error' : undefined} />
    </>
  );
}

function Base64Image() {
  const [action, setAction] = useState<'encode' | 'decode'>('encode');
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; size: number; dataUrl: string } | null>(null);
  const [fileError, setFileError] = useState('');
  const [pasted, setPasted] = useState('');
  const [dlUrl, setDlUrl] = useState('');

  const onPick = (f: File) => {
    setFileError(''); setFile(null);
    if (!f.type.startsWith('image/')) { setFileError('That file is not an image.'); return; }
    const reader = new FileReader();
    reader.onload = () => setFile({ name: f.name, size: f.size, dataUrl: String(reader.result) });
    reader.onerror = () => setFileError('Could not read that file.');
    reader.readAsDataURL(f);
  };
  const parts = file ? splitDataUrl(file.dataUrl) : null;
  const dec = action === 'decode' && pasted.trim() !== '' ? decodeImageBase64(pasted) : null;
  const decoded = dec?.ok ? dec.value : null;
  const decError = dec && !dec.ok ? dec.error : '';

  useEffect(() => {
    if (!decoded) { setDlUrl(''); return; }
    const u = URL.createObjectURL(new Blob([decoded.bytes as BlobPart], { type: decoded.mime }));
    setDlUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [decoded?.dataUrl]);

  return (
    <>
      <Choice name="imgaction" legend="Action" options={[['encode', 'Image to base64'], ['decode', 'Base64 to image']]} value={action} onPick={setAction} />
      {action === 'encode' ? (
        <>
          <Dropzone inputRef={inputRef} hasFile={!!file} capText={null} onPick={onPick} accept="image/*" supportedText="Any image your browser can read." dropText="Drag and drop an image here" />
          <p role="alert" data-testid="img-file-error" className={fileError ? errCls : 'sr-only'}>{fileError}</p>
          <Announce id="img-announce" text={file && parts ? `Encoded ${file.name}: ${fmt(file.dataUrl.length)} characters.` : ''} />
          {file && parts && (
            <div className="space-y-4" data-testid="img-result">
              <p className="text-base text-slate-900" data-testid="img-length">
                {file.name}: {fmt(file.size)} bytes became {fmt(file.dataUrl.length)} characters of base64 ({fmt(parts.base64.length)} without the data URL prefix).
              </p>
              {file.size > LONG_IMAGE_BYTES && <p className="text-sm font-medium text-amber-800" data-testid="img-long">This image is over 5 MB, so the string is very long. Pasting it into a page or stylesheet will make that file large.</p>}
              <OutputBox id="img-url" label="Data URL" value={file.dataUrl} filename="data-url.txt" mime="text/plain" rows={4} />
              <OutputBox id="img-raw" label="Raw base64" value={parts.base64} filename="image-base64.txt" mime="text/plain" rows={4} />
            </div>
          )}
          {!file && !fileError && <p className={hintCls} data-testid="img-empty">Choose an image to see its data URL and raw base64.</p>}
        </>
      ) : (
        <>
          <TextField id="img-in" label="Data URL or base64 of an image" value={pasted} onInput={setPasted} error={decError} rows={5} hint="Paste data:image/png;base64,... or just the base64. PNG, JPEG, GIF and WebP are recognised." />
          <Announce id="img-dec-announce" text={decoded ? `Image decoded: ${decoded.mime}, ${fmt(decoded.bytes.length)} bytes.` : ''} />
          {decoded && (
            <div className="space-y-3" data-testid="img-preview-box">
              <img src={decoded.dataUrl} alt="Preview of the decoded image" data-testid="img-preview" className="max-h-72 max-w-full rounded-xl border border-slate-200 bg-slate-50 object-contain" />
              <p className={hintCls}>{decoded.mime}, {fmt(decoded.bytes.length)} bytes.</p>
              <a data-testid="img-download" href={dlUrl || undefined} download={decoded.filename} aria-disabled={!dlUrl} className={btnSecondary}>Download {decoded.filename}</a>
            </div>
          )}
          {!pasted && <p className={hintCls} data-testid="img-empty">Paste a data URL or base64 to see the image.</p>}
        </>
      )}
    </>
  );
}

function HexRgba() {
  const [hex, setHex] = useState('');
  const [ch, setCh] = useState({ r: '', g: '', b: '', a: '1' });
  const parsed = hex.trim() === '' ? null : parseHex(hex);
  const anyCh = ch.r !== '' || ch.g !== '' || ch.b !== '';
  const allCh = ch.r !== '' && ch.g !== '' && ch.b !== '';
  const back: Res<string> | null = !anyCh ? null : !allCh ? { ok: false, error: 'Fill in red, green and blue.' } : rgbaToHex(Number(ch.r), Number(ch.g), Number(ch.b), ch.a.trim() === '' ? 1 : Number(ch.a));
  const num = (k: 'r' | 'g' | 'b' | 'a', label: string, max: string) => (
    <div>
      <label htmlFor={`rgba-${k}`} className={labelCls}>{label}</label>
      <input id={`rgba-${k}`} data-testid={`rgba-${k}`} type="number" inputMode="decimal" min="0" max={max} step={k === 'a' ? '0.01' : '1'} className={inputCls} value={ch[k]} aria-invalid={back && !back.ok ? 'true' : undefined} aria-describedby="rgba-error" onInput={(e) => setCh({ ...ch, [k]: (e.target as HTMLInputElement).value })} />
    </div>
  );
  return (
    <>
      <div>
        <label htmlFor="hex-in" className={labelCls}>Hex colour</label>
        <input id="hex-in" data-testid="hex-in" type="text" spellcheck={false} autocomplete="off" placeholder="#ff8800" className={inputCls} value={hex} aria-invalid={parsed && !parsed.ok ? 'true' : undefined} aria-describedby="hex-hint hex-error" onInput={(e) => setHex((e.target as HTMLInputElement).value)} />
        <p id="hex-hint" className={hintCls}>3, 4, 6 or 8 digits, with or without #.{' '}
          <button type="button" className={linkBtn} onClick={() => setHex('#f80c')}>Use an example</button>
        </p>
        <p id="hex-error" role="alert" data-testid="hex-error" className={parsed && !parsed.ok ? errCls : 'sr-only'}>{parsed && !parsed.ok ? parsed.error : ''}</p>
      </div>
      <Announce id="hex-announce" text={parsed?.ok ? `${parsed.value.css}. Red ${parsed.value.r}, green ${parsed.value.g}, blue ${parsed.value.b}.` : ''} />
      {parsed?.ok ? (
        <div className="space-y-2" data-testid="hex-result">
          <OutputBox id="hex-css" label="CSS colour" value={parsed.value.css} filename="colour.txt" mime="text/plain" rows={1} />
          <p className="text-base text-slate-700" data-testid="hex-channels">Red {parsed.value.r}, green {parsed.value.g}, blue {parsed.value.b}, alpha {Math.round(parsed.value.a * 100) / 100}</p>
        </div>
      ) : <p className={hintCls} data-testid="hex-empty">{parsed ? '' : 'Type a hex colour to see rgb() or rgba().'}</p>}
      <fieldset className="min-w-0 space-y-3 border-t border-slate-200 pt-4">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-600">RGBA to hex</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {num('r', 'Red (0-255)', '255')}{num('g', 'Green (0-255)', '255')}{num('b', 'Blue (0-255)', '255')}{num('a', 'Alpha (0-1)', '1')}
        </div>
        <p id="rgba-error" role="alert" data-testid="rgba-error" className={back && !back.ok ? errCls : 'sr-only'}>{back && !back.ok ? back.error : ''}</p>
        <p role="status" aria-live="polite" data-testid="rgba-result" className="min-h-8 font-mono text-2xl font-semibold text-slate-950">{back?.ok ? back.value : ''}</p>
      </fieldset>
    </>
  );
}

function JsonTool() {
  const [text, setText] = useState('');
  const [res, setRes] = useState<Res<JsonOut> | null>(null);
  const [mode, setMode] = useState<JsonMode>('format');
  const run = (m: JsonMode) => { setMode(m); setRes(text.trim() === '' ? null : runJson(text, m)); };
  const edit = (v: string) => { setText(v); setRes(null); };
  const error = res && !res.ok ? res.error : '';
  const output = res?.ok && mode !== 'validate' ? res.value.text : '';
  const warning = res?.ok ? res.value.warning ?? '' : '';
  return (
    <>
      <TextField id="json-in" label="JSON" value={text} onInput={edit} rows={9} error={error} hint="Your input is never changed. Press a button and the result appears below." />
      <div className="flex flex-wrap gap-3">
        <button type="button" className={btnPrimary} data-testid="json-format" onClick={() => run('format')}>Format</button>
        <button type="button" className={btnSecondary} data-testid="json-minify" onClick={() => run('minify')}>Minify</button>
        <button type="button" className={btnSecondary} data-testid="json-validate" onClick={() => run('validate')}>Validate</button>
        {text === '' && <button type="button" className={btnSecondary} data-testid="json-example" onClick={() => edit('{"name":"SizeTune","tags":["json","tools"],"ok":true}')}>Use an example</button>}
      </div>
      <p role="status" aria-live="polite" data-testid="json-status" className="text-base font-medium text-teal-800">{res?.ok ? (mode === 'validate' ? res.value.text : ready(res.value.text)) : ''}</p>
      <p data-testid="json-warning" role="alert" className={warning ? 'text-sm font-medium text-amber-800' : 'sr-only'}>{warning}</p>
      <OutputBox id="json-out" label="Result" value={output} filename={mode === 'minify' ? 'minified.json' : 'formatted.json'} mime="application/json" rows={9} describedBy={error ? 'json-in-error' : undefined} />
    </>
  );
}

function UuidTool() {
  const [count, setCount] = useState('5');
  const [list, setList] = useState('');
  const [error, setError] = useState('');
  const generate = () => {
    const r = makeUuids(count.trim() === '' ? NaN : Number(count));
    if (r.ok) { setError(''); setList(r.value.join('\n')); } else { setError(r.error); setList(''); }
  };
  return (
    <>
      <div className="max-w-xs">
        <label htmlFor="uuid-count" className={labelCls}>How many (1 to {MAX_UUIDS})</label>
        <input id="uuid-count" data-testid="uuid-count" type="number" inputMode="numeric" min="1" max={MAX_UUIDS} step="1" className={inputCls} value={count} aria-invalid={error ? 'true' : undefined} aria-describedby="uuid-error" onInput={(e) => setCount((e.target as HTMLInputElement).value)} />
      </div>
      <p id="uuid-error" role="alert" data-testid="uuid-error" className={error ? errCls : 'sr-only'}>{error}</p>
      <div><button type="button" className={btnPrimary} data-testid="uuid-generate" onClick={generate}>Generate</button></div>
      {list === '' && !error && <p className={hintCls} data-testid="uuid-empty">Press Generate to make version 4 UUIDs.</p>}
      <Announce id="uuid-announce" text={list ? `${list.split('\n').length} UUIDs ready.` : ''} />
      <OutputBox id="uuid-out" label="UUIDs" value={list} filename="uuids.txt" mime="text/plain" rows={6} />
    </>
  );
}

function HashTool() {
  const [alg, setAlg] = useState<HashName>('SHA-256');
  const [text, setText] = useState('');
  const [res, setRes] = useState<Res<string> | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    const mine = ++seq.current;
    if (text === '') { setRes(null); return; }
    hashText(text, alg).then((r) => { if (mine === seq.current) setRes(r); });
  }, [text, alg]);
  const error = res && !res.ok ? res.error : '';
  return (
    <>
      <Choice name="hashalg" legend="Algorithm" options={HASHES.map((h) => [h, h] as [HashName, string])} value={alg} onPick={setAlg} />
      <TextField id="hash-in" label="Text to hash" value={text} onInput={setText} rows={5} error={error} hint="The text is hashed as UTF-8. These hashes suit checksums, not password storage." />
      <Announce id="hash-announce" text={res?.ok ? `${alg} hash ready.` : ''} />
      {text === '' && (
        <p className={hintCls} data-testid="hash-empty">Type some text to see its hash.{' '}<button type="button" className={linkBtn} onClick={() => setText('abc')}>Use an example</button></p>
      )}
      <OutputBox id="hash-out" label={`${alg} hash (lowercase hex)`} value={res?.ok ? res.value : ''} filename={`${alg.toLowerCase()}.txt`} mime="text/plain" rows={3} describedBy={error ? 'hash-in-error' : undefined} />
    </>
  );
}

/** Developer converters on one page. Input stays in this page: it is never stored or sent. */
export default function DevTools() {
  const [tab, setTab] = useState<TabId>('b64');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onTabKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i + TABS.length - 1) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setTab(TABS[to][0]);
    tabRefs.current[TABS[to][0]]?.focus();
  };
  return (
    <section data-testid="tool" aria-label="Developer converters" className={`${panelCls} space-y-5 lg:p-8`}>
      <div role="tablist" aria-label="Converters" className="flex flex-wrap gap-2">
        {TABS.map(([id, label], i) => (
          <button
            key={id} type="button" role="tab" id={`dev-tab-${id}`} data-testid={`dev-tab-${id}`} aria-selected={tab === id} aria-controls="dev-panel"
            tabIndex={tab === id ? 0 : -1} ref={(el) => { tabRefs.current[id] = el; }}
            className={tab === id ? btnToggleOn : btnToggleOff} onClick={() => setTab(id)} onKeyDown={(e) => onTabKey(e, i)}
          >{label}</button>
        ))}
      </div>
      <div role="tabpanel" id="dev-panel" aria-labelledby={`dev-tab-${tab}`} data-testid="dev-panel" className="space-y-4">
        {tab === 'b64' && <Base64Text />}
        {tab === 'image' && <Base64Image />}
        {tab === 'hex' && <HexRgba />}
        {tab === 'json' && <JsonTool />}
        {tab === 'uuid' && <UuidTool />}
        {tab === 'hash' && <HashTool />}
      </div>
    </section>
  );
}
