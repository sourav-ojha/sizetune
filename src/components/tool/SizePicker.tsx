import { useId } from 'preact/hooks';
import { outputIsLossless, type FieldErrors, type FormState } from './options';
import { errCls, fieldsetCls, hintCls, inputCls, labelCls } from './ui';

interface Props {
  form: FormState;
  errors: FieldErrors;
  update: (patch: Partial<FormState>) => void;
}

/** The size limit as one sentence: "Resize to under [50] KB". The page fills the number in; typing another one is all it takes. */
export default function SizePicker({ form, errors, update }: Props) {
  const id = useId();
  return (
    <fieldset className="min-w-0" data-testid="size-picker">
      <legend className="sr-only">Maximum file size</legend>
      <div className="flex min-h-11 items-center gap-1.5 text-[0.9375rem] sm:gap-2 sm:text-base">
        <label htmlFor={`${id}-max`} className="flex-none font-semibold text-slate-950">Resize to under</label>
        <input
          id={`${id}-max`}
          data-testid="target"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={`${inputCls} !px-2 font-semibold tabular-nums ${form.noLimit ? '!w-24' : '!w-16 sm:!w-20'}`}
          placeholder={form.noLimit ? 'no limit' : '50'}
          value={form.noLimit ? '' : form.maxKb}
          aria-invalid={errors.maxKb ? true : undefined}
          aria-describedby={errors.maxKb ? `${id}-err ${id}-unit` : `${id}-unit`}
          onChange={(e) => update({ maxKb: e.currentTarget.value, noLimit: false })}
        />
        <span id={`${id}-unit`} className="flex-none font-semibold text-slate-950">KB</span>
      </div>
      {errors.maxKb && <p id={`${id}-err`} className={errCls}>{errors.maxKb}</p>}
    </fieldset>
  );
}

/** Switches the size limit off, and offers the quality that then decides the size. `sourceKind`: Auto keeps a PNG as PNG, where quality does not apply. */
export function NoLimitField({ form, update, sourceKind = null }: Pick<Props, 'form' | 'update'> & { sourceKind?: 'jpeg' | 'png' | 'webp' | null }) {
  const id = useId();
  const qualityVisible = form.noLimit && form.minKb.trim() === '' && !outputIsLossless(form.format, sourceKind);
  return (
    <fieldset className={fieldsetCls} data-testid="limit-options">
      <legend className="sr-only">Size limit</legend>
      <label className="flex min-h-11 items-center gap-2 text-base text-slate-950">
        <input type="checkbox" data-testid="no-limit" className="size-5 accent-teal-700" checked={form.noLimit} onChange={(e) => update({ noLimit: e.currentTarget.checked })} />
        <span>No size limit</span>
      </label>
      {form.noLimit ? (
        <p className={hintCls} data-testid="nolimit-note">
          No limit keeps the original pixel size, except for very large photos (above about 12 megapixels, for example 4000 × 3000): those are still reduced to fit your browser's memory.
        </p>
      ) : (
        <p className={hintCls}>The file is aimed to be under the number × 1,000 bytes, so it also passes a form that counts 1 KB as 1,024 bytes.</p>
      )}
      {qualityVisible && (
        <div>
          <label htmlFor={`${id}-q`} className={labelCls}>Quality: <span data-testid="quality-value">{form.quality}</span></label>
          <input
            id={`${id}-q`}
            data-testid="quality"
            type="range"
            min={1}
            max={100}
            step={1}
            value={form.quality}
            className="mt-1 h-11 w-full accent-teal-700"
            onChange={(e) => update({ quality: Number(e.currentTarget.value) })}
          />
          <p className={hintCls}>Without a size limit the image is saved at this fixed quality. Higher quality means a larger file.</p>
        </div>
      )}
    </fieldset>
  );
}
