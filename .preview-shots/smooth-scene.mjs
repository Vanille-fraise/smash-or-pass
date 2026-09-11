// Temporary harness (untracked): A/B captures of the ring-limited edge smoothing.
// "Edge smooth" at 0.1x (0.25-cell band -> collapses, old notches) vs the
// 2.5-cell default (smooth). Same card, same full-tilt hovers as clamp-ab.mjs.
//   node .preview-shots/smooth-scene.mjs
import puppeteer from "puppeteer-core";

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
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text()}`);
});

await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await sleep(2500);

// Cycle to the cutout card at manifest index 13 ("Akademie des Gobs").
for (let i = 0; i < 0; i++) {
  await page.click('button[title="Go back to the previous card in the cycle"]');
  await sleep(50);
}
await sleep(1000);
console.log("card label:", await page.evaluate(() => {
  const c = document.querySelector("canvas");
  return c ? c.closest("div").parentElement.textContent.slice(0, 60) : "no canvas";
}));

const cardRect = () =>
  page.evaluate(() => {
    const c = document.querySelector("canvas");
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });

const hover = async (fx) => {
  const r = await cardRect();
  await page.mouse.move(r.x + r.w * fx, r.y + r.h * 0.5, { steps: 12 });
  await sleep(1200);
  return r;
};

const shot = (name, r) =>
  page.screenshot({
    path: `${OUT}${name}`,
    clip: { x: r.x - 24, y: r.y - 24, width: r.w + 48, height: r.h + 48 },
  });

// Sets the "Edge smooth" log slider by multiplier (0.1x..10x of default 2.5).
const setEdgeSmooth = (multiplier) =>
  page.evaluate((mult) => {
    const label = Array.from(document.querySelectorAll("label")).find((l) =>
      l.querySelector("span")?.textContent === "Edge smooth"
    );
    const input = label?.querySelector('input[type="range"]');
    if (!input) return false;
    const position = (Math.log10(mult) + 1) / 2; // log scale, clamped 0..1
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String(Math.min(1, Math.max(0, position))));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return label.querySelector("span:last-child")?.textContent ?? true;
  }, multiplier);

// A: 0.1x band -> smoothing collapses -> old staircase notches.
console.log("edge smooth @0.1x:", await setEdgeSmooth(0.1));
await sleep(600);
let r = await hover(0.97);
await shot("smooth-scene-off-right.png", r);
r = await hover(0.03);
await shot("smooth-scene-off-left.png", r);

// B: default 2.5-cell band -> smoothed silhouette.
console.log("edge smooth @1x:", await setEdgeSmooth(1));
await sleep(600);
r = await hover(0.97);
await shot("smooth-scene-on-right.png", r);
r = await hover(0.03);
await shot("smooth-scene-on-left.png", r);

// Idle orbit with smoothing active.
await page.mouse.move(30, 30);
await sleep(1200);
r = await cardRect();
await shot("smooth-scene-on-idle.png", r);

console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
