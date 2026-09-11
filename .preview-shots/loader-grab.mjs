import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 900, height: 1200 },
});
const errs = [];
const page = await browser.newPage();
page.on("pageerror", (e) => errs.push(`pageerror: ${e.message.slice(0, 200)}`));
page.on("console", (m) => { if (m.type() === "error") errs.push(`console: ${m.text().slice(0, 140)}`); });

const OVERLAY = "div.z-\\[9990\\]";
// The 404 route always drives the overlay for exactly one rest cycle, so it is
// the deterministic place to test grabbing (a deck may have content instantly).
const URL_404 = "http://localhost:3000/en/this-page-does-not-exist-xyz";

const state = () =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const w = el.firstElementChild;
    const r = w ? w.getBoundingClientRect() : null;
    return {
      opacity: Number(getComputedStyle(el).opacity),
      wrapperPE: w ? getComputedStyle(w).pointerEvents : null,
      overlayPE: getComputedStyle(el).pointerEvents,
      box: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null,
    };
  }, OVERLAY).catch(() => null);

let ready = null;
for (let attempt = 1; attempt <= 3 && !ready; attempt++) {
  await page.goto(URL_404, { waitUntil: "domcontentloaded", timeout: 90000 });
  for (let i = 0; i < 200; i++) {
    const s = await state();
    if (s && s.opacity > 0.95 && s.box && s.box.w > 10 && s.wrapperPE === "auto") { ready = s; break; }
    await sleep(25);
  }
  if (!ready) console.log(`attempt ${attempt}: loader not caught, retrying`);
}
if (!ready) {
  console.log("ABORT: loader never became active. last state:", JSON.stringify(await state()));
  await browser.close();
  process.exit(1);
}
console.log("--- overlay state while active ---");
console.log(JSON.stringify(ready, null, 2));

// Hit-test the middle of the loader box and a point well outside it.
const hit = await page.evaluate((sel) => {
  const overlay = document.querySelector(sel);
  const wrapper = overlay.firstElementChild;
  const r = wrapper.getBoundingClientRect();
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  const t = document.elementFromPoint(cx, cy);
  if (t) t.setAttribute("data-grab-probe", "1");
  const outside = document.elementFromPoint(20, 20);
  return {
    center: { cx, cy },
    hitTag: t ? t.tagName : null,
    hitClass: t ? String(t.className).slice(0, 50) : null,
    hitInsideLoader: t ? wrapper.contains(t) : false,
    outsideTag: outside ? `${outside.tagName}.${String(outside.className).slice(0, 40)}` : null,
    outsideInsideLoader: outside ? wrapper.contains(outside) : null,
  };
}, OVERLAY);
console.log("\n--- hit testing ---");
console.log(JSON.stringify(hit, null, 2));

// Real drag: press on the card, move, and measure whether it follows the cursor.
const rectOf = () => page.evaluate(() => {
  const el = document.querySelector('[data-grab-probe="1"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), transform: getComputedStyle(el).transform.slice(0, 50) };
}).catch(() => null);

const before = await rectOf();
await page.mouse.move(hit.center.cx, hit.center.cy);
await page.mouse.down();
const trail = [];
for (let i = 1; i <= 6; i++) {
  await page.mouse.move(hit.center.cx + i * 18, hit.center.cy + i * 9, { steps: 2 });
  await sleep(25);
  trail.push(await rectOf());
}
await page.screenshot({ path: ".preview-shots/loader-grab-during.png" });
await page.mouse.up();
await sleep(300);
const after = await rectOf();

console.log("\n--- drag ---");
console.log("before       :", JSON.stringify(before));
console.log("mid-drag     :", JSON.stringify(trail[2]));
console.log("end-drag     :", JSON.stringify(trail[5]));
console.log("after release:", JSON.stringify(after));
const moved = before && trail[5] ? Math.hypot(trail[5].x - before.x, trail[5].y - before.y) : 0;
console.log("\nVERDICT: cardReceivesPointer=", hit.hitInsideLoader,
  " draggedPx=", moved.toFixed(1),
  " outsidePassesThrough=", hit.outsideInsideLoader === false);
console.log("\n--- errors ---");
console.log(errs.length ? errs.slice(0, 6).join("\n") : "  (none)");
await browser.close();
