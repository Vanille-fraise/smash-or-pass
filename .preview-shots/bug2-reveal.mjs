// Temporary harness (untracked): verify Bug 2 reveal-on-tilt across card shapes.
// Deterministic navigation: fresh load = index 0; "Previous card" decrements by 1.
//   node .preview-shots/bug2-reveal.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/preview/swipe";
const OUT = new URL("./", import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CARD_ASPECT = 3 / 4;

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
page.on("response", (r) => { if (r.status() === 404) errors.push(`404: ${r.url().split("/").slice(-2).join("/")}`); });

await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(2500);

const canvasInfo = () => page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  const r = c.getBoundingClientRect();
  return { w: c.width, h: c.height, x: r.x, y: r.y, cw: r.width, ch: r.height };
});

// Click "Previous card" n times (each decrements index by 1), then settle.
async function stepBack(n) {
  for (let i = 0; i < n; i++) {
    await page.click('button[title="Go back to the previous card in the cycle"]');
    await sleep(90);
  }
  await sleep(2600);
}

async function hoverCard(info, fx, fy) {
  await page.mouse.move(info.x + info.cw * fx, info.y + info.ch * fy, { steps: 14 });
  await sleep(1300);
}
async function shootCard(name, info) {
  const pad = 34;
  await page.screenshot({
    path: `${OUT}${name}`,
    clip: { x: Math.max(0, info.x - pad), y: Math.max(0, info.y - pad), width: info.cw + pad * 2, height: info.ch + pad * 2 },
  });
}

async function inspect(label, expectDims) {
  const info = await canvasInfo();
  if (!info) { console.log(label, "NO CANVAS"); return; }
  const ok = !expectDims || (info.w === expectDims[0] && info.h === expectDims[1]);
  const coverX = Math.max(0, (info.w - info.h * CARD_ASPECT) / 2);
  const coverY = Math.max(0, (info.h - info.w / CARD_ASPECT) / 2);
  console.log(`\n=== ${label} canvas=${info.w}x${info.h} (expect ${expectDims}) ${ok ? "OK" : "MISMATCH"} coverX=${coverX.toFixed(2)} coverY=${coverY.toFixed(2)} ===`);
  await page.mouse.move(20, 20); await sleep(1200);
  let i = await canvasInfo(); await shootCard(`bug2-${label}-rest.png`, i);
  await hoverCard(i, 1.0, 0.5); i = await canvasInfo(); await shootCard(`bug2-${label}-right.png`, i); // inspect LEFT edge
  await hoverCard(i, 0.0, 0.5); i = await canvasInfo(); await shootCard(`bug2-${label}-left.png`, i);  // inspect RIGHT edge
  await hoverCard(i, 0.5, 1.0); i = await canvasInfo(); await shootCard(`bug2-${label}-down.png`, i);
  await hoverCard(i, 0.5, 0.0); i = await canvasInfo(); await shootCard(`bug2-${label}-up.png`, i);
  await hoverCard(i, 1.0, 0.5);
  await page.screenshot({ path: `${OUT}bug2-${label}-wide-right.png` });
}

// Fresh load = index 0 = Willow Rider (415x554, ~3:4 scene w/ alpha).
await inspect("willow-3x4", [415, 554]);
// 42 back-steps -> index 14 = Akadémie des Gobs (893x893 cutout).
await stepBack(42);
await inspect("dofus-cutout", [893, 893]);
// 44 more back-steps -> index 26 = DJ Sona (1280x720 opaque 16:9 scene).
await stepBack(44);
await inspect("djsona-16x9", [1280, 720]);

console.log("\nerrors:", errors.length ? errors.slice(0, 12) : "none");
await browser.close();
