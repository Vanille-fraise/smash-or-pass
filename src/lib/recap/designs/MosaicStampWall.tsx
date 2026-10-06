import React from "react";
import type { RecapData } from "../types";
import { D1_TOP_ROW_HEIGHT_PX, RECAP_SIZE_PX } from "../brand";
import {
  CardTile,
  PosterFrame,
  PosterIdentityRow,
  PosterWatermark,
  chunk,
  type VerdictMark,
} from "./kit";
import { fitGrid } from "./grid";

// Design 1 - Mosaic Stamp Wall.
// A full-bleed contact sheet: a slim identity row (player left, list + creator
// right) sits above an edge-to-edge 3:4 grid; the grid centers vertically when
// the cards do not fill the region, and the brand lockup is watermarked
// faintly across the center. fitGrid spans the whole region width; smashed
// cards come first, order kept within each verdict.
export function MosaicStampWall(
  data: RecapData,
  logo: string | null,
  verdictMark?: VerdictMark,
): React.ReactElement {
  const contentW = RECAP_SIZE_PX;
  const contentH = RECAP_SIZE_PX - D1_TOP_ROW_HEIGHT_PX;
  const fit = fitGrid(data.total, contentW, contentH);
  const ordered = [...data.cards].sort(
    (a, b) => Number(b.smashed) - Number(a.smashed),
  );
  const rows = chunk(ordered, fit.cols);

  return (
    <PosterFrame padding={0}>
      <PosterIdentityRow data={data} />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: fit.gap,
          width: contentW,
          height: contentH,
          alignItems: "flex-start",
          justifyContent: "center",
        }}
      >
        {rows.map((row, rowIndex) => (
          <div
            key={rowIndex}
            style={{
              display: "flex",
              flexDirection: "row",
              gap: fit.gap,
              width: fit.cols * fit.cellW + (fit.cols - 1) * fit.gap,
            }}
          >
            {row.map((card) => (
              <CardTile
                key={card.id}
                card={card}
                width={fit.cellW}
                height={fit.cellH}
                showName={false}
                showStamp={false}
                coloredBorder
                verdictMark={verdictMark}
              />
            ))}
          </div>
        ))}
      </div>
      <PosterWatermark logo={logo} />
    </PosterFrame>
  );
}
