/** Made-up photos of a signed sheet: noisy paper that gets darker from left to right, with wavy pen strokes at known places. */
export interface Stroke { x0: number; x1: number; y: number; amp: number; thick: number; rgb?: [number, number, number]; /** Instead of a colour: this many levels darker than the paper. */ faint?: number }
export interface Mask { ink: Uint8Array; /** The stroke plus the few pixels around it, which are neither clearly ink nor clearly paper. */ near: Uint8Array }

export const luminance = (d: Uint8ClampedArray, i: number) => 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];

export function shadedSheet(w: number, h: number, dropPct: number, strokes: Stroke[], paper = 225) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  let seed = 7;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return ((seed >> 16) % 9) - 4; };
  const masks: Mask[] = strokes.map(() => ({ ink: new Uint8Array(w * h), near: new Uint8Array(w * h) }));
  const box = { l: w, t: h, r: -1, b: -1 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const level = paper * (1 - (dropPct / 100) * (x / (w - 1)));
    let px = [level, level * 0.99, level * 0.95];
    strokes.forEach((s, k) => {
      if (x < s.x0 - 3 || x > s.x1 + 3) return;
      const slope = (s.amp / 28) * Math.cos(x / 28);
      const dist = Math.abs(y - (s.y + s.amp * Math.sin(x / 28))) / Math.hypot(1, slope); // to the wavy line, not straight up and down
      const inside = x >= s.x0 && x <= s.x1;
      if (dist < s.thick / 2 + 3) masks[k].near[i] = 1;
      if (inside && dist < s.thick / 2) {
        masks[k].ink[i] = 1;
        px = s.faint ? px.map((v) => v - s.faint!) : s.rgb!.map((v) => v * (level / paper));
        box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y);
      }
    });
    const n = noise();
    rgba.set([px[0] + n, px[1] + n, px[2] + n, 255], i * 4);
  }
  return { rgba, masks, ink: { x: box.l, y: box.t, width: box.r - box.l + 1, height: box.b - box.t + 1 } };
}

/** Of a stroke's own pixels: how many are still dark, and in how many separate pieces. */
export function strokePieces(d: Uint8ClampedArray, w: number, h: number, m: Mask) {
  const dark = new Uint8Array(w * h);
  let total = 0, kept = 0, pieces = 0;
  for (let i = 0; i < w * h; i++) if (m.ink[i]) { total++; if (luminance(d, i) < 128) { dark[i] = 1; kept++; } }
  for (let i = 0; i < w * h; i++) {
    if (!dark[i]) continue;
    pieces++;
    const todo = [i]; dark[i] = 0;
    while (todo.length) {
      const p = todo.pop()!, x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w, x > 0 ? p - w - 1 : -1, x < w - 1 ? p - w + 1 : -1, x > 0 ? p + w - 1 : -1, x < w - 1 ? p + w + 1 : -1]) if (q >= 0 && q < w * h && dark[q]) { dark[q] = 0; todo.push(q); }
    }
  }
  return { pieces, covered: total ? kept / total : 0 };
}
