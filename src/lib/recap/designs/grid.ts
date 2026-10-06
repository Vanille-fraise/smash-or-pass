import {
  CARD_ASPECT,
  HEADER_HEIGHT_PX,
  POSTER_PADDING_PX,
  RECAP_SIZE_PX,
} from "../brand";

// Grid fitting so mosaics of any size (3..120) fit without overflowing.
// Every column count is considered; the layout that spans the widest span of
// the region wins (full-bleed), then the largest 3:4 cell, then fewest gaps.

const FIT_EPSILON = 1e-9;

export type GridFit = {
  cols: number;
  rows: number;
  gap: number;
  cellW: number;
  cellH: number;
};

export function posterContentWidth(): number {
  return RECAP_SIZE_PX - POSTER_PADDING_PX * 2;
}

// Vertical space left for the grid after the header and a bottom breathing gap.
export function posterContentHeight(bottomGap = 24): number {
  return RECAP_SIZE_PX - POSTER_PADDING_PX * 2 - HEADER_HEIGHT_PX - bottomGap;
}

function gapFor(total: number): number {
  if (total > 60) return 6;
  if (total > 24) return 8;
  if (total > 8) return 12;
  return 16;
}

export function fitGrid(
  total: number,
  contentW = posterContentWidth(),
  contentH = posterContentHeight(),
): GridFit {
  const gap = gapFor(total);

  if (total <= 0) return { cols: 1, rows: 0, gap, cellW: 0, cellH: 0 };
  let best: GridFit | undefined;
  let bestOccupied = 0;
  for (let cols = 1; cols <= total; cols++) {
    const rows = Math.ceil(total / cols);
    const cellW = Math.min(
      (contentW - (cols - 1) * gap) / cols,
      ((contentH - (rows - 1) * gap) / rows) * CARD_ASPECT,
    );
    if (cellW <= 0) continue;
    const occupied = cols * cellW + (cols - 1) * gap;
    const wider = occupied > bestOccupied + FIT_EPSILON;
    const sameWidth = Math.abs(occupied - bestOccupied) <= FIT_EPSILON;
    if (
      !best ||
      wider ||
      (sameWidth &&
        (cellW > best.cellW + FIT_EPSILON ||
          (Math.abs(cellW - best.cellW) <= FIT_EPSILON &&
            cols * rows < best.cols * best.rows)))
    ) {
      best = { cols, rows, gap, cellW, cellH: cellW / CARD_ASPECT };
      bestOccupied = occupied;
    }
  }
  if (best) return best;
  // Tiny regions cannot accommodate the usual gaps; retain bounded cards.
  const cellW = Math.max(
    0,
    Math.min(contentW, (contentH / total) * CARD_ASPECT),
  );
  return { cols: 1, rows: total, gap: 0, cellW, cellH: cellW / CARD_ASPECT };
}

// Square (1:1) packing for avatar grids: picks the column count that best fills
// a w x h box and returns the largest square cell that fits.
export function squareFit(
  total: number,
  w: number,
  h: number,
  gap = 8,
): { cols: number; rows: number; gap: number; cell: number } {
  if (total <= 0) return { cols: 0, rows: 0, gap, cell: 0 };
  const cols = Math.max(
    1,
    Math.min(total, Math.round(Math.sqrt(total * (w / h)))),
  );
  const rows = Math.ceil(total / cols);
  const cell = Math.floor(
    Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows),
  );
  return { cols, rows, gap, cell: Math.max(0, cell) };
}
