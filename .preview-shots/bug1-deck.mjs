// Temporary harness (untracked): verify Bug 1 on the production Deck.
// The stacked (next) card must render as a frozen GRADED parallax canvas
// (2 canvases on the page), and promotion must not flash a style change.
//   node .preview-shots/bug1-deck.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/smash-list/69c3cec0-925f-4b76-932d-c4933d587123";
const OUT = new URL("./", import.meta.url).pathname;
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
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });

await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(4000);

const stackInfo = () => page.evaluate(() => {
  const canvases = [...document.querySelectorAll("canvas")];
  const rects = canvases.map((c) => {
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cw: c.width, ch: c.height };
  });
  return { count: canvases.length, rects };
});

// The stacked card rests at a smaller scale; clip the band where it peeks out
// from behind the top card (above or below, whichever side overhangs).
function sliverClip(rects) {
  const [a, b] = rects;
  const stacked = a.h <= b.h ? a : b;
  const top = a.h <= b.h ? b : a;
  if (stacked.y < top.y) {
    return { x: stacked.x - 20, y: Math.max(0, stacked.y - 20), width: stacked.w + 40, height: top.y - stacked.y + 40 };
  }
  if (stacked.y + stacked.h > top.y + top.h) {
    const y0 = top.y + top.h - 20;
    return { x: stacked.x - 20, y: y0, width: stacked.w + 40, height: stacked.y + stacked.h - y0 + 20 };
  }
  return { x: stacked.x - 20, y: Math.max(0, stacked.y - 20), width: stacked.w + 40, height: stacked.h + 40 };
}

let info = await stackInfo();
console.log("canvases at rest:", info.count, JSON.stringify(info.rects));
await page.screenshot({ path: `${OUT}bug1-before-rest.png` });

// Clip the visible sliver of the stacked card (above the top card's top edge).
if (info.count >= 2) {
  await page.screenshot({ path: `${OUT}bug1-before-sliver.png`, clip: sliverClip(info.rects) });
}

// Swipe the top card away; the stacked card promotes into place.
await page.click('button[aria-label="Like"]');
await sleep(90);
await page.screenshot({ path: `${OUT}bug1-mid-swipe-a.png` });
await sleep(70);
await page.screenshot({ path: `${OUT}bug1-mid-swipe-b.png` });
await sleep(70);
await page.screenshot({ path: `${OUT}bug1-mid-swipe-c.png` });
await sleep(1400);
info = await stackInfo();
console.log("canvases after promotion:", info.count, JSON.stringify(info.rects));
await page.screenshot({ path: `${OUT}bug1-after-promote.png` });

if (info.count >= 2) {
  await page.screenshot({ path: `${OUT}bug1-after-sliver.png`, clip: sliverClip(info.rects) });
}

console.log("\nerrors:", errors.length ? errors.slice(0, 12) : "none");
await browser.close();
