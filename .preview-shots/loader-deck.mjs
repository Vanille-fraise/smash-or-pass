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

// Grab a real list uuid from the home page, then load the deck directly. This
// exercises the Deck's own gate (fade in -> one rest cycle -> fade out as the
// card is revealed) without depending on PlayListLink's auth guard.
await page.goto("http://localhost:3000/en/home", { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('a[href*="smash-list"]', { timeout: 60000 });
const href = await page.evaluate(() => document.querySelector('a[href*="smash-list"]').getAttribute("href"));
console.log("deck url:", href);

const probe = () =>
  page
    .evaluate(() => {
      const el = document.querySelector("div.z-\\[9990\\]");
      // The revealed deck card is an <img> inside the active card slot; its
      // presence tells us when content actually appeared under the overlay.
      return {
        opacity: el ? Number(getComputedStyle(el).opacity) : null,
        mounted: el ? el.querySelectorAll("div").length > 0 : false,
        imgs: document.querySelectorAll("img").length,
        url: location.pathname,
      };
    })
    // The context is torn down mid-navigation; treat that as "no data yet".
    .catch(() => ({ opacity: null, mounted: false, imgs: 0, url: "(navigating)" }));

const t0 = Date.now();
const nav = page
  .goto(`http://localhost:3000${href}`, { waitUntil: "domcontentloaded", timeout: 90000 })
  .catch((e) => console.log("goto:", e.message.slice(0, 80)));
const timeline = [];
while (Date.now() - t0 < 16000) {
  timeline.push({ t: Date.now() - t0, ...(await probe()) });
  await sleep(60);
}
await nav;

let prev = null;
console.log("\n--- deck load: overlay timeline ---");
for (const p of timeline) {
  const o = p.opacity ?? 0;
  const bucket = `${o < 0.05 ? "0" : o > 0.95 ? "1" : "mid"}|${p.mounted}|${p.imgs}`;
  if (bucket !== prev) {
    console.log(`  t=${p.t}ms opacity=${o.toFixed(2)} loaderMounted=${p.mounted} imgs=${p.imgs}`);
    prev = bucket;
  }
}
const maxO = Math.max(...timeline.map((p) => p.opacity ?? 0));
const sawFade = timeline.some((p) => p.opacity > 0.05 && p.opacity < 0.95);
const abrupt = timeline.some((p, i) => i > 0 && (p.opacity ?? 0) < 0.05 && (timeline[i - 1].opacity ?? 0) > 0.95);
console.log("\nVERDICT: peakOpacity=", maxO.toFixed(2), " sawGradualFade=", sawFade, " abrupt1to0=", abrupt);
await page.screenshot({ path: ".preview-shots/loader-overlay-deck.png" });
console.log("\n--- errors ---");
console.log(errs.length ? errs.slice(0, 8).join("\n") : "  (none)");
await browser.close();
