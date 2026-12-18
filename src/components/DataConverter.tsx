import { useEffect, useRef, useState } from 'preact/hooks';
import { convert, formatInfo, FORMATS, looksBinary, MAX_CHARS, MAX_MB_LABEL, type ConvertResult, type Format } from '../lib/dataconv';
import { btnSecondary, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { Check, OutputBox } from './tool/controls';

const EXT: Record<string, Format> = { csv: 'csv', tsv: 'csv', json: 'json', xml: 'xml', yaml: 'yaml', yml: 'yaml' };

function FormatSelect({ id, label, value, onPick }: { id: string; label: string; value: Format; onPick: (f: Format) => void }) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <select id={id} data-testid={id} className={`${inputCls} sm:w-44`} value={value} onChange={(e) => onPick((e.target as HTMLSelectElement).value as Format)}>
        {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
      </select>
    </div>
  );
}

/** Converts between CSV, JSON, XML and YAML. The text is read and converted in the page: it is never stored or sent. */
export default function DataConverter() {
  const [from, setFrom] = useState<Format>('csv');
  const [to, setTo] = useState<Format>('json');
  const [text, setText] = useState('');
  const [header, setHeader] = useState(true);
  const [typed, setTyped] = useState(false);
  const [result, setResult] = useState<ConvertResult>({ ok: true, output: '', notes: [] });
  const [fileError, setFileError] = useState('');
  const [made, setMade] = useState<Format>('json');
  const seq = useRef(0);

  useEffect(() => {
    const mine = ++seq.current;
    convert(text, from, to, { header, typed }).then((r) => { if (mine === seq.current) { setResult(r); setMade(to); } });
  }, [text, from, to, header, typed]);

  const onFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_CHARS) { setFileError(`${file.name} is larger than ${MAX_MB_LABEL}, which is the most this page reads. Nothing was read.`); return; }
    const body = await file.text();
    if (looksBinary(body)) { setFileError(`${file.name} does not look like a text file, so it was not read.`); return; }
    setFileError('');
    const ext = EXT[file.name.split('.').pop()?.toLowerCase() ?? ''];
    if (ext) setFrom(ext);
    setText(body);
  };

  const swap = () => {
    setFrom(to); setTo(from);
    if (result.ok && result.output) setText(result.output);
  };

  const error = fileError || (!result.ok ? result.error : '');
  const out = formatInfo(made);
  const notes = result.ok ? result.notes : [];

  return (
    <section data-testid="tool" aria-label="Data converter" className={`${panelCls} space-y-5 lg:p-8`}>
      <div className="flex flex-wrap items-end gap-3">
        <FormatSelect id="dc-from" label="From" value={from} onPick={setFrom} />
        <button type="button" className={btnSecondary} data-testid="dc-swap" onClick={swap} aria-label="Swap From and To, and use the output as the input">Swap</button>
        <FormatSelect id="dc-to" label="To" value={to} onPick={setTo} />
      </div>
      <div className="flex flex-wrap gap-x-6">
        {from === 'csv' && <Check id="dc-header" label="First row is the header" checked={header} onChange={setHeader} />}
        {from === 'csv' && <Check id="dc-typed" label="Turn numbers and true or false into real values" checked={typed} onChange={setTyped} />}
      </div>
      <div>
        <label htmlFor="dc-in" className={labelCls}>Paste {formatInfo(from).label} here</label>
        <textarea
          id="dc-in" data-testid="dc-in" rows={10} spellcheck={false} value={text} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? 'dc-error dc-hint' : 'dc-hint'}
          className={`${inputCls} resize-y font-mono text-sm`} onInput={(e) => { setFileError(''); setText((e.target as HTMLTextAreaElement).value); }}
        />
        <div className="mt-2">
          <label htmlFor="dc-file" className={labelCls}>Or choose a text file from your device</label>
          <input id="dc-file" data-testid="dc-file" type="file" accept=".csv,.tsv,.json,.xml,.yaml,.yml,.txt,text/*,application/json,application/xml" onChange={onFile} aria-invalid={fileError ? 'true' : undefined} aria-describedby={fileError ? 'dc-error' : undefined} className="mt-1 block w-full text-base text-slate-900" />
        </div>
        <p id="dc-hint" className={hintCls}>Converts as you type. Up to {MAX_MB_LABEL}. The file is read in your browser and goes nowhere.</p>
      </div>
      <p id="dc-error" role="alert" data-testid="dc-error" className={error ? errCls : 'sr-only'}>{error}</p>
      {!text.trim() && !error && <p className={hintCls} data-testid="dc-empty">Paste some data or choose a file to see the {formatInfo(to).label} here.</p>}
      {(from === 'xml' || to === 'xml') && (
        <p className={hintCls} data-testid="dc-rule-xml">XML shape: an attribute is written as a key that starts with @ (<code>@id</code>), the text of an element that also has attributes or children is <code>#text</code>, and repeated elements become a list. Comments and processing instructions are dropped.</p>
      )}
      {to === 'csv' && from !== 'csv' && (
        <p className={hintCls} data-testid="dc-rule-csv">JSON to CSV rule: each item of a list becomes a row. A nested value is flattened to a dotted column name (<code>address.city</code>, <code>tags.0</code>), and columns are the union of every row.</p>
      )}
      {notes.length > 0 && <ul className={`${hintCls} list-disc pl-5`} data-testid="dc-notes">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      <OutputBox id="dc-out" label={`${out.label} result`} value={result.ok && !fileError ? result.output : ''} filename={`converted.${out.ext}`} mime={out.mime} describedBy={error ? 'dc-error' : undefined} />
    </section>
  );
}
