import { describe, it, expect } from 'vitest';
import { splitProse } from '../src/lib/prose';

describe('splitProse', () => {
  it('keeps copy before the first h2 as the intro', () => {
    const { intro, sections } = splitProse('<p>Lead</p><h2>One</h2><p>a</p><h2>Two</h2><p>b</p>');
    expect(intro).toBe('<p>Lead</p>');
    expect(sections).toEqual([{ title: 'One', body: '<p>a</p>' }, { title: 'Two', body: '<p>b</p>' }]);
  });
  it('has no intro when the html starts with an h2', () => {
    const { intro, sections } = splitProse('\n  <h2 class="x">Only</h2><ul><li>i</li></ul>');
    expect(intro).toBe('');
    expect(sections).toEqual([{ title: 'Only', body: '<ul><li>i</li></ul>' }]);
  });
  it('keeps h3, tables and nested markup inside their section', () => {
    const { sections } = splitProse('<h2>A</h2><h3>q</h3><p>x</p><div><table><tr><td>1</td></tr></table></div><h2>B</h2>');
    expect(sections).toHaveLength(2);
    expect(sections[0].body).toContain('<h3>q</h3>');
    expect(sections[0].body).toContain('<table>');
    expect(sections[1]).toEqual({ title: 'B', body: '' });
  });
  it('returns the html as the intro when there is no h2', () => {
    expect(splitProse('<p>x</p>')).toEqual({ intro: '<p>x</p>', sections: [] });
  });
});
