import { describe, it, expect } from 'vitest';
import { GRID_ROWS, MIN_TILE_PX, gridLayout, tileName, type Fit } from '../src/lib/grid-split';

type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const SIZES = [[3000, 3000], [4000, 3000], [3000, 4000], [1080, 1350], [1921, 1081], [17, 9], [9, 17], [10000, 100]] as const;

describe('gridLayout', () => {
  it('AC-1: a 3000x3000 picture split in 9 gives 9 tiles of 1000x1000, numbered in posting order', () => {
    const l = gridLayout({ width: 3000, height: 3000, rows: 3, fit: 'crop' });
    expect(l.tiles).toHaveLength(9);
    for (const t of l.tiles) expect([t.w, t.h]).toEqual([1000, 1000]);
    expect(l.tiles.map((t) => t.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // Posting order: last row first, right to left, so the last post lands top left (Instagram shows the newest post first).
    expect(l.tiles.map((t) => [t.row, t.col])).toEqual([[2, 2], [2, 1], [2, 0], [1, 2], [1, 1], [1, 0], [0, 2], [0, 1], [0, 0]]);
    expect(l.tiles[0]).toMatchObject({ x: 2000, y: 2000 });
    expect(l.tiles[8]).toMatchObject({ x: 0, y: 0 });
  });

  it('AC-2: for every size, row count and fit the tiles do not overlap, leave no gap and stay inside the used area', () => {
    for (const [width, height] of SIZES) for (const rows of GRID_ROWS) for (const fit of ['crop', 'pad'] as Fit[]) {
      const { area, tiles } = gridLayout({ width, height, rows, fit });
      const label = `${width}x${height} rows=${rows} ${fit}`;
      expect(tiles, label).toHaveLength(rows * 3);
      expect(tiles.reduce((s, t) => s + t.w * t.h, 0), `${label}: tile areas add up to the used area`).toBe(area.w * area.h);
      for (const t of tiles) expect(t.x >= area.x && t.y >= area.y && t.x + t.w <= area.x + area.w && t.y + t.h <= area.y + area.h, `${label}: tile ${t.n} inside`).toBe(true);
      for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) expect(overlap(tiles[i], tiles[j]), `${label}: ${i} vs ${j}`).toBe(false);
    }
  });

  it('AC-4: a 4000x3000 picture with 3 rows is cropped to a centred square, or padded without cutting anything', () => {
    const crop = gridLayout({ width: 4000, height: 3000, rows: 3, fit: 'crop' }).area;
    expect(crop).toEqual({ x: 500, y: 0, w: 3000, h: 3000 });
    const pad = gridLayout({ width: 4000, height: 3000, rows: 3, fit: 'pad' }).area;
    expect(pad.w / pad.h).toBe(1);
    expect(pad.x).toBeLessThanOrEqual(0); // the picture lies wholly inside the padded area
    expect(pad.y).toBeLessThanOrEqual(0);
    expect(pad.x + pad.w).toBeGreaterThanOrEqual(4000);
    expect(pad.y + pad.h).toBeGreaterThanOrEqual(3000);
    expect(Math.abs(-pad.y - (pad.y + pad.h - 3000))).toBeLessThanOrEqual(1); // top and bottom padding are equal to within a pixel
  });

  it('keeps tiles square and the area at the grid shape for 3 and 6 tiles too', () => {
    for (const rows of GRID_ROWS) {
      const { area, tiles } = gridLayout({ width: 1000, height: 700, rows, fit: 'crop' });
      expect(area.w / area.h).toBeCloseTo(3 / rows, 10);
      for (const t of tiles) expect(t.w).toBe(t.h);
    }
  });

  it('edge case: a picture too small for 3 px per tile reports a smallest tile under the minimum', () => {
    expect(gridLayout({ width: 8, height: 100, rows: 1, fit: 'crop' }).minSide).toBeLessThan(MIN_TILE_PX);
    expect(gridLayout({ width: 9, height: 9, rows: 3, fit: 'crop' }).minSide).toBeGreaterThanOrEqual(MIN_TILE_PX);
  });

  it('AC-7 naming: tile files are tile-NN with the chosen extension', () => {
    expect(tileName(1, 'jpg')).toBe('tile-01.jpg');
    expect(tileName(9, 'png')).toBe('tile-09.png');
  });
});
