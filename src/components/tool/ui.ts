/** Shared Tailwind class strings (no inline styles anywhere: CSP forbids them). One green button per screen; everything else is ink on white. */
export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
const btn = `inline-flex min-h-11 items-center justify-center rounded-lg border-[1.5px] px-5 py-2 text-base font-semibold ${focusRing} disabled:cursor-not-allowed disabled:opacity-50`;
export const btnPrimary = `${btn} border-teal-700 bg-teal-700 text-white hover:border-teal-800 hover:bg-teal-800`;
export const btnSecondary = `${btn} border-slate-950 bg-white text-slate-950 hover:bg-slate-100`;
export const btnToggleOn = `${btn} border-slate-950 bg-slate-950 text-white`;
export const btnToggleOff = `${btn} border-slate-400 bg-white text-slate-950 hover:border-slate-950`;
export const inputCls = `min-h-11 w-full rounded-lg border-[1.5px] border-slate-950 bg-white px-3.5 py-2 text-base text-slate-950 placeholder:text-slate-500 aria-[invalid=true]:border-red-700 ${focusRing}`;
export const labelCls = 'block text-sm font-medium text-slate-900';
export const hintCls = 'mt-1 text-sm text-slate-600';
export const errCls = 'mt-1 text-sm font-medium text-red-800';
export const fieldsetCls = 'min-w-0 space-y-3';
export const legendCls = 'mb-2 text-base font-semibold text-slate-950';
export const panelCls = 'rounded-3xl border-[1.5px] border-slate-950 bg-white p-4 sm:p-6';
