import { loadPages, textOf as rawText, walkNodes, isHtmlEl, getAttr } from '../scripts/verify-lib.mjs';

// Reads the BUILT pages (run `pnpm run build` first), so a test sees what a visitor and a crawler see.
type Node = Parameters<typeof rawText>[0];
const pages = new Map<string, { doc: Node }>(loadPages('dist').map((p: { route: string; doc: Node }) => [p.route, p]));

const all = (root: Node, tag: string): Node[] => [...walkNodes(root)].filter((n) => isHtmlEl(n, tag)) as Node[];
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
// The hydration scripts Astro places inside <main> are not text anybody reads.
const skip = (el: { tagName: string }) => el.tagName === 'script' || el.tagName === 'style';
const textOf = (n: Node) => rawText(n, skip as () => boolean); // the .mjs default argument makes TypeScript infer a function without parameters

export function page(route: string) {
  const p = pages.get(route);
  if (!p) throw new Error(`no built page for ${route}`);
  const main = all(p.doc, 'main')[0];
  const metas = all(p.doc, 'meta');
  return {
    title: squash(textOf(all(p.doc, 'title')[0])),
    description: getAttr(metas.find((m) => getAttr(m, 'name') === 'description'), 'content') ?? '',
    h1: squash(textOf(all(p.doc, 'h1')[0])),
    text: squash(textOf(main)),
    /** Text of every element with this tag inside <main>. */
    texts: (tag: string) => all(main, tag).map((n) => squash(textOf(n))),
    /** Paragraphs and list items that contain a link to `href`, as text. */
    around: (href: string) => [...all(main, 'p'), ...all(main, 'li')].filter((n) => all(n, 'a').some((a) => getAttr(a, 'href') === href)).map((n) => squash(textOf(n))),
    ids: [...walkNodes(main)].map((n) => getAttr(n as Node, 'id')).filter(Boolean),
    links: all(main, 'a').map((a) => ({ href: getAttr(a, 'href') ?? '', text: squash(textOf(a)) })),
    lang: (code: string) => [...walkNodes(main)].filter((n) => getAttr(n as Node, 'lang') === code).map((n) => ({ tag: (n as { tagName: string }).tagName, text: squash(textOf(n as Node)) })),
    head: (tag: string) => all(all(p.doc, 'head')[0], tag).map((n) => Object.fromEntries(((n as { attrs: { name: string; value: string }[] }).attrs ?? []).map((a) => [a.name, a.value]))),
    jsonLd: () => all(p.doc, 'script').filter((s) => getAttr(s, 'type') === 'application/ld+json').map((s) => JSON.parse((s as { childNodes: { value: string }[] }).childNodes[0].value)),
  };
}
export const routes = () => [...pages.keys()];
