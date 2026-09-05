// Temporary verification harness (untracked, not committed).
// Captures the loading animation's rendered geometry + screenshots so the
// BEFORE (transform scale) and AFTER (nested wrapper) looks can be compared.
//   node .preview-shots/loader-capture.mjs <prefix>
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL = "http://localhost:3111/en/preview/loading";
const OUT = "/Users/doud/Documents/Projects/Code/smash-or-pass/.preview-shots";
const prefix = process.argv[2] || "shot";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await page.waitForSelector('[role="status"]', { timeout: 30000 });
await sleep(1800);

const measure = () =>
  page.evaluate(() => {
    const root = document.querySelector('[role="status"]');
    const r = root.getBoundingClientRect();
    const round = (n) => Math.round(n * 100) / 100;
    const surfaces = Array.from(document.querySelectorAll("div"))
      .filter((d) => {
        const bg = getComputedStyle(d).backgroundColor;
        return bg === "rgb(0, 0, 0)" || bg === "rgb(255, 255, 255)";
      })
      .map((s) => {
        const b = s.getBoundingClientRect();
        return {
          bg: getComputedStyle(s).backgroundColor,
          x: round(b.x),
          y: round(b.y),
          w: round(b.width),
          h: round(b.height),
        };
      });
    // Slot = monochromeSurface -> innerContent -> card -> cardSlot. While a
    // card is held its slot gets inline z-index 3, so this proves the grab
    // actually entered held mode (screenshots during the flat lead-in can't).
    const slots = surfaces.map((s, i) => {
      const el = Array.from(document.querySelectorAll("div")).filter((d) => {
        const bg = getComputedStyle(d).backgroundColor;
        return bg === "rgb(0, 0, 0)" || bg === "rgb(255, 255, 255)";
      })[i];
      const slot = el && el.parentElement && el.parentElement.parentElement && el.parentElement.parentElement.parentElement;
      return slot ? { z: slot.style.zIndex || null, transform: slot.style.transform || null } : null;
    });
    // The card block's parent (host) width, to confirm the 0.3x ratio.
    const parent = root.parentElement;
    return {
      root: {
        x: round(r.x),
        y: round(r.y),
        w: round(r.width),
        h: round(r.height),
      },
      rootOffsetWidth: root.offsetWidth,
      parentWidth: parent ? round(parent.getBoundingClientRect().width) : null,
      surfaces,
      slots,
    };
  });

const idle = await measure();
await page.screenshot({ path: `${OUT}/${prefix}-idle.png` });

// Grab the black card at its visual center and hold it.
const blackCenter = await page.evaluate(() => {
  const black = Array.from(document.querySelectorAll("div")).find(
    (d) => getComputedStyle(d).backgroundColor === "rgb(0, 0, 0)"
  );
  if (!black) return null;
  const b = black.getBoundingClientRect();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
});

let grabbed = null;
if (blackCenter) {
  await page.mouse.move(blackCenter.x, blackCenter.y);
  await page.mouse.down();
  await sleep(200); // 0.2s into the grab: still inside the 0.4s lead-in
  await page.screenshot({ path: `${OUT}/${prefix}-grab-200.png` });
  await sleep(500); // ~0.7s: past the lead-in, first combo should be playing
  await page.screenshot({ path: `${OUT}/${prefix}-grab-700.png` });
  grabbed = await measure();
  await page.mouse.up();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/${prefix}-released.png` });
}

console.log(JSON.stringify({ prefix, idle, grabbed, blackCenter }, null, 2));
await browser.close();
