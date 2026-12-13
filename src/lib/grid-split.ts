// Pure layout for splitting one picture into an Instagram-style grid (FEATURE-062): 3 columns by 1, 2 or 3 rows of square tiles. No DOM, so it is unit tested.

export interface Box { x: number; y: number; w: number; h: number }
export interface Tile extends Box {
  /** 1-based number in posting order, used in the file name. */
  n: number;
  /** 0-based position in the grid, counted from the top left. */
  row: number;
  col: number;
}
export type Fit = 'crop' | 'pad';
export type Format = 'jpg' | 'png';
export interface GridIn { width: number; height: number; rows: number; fit: Fit }
export interface GridOut {
  /** The part of the picture's plane that is split, in picture pixels. With "pad" it is larger than the picture and the picture lies inside it. */
  area: Box;
  /** Tile boxes in picture pixels, in posting order. A box can reach outside the picture only when padding. */
  tiles: Tile[];
  /** Side of the square tile. */
  side: number;
}

export const GRID_COLS = 3;
export const GRID_ROWS = [1, 2, 3] as const;
/** The smallest tile side that is worth making. */
export const MIN_TILE_PX = 3;

/**
 * Cuts the picture into square tiles. "crop" keeps the largest centred area of the grid shape (the edges that do not fit are dropped); "pad" grows the
 * area until the whole picture fits and centres the picture in it. Tiles are whole pixels, so they sum to the area exactly, with no gap or overlap.
 * Posting order is the last row first and right to left, so that the first tile posted ends up bottom right and the last one top left, because
 * Instagram shows the newest post first.
 */
export function gridLayout({ width, height, rows, fit }: GridIn): GridOut & { minSide: number } {
  const r = Math.max(1, Math.round(rows));
  const side = fit === 'crop'
    ? Math.max(0, Math.min(Math.floor(width / GRID_COLS), Math.floor(height / r)))
    : Math.max(1, Math.ceil(width / GRID_COLS), Math.ceil(height / r));
  const w = side * GRID_COLS, h = side * r;
  const area: Box = { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w, h };
  const tiles: Tile[] = [];
  let n = 1;
  for (let row = r - 1; row >= 0; row--) for (let col = GRID_COLS - 1; col >= 0; col--) {
    tiles.push({ n: n++, row, col, x: area.x + col * side, y: area.y + row * side, w: side, h: side });
  }
  // The smallest side that still carries picture: a padded tile is mostly border when the picture is thin, so judge the picture, not the border.
  const minSide = fit === 'crop' ? side : Math.min(Math.floor(width / GRID_COLS), Math.floor(height / r));
  return { area, tiles, side, minSide };
}

/** File name of a tile, e.g. tile-01.jpg. */
export const tileName = (n: number, format: Format) => `tile-${String(n).padStart(2, '0')}.${format}`;
