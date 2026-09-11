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
page.on("console", (m) => {
  if (m.type() === "error") errs.push(`console: ${m.text().slice(0, 160)}`);
});

const probe = () =>
  page.evaluate(() => {
    const el = document.querySelector("div.z-\\[9990\\]");
    return {
      opacity: el ? Number(getComputedStyle(el).opacity) : null,
      mounted: el ? el.querySelectorAll("div").length > 0 : false,
      url: location.pathname,
    };
  });

await page.goto("http://localhost:3000/en/home", { waitUntil: "load", timeout: 90000 });

// Wait for a playlist anchor, then let auth settle: PlayListLink preventDefaults
// while `loading`, so clicking too early navigates nowhere and would make the
// measurement meaningless.
await page.waitForSelector('a[href*="smash-list"]', { timeout: 60000 });
const box = await page.evaluate(() => {
  const a = document.querySelector('a[href*="smash-list"]');
  const r = a.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, href: a.getAttribute("href") };
});
console.log("target:", box.href, "at", Math.round(box.x), Math.round(box.y));

// A fresh headless profile is a guest, and PlayListLink spends its first click
// on the guest auth modal instead of navigating. Consume that prompt, reload so
// the modal is gone, then the next click takes the real navigation path.
await page.mouse.click(box.x, box.y);
await sleep(1500);
console.log("after guest-prompt click, url:", await page.evaluate(() => location.pathname));
await page.goto("http://localhost:3000/en/home", { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('a[href*="smash-list"]', { timeout: 60000 });
const box2 = await page.evaluate(() => {
  const a = document.querySelector('a[href*="smash-list"]');
  const r = a.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
await sleep(8000);

// Sample from the instant of the click so the fade-in and the navigation bridge
// are both inside the measured window.
const t0 = Date.now();
await page.mouse.click(box2.x, box2.y);
const timeline = [];
while (Date.now() - t0 < 14000) {
  timeline.push({ t: Date.now() - t0, ...(await probe()) });
  await sleep(60);
}
const navigated = timeline.some((p) => p.url.includes("smash-list"));
console.log("navigated:", navigated);

{
  let prev = null;
  console.log("\n--- overlay timeline across navigation ---");
  for (const p of timeline) {
    const bucket = `${p.opacity < 0.05 ? "0" : p.opacity > 0.95 ? "1" : "mid"}|${p.mounted}|${p.url}`;
    if (bucket !== prev) {
      console.log(`  t=${p.t}ms opacity=${p.opacity.toFixed(2)} mounted=${p.mounted} url=${p.url}`);
      prev = bucket;
    }
  }
  // A "jump" would be the loader unmounting (or opacity snapping 1 -> 0 between
  // two samples) while the deck URL is still loading, then re-appearing.
  const onDeck = timeline.filter((p) => p.url.includes("smash-list"));
  const dips = onDeck.filter((p) => p.opacity < 0.05 && !p.mounted);
  const abrupt = timeline.some((p, i) => i > 0 && p.opacity < 0.05 && timeline[i - 1].opacity > 0.95);
  const reappeared = dips.length > 0 && dips[dips.length - 1].t < (onDeck[onDeck.length - 1]?.t ?? 0);
  console.log("\nVERDICT: deckSamples=", onDeck.length,
    " loaderGoneAfterArrival=", dips.length > 0,
    " gapBeforeReveal=", reappeared,
    " abruptDrop=", abrupt);
  await page.screenshot({ path: ".preview-shots/loader-overlay-deck.png" });
}

console.log("\n--- errors ---");
console.log(errs.length ? errs.slice(0, 10).join("\n") : "  (none)");
await browser.close();
