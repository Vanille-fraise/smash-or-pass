// Temporary harness (untracked): A/B captures of the August Ames scene card
// silhouette sawtooth. Usage: node .preview-shots/scene-jump.mjs <tag>
// "before" = current code diagnostics, "after" = with the jump-keyed smoothing
// band (also captures the cutout regression card).
import puppeteer from "puppeteer-core";

const TAG = process.argv[2] ?? "before";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/preview/swipe";
const OUT = new URL("./", import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 3 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text()}`);
});

await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(1500);

const counter = () =>
  page.evaluate(() => document.body.textContent.match(/\d+\/\d+/)?.[0] ?? "?");

// Advance from manifest index 0 to the August Ames entry (index 9).
for (let i = 0; i < 9; i++) {
  await page.click('button[aria-label="Like"]');
  await sleep(400);
}
await sleep(1000);
console.log("counter (want 10/56):", await counter());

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
    clip: { x: r.x - 12, y: r.y - 12, width: r.w + 24, height: r.h + 24 },
  });

// Sets a log-slider field of the tuning panel by multiplier (0.1x..10x).
const setSlider = (label, multiplier) =>
  page.evaluate((lab, mult) => {
    const l = Array.from(document.querySelectorAll("label")).find((x) =>
      x.querySelector("span")?.textContent === lab
    );
    const input = l?.querySelector('input[type="range"]');
    if (!input) return `no slider ${lab}`;
    const position = (Math.log10(mult) + 1) / 2;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String(Math.min(1, Math.max(0, position))));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return l.querySelector("span:last-child")?.textContent ?? true;
  }, label, multiplier);

let r = await hover(0.97);
await shot(`scene-jump-${TAG}-right.png`, r);
r = await hover(0.03);
await shot(`scene-jump-${TAG}-left.png`, r);

if (TAG === "before") {
  // Diagnostic 1: widen the mask-edge band 10x. Prediction: scene unchanged,
  // because the ring weight keys on mip alpha (=1 everywhere on scenes).
  console.log("edge smooth @10x:", await setSlider("Edge smooth", 10));
  await sleep(600);
  r = await hover(0.97);
  await shot(`scene-jump-${TAG}-smooth10-right.png`, r);
  console.log("edge smooth @1x:", await setSlider("Edge smooth", 1));
  // Diagnostic 2: crush the depth-gain clamp 10x. Prediction: sawtooth shrinks
  // with the displacement step -> confirms per-vertex depth quantization.
  console.log("max edge step @0.1x:", await setSlider("Max edge step", 0.1));
  await sleep(600);
  r = await hover(0.97);
  await shot(`scene-jump-${TAG}-clamp01-right.png`, r);
  console.log("max edge step @1x:", await setSlider("Max edge step", 1));
} else {
  // With the jump-keyed band: 10x threshold = band off (jump never reaches
  // 0.6), then the cutout regression card (Akademie des Gobs, index 14).
  console.log("edge jump smooth @10x (off):", await setSlider("Edge jump smooth", 10));
  await sleep(600);
  r = await hover(0.97);
  await shot(`scene-jump-${TAG}-off-right.png`, r);
  console.log("edge jump smooth @1x:", await setSlider("Edge jump smooth", 1));
  await sleep(600);
  for (let i = 0; i < 5; i++) {
    await page.click('button[aria-label="Like"]');
    await sleep(400);
  }
  await sleep(1000);
  console.log("counter (want 15/56):", await counter());
  r = await hover(0.97);
  await shot(`scene-jump-${TAG}-cutout-right.png`, r);
  r = await hover(0.03);
  await shot(`scene-jump-${TAG}-cutout-left.png`, r);
}

console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
