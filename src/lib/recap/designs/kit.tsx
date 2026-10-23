import React from "react";
import {
  BRAND,
  BANNER_MARK_HEIGHT_RATIO,
  CARD_ASPECT,
  CARD_RADIUS_PX,
  CORNER_MARK_SIZE_RATIO,
  D1_AVATAR_SIZE_PX,
  D1_IDENTITY_BOTTOM_GAP_PX,
  D1_IDENTITY_FONT_PX,
  D1_IDENTITY_GAP_PX,
  D1_SIDE_PADDING_PX,
  D1_TOP_ROW_HEIGHT_PX,
  EMOJI_PASS,
  EMOJI_SMASH,
  FONT_FAMILY,
  HEADER_HEIGHT_PX,
  HEADER_LOGO_PADDING_PX,
  HEADER_LOGO_SIZE_PX,
  MARK_GLYPH_RATIO,
  POSTER_PADDING_PX,
  RECAP_EMOJI_FONT_FAMILY,
  RECAP_SITE,
  RECAP_SIZE_PX,
  STAMP_FONT_WEIGHT,
  STAMP_LETTER_SPACING_EM,
  STAMP_ROTATE_DEG,
  WATERMARK_FONT_SIZE_PX,
  WATERMARK_GAP_PX,
  WATERMARK_LOGO_SIZE_PX,
  WATERMARK_OPACITY,
  WATERMARK_STROKE_WIDTH_PX,
} from "../brand";
import type { RecapCard, RecapData } from "../types";

// ---------------------------------------------------------------------------
// Pure helpers (no magic numbers inline in the designs).
// ---------------------------------------------------------------------------

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const int = parseInt(full.slice(0, 6), 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// Average glyph advance for Geist/sans as a fraction of font size. satori has no
// reliable text-overflow/ellipsis, so we budget the character count from the
// pixel width instead and add the ellipsis ourselves.
const AVG_CHAR_WIDTH = 0.52;

// Truncate `text` so it fits `maxWidthPx` at `fontSize`, adding an ellipsis.
export function fitText(
  text: string,
  fontSize: number,
  maxWidthPx: number,
): string {
  if (fontSize <= 0 || maxWidthPx <= 0) return "";
  const maxChars = Math.floor(maxWidthPx / (fontSize * AVG_CHAR_WIDTH));
  if (maxChars <= 1) return "";
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  if (size <= 0) return out;
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

// Height of a 3:4 card given its width.
export function cardHeight(width: number): number {
  return Math.round(width / CARD_ASPECT);
}

export function smashColor(card: Pick<RecapCard, "smashed">): string {
  return card.smashed ? BRAND.smash : BRAND.pass;
}

// ---------------------------------------------------------------------------
// Shared poster chrome.
// ---------------------------------------------------------------------------

export function PosterFrame({
  children,
  padding = POSTER_PADDING_PX,
}: {
  children: React.ReactNode;
  padding?: number;
}): React.ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: BRAND.bg,
        fontFamily: FONT_FAMILY,
        color: BRAND.fg,
        padding,
        position: "relative",
      }}
    >
      {children}
    </div>
  );
}

// Common header: list/player identity on the left, logo/site glass badge on the
// right. Reused by all designs for consistent branding.
export function PosterHeader({
  data,
  logo,
  compact = false,
}: {
  data: RecapData;
  logo: string | null;
  compact?: boolean;
}): React.ReactElement {
  const nameSize = compact ? 34 : 44;
  const playerSize = 20;
  const identityWidth = 430;
  const logoChipSize = HEADER_LOGO_SIZE_PX + HEADER_LOGO_PADDING_PX * 2;
  const playerName = data.playerName.trim() || "Anonymous player";
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 20,
        height: HEADER_HEIGHT_PX,
        flexShrink: 0,
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 6,
          width: identityWidth,
          maxWidth: identityWidth,
          minWidth: 0,
          flexShrink: 1,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            fontSize: nameSize,
            fontWeight: 800,
            color: BRAND.fg,
            lineHeight: 1.05,
            maxWidth: identityWidth,
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
            overflow: "hidden",
          }}
        >
          {fitText(data.listName, nameSize, identityWidth)}
        </div>
        <div
          style={{
            fontSize: playerSize,
            fontWeight: 500,
            color: BRAND.fg,
            lineHeight: 1.2,
            maxWidth: identityWidth,
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
            overflow: "hidden",
          }}
        >
          {fitText(`Played by ${playerName}`, playerSize, identityWidth)}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: 16,
          padding: 8,
          border: `1px solid ${hexToRgba(BRAND.white, 0.1)}`,
          borderRadius: 16,
          backgroundColor: hexToRgba(BRAND.black, 0.3),
          flexShrink: 0,
          whiteSpace: "nowrap",
        }}
      >
        {logo ? (
          <div
            style={{
              width: logoChipSize,
              height: logoChipSize,
              flexShrink: 0,
              borderRadius: 16,
              // Dark tile: the mark is a white card, so a white chip would swallow it.
              backgroundColor: BRAND.black,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: HEADER_LOGO_PADDING_PX,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logo}
              alt="Smashmaker"
              width={HEADER_LOGO_SIZE_PX}
              height={HEADER_LOGO_SIZE_PX}
              style={{ objectFit: "contain", flexShrink: 0 }}
            />
          </div>
        ) : null}
        <div
          style={{
            fontSize: 24,
            fontWeight: 600,
            color: BRAND.white,
            lineHeight: 1,
          }}
        >
          {RECAP_SITE}
        </div>
      </div>
    </div>
  );
}

// A round profile picture, or a flat initials disc when no avatar is supplied.
export function AvatarDisc({
  src,
  label,
  size,
}: {
  src?: string;
  label: string;
  size: number;
}): React.ReactElement {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          objectFit: "cover",
          flexShrink: 0,
        }}
      />
    );
  }
  const initial = (label.trim()[0] ?? "?").toUpperCase();
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: BRAND.surfaceAlt,
        color: BRAND.fg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: Math.round(size * 0.45),
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {initial}
    </div>
  );
}

// Design 1 top row: player avatar + name on the left, list name + creator
// avatar mirrored on the right, sitting just above the full-bleed mosaic. The
// names use the app's small uppercase label style (dashboard loader: semibold,
// tracking-wider, zinc-500), uppercased in JS so fitText metrics stay exact.
export function PosterIdentityRow({
  data,
}: {
  data: RecapData;
}): React.ReactElement {
  const playerName = (
    data.playerName.trim() || "Anonymous player"
  ).toUpperCase();
  const listName = data.listName.toUpperCase();
  const textBudget =
    RECAP_SIZE_PX / 2 -
    D1_SIDE_PADDING_PX -
    D1_AVATAR_SIZE_PX -
    D1_IDENTITY_GAP_PX;
  const textStyle = (align: "left" | "right"): React.CSSProperties => ({
    fontSize: D1_IDENTITY_FONT_PX,
    fontWeight: 600,
    color: BRAND.muted,
    letterSpacing: Math.round(D1_IDENTITY_FONT_PX * 0.05),
    lineHeight: 1.1,
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    overflow: "hidden",
    maxWidth: textBudget,
    textAlign: align,
  });
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: D1_SIDE_PADDING_PX,
        height: D1_TOP_ROW_HEIGHT_PX,
        flexShrink: 0,
        width: "100%",
        padding: `0 ${D1_SIDE_PADDING_PX}px ${D1_IDENTITY_BOTTOM_GAP_PX}px`,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: D1_IDENTITY_GAP_PX,
          minWidth: 0,
          flex: 1,
        }}
      >
        <AvatarDisc
          src={data.playerAvatar}
          label={playerName}
          size={D1_AVATAR_SIZE_PX}
        />
        <span style={textStyle("left")}>
          {fitText(playerName, D1_IDENTITY_FONT_PX, textBudget)}
        </span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: D1_IDENTITY_GAP_PX,
          minWidth: 0,
          flex: 1,
        }}
      >
        <span style={textStyle("right")}>
          {fitText(listName, D1_IDENTITY_FONT_PX, textBudget)}
        </span>
        <AvatarDisc
          src={data.creatorAvatar}
          label={data.listName}
          size={D1_AVATAR_SIZE_PX}
        />
      </div>
    </div>
  );
}

// The brand watermark: the navbar lockup stacked (raw logo centered above the
// wordmark) and scaled up big, faded across the whole poster. The wordmark is
// outlined so its shape stays readable over light artwork as well as dark.
export function PosterWatermark({
  logo,
}: {
  logo: string | null;
}): React.ReactElement {
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: WATERMARK_GAP_PX,
        opacity: WATERMARK_OPACITY,
      }}
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logo}
          alt="Smashmaker"
          width={WATERMARK_LOGO_SIZE_PX}
          height={WATERMARK_LOGO_SIZE_PX}
          style={{ objectFit: "contain", flexShrink: 0 }}
        />
      ) : null}
      <span
        style={{
          fontSize: WATERMARK_FONT_SIZE_PX,
          fontWeight: 600,
          color: BRAND.white,
          WebkitTextStrokeWidth: `${WATERMARK_STROKE_WIDTH_PX}px`,
          WebkitTextStrokeColor: BRAND.black,
          lineHeight: 1,
          whiteSpace: "nowrap",
        }}
      >
        {RECAP_SITE}
      </span>
    </div>
  );
}

// The rotated SMASH/PASS stamp, sized off a single `height` so it scales from a
// big hero down to a mosaic cell while keeping the in-app proportion.
export function Stamp({
  smashed,
  height,
}: {
  smashed: boolean;
  height: number;
}): React.ReactElement {
  const color = smashed ? BRAND.smash : BRAND.pass;
  const bg = hexToRgba(smashed ? BRAND.smashDeep : BRAND.passDeep, 0.55);
  const fontSize = Math.round(height * 0.46);
  const borderWidth = Math.max(3, Math.round(height * 0.11));
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transform: `rotate(${STAMP_ROTATE_DEG}deg)`,
        border: `${borderWidth}px solid ${color}`,
        borderRadius: Math.round(height * 0.16),
        backgroundColor: bg,
        padding: `${Math.round(height * 0.12)}px ${Math.round(height * 0.3)}px`,
        color,
        fontWeight: STAMP_FONT_WEIGHT,
        fontSize,
        letterSpacing: Math.round(fontSize * STAMP_LETTER_SPACING_EM),
        lineHeight: 1,
      }}
    >
      {smashed ? "SMASH" : "PASS"}
    </div>
  );
}

// Per-card verdict mark placement: the old corner badge chrome or a bottom
// banner, both carrying the fully-black emoji glyph on the verdict color.
export type VerdictMark = "corner" | "banner";

// A 3:4 card cell: cover image, optional bottom name bar, optional centered
// stamp, optional emoji verdict mark. `width` drives every internal proportion
// so it can be reused at any scale. `coloredBorder` distinguishes verdicts
// without covering the artwork.
export function CardTile({
  card,
  width,
  height = cardHeight(width),
  showName = true,
  showStamp = true,
  coloredBorder = false,
  dim = false,
  verdictMark,
}: {
  card: RecapCard;
  width: number;
  height?: number;
  showName?: boolean;
  showStamp?: boolean;
  coloredBorder?: boolean;
  dim?: boolean;
  verdictMark?: VerdictMark;
}): React.ReactElement {
  const color = smashColor(card);
  const nameHeight = Math.round(height * 0.2);
  const namePadX = Math.round(width * 0.06);
  const nameFontSize = Math.round(Math.min(26, nameHeight * 0.5));
  const cornerSize = Math.round(height * CORNER_MARK_SIZE_RATIO);
  const bannerHeight = Math.round(height * BANNER_MARK_HEIGHT_RATIO);
  const glyphStyle = (backing: number): React.CSSProperties => ({
    fontFamily: RECAP_EMOJI_FONT_FAMILY,
    fontSize: Math.round(backing * MARK_GLYPH_RATIO),
    color: BRAND.black,
    lineHeight: 1,
  });
  const emoji = card.smashed ? EMOJI_SMASH : EMOJI_PASS;

  return (
    <div
      style={{
        width,
        height,
        borderRadius: CARD_RADIUS_PX,
        flexShrink: 0,
        overflow: "hidden",
        position: "relative",
        display: "flex",
        backgroundColor: BRAND.surface,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={card.imageUrl}
        alt={card.name}
        width={width}
        height={height}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          objectFit: "cover",
          opacity: dim ? 0.65 : 1,
        }}
      />

      {showStamp ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width,
            height,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Stamp
            smashed={card.smashed}
            height={Math.round(Math.min(height * 0.25, width * 0.28))}
          />
        </div>
      ) : null}

      {showName ? (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width,
            height: nameHeight,
            backgroundColor: hexToRgba(BRAND.black, 0.62),
            display: "flex",
            alignItems: "center",
            padding: `0 ${namePadX}px`,
          }}
        >
          <span
            style={{
              color: BRAND.white,
              fontSize: nameFontSize,
              fontWeight: 600,
              lineHeight: 1.1,
              whiteSpace: "nowrap",
              maxWidth: width - namePadX * 2,
              textOverflow: "ellipsis",
              overflow: "hidden",
            }}
          >
            {fitText(card.name, nameFontSize, width - namePadX * 2)}
          </span>
        </div>
      ) : null}

      {/* Status ring paints above artwork and name bar but below the verdict
          marks: tabs and banners reach the true card edge with no translucent
          seam, and their emoji glyphs stay on top of the frame. Opaque so it
          reads continuous with the mark color it meets. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width,
          height,
          borderRadius: CARD_RADIUS_PX,
          border: coloredBorder
            ? `3px solid ${color}`
            : `1px solid ${BRAND.surfaceAlt}`,
        }}
      />

      {verdictMark === "corner" ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            width: cornerSize,
            height: cornerSize,
            backgroundColor: color,
            // Keep the inner notch proportional on tiny tabs instead of
            // letting the full card radius eat the whole square.
            borderBottomLeftRadius: Math.min(
              CARD_RADIUS_PX,
              Math.floor(cornerSize / 3),
            ),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span style={glyphStyle(cornerSize)}>{emoji}</span>
        </div>
      ) : null}

      {verdictMark === "banner" ? (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width,
            height: bannerHeight,
            backgroundColor: color,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span style={glyphStyle(bannerHeight)}>{emoji}</span>
        </div>
      ) : null}
    </div>
  );
}

// A square (1:1) avatar cell for the tally/grid designs. `dim` lays a flat dark
// veil over passed cards (grayscale art is prepared server-side); `ring` tints the
// border with the smash/pass color.
export function SquareCell({
  card,
  size,
  dim = false,
  ring,
}: {
  card: RecapCard;
  size: number;
  dim?: boolean;
  ring?: string;
}): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: Math.max(6, Math.round(size * 0.14)),
        overflow: "hidden",
        position: "relative",
        backgroundColor: BRAND.surface,
        border: ring ? `2px solid ${ring}` : `1px solid ${BRAND.surfaceAlt}`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={card.imageUrl}
        alt={card.name}
        width={size}
        height={size}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          objectFit: "cover",
        }}
      />
      {dim ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: size,
            height: size,
            backgroundColor: hexToRgba(BRAND.black, 0.25),
          }}
        />
      ) : null}
    </div>
  );
}

// "+K" overflow pill so capped strips can advertise the hidden remainder.
export function MoreChip({
  count,
  color,
  size = 30,
}: {
  count: number;
  color: string;
  size?: number;
}): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: size,
        flexShrink: 0,
        padding: `0 ${Math.round(size * 0.5)}px`,
        borderRadius: 999,
        border: `2px solid ${color}`,
        color,
        fontWeight: 800,
        fontSize: Math.round(size * 0.5),
        lineHeight: 1,
        whiteSpace: "nowrap",
      }}
    >
      {`+${count}`}
    </div>
  );
}
