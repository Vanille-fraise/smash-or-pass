import puppeteer from "puppeteer-core";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 900, height: 1200 },
});

// Reads the overlay's live state: computed opacity, whether the two-card loader
// is mounted, and the current URL. Sampling this over time is what proves the
// overlay fades continuously instead of popping in/out.
const probe = (page) =>
  page.evaluate(() => {
    const el = document.querySelector("div.z-\\[9990\\]");
    if (!el) return { overlay: false, opacity: null, cards: 0, url: location.pathname };
    return {
      overlay: true,
      opacity: Number(getComputedStyle(el).opacity),
      cards: el.querySelectorAll("div").length,
      url: location.pathname,
    };
  });

async function sample(page, durationMs, intervalMs, label) {
  const t0 = Date.now();
  const timeline = [];
  while (Date.now() - t0 < durationMs) {
    const s = await probe(page);
    timeline.push({ t: Date.now() - t0, ...s });
    await sleep(intervalMs);
  }
  // Collapse to opacity transitions + url changes so the output stays readable.
  const events = [];
  let prev = null;
  for (const p of timeline) {
    const bucket = p.opacity === null ? "none" : p.opacity < 0.05 ? "0" : p.opacity > 0.95 ? "1" : "mid";
    if (!prev || prev.bucket !== bucket || prev.url !== p.url) {
      events.push(`t=${p.t}ms opacity=${p.opacity === null ? "n/a" : p.opacity.toFixed(2)} cards=${p.cards} url=${p.url}`);
      prev = { bucket, url: p.url };
    }
  }
  console.log(`\n--- ${label}: ${events.length} state changes over ${durationMs}ms ---`);
  events.forEach((e) => console.log("  " + e));
  const maxOpacity = Math.max(...timeline.map((p) => p.opacity ?? 0));
  const reachedFull = maxOpacity > 0.95;
  // A "pop" would show as opacity jumping 0 -> (mount) -> 0 without a mid value.
  const sawMidFade = timeline.some((p) => p.opacity > 0.05 && p.opacity < 0.95);
  return { reachedFull, sawMidFade, finalUrl: timeline[timeline.length - 1].url };
}

const errs = [];
const attach = (page, tag) => {
  page.on("pageerror", (e) => errs.push(`[${tag}] pageerror: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => {
    if (m.type() === "error") errs.push(`[${tag}] console: ${m.text().slice(0, 200)}`);
  });
};

/* ---------- Check 1: 404 must play one cycle then redirect ---------- */
{
  const page = await browser.newPage();
  attach(page, "404");
  await page.goto("http://localhost:3000/en/this-page-does-not-exist-xyz", {
    waitUntil: "load",
    timeout: 90000,
  });
  const r = await sample(page, 9000, 90, "404 flow");
  console.log("  VERDICT reachedFullOpacity=", r.reachedFull, "sawFade=", r.sawMidFade, "finalUrl=", r.finalUrl);
  await page.screenshot({ path: ".preview-shots/loader-overlay-404.png" });
  await page.close();
}

/* ---------- Check 2: home -> deck must stay continuous ---------- */
{
  const page = await browser.newPage();
  attach(page, "deck");
  await page.goto("http://localhost:3000/en/home", { waitUntil: "load", timeout: 90000 });
  await sleep(3500);
  const href = await page.evaluate(() => {
    const a = document.querySelector('a[href*="smash-list"]');
    return a ? a.getAttribute("href") : null;
  });
  console.log("\n--- home -> deck ---\n  playlist href:", href);
  if (href) {
    await page.evaluate(() => document.querySelector('a[href*="smash-list"]').click());
    const r = await sample(page, 12000, 70, "navigation bridge");
    console.log("  VERDICT reachedFullOpacity=", r.reachedFull, "sawFade=", r.sawMidFade, "finalUrl=", r.finalUrl);
    await page.screenshot({ path: ".preview-shots/loader-overlay-deck.png" });
  }
  await page.close();
}

console.log("\n--- console/page errors ---");
console.log(errs.length ? errs.slice(0, 12).join("\n") : "  (none)");

await browser.close();
