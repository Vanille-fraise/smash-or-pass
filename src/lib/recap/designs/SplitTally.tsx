import React from "react";
import type { RecapData } from "../types";
import { BRAND, TALLY_LABEL_PASS, TALLY_LABEL_SMASH } from "../brand";
import { PosterFrame, PosterHeader, SquareCell, chunk, hexToRgba } from "./kit";
import { posterContentHeight, posterContentWidth, squareFit } from "./grid";

// Design 3 - Split Tally.
// A hard vertical split: green SMASH panel vs red PASS panel, each with a big
// count and a dense square avatar grid whose cell size scales with that side's
// count (3 -> a couple of huge faces, 120 -> a micro mosaic).

const PANEL_GAP = 16;
const PANEL_PAD = 20;
const PANEL_HEAD_H = 108;

function Panel({
  count,
  label,
  color,
  deep,
  cards,
  width,
  height,
}: {
  count: number;
  label: string;
  color: string;
  deep: string;
  cards: RecapData["cards"];
  width: number;
  height: number;
}): React.ReactElement {
  const innerW = width - PANEL_PAD * 2;
  const gridH = height - PANEL_PAD * 2 - PANEL_HEAD_H - 16;
  const fit = squareFit(cards.length, innerW, gridH, 8);
  const rows = chunk(cards, fit.cols);

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 24,
        backgroundColor: hexToRgba(deep, 0.28),
        border: `2px solid ${hexToRgba(color, 0.55)}`,
        padding: PANEL_PAD,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          height: PANEL_HEAD_H,
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <span style={{ fontSize: 84, fontWeight: 900, color, lineHeight: 1 }}>
          {count}
        </span>
        <span
          style={{
            fontSize: 22,
            fontWeight: 800,
            color,
            letterSpacing: 3,
            lineHeight: 1.2,
          }}
        >
          {label}
        </span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: fit.gap,
          alignItems: "center",
          marginTop: 16,
        }}
      >
        {rows.map((row, i) => (
          <div
            key={i}
            style={{ display: "flex", flexDirection: "row", gap: fit.gap }}
          >
            {row.map((card) => (
              <SquareCell
                key={card.id}
                card={card}
                size={fit.cell}
                ring={hexToRgba(color, 0.7)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SplitTally(
  data: RecapData,
  logo: string | null,
): React.ReactElement {
  const contentW = posterContentWidth();
  const panelH = posterContentHeight(16) - 16;
  const panelW = (contentW - PANEL_GAP) / 2;

  const smashed = data.cards.filter((c) => c.smashed);
  const passed = data.cards.filter((c) => !c.smashed);

  return (
    <PosterFrame>
      <PosterHeader data={data} logo={logo} compact />
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          marginTop: 16,
          height: panelH,
          gap: PANEL_GAP,
        }}
      >
        <Panel
          count={smashed.length}
          label={TALLY_LABEL_SMASH}
          color={BRAND.smash}
          deep={BRAND.smashDeep}
          cards={smashed}
          width={panelW}
          height={panelH}
        />
        <Panel
          count={passed.length}
          label={TALLY_LABEL_PASS}
          color={BRAND.pass}
          deep={BRAND.passDeep}
          cards={passed}
          width={panelW}
          height={panelH}
        />
      </div>
    </PosterFrame>
  );
}
