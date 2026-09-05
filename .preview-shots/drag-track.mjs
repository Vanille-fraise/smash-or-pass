// Temporary verification harness (untracked, not committed).
// Proves the grabbed loading card tracks the cursor 1:1 in SCREEN space.
// The card lives inside `.container { transform: scale(s) }`, so a raw
// screen-pixel drag delta used to render at s x (0.3x) -> the card lagged
// behind the cursor ("magnet" feel). After the fix SwipeCard divides the
// pointer delta by `dragScale`, so the rendered displacement == screen delta.
//   node .preview-shots/drag-track.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL = "http://localhost:3111/en/preview/loading";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n) => Math.round(n * 100) / 100;
// Optional scale override (argv[2]) to confirm the fix is scale-invariant.
const scaleArg = process.argv[2];

const setSlider = (labelText, value) =>
  page.evaluate(
    (labelText, value) => {
      const labels = Array.from(document.querySelectorAll("label"));
      const target = labels.find((l) => {
        const span = l.querySelector("span span");
        return span && span.textContent.trim() === labelText;
      });
      if (!target) return false;
      const input = target.querySelector('input[type="range"]');
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value"
      ).set;
      setter.call(input, String(value));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
    labelText,
    value
  );

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await sleep(1200);

// Raise "Grab lead-in delay" to its max (2s) so, after the re-orientation
// settles, the held card sits at identity with no shake/hop for a clean
// measurement window. React range input: use the native value setter so the
// controlled onChange fires.
if (scaleArg) {
  await setSlider("Animation size", scaleArg);
  await sleep(300);
}
await setSlider("Grab lead-in delay", 2);
await sleep(300);

// Locate the top (black) card, its slot and the scaled container, and read the
// container scale + the card's own local translateX (m41) and rendered center.
const readState = () =>
  page.evaluate(() => {
    const round = (n) => Math.round(n * 100) / 100;
    const surfaces = Array.from(document.querySelectorAll("div")).filter((d) => {
      const bg = getComputedStyle(d).backgroundColor;
      return bg === "rgb(0, 0, 0)";
    });
    const surface = surfaces[0];
    // monochromeSurface -> innerContent -> card -> cardSlot -> container
    const card = surface.parentElement.parentElement;
    const slot = card.parentElement;
    const container = slot.parentElement;
    const m = new DOMMatrixReadOnly(getComputedStyle(container).transform);
    const cm = new DOMMatrixReadOnly(getComputedStyle(card).transform);
    const r = card.getBoundingClientRect();
    return {
      containerScale: round(m.m11),
      cardLocalTx: round(cm.m41), // card's own translateX (dragDx), local px
      cardLocalTy: round(cm.m42),
      cardCenterX: round(r.x + r.width / 2),
      cardCenterY: round(r.y + r.height / 2),
      cardW: round(r.width),
      cardH: round(r.height),
    };
  });

const before = await readState();

// Grab the black card at its rendered center.
const cx = before.cardCenterX;
const cy = before.cardCenterY;
await page.mouse.move(cx, cy);
await page.mouse.down();
// Let the re-orientation settle inside the (now 2s) grab lead-in.
await sleep(900);
const hold = await readState();

// Drag +120 screen px, then another +120, measuring after each.
await page.mouse.move(cx + 120, cy, { steps: 12 });
await sleep(60);
const at120 = await readState();

await page.mouse.move(cx + 240, cy + 40, { steps: 12 });
await sleep(60);
const at240 = await readState();

await page.mouse.up();

const summarize = (label, s, screenDx, screenDy) => ({
  label,
  screenDelta: { x: screenDx, y: screenDy },
  // Rendered on-screen displacement of the card center since the settled hold.
  renderedDelta: {
    x: round(s.cardCenterX - hold.cardCenterX),
    y: round(s.cardCenterY - hold.cardCenterY),
  },
  // Card's own local translate delta (dragDx/dragDy) since the hold.
  localTxDelta: round(s.cardLocalTx - hold.cardLocalTx),
  localTyDelta: round(s.cardLocalTy - hold.cardLocalTy),
});

const out = {
  containerScale: before.containerScale,
  cardSize: { w: before.cardW, h: before.cardH },
  hold,
  steps: [
    summarize("drag+120x", at120, 120, 0),
    summarize("drag+240x+40y", at240, 240, 40),
  ],
};

console.log(JSON.stringify(out, null, 2));
await browser.close();
