import React from "react";
import type { RecapData } from "../types";
import { BRAND, TALLY_LABEL_PASS, TALLY_LABEL_SMASH } from "../brand";
import { PosterFrame, PosterHeader, SquareCell, chunk, hexToRgba } from "./kit";
import { posterContentHeight, posterContentWidth, squareFit } from "./grid";

// Design 5 - Stacked Mosaics.
// Equal SMASHED and PASSED sections share count badges, horizontal rules, and
// full-color square mosaics with matching group-colored rings.

const SECTION_GAP = 24;
const HEADER_GAP = 16;
const LABEL_H = 44;
const GRID_TOP_GAP = 12;

function CountMosaicSection({
  cards,
  label,
  color,
  deep,
  width,
  height,
}: {
  cards: RecapData["cards"];
  label: string;
  color: string;
  deep: string;
  width: number;
  height: number;
}): React.ReactElement {
  const fit = squareFit(
    cards.length,
    width,
    height - LABEL_H - GRID_TOP_GAP,
    8,
  );
  const rows = chunk(cards, fit.cols);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        width,
        height,
      }}
    >
      <div
        style={{
          height: LABEL_H,
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: 34,
            padding: "0 16px",
            borderRadius: 8,
            backgroundColor: hexToRgba(deep, 0.5),
            border: `2px solid ${color}`,
          }}
        >
          <span
            style={{
              color,
              fontWeight: 800,
              fontSize: 16,
              letterSpacing: 2,
              lineHeight: 1,
              whiteSpace: "nowrap",
            }}
          >
            {label} {cards.length}
          </span>
        </div>
        <div
          style={{
            flex: 1,
            height: 2,
            backgroundColor: hexToRgba(color, 0.35),
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: fit.gap,
          alignItems: "center",
          marginTop: GRID_TOP_GAP,
        }}
      >
        {rows.map((row, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              flexDirection: "row",
              gap: fit.gap,
            }}
          >
            {row.map((card) => (
              <SquareCell
                key={card.id}
                card={card}
                size={fit.cell}
                ring={hexToRgba(color, 0.5)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function TcgBinderShelf(
  data: RecapData,
  logo: string | null,
): React.ReactElement {
  const contentW = posterContentWidth();
  const contentH = posterContentHeight(HEADER_GAP);
  const sectionH = (contentH - SECTION_GAP) / 2;
  const smashed = data.cards.filter((c) => c.smashed);
  const passed = data.cards.filter((c) => !c.smashed);

  return (
    <PosterFrame>
      <PosterHeader data={data} logo={logo} compact />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: HEADER_GAP,
          height: contentH,
          gap: SECTION_GAP,
        }}
      >
        <CountMosaicSection
          cards={smashed}
          label={TALLY_LABEL_SMASH}
          color={BRAND.smash}
          deep={BRAND.smashDeep}
          width={contentW}
          height={sectionH}
        />
        <CountMosaicSection
          cards={passed}
          label={TALLY_LABEL_PASS}
          color={BRAND.pass}
          deep={BRAND.passDeep}
          width={contentW}
          height={sectionH}
        />
      </div>
    </PosterFrame>
  );
}
