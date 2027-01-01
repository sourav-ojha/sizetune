import { describe, it, expect } from 'vitest';
import { STYLES, applyStyle, clampInput, MAX_INPUT, emojiLetters, usernameIdeas, bioLines, bioCount } from '../src/lib/fancytext';

const cps = (s: string) => [...s].length;
const out = (id: string, text: string) => applyStyle(text, id);

describe('fancy styles (FEATURE-067)', () => {
  it('AC-1: Hello gives at least 10 styles, with the exact bold and double-struck strings', () => {
    expect(STYLES.length).toBeGreaterThanOrEqual(10);
    expect(out('bold', 'Hello')).toBe('𝐇𝐞𝐥𝐥𝐨');
    expect(out('double-struck', 'Hello')).toBe('ℍ𝕖𝕝𝕝𝕠');
    for (const s of STYLES) expect(out(s.id, 'Hello'), s.id).not.toBe('Hello');
  });

  it('holes in the Unicode math blocks use the letterlike code points', () => {
    expect(out('script', 'HeB')).toBe('ℋℯℬ');
    expect(out('fraktur', 'CHZ')).toBe('ℭℌℨ');
    expect(out('italic', 'h')).toBe('ℎ');
    expect(out('bold', 'a1')).toBe('𝐚𝟏');
    expect(out('circled', 'Az09')).toBe('Ⓐⓩ⓪⑨');
    expect(out('small-caps', 'Hello')).toBe('Hᴇʟʟᴏ');
  });

  it('AC-3: unmapped characters stay, and no style makes the text shorter in code points', () => {
    const input = 'Café 2026 ! 你好 😀';
    for (const s of STYLES) {
      const r = out(s.id, input);
      expect(cps(r), s.id).toBeGreaterThanOrEqual(cps(input));
    }
    expect(out('bold', 'Café 2026 !')).toBe('𝐂𝐚𝐟é 𝟐𝟎𝟐𝟔 !');
    expect(out('bold', '你好 😀')).toBe('你好 😀');
  });

  it('upside down reverses the order as well as mapping; strike and underline add a mark per grapheme, emoji kept whole', () => {
    expect(out('upside-down', 'ab')).toBe('qɐ');
    expect(out('strikethrough', 'ab')).toBe('a̶b̶');
    expect(out('underline', 'a😀')).toBe('a̲😀̲');
    expect(out('strikethrough', 'a\nb')).toBe('a̶\nb̶');
  });

  it('upside down flips punctuation pairs to their mirror, one for one', () => {
    expect(out('upside-down', '(a),"b"!')).toBe("¡„q„'(ɐ)");
  });

  it('empty input gives empty output for every style', () => {
    for (const s of STYLES) expect(out(s.id, ''), s.id).toBe('');
  });

  it('AC-12: 5,000 characters in every style takes under a second', () => {
    const big = 'Hello World 2026 ! é😀 '.repeat(300).slice(0, MAX_INPUT);
    const t = performance.now();
    for (const s of STYLES) out(s.id, big);
    expect(performance.now() - t).toBeLessThan(1000); // 100 ms failed at random on a busy machine; a runaway loop still fails
  });

  it('input is capped at the stated length and says so', () => {
    expect(clampInput('x'.repeat(MAX_INPUT + 5))).toEqual({ text: 'x'.repeat(MAX_INPUT), cut: true });
    expect(clampInput('hi')).toEqual({ text: 'hi', cut: false });
  });
});

describe('emoji letters (AC-5)', () => {
  it('Hi 2 gives regional-indicator H and I, the keycap sequence for 2 and keeps the space', () => {
    const r = emojiLetters('Hi 2', 'regional');
    expect(r).toContain('\u{1F1ED}');
    expect(r).toContain('\u{1F1EE}');
    expect(r).toContain('2️⃣');
    expect(r).toContain(' ');
  });
  it('adjacent regional indicators are kept apart so they do not merge into a flag', () => {
    expect(emojiLetters('HI', 'regional')).toBe('\u{1F1ED}‌\u{1F1EE}');
  });
  it('squared and circled forms; other characters pass through', () => {
    expect(emojiLetters('a!', 'squared')).toBe('\u{1F170}!');
    expect(emojiLetters('b!', 'circled')).toBe('Ⓑ!');
  });
});

describe('username ideas (AC-7)', () => {
  it('sky, photo gives 5 to 20 distinct ideas within the cap, in a stable order', () => {
    const a = usernameIdeas('sky, photo', 20);
    expect(a.length).toBeGreaterThanOrEqual(5);
    expect(a.length).toBeLessThanOrEqual(20);
    expect(new Set(a).size).toBe(a.length);
    for (const u of a) expect(u.length, u).toBeLessThanOrEqual(20);
    expect(usernameIdeas('sky, photo', 20)).toEqual(a);
  });
  it('a tight cap is honoured; keywords are cleaned; nothing typed gives nothing', () => {
    for (const u of usernameIdeas('Sky Photo!!', 8)) expect(u.length).toBeLessThanOrEqual(8);
    expect(usernameIdeas('Sky Photo!!', 30).every((u) => /^[a-z0-9._]+$/.test(u))).toBe(true);
    expect(usernameIdeas('  ,, ', 20)).toEqual([]);
  });
});

describe('bio lines and counter (AC-8)', () => {
  it('fills templates with the user words and skips templates that need a missing word', () => {
    const lines = bioLines({ name: 'Asha', work: 'photographer', interest: '', place: 'Pune' });
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) { expect(l).not.toMatch(/[{}]/); expect(l).not.toMatch(/undefined/); }
    expect(lines.some((l) => l.includes('photographer') && l.includes('Pune'))).toBe(true);
    expect(bioLines({ name: '', work: '', interest: '', place: '' })).toEqual([]);
  });
  it('a 160 character bio against a 150 limit is 10 over; code points are counted, not UTF-16 units', () => {
    expect(bioCount('a'.repeat(160), 150)).toEqual({ count: 160, over: 10, remaining: 0 });
    expect(bioCount('😀'.repeat(3), 150)).toEqual({ count: 3, over: 0, remaining: 147 });
  });
});
