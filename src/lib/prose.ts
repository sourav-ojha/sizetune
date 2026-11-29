/** Splits rendered long-form HTML at each <h2> into an intro (kept visible) and accordion sections. Used by Prose.astro. */
export interface ProseSection { title: string; body: string }

export function splitProse(html: string): { intro: string; sections: ProseSection[] } {
  const chunks = html.split(/(?=<h2[\s>])/);
  const intro = chunks[0].trimStart().startsWith('<h2') ? '' : chunks.shift()!.trim();
  const sections = chunks.map((c) => {
    const m = c.match(/^<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*)$/);
    return m ? { title: m[1], body: m[2] } : { title: '', body: c };
  });
  return { intro, sections };
}
