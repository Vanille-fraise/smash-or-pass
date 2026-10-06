import React from "react";
import { BRAND } from "../brand";
import type { RecapData } from "../types";
import {
  CardTile,
  MoreChip,
  PosterFrame,
  PosterHeader,
  SquareCell,
} from "./kit";
import { posterContentWidth } from "./grid";

const HERO_WIDTH = 300;
const HERO_HEIGHT = 400;
const PICK_SIZE = 76;
const PICK_LIMIT = 10;
const SECTION_GAP = 28;

// Design 6: a typography-led recap. Counts stay readable even at 120 cards;
// the signature pick and capped contact sheet keep the artwork in the story.
export function StatsPoster(
  data: RecapData,
  logo: string | null,
): React.ReactElement {
  const picks = data.cards.filter((card) => card.smashed);
  const hero = picks[0];
  const ratio = data.total > 0 ? data.smashedCount / data.total : 0;
  const width = posterContentWidth();
  const statsWidth = width - HERO_WIDTH - SECTION_GAP;

  return (
    <PosterFrame>
      <PosterHeader data={data} logo={logo} compact />
      <div
        style={{
          display: "flex",
          color: BRAND.subtle,
          fontSize: 18,
          letterSpacing: 4,
          fontWeight: 700,
          marginTop: 20,
        }}
      >
        THE VERDICT
      </div>
      <div
        style={{
          display: "flex",
          gap: SECTION_GAP,
          marginTop: 24,
          height: HERO_HEIGHT,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: statsWidth,
            justifyContent: "space-between",
          }}
        >
          {[
            { count: data.smashedCount, label: "SMASHED", color: BRAND.smash },
            { count: data.passedCount, label: "PASSED", color: BRAND.pass },
          ].map(({ count, label, color }) => (
            <div
              key={label}
              style={{ display: "flex", alignItems: "center", gap: 24, color }}
            >
              <span
                style={{
                  fontSize: count >= 100 ? 128 : 164,
                  fontWeight: 900,
                  lineHeight: 1,
                  letterSpacing: -8,
                  width: 300,
                }}
              >
                {count}
              </span>
              <span style={{ fontSize: 25, fontWeight: 900, letterSpacing: 3 }}>
                {label}
              </span>
            </div>
          ))}
          <div
            style={{
              display: "flex",
              fontSize: 18,
              color: BRAND.subtle,
              letterSpacing: 2,
            }}
          >
            {`${data.total} CARDS. YOUR CALL.`}
          </div>
        </div>
        {hero ? (
          <CardTile card={hero} width={HERO_WIDTH} height={HERO_HEIGHT} />
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: HERO_WIDTH,
              height: HERO_HEIGHT,
              borderRadius: 12,
              backgroundColor: BRAND.surface,
              color: BRAND.subtle,
              fontSize: 28,
            }}
          >
            No picks this time
          </div>
        )}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 40,
          fontSize: 22,
          fontWeight: 700,
        }}
      >
        <span
          style={{ color: BRAND.smash }}
        >{`${Math.round(ratio * 100)}% SMASH RATE`}</span>
        <span style={{ color: BRAND.subtle }}>No second guesses.</span>
      </div>
      <div
        style={{
          display: "flex",
          width,
          height: 28,
          borderRadius: 7,
          overflow: "hidden",
          marginTop: 14,
          backgroundColor: BRAND.surfaceAlt,
        }}
      >
        {data.total > 0 ? (
          <>
            <div
              style={{
                display: "flex",
                width: width * ratio,
                height: 28,
                backgroundColor: BRAND.smash,
              }}
            />
            <div
              style={{
                display: "flex",
                width: width * (1 - ratio),
                height: 28,
                backgroundColor: BRAND.pass,
              }}
            />
          </>
        ) : null}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 18,
          fontWeight: 700,
          letterSpacing: 3,
          marginTop: 38,
          color: BRAND.subtle,
        }}
      >
        THE PICKED LINEUP
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginTop: 16,
        }}
      >
        {picks.slice(0, PICK_LIMIT).map((card) => (
          <SquareCell
            key={card.id}
            card={card}
            size={PICK_SIZE}
            ring={BRAND.smash}
          />
        ))}
        {picks.length > PICK_LIMIT ? (
          <MoreChip
            count={picks.length - PICK_LIMIT}
            color={BRAND.smash}
            size={40}
          />
        ) : null}
        {picks.length === 0 ? (
          <span style={{ fontSize: 22, color: BRAND.subtle }}>
            Everyone got a pass.
          </span>
        ) : null}
      </div>
    </PosterFrame>
  );
}
