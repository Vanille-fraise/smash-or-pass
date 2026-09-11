// Temporary harness (untracked): verify the preview/prod alignment task.
//  Phase 1 (preview /en/preview/swipe): panel on top, no vanilla card, frozen
//    graded stacked card (2 canvases), bubbly grab scale pop, promotion burst.
//  Phase 2 (production list): bubbly grab scale pop, paint-order probe across a
//    promotion (no underlay on top), entry burst for eyeballing the ramp.
//   node .preview-shots/bug4-verify.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PREVIEW_URL = "http://localhost:3000/en/preview/swipe";
const PROD_URL = "http://localhost:3000/en/smash-list/497ed0b2-2c28-4017-b3b0-f2d52373ea75";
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

const boxRect = () => page.evaluate(() => {
  const box = document.querySelector('[class*="activeCardContainer"]');
  if (!box) return null;
  const b = box.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
});

// Body scale from the innerContent matrix (rotate angles are small, so
// hypot(a,b) tracks the grab-pop scale).
const bodyScale = () => page.evaluate(() => {
  const el = document.querySelector('[class*="activeCardContainer"] [class*="innerContent"]');
  if (!el) return null;
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return 1;
  const m = new DOMMatrixReadOnly(t);
  return Number(Math.hypot(m.a, m.b).toFixed(4));
});

async function bubblyCheck(label) {
  const r = await boxRect();
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  await page.mouse.move(cx, cy, { steps: 6 });
  await sleep(400);
  const before = await bodyScale();
  await page.mouse.down();
  await sleep(350);
  const held = await bodyScale();
  await page.mouse.up();
  await sleep(600);
  const after = await bodyScale();
  console.log(`${label} bubbly scale: rest=${before} held=${held} released=${after}`);
  await page.mouse.move(20, 20);
  await sleep(300);
}

// ---- Phase 1: preview -------------------------------------------------------
await page.goto(PREVIEW_URL, { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(4000);
await page.screenshot({ path: `${OUT}bug4-preview-full.png` });
const previewInfo = await page.evaluate(() => ({
  canvases: document.querySelectorAll("canvas").length,
  vanilla: Boolean(document.querySelector('[class*="vanillaArea"]')),
  panelFirst: (() => {
    const tuning = document.querySelector('[class*="tuning"]');
    const card = document.querySelector('[class*="activeCardContainer"]');
    if (!tuning || !card) return null;
    return tuning.getBoundingClientRect().top < card.getBoundingClientRect().top;
  })(),
}));
console.log("preview:", JSON.stringify(previewInfo));
await bubblyCheck("preview");
{
  const rect = await boxRect();
  const clip = { x: rect.x - 10, y: rect.y - 30, width: rect.w + 20, height: rect.h + 40 };
  await page.click('button[aria-label="Like"]');
  for (let i = 0; i < 12; i++) {
    await page.screenshot({ path: `${OUT}bug4-preview-burst-${String(i).padStart(2, "0")}.png`, clip });
    await sleep(90);
  }
  await sleep(1200);
  console.log("preview canvases after promotion:", await page.evaluate(() => document.querySelectorAll("canvas").length));
}

// ---- Phase 2: production ----------------------------------------------------
await page.goto(PROD_URL, { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(4000);
await bubblyCheck("prod");

// Paint-order probe across one promotion (underlay must never be on top).
await page.evaluate(() => {
  const st = document.createElement("style");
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
    if (cls.includes("underlay")) return "underlay";
    if (cls.includes("fallback")) return "fallback";
    if (el.tagName === "IMG") return "img";
    return el.tagName.toLowerCase();
  };
  const sample = () => {
    const box = document.querySelector('[class*="activeCardContainer"]');
    let top = "nobox";
    if (box) {
      const r = box.getBoundingClientRect();
      const stack = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).slice(0, 6).map(classify);
      top = stack.find((s) => s === "canvas" || s === "underlay" || s === "fallback") ?? stack[0] ?? "none";
    }
    window.__pt.push({ t: Math.round(performance.now() - t0), top });
    if (performance.now() - t0 < 2500) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
});
{
  const rect = await boxRect();
  const clip = { x: rect.x - 10, y: rect.y - 30, width: rect.w + 20, height: rect.h + 40 };
  await page.click('button[aria-label="Like"]');
  for (let i = 0; i < 14; i++) {
    await page.screenshot({ path: `${OUT}bug4-prod-burst-${String(i).padStart(2, "0")}.png`, clip });
    await sleep(90);
  }
  await sleep(1200);
}
const pt = await page.evaluate(() => window.__pt);
const flash = pt.filter((s) => s.top === "underlay" || s.top === "fallback" || s.top === "img");
console.log("prod promotion: frames with underlay/fallback on top:", flash.length, "/", pt.length);

console.log("\nerrors:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
