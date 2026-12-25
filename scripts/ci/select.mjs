// Which browser tests can a set of changed files affect? The rule for every doubt is the same: run all of them and say why.
import { buildSiteMap } from './site-map.mjs';
import { buildSpecMap } from './spec-map.mjs';

/** Documents and agent files: no test and no deploy depends on them. Only root-level *.md: src/content/** is site text. */
const DOCUMENTS = [/^[^/]+\.md$/, /^(docs|QA|AUDIT|\.product|\.claude|\.agents|\.growth)\//, /^skills-lock\.json$/];
/** A file used by more pages than this is shared code: it runs everything, because so many tools depend on it. */
export const SHARED_ABOVE = 12;

export const isDocument = (file) => DOCUMENTS.some((re) => re.test(file));
export const onlyDocuments = (changes) => changes.length > 0 && changes.every((c) => isDocument(c.path));

/** `git diff --name-status -z --no-renames`: a rename arrives as the old path deleted and the new path added. */
export function parseChanges(z) {
  const t = z.split('\0');
  if (t.pop() !== '' || t.length % 2) throw new Error('the list of changed files is not readable');
  return t.flatMap((x, i) => (i % 2 ? [] : [{ status: x, path: t[i + 1] }]));
}

export const readMaps = (root) => { const site = buildSiteMap(root); return { site, specs: buildSpecMap(root, site.routes) }; };

/**
 * @param {{ root: string, changes: { status: string, path: string }[], maps?: any }} input  `maps`: from readMaps, when several changes are judged
 * @returns {{ mode: 'documents'|'some'|'all', reasons: string[], specs: string[], pages: string[], newPages: string[] }}
 *   `pages` limits the tests that loop over every page; `newPages` are addresses added by the change, checked for accessibility too.
 */
export function selectTests({ root, changes, maps }) {
  if (!changes.length) return everything(['no changed file was found']);
  if (onlyDocuments(changes)) return { mode: 'documents', reasons: ['only documents or agent files changed'], specs: [], pages: [], newPages: [] };

  const { site, specs } = maps ?? readMaps(root);
  const inSpec = (file) => [...specs].filter(([, s]) => s.files.has(file)).map(([name]) => name);
  const all = [];
  const reasons = [];
  const pages = new Set();
  const chosen = new Set();
  const newPages = changes.filter((c) => c.status === 'A').flatMap((c) => site.addressesOf(c.path)).sort();

  for (const { status, path: file } of changes) {
    if (isDocument(file)) continue;
    if (/^e2e\/ads\/[^/]+\.spec\.ts$/.test(file)) { reasons.push(`${file}: the ads tests run for every change`); continue; }
    const used = inSpec(file);
    if (/^tests\/.+\.test\.ts$/.test(file) && !used.length) { reasons.push(`${file}: a unit test, no browser test uses it`); continue; }
    if (status === 'D') { all.push(`${file} was deleted or renamed`); continue; }
    if (status !== 'A' && status !== 'M') { all.push(`${file} changed in an unusual way (${status})`); continue; }
    if (specs.has(file)) {
      if (specs.get(file).limited) all.push(`${file} tests every page`);
      else { chosen.add(file); reasons.push(`${file} is a browser test`); }
      continue;
    }
    const hit = file.startsWith('src/') ? site.pagesOf(file) : [];
    if (!hit.length && !(file.startsWith('src/') && used.length)) { all.push(`${file} is not a file the selection can place`); continue; }
    if (site.unresolved.length) { all.push(`${file} changed and not every import can be followed (${site.unresolved[0]})`); continue; }
    if (hit.length > SHARED_ABOVE) { all.push(`${file} is shared by ${hit.length} pages`); continue; }
    if (used.some((s) => specs.get(s).limited)) { all.push(`${file} is data of a test that visits every page`); continue; }
    hit.forEach((p) => pages.add(p));
    used.forEach((s) => chosen.add(s));
    reasons.push(`${file} is used by ${hit.join(', ') || 'browser tests only'}`);
  }
  if (all.length) return everything(all, newPages);

  if (pages.size) {
    for (const [name, s] of specs) {
      if (s.undetermined) { chosen.add(name); reasons.push(`${name} always runs: ${s.undetermined}`); }
      else if (s.limited || [...s.pages].some((p) => pages.has(p))) chosen.add(name);
    }
    if (!chosen.size) return everything(['site files changed but no browser test was found for them'], newPages);
  }
  return { mode: 'some', reasons, specs: [...chosen].sort(), pages: [...pages].sort(), newPages };
}

export const everything = (reasons, newPages = []) => ({ mode: 'all', reasons, specs: [], pages: [], newPages });
