import { useId } from 'preact/hooks';
import type { OutputFormat } from '../../lib/engine/types';
import { alphaUnchecked, backgroundFor, needsFlattenChoice, type BgChoice, type FieldErrors, type FormState } from './options';
import { errCls, fieldsetCls, hintCls, inputCls, legendCls } from './ui';
import { normalizeHex } from './format';

const LABEL: Record<OutputFormat, string> = { auto: 'Auto', jpeg: 'JPEG', png: 'PNG', webp: 'WebP' };
const HELP: Record<OutputFormat, string> = {
  auto: 'Keeps the original format (JPEG, PNG or WebP). Transparency is kept when the image has any.',
  jpeg: 'Smallest for photographs and accepted almost everywhere. JPEG cannot store transparency.',
  png: 'Exact pixels and transparency, but large for photographs. Size is reduced by shrinking the pixels.',
  webp: 'Small and keeps transparency. Not every portal accepts WebP.',
};

interface Props {
  form: FormState;
  update: (patch: Partial<FormState>) => void;
  formats: OutputFormat[];
  webp: boolean | null;
  /** Text shown above the choices explaining the default for this tool. */
  intro?: string;
  /** The one setting on show (converter pages): "Save as" and the choices, without the explanation. */
  lead?: boolean;
}

const optCls = 'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-[1.5px] border-slate-400 bg-white px-3 py-2 text-base text-slate-950 has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-slate-100 has-[:disabled]:text-slate-600';

export default function FormatPicker({ form, update, formats, webp, intro, lead = false }: Props) {
  const id = useId();
  return (
    <fieldset className={fieldsetCls} data-testid="format-picker">
      <legend className={legendCls}>{lead ? 'Save as' : 'Output format'}</legend>
      {intro && <p className={hintCls}>{intro}</p>}
      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
        {formats.map((f) => {
          const disabled = f === 'webp' && webp === false;
          return (
            <label key={f} className={optCls}>
              <input
                type="radio"
                name={`${id}-format`}
                value={f}
                data-testid={`format-${f}`}
                checked={form.format === f}
                disabled={disabled}
                className="size-4 accent-teal-700"
                onChange={() => update({ format: f })}
              />
              <span>{LABEL[f]}{disabled ? ' (not available)' : ''}</span>
            </label>
          );
        })}
      </div>
      {!lead && <p className={hintCls} data-testid="format-help">{HELP[form.format]}</p>}
      {formats.includes('webp') && webp === false && (
        <p className={hintCls} data-testid="webp-unsupported">This browser cannot save WebP images, so WebP is switched off. JPEG and PNG work here.</p>
      )}
    </fieldset>
  );
}

interface NoteProps extends Pick<Props, 'form' | 'update'> {
  errors: FieldErrors;
  /** From the file header: true when the picture has transparent pixels. */
  hasAlpha: boolean | null;
  /** A file is selected (used with `hasAlpha === null`: transparency could not be checked). */
  hasFile?: boolean;
  /** Shown when the selected format is a default chosen for the user (never a silent switch). */
  defaultNote?: string;
}

/** What the chosen format does to THIS picture. Always in view, never inside More options, because it can ask for a decision. Empty for most pictures. */
export function FormatNotes({ form, errors, update, hasAlpha, hasFile = false, defaultNote }: NoteProps) {
  const id = useId();
  const unchecked = form.format === 'jpeg' && alphaUnchecked(hasFile, hasAlpha);
  const flatten = needsFlattenChoice(form.format, hasAlpha) || unchecked;
  const bgValue = normalizeHex(form.bgCustom) ?? '#ffffff';
  const bgOptions: Array<[BgChoice, string]> = [['white', 'White'], ['black', 'Black'], ['custom', 'Custom colour']];
  if (!defaultNote && hasAlpha !== true && !flatten) return null;
  return (
    <div className="space-y-3">
      {defaultNote && <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-900" data-testid="default-format-note">{defaultNote}</p>}

      {hasAlpha === true && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-900" data-testid="alpha-note">
          This image appears to have transparent areas.{' '}
          {form.format === 'jpeg'
            ? 'JPEG cannot store transparency, so those areas will be filled with the colour you choose below.'
            : 'The chosen format keeps them transparent. Pick JPEG only if your form needs it; you would then choose a fill colour.'}
        </p>
      )}

      {flatten && (
        <fieldset className={fieldsetCls} data-testid="flatten-choice">
          <legend className={legendCls}>Fill transparent areas with</legend>
          <div className="grid grid-cols-3 gap-2">
            {bgOptions.map(([v, label]) => (
              <label key={v} className={optCls}>
                <input type="radio" name={`${id}-bg`} value={v} data-testid={`bg-${v}`} checked={form.bg === v} className="size-4 accent-teal-700" onChange={() => update({ bg: v })} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          {form.bg === 'custom' && (
            <div className="flex items-center gap-3">
              <label htmlFor={`${id}-color`} className="text-sm font-medium text-slate-900">Colour</label>
              <input
                id={`${id}-color`}
                data-testid="bg-color"
                type="color"
                value={bgValue}
                className={`h-11 w-16 cursor-pointer rounded-lg border-[1.5px] border-slate-950 bg-white p-1`}
                onChange={(e) => update({ bgCustom: e.currentTarget.value })}
              />
              <label htmlFor={`${id}-hex`} className="sr-only">Colour as hex code</label>
              <input id={`${id}-hex`} type="text" className={`${inputCls} max-w-32`} value={form.bgCustom} aria-invalid={errors.bgCustom ? true : undefined} onChange={(e) => update({ bgCustom: e.currentTarget.value })} />
            </div>
          )}
          {errors.bgCustom && <p className={errCls}>{errors.bgCustom}</p>}
          {unchecked && <p className={hintCls} data-testid="alpha-unchecked">This image is too large to check for transparency. If it has any, those areas are filled with the colour you choose.</p>}
          <p className={hintCls}>
            Filling with {backgroundFor(form) ?? 'your colour'} changes how the picture looks. The result will state what was filled.
          </p>
        </fieldset>
      )}
    </div>
  );
}
