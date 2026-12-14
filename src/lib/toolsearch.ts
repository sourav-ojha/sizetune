// Client-side matching for the search box on /tools/ (FEATURE-072). Pure, so it is unit tested; nothing is sent or stored.
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** True when every word typed appears in the title or the blurb (case and punctuation ignored). A blank query matches all. */
export function matchesQuery(query: string, tool: { title: string; blurb: string }): boolean {
  const q = words(query);
  if (q.length === 0) return true;
  const hay = words(`${tool.title} ${tool.blurb}`).join(' ');
  return q.every((w) => hay.includes(w));
}
