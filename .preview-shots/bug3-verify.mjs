// Temporary harness (untracked):
//  A) diagnose the split-second flash when a card promotes to top:
//     an in-page rAF sampler records whether the top card still shows the
//     flat underlay img (scene not ready) while burst screenshots catch the
//     offending frame;
//  B) navigate to the Cattail cutout card and shoot rest + tilts to verify
//     the contain-fit (no slice through the subject).
//   node .preview-shots/bug3-verify.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/smash-list/497ed0b2-2c28-4017-b3b0-f2d52373ea75";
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

const topName = () => page.evaluate(() => {
  const box = document.querySelector('[class*="activeCardContainer"]');
  if (!box) return null;
  const leaf = [...box.querySelectorAll("div")].find((e) => e.childElementCount === 0 && e.textContent?.trim());
  return leaf?.textContent?.trim() ?? null;
});

const boxRect = async () => {
  const r = await page.evaluate(() => {
    const box = document.querySelector('[class*="activeCardContainer"]');
    if (!box) return null;
    const b = box.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  return r;
};

// ---- Phase A: flash diagnosis on one promotion -----------------------------
await page.evaluate(() => {
  window.__tl = [];
  const t0 = performance.now();
  const sample = () => {
    const box = document.querySelector('[class*="activeCardContainer"]');
    const under = box ? Boolean(box.querySelector("img")) : null;
    const canvases = document.querySelectorAll("canvas").length;
    window.__tl.push({ t: Math.round(performance.now() - t0), under, canvases });
    if (performance.now() - t0 < 2500) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
});
const rect = await boxRect();
const clip = { x: rect.x - 10, y: rect.y - 30, width: rect.w + 20, height: rect.h + 40 };
await page.click('button[aria-label="Like"]');
for (let i = 0; i < 14; i++) {
  await page.screenshot({ path: `${OUT}bug3-burst-${String(i).padStart(2, "0")}.png`, clip });
  await sleep(70);
}
await sleep(1500);
const tl = await page.evaluate(() => window.__tl);
// Collapse the timeline to transitions only.
const transitions = [];
for (let i = 1; i < tl.length; i++) {
  if (tl[i].under !== tl[i - 1].under || tl[i].canvases !== tl[i - 1].canvases) {
    transitions.push(tl[i]);
  }
}
console.log("timeline transitions (t ms, underlay?, canvases):", JSON.stringify(transitions));
console.log("underlay-visible windows:", JSON.stringify(
  (() => {
    const wins = [];
    let start = null;
    for (const s of tl) {
      if (s.under && start === null) start = s.t;
      if (!s.under && start !== null) { wins.push([start, s.t]); start = null; }
    }
    if (start !== null) wins.push([start, "end"]);
    return wins;
  })()
));

// ---- Phase B: navigate to Cattail, verify contain-fit ----------------------
let name = await topName();
console.log("top after phase A:", name);
for (let i = 0; i < 45 && name !== "Cattail"; i++) {
  await page.click('button[aria-label="Like"]');
  await sleep(1000);
  name = await topName();
}
console.log("top card now:", name);
await sleep(2500);

const info = await page.evaluate(() => {
  const c = document.querySelector('[class*="activeCardContainer"] canvas');
  if (!c) return null;
  const r = c.getBoundingClientRect();
  return { w: c.width, h: c.height, x: r.x, y: r.y, cw: r.width, ch: r.height };
});
console.log("cattail canvas:", JSON.stringify(info));
if (info) {
  const pad = 30;
  const cclip = { x: info.x - pad, y: info.y - pad, width: info.cw + pad * 2, height: info.ch + pad * 2 };
  await page.mouse.move(20, 20); await sleep(1200);
  await page.screenshot({ path: `${OUT}bug3-cattail-rest.png`, clip: cclip });
  await page.mouse.move(info.x + info.cw, info.y + info.ch * 0.5, { steps: 14 }); await sleep(1300);
  await page.screenshot({ path: `${OUT}bug3-cattail-right.png`, clip: cclip });
  await page.mouse.move(info.x, info.y + info.ch * 0.5, { steps: 14 }); await sleep(1300);
  await page.screenshot({ path: `${OUT}bug3-cattail-left.png`, clip: cclip });
}

console.log("\nerrors:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
