// Temporary harness (untracked): prove the promotion flash is gone by PAINT ORDER,
// not DOM presence. During the promotion window, sample elementsFromPoint() at the
// top card's centre: if the canvasHost/canvas is returned ABOVE the underlay img,
// the graded canvas covers the raw underlay from frame one (no white flash).
//   node .preview-shots/bug3-paint.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/smash-list/497ed0b2-2c28-4017-b3b0-f2d52373ea75";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));

await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(4000);

// In-page rAF sampler: for the top card box, record what is ON TOP at its centre
// (canvas vs underlay img) plus the top-card canvas count, for 2.5s. The parallax
// surfaces are pointer-events:none, so elementsFromPoint would skip them; inject
// a measurement-only style that re-enables hit-testing on canvas+img inside the
// box, so the returned order reflects true paint order (topmost first).
await page.evaluate(() => {
  const st = document.createElement("style");
  st.id = "__pt_probe";
  st.textContent = '[class*="activeCardContainer"] canvas,[class*="activeCardContainer"] img{pointer-events:auto !important;}';
  document.head.appendChild(st);
});
await page.evaluate(() => {
  window.__pt = [];
  const t0 = performance.now();
  const classify = (el) => {
    if (!el) return "none";
    const cls = el.className && el.className.toString ? el.className.toString() : "";
    if (el.tagName === "CANVAS") return "canvas";
    if (cls.includes("canvasHost")) return "canvasHost";
    if (cls.includes("underlay")) return "underlay";
    if (cls.includes("fallback")) return "fallback";
    if (el.tagName === "IMG") return "img";
    return el.tagName.toLowerCase();
  };
  const sample = () => {
    const box = document.querySelector('[class*="activeCardContainer"]');
    let top = "nobox", stack = [];
    if (box) {
      const r = box.getBoundingClientRect();
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      stack = document.elementsFromPoint(cx, cy).slice(0, 6).map(classify);
      // first hit that is a real paint surface inside the box
      top = stack.find((s) => s === "canvas" || s === "underlay" || s === "fallback") ?? stack[0] ?? "none";
    }
    const canvases = document.querySelectorAll("canvas").length;
    window.__pt.push({ t: Math.round(performance.now() - t0), top, canvases, stack: stack.join(">") });
    if (performance.now() - t0 < 2500) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
});

await page.click('button[aria-label="Like"]');
await sleep(2600);

const pt = await page.evaluate(() => window.__pt);
// Report every sample where the raw underlay or fallback is the TOP paint surface
// (that would be a visible flash). Also report the distinct stacks seen.
const flash = pt.filter((s) => s.top === "underlay" || s.top === "fallback" || s.top === "img");
console.log("total samples:", pt.length);
console.log("frames where underlay/fallback is ON TOP (visible flash):", flash.length);
if (flash.length) console.log("  first few:", JSON.stringify(flash.slice(0, 6)));
const seen = {};
for (const s of pt) { seen[s.stack] = (seen[s.stack] || 0) + 1; }
console.log("distinct paint stacks (top->down) with counts:");
for (const [k, v] of Object.entries(seen).sort((a, b) => b[1] - a[1])) console.log(`  ${v}\t${k}`);
console.log("\nerrors:", errors.length ? errors.slice(0, 8) : "none");
await browser.close();
