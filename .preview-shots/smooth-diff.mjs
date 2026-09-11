// Temporary harness (untracked): quantifies what the "Edge smooth" slider
// changes. One settled hover pose, three captures (0.1x / 1x / 10x of the
// 2.5-cell default), then in-page pixel diffs between them.
//   node .preview-shots/smooth-diff.mjs [prevClicks]
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";

const PREV_CLICKS = Number(process.argv[2] ?? 41);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/preview/swipe";
const OUT = new URL("./", import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await sleep(2500);

for (let i = 0; i < PREV_CLICKS; i++) {
  await page.click('button[title="Go back to the previous card in the cycle"]');
  await sleep(50);
}
await sleep(1000);

const cardRect = () =>
  page.evaluate(() => {
    const c = document.querySelector("canvas");
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });

const setSlider = (labelText, multiplier) =>
  page.evaluate((labelText, mult) => {
    const label = Array.from(document.querySelectorAll("label")).find((l) =>
      l.querySelector("span")?.textContent === labelText
    );
    const input = label?.querySelector('input[type="range"]');
    if (!input) return false;
    const position = (Math.log10(mult) + 1) / 2;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String(Math.min(1, Math.max(0, position))));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return label.querySelector("span:last-child")?.textContent ?? true;
  }, labelText, multiplier);
const setEdgeSmooth = (multiplier) => setSlider("Edge smooth", multiplier);

// Freeze the ambient idle motion (sway/breathe/float wobble) so consecutive
// captures differ ONLY by the slider, then settle one hover pose.
console.log("ambient @0.1x:", await setSlider("Ambient", 0.1));
await sleep(1500);
const r = await cardRect();
await page.mouse.move(r.x + r.w * 0.97, r.y + r.h * 0.5, { steps: 12 });
await sleep(2500);

const shots = {};
for (const [tag, mult] of [["min", 0.1], ["def", 1], ["max", 10]]) {
  console.log(`edge smooth @${mult}x:`, await setEdgeSmooth(mult));
  await sleep(400);
  const path = `${OUT}smooth-diff-${PREV_CLICKS}-${tag}.png`;
  await page.screenshot({
    path,
    clip: { x: r.x - 8, y: r.y - 8, width: r.w + 16, height: r.h + 16 },
  });
  shots[tag] = path;
}
await browser.close();

// Pixel-diff pairs in a blank page (no unfilter code needed).
const browser2 = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
const page2 = await browser2.newPage();
const load = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
const diff = async (a, b) => {
  const [da, db] = [load(a), load(b)];
  return page2.evaluate(async (da, db) => {
    const img = async (src) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      return im;
    };
    const [ia, ib] = [await img(da), await img(db)];
    const cv = document.createElement("canvas");
    cv.width = ia.width;
    cv.height = ia.height;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(ia, 0, 0);
    const pa = ctx.getImageData(0, 0, cv.width, cv.height).data;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(ib, 0, 0);
    const pb = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let sum = 0, changed = 0, maxd = 0;
    let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let i = 0; i < pa.length; i += 4) {
      const d =
        Math.abs(pa[i] - pb[i]) +
        Math.abs(pa[i + 1] - pb[i + 1]) +
        Math.abs(pa[i + 2] - pb[i + 2]);
      sum += d;
      if (d > maxd) maxd = d;
      if (d > 24) {
        changed++;
        const px = (i / 4) % cv.width, py = Math.floor(i / 4 / cv.width);
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    const n = pa.length / 4;
    return {
      mean: +(sum / n).toFixed(3),
      max: maxd,
      changedPct: +((100 * changed) / n).toFixed(3),
      bbox: changed ? [minX, minY, maxX, maxY] : null,
      size: [cv.width, cv.height],
    };
  }, da, db);
};
for (const [a, b] of [["min", "def"], ["def", "max"], ["min", "max"]]) {
  console.log(`${a} vs ${b}:`, await diff(shots[a], shots[b]));
}
await browser2.close();
