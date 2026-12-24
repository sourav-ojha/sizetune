// Limits and rule checks for a file that an upload form describes (FEATURE-075). Pure functions.
import { formatDims, formatInt } from '../components/tool/format';
import { parseNumber } from '../components/tool/options';
import type { FileSpec } from '../data/upsc';

export interface Limits { minKb: number; maxKb: number; minPx?: number; maxPx?: number }
export type LimitField = keyof Limits;
export type RawLimits = { minKb: string; maxKb: string; minPx?: string; maxPx?: string };
export type LimitErrors = Partial<Record<LimitField, string>>;

const MAX_KB = 50_000;
const MAX_PX = 4_000;

export function parseLimits(raw: RawLimits): { ok: true; limits: Limits } | { ok: false; errors: LimitErrors } {
  const errors: LimitErrors = {};
  const read = (f: LimitField, unit: 'kb' | 'px', top: number): number | undefined => {
    const text = raw[f];
    if (text === undefined) return undefined;
    const p = parseNumber(text, unit);
    if (p.kind === 'ok' && Number.isInteger(p.value) && p.value >= 1 && p.value <= top) return p.value;
    errors[f] = `Enter a whole number between 1 and ${formatInt(top)}.`;
    return undefined;
  };
  const minKb = read('minKb', 'kb', MAX_KB), maxKb = read('maxKb', 'kb', MAX_KB);
  const minPx = read('minPx', 'px', MAX_PX), maxPx = read('maxPx', 'px', MAX_PX);
  // The minimum is counted at 1,024 bytes and the maximum at 1,000, so the file passes however a site counts.
  if (minKb !== undefined && maxKb !== undefined && minKb * 1024 >= maxKb * 1000) errors.maxKb = 'The maximum must be clearly larger than the minimum.';
  if (minPx !== undefined && maxPx !== undefined && minPx > maxPx) errors.maxPx = 'The largest side must not be smaller than the smallest side.';
  if (Object.keys(errors).length || minKb === undefined || maxKb === undefined) return { ok: false, errors };
  return { ok: true, limits: { minKb, maxKb, ...(minPx !== undefined ? { minPx } : {}), ...(maxPx !== undefined ? { maxPx } : {}) } };
}

export interface SheetBox { width: number; height: number; /** Where the picture goes on the white canvas. */ x: number; y: number; w: number; h: number; enlarged: boolean }

/** Scales a picture so its longer side is `maxPx`, then adds white where the shorter side would be under `minPx`. The shape never changes. */
export function sheetBox(srcW: number, srcH: number, minPx: number, maxPx: number): SheetBox {
  const k = maxPx / Math.max(srcW, srcH);
  const w = Math.max(1, Math.round(srcW * k)), h = Math.max(1, Math.round(srcH * k));
  const width = Math.max(w, minPx), height = Math.max(h, minPx);
  return { width, height, x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w, h, enlarged: k > 1 };
}

export type RuleStatus = 'pass' | 'fail' | 'check';
export interface Rule { id: string; status: RuleStatus; text: string }

/** Measured rules first (pass or fail), then the ones only a person can judge, which are always "check". */
export function fileRules(f: { mime: string; bytes: number; width: number; height: number; name: string }, limits: Limits, spec: FileSpec): Rule[] {
  const rule = (id: string, ok: boolean, text: string): Rule => ({ id, status: ok ? 'pass' : 'fail', text });
  const { minKb, maxKb, minPx, maxPx } = limits;
  const rules = [
    rule('format', f.mime === 'image/jpeg', f.mime === 'image/jpeg' ? 'JPG format.' : 'Not a JPG file.'),
    rule('name', f.name === spec.file, `File name: ${f.name}.`),
    rule('size', f.bytes >= minKb * 1024 && f.bytes <= maxKb * 1000, `${formatInt(f.bytes)} bytes, for a limit of ${formatInt(minKb)} to ${formatInt(maxKb)} KB.`),
  ];
  if (minPx !== undefined && maxPx !== undefined) {
    const inside = [f.width, f.height].every((s) => s >= minPx && s <= maxPx);
    rules.push(rule('pixels', inside, `${formatDims(f.width, f.height)}, with each side between ${formatInt(minPx)} and ${formatInt(maxPx)} px.`));
  }
  return [...rules, ...spec.look.map((text, i): Rule => ({ id: `look-${i}`, status: 'check', text }))];
}
