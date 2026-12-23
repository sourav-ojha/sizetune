// Build plan (build-plan.json): what the person or the orchestrating agent knows about the run that the approved specs do not say.
// `deliver init --plan <file>` reads it. A plan can only add things that make a run slower or more careful (a priority order, an
// extra dependency, a person-review hold, a note for the implementer, a split into several PRs); it has no way to name a config key, so it can never loosen
// the rules in .product/delivery.json. Every key is checked; an unknown key anywhere is an error.
import { FEATURE_ID } from './queue.mjs';

export const PLAN_VERSION = 1;
export const MAX_PLAN_BYTES = 65536;
const MAX_ORDER = 500;
const MAX_DEPS = 20;
const MAX_NOTE = 500;
const TOP = ['version', 'order', 'features'];
const MAX_PRS = 4;
const MAX_PART = 300;
const ENTRY = ['depends_on', 'hold', 'note', 'prs', 'parts'];
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g; // control, zero-width and bidi override characters

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const show = (v) => String(v).replace(CONTROL, ' ').slice(0, 40);
const unknown = (o, allowed, where, errs) => { for (const k of Object.keys(o)) if (!allowed.includes(k)) errs.push(`${where}: unknown key "${show(k)}" (allowed: ${allowed.join(', ')})`); };
const idList = (v, where, max, errs) => {
  if (!Array.isArray(v)) { errs.push(`${where}: expected a list of feature ids`); return []; }
  if (v.length > max) { errs.push(`${where}: at most ${max} ids`); return []; }
  const out = [];
  for (const id of v) {
    if (typeof id !== 'string' || !FEATURE_ID.test(id)) { errs.push(`${where}: "${show(id)}" is not a feature id (FEATURE-NNN)`); continue; }
    if (out.includes(id)) { errs.push(`${where}: ${id} is listed twice`); continue; }
    out.push(id);
  }
  return out;
};

// Returns { plan, errors }. plan = { order: [id], features: Map(id -> { depends_on: [id], hold: 'human'|null, note: string }) }.
export function parsePlan(text) {
  const errors = [];
  let raw;
  try { raw = JSON.parse(text); } catch (e) { return { plan: null, errors: [`not valid JSON (${String(e.message).slice(0, 120)})`] }; }
  if (!isObj(raw)) return { plan: null, errors: ['expected a JSON object'] };
  unknown(raw, TOP, 'plan', errors);
  if (raw.version !== PLAN_VERSION) errors.push(`version: must be ${PLAN_VERSION}`);
  const plan = { order: [], features: new Map() };
  if (raw.order !== undefined) plan.order = idList(raw.order, 'order', MAX_ORDER, errors);
  if (raw.features !== undefined) {
    if (!isObj(raw.features)) errors.push('features: expected an object keyed by feature id');
    else {
      for (const [id, e] of Object.entries(raw.features)) {
        const where = `features.${show(id)}`;
        if (!FEATURE_ID.test(id)) { errors.push(`${where}: not a feature id (FEATURE-NNN)`); continue; }
        if (!isObj(e)) { errors.push(`${where}: expected an object`); continue; }
        unknown(e, ENTRY, where, errors);
        const ent = { depends_on: [], hold: null, note: '', prs: 1, parts: [] };
        if (e.depends_on !== undefined) {
          ent.depends_on = idList(e.depends_on, `${where}.depends_on`, MAX_DEPS, errors);
          if (ent.depends_on.includes(id)) errors.push(`${where}.depends_on: ${id} cannot depend on itself`);
        }
        if (e.hold !== undefined) { if (e.hold === 'human') ent.hold = 'human'; else errors.push(`${where}.hold: only "human" (a person reviews before merge) is allowed; a plan cannot lower a hold`); }
        if (e.note !== undefined) {
          if (typeof e.note !== 'string' || e.note.length > MAX_NOTE) errors.push(`${where}.note: a string of at most ${MAX_NOTE} characters`);
          else ent.note = e.note.replace(CONTROL, ' ').trim();
        }
        if (e.prs !== undefined) {
          if (Number.isInteger(e.prs) && e.prs >= 2 && e.prs <= MAX_PRS) ent.prs = e.prs;
          else errors.push(`${where}.prs: a whole number from 2 to ${MAX_PRS} (leave it out for a one-PR feature)`);
        }
        if (e.parts !== undefined) {
          if (!Array.isArray(e.parts) || e.parts.some((p) => typeof p !== 'string' || !p.replace(CONTROL, ' ').trim() || p.length > MAX_PART)) errors.push(`${where}.parts: a list of non-empty strings of at most ${MAX_PART} characters, one per PR`);
          else if (ent.prs < 2) errors.push(`${where}.parts needs prs (2 or more)`);
          else if (e.parts.length > ent.prs) errors.push(`${where}.parts: at most ${ent.prs} entries (one per PR)`);
          else ent.parts = e.parts.map((p) => p.replace(CONTROL, ' ').trim());
        }
        plan.features.set(id, ent);
      }
    }
  }
  return errors.length ? { plan: null, errors } : { plan, errors: [] };
}

// Every feature id the plan names (order, depends_on and feature keys), for checking against the features directory.
export function planIds(plan) {
  const ids = new Set(plan.order);
  for (const [id, e] of plan.features) { ids.add(id); for (const d of e.depends_on) ids.add(d); }
  return [...ids];
}
