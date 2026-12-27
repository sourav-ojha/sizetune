/** A made-up thumb print (no real person's): curved ridges inside an ellipse, on noisy paper that gets darker to the right. */
export interface PrintOpts { /** Centre and half sizes of the print. */ cx: number; cy: number; rx: number; ry: number; dropPct?: number; paper?: number; /** 0 to 1. */ strength?: number }

export function printPixel(w: number, h: number, o: PrintOpts) {
  const { cx, cy, rx, ry, dropPct = 0, paper = 225, strength = 0.75 } = o;
  let seed = 7;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return ((seed >> 16) % 13) - 6; };
  const ridge = Math.max(8, rx / 12); // about 12 ridges from the middle to the side
  return (x: number, y: number): [number, number, number, number] => {
    const level = paper * (1 - (dropPct / 100) * (x / Math.max(1, w - 1)));
    const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    const d = Math.hypot(x - cx, (y - cy - ry * 0.1) * 0.75) + 0.3 * ridge * Math.sin(x / (rx / 4)) + 0.3 * ridge * Math.cos(y / (ry / 5));
    const ink = e < 1 ? strength * (0.5 + 0.5 * Math.sin((d / ridge) * 2 * Math.PI)) : 0;
    const n = noise();
    return [level * (1 - ink) + n, level * (1 - ink) + n, level * (0.97 - 0.7 * ink) + n, 255].map((v) => Math.max(0, Math.min(255, Math.round(v)))) as [number, number, number, number];
  };
}
