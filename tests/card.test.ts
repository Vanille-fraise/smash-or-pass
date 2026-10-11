import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import Module from "node:module";
import { before, test } from "node:test";
import { load } from "cheerio";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CARD_ASPECT_RATIO,
  CARD_RADIUS_PX,
  VERDICT_PASS_COLOR,
  VERDICT_SMASH_COLOR,
  VERDICT_STAMP_ROTATE_DEG,
} from "../src/lib/card/tokens";
import {
  BRAND,
  CARD_ASPECT,
  CARD_RADIUS_PX as RECAP_CARD_RADIUS_PX,
  STAMP_ROTATE_DEG,
} from "../src/lib/recap/brand";
import type { CardProps } from "../src/components/Card";

// Run with: npx tsx --test tests/card.test.ts
//
// The three DOM card displays now render from ONE <Card> component. These tests
// lock the contract the refactor must preserve:
//   review  -> centered verdict stamp colored + rotated straight from the shared
//              tokens, title shown, description suppressed, and the
//              pre-unification list-review scrim (full-card ramp, base-size name);
//   preview -> title + description, no stamp;
//   swipe   -> the original LIKE/NOPE drag stamps, never a verdict stamp.
// renderToStaticMarkup runs Card with no providers: useAuth() falls back to its
// default (empty) context, useMotionPermission() supplies a server snapshot, and
// the pointer / tilt / sound hooks only touch `window` inside effects and
// callbacks - none of which run during a static render.

// tsx compiles Card's `import styles from "./Card.module.css"` through the CJS
// loader, which cannot parse the `@reference` / `@apply` at-rules. Stub `.css`
// requires with a Proxy so `styles.x` resolves to "x" (readable class names).
// Every assertion below keys off text, inline styles, or the raw CSS file - never
// the scoped CSS-module hashes - so the stub cannot mask a real regression.
type NodeModuleInternals = {
  _extensions: Record<string, (m: { exports: unknown }) => void>;
};
(Module as unknown as NodeModuleInternals)._extensions[".css"] = (m) => {
  m.exports = {
    __esModule: true,
    default: new Proxy({}, { get: (_t, key) => (typeof key === "string" ? key : "") }),
  };
};

// src/lib/firebase.ts calls getAuth() at import time and asserts a non-empty API
// key. Card -> AuthContext -> firebase, so provide inert placeholders to let the
// module graph load with no network; a static render never issues an auth call.
process.env.NEXT_PUBLIC_FIREBASE_API_KEY ??= "test-api-key";
process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ??= "test.firebaseapp.com";
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??= "test-project";
process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ??= "test.appspot.com";
process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ??= "0";
process.env.NEXT_PUBLIC_FIREBASE_APP_ID ??= "1:0:web:0";
process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ??= "G-TEST";

type CardComponent = typeof import("../src/components/Card").default;
let Card!: CardComponent;

before(async () => {
  // Imported only AFTER the .css stub and firebase placeholders above are live.
  ({ default: Card } = await import("../src/components/Card"));
});

const noop = () => {};

function renderCard(props: Omit<CardProps, "onSwipe">) {
  const html = renderToStaticMarkup(
    React.createElement(Card, { onSwipe: noop, ...props } as CardProps),
  );
  return { html, $: load(html) };
}

// The review stamp is the only node carrying the token rotation as an inline
// style, so it is selected by that exact token-derived value.
const STAMP_SELECTOR = `div[style*="rotate:${VERDICT_STAMP_ROTATE_DEG}deg"]`;

test("review variant stamps the token smash color + rotation, keeps the title, drops the description", () => {
  const { html, $ } = renderCard({
    id: "c-smash",
    name: "Seraphine",
    description: "should-not-appear",
    variant: "review",
    verdict: "smash",
  });

  const stamp = $(STAMP_SELECTOR);
  assert.equal(stamp.length, 1, "expected exactly one centered verdict stamp");
  assert.equal(stamp.text(), "SMASH", "no verdictLabel -> uppercase verdict fallback");

  const style = stamp.attr("style") ?? "";
  assert.ok(
    style.includes(VERDICT_SMASH_COLOR),
    `review stamp must read the smash token color; got: ${style}`,
  );
  assert.match(style, /rotate:-12deg/, "review stamp rotation must come from the token");

  assert.ok(html.includes("Seraphine"), "review card keeps the title");
  assert.ok(!html.includes("should-not-appear"), "review card suppresses the description");
  assert.equal($(".reviewOverlay").length, 1, "review card renders the list-review scrim");
  assert.equal($(".reviewName").length, 1, "review card renders the list-review name");
  assert.equal($(".overlay").length, 0, "review card never renders the swipe bottom band");
  assert.equal($(".name").length, 0, "review card never renders the swipe title class");
  assert.ok(
    !html.includes("LIKE") && !html.includes("NOPE"),
    "review card never renders the swipe drag stamps",
  );
});

test("review variant verdict=pass stamps the token pass color and PASS fallback", () => {
  const { $ } = renderCard({ id: "c-pass", name: "Rook", variant: "review", verdict: "pass" });

  const stamp = $(STAMP_SELECTOR);
  assert.equal(stamp.length, 1);
  assert.equal(stamp.text(), "PASS");
  assert.ok(
    (stamp.attr("style") ?? "").includes(VERDICT_PASS_COLOR),
    "pass stamp must read the pass token color",
  );
});

test("review verdictLabel overrides the uppercase fallback (DeckRecap passes localized labels)", () => {
  const { $ } = renderCard({
    id: "c-label",
    name: "Rook",
    variant: "review",
    verdict: "smash",
    verdictLabel: "Écraser",
  });
  assert.equal($(STAMP_SELECTOR).text(), "Écraser");
});

test("preview variant renders title + description and no stamp", () => {
  const { html, $ } = renderCard({
    id: "c-preview",
    name: "Aria",
    description: "A swift duelist",
    variant: "preview",
  });

  assert.ok(html.includes("Aria"), "preview keeps the title");
  assert.ok(html.includes("A swift duelist"), "preview keeps the description");
  assert.equal($(".overlay").length, 1, "preview keeps the swipe bottom band");
  assert.equal($(".name").length, 1, "preview keeps the swipe title class");
  assert.equal($(".reviewOverlay").length, 0, "preview never renders the review scrim");
  assert.equal($(STAMP_SELECTOR).length, 0, "preview has no verdict stamp");
  assert.ok(
    !html.includes("LIKE") && !html.includes("NOPE"),
    "preview has no swipe drag stamps",
  );
});

test("swipe variant (default) keeps the LIKE/NOPE drag stamps and never a verdict stamp", () => {
  const { html, $ } = renderCard({ id: "c-swipe", name: "Rook" });

  assert.ok(html.includes("LIKE"), "swipe keeps the LIKE drag stamp");
  assert.ok(html.includes("NOPE"), "swipe keeps the NOPE drag stamp");
  assert.equal($(".overlay").length, 1, "swipe keeps the bottom band");
  assert.equal($(".reviewOverlay").length, 0, "swipe never renders the review scrim");
  assert.equal($(STAMP_SELECTOR).length, 0, "swipe never renders the centered verdict stamp");
});

test("children render inside the card frame (DeckRecap popularity-stats overlay slot)", () => {
  const { $ } = renderCard({
    id: "c-children",
    name: "Rook",
    variant: "review",
    verdict: "smash",
    children: React.createElement("div", { "data-testid": "stat-overlay" }, "52%"),
  });

  const overlay = $('[data-testid="stat-overlay"]');
  assert.equal(overlay.length, 1, "children slot renders");
  assert.equal(overlay.text(), "52%");
  assert.equal(
    overlay.closest(".innerContent").length,
    1,
    "children render within the card's inner content, above the artwork",
  );
});

test("Card.module.css keeps the swipe stamp colors locked to the verdict tokens", async () => {
  // Relative to the repo root, mirroring recap.test.ts's file reads.
  const css = await readFile("src/components/Card.module.css", "utf8");
  assert.ok(
    css.includes(VERDICT_SMASH_COLOR),
    "likeStamp border/color must stay on the smash token so swipe cannot drift",
  );
  assert.ok(
    css.includes(VERDICT_PASS_COLOR),
    "nopeStamp border/color must stay on the pass token so swipe cannot drift",
  );

  // The review tile must keep the pre-unification list-review scrim: a
  // full-card bottom-anchored ramp with a base-size name, never the swipe
  // card's fixed bottom band.
  const reviewOverlay = css.match(/\.reviewOverlay \{[^}]*\}/)?.[0] ?? "";
  for (const utility of ["inset-0", "justify-end", "from-black/60", "p-3"]) {
    assert.ok(
      reviewOverlay.includes(utility),
      `reviewOverlay must keep ${utility} (full-card list-review ramp)`,
    );
  }
  const reviewName = css.match(/\.reviewName \{[^}]*\}/)?.[0] ?? "";
  assert.ok(reviewName.includes("drop-shadow-md"), "reviewName must keep drop-shadow-md");
  assert.ok(
    !/text-(xs|sm|base|lg|xl|[2-9]xl)/.test(reviewName),
    "reviewName must stay base-size so small tiles keep the list-review look",
  );
});

test("card text stays literal while dictionary labels can break on \\n", async () => {
  // globals.css sets `white-space: pre-line` on <body> so any hardcoded
  // dictionary label can use \n for a real line break; user-entered card text
  // must opt out and stay literal, so the four card text classes reset to normal.
  const globals = await readFile("src/app/globals.css", "utf8");
  const bodyBlocks = [...globals.matchAll(/body\s*\{[^}]*\}/g)].map((m) => m[0]);
  assert.ok(
    bodyBlocks.some((block) => block.includes("white-space: pre-line")),
    "a body rule must set white-space: pre-line so dictionary labels can break on \\n",
  );

  const css = await readFile("src/components/Card.module.css", "utf8");
  for (const className of ["name", "description", "reviewName", "placeholderText"]) {
    const block = css.match(new RegExp(`\\.${className} \\{[^}]*\\}`))?.[0] ?? "";
    assert.ok(
      block.includes("whitespace-normal"),
      `.${className} must reset to whitespace-normal so a user-typed \\n stays literal`,
    );
  }
});

test("recap brand derives its card geometry + verdict colors from the shared tokens", () => {
  // The recap poster stays a server-side satori tile, but it must read the SAME
  // tokens as the DOM <Card> so the two surfaces can never drift apart.
  assert.equal(CARD_ASPECT, CARD_ASPECT_RATIO);
  assert.equal(RECAP_CARD_RADIUS_PX, CARD_RADIUS_PX);
  assert.equal(STAMP_ROTATE_DEG, VERDICT_STAMP_ROTATE_DEG);
  assert.equal(BRAND.smash, VERDICT_SMASH_COLOR);
  assert.equal(BRAND.pass, VERDICT_PASS_COLOR);
});
