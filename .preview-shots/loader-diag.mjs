import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 900, height: 1200 },
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") console.log("console-err:", m.text().slice(0, 160)); });
page.on("requestfailed", (r) => console.log("reqfail:", r.url().slice(0, 120), r.failure()?.errorText));
page.on("response", (r) => { if (r.status() >= 400) console.log("http", r.status(), r.url().slice(0, 120)); });

await page.goto("http://localhost:3000/en/home", { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('a[href*="smash-list"]', { timeout: 60000 });
await sleep(8000);

// Instrument the anchor so we can see whether React's handler runs and which
// branch it takes, plus what element actually receives the click.
await page.evaluate(() => {
  window.__clicks = [];
  const a = document.querySelector('a[href*="smash-list"]');
  a.addEventListener("click", (e) => {
    window.__clicks.push({ phase: "anchor", defaultPrevented: e.defaultPrevented });
  }, true);
  document.addEventListener("click", (e) => {
    const t = e.target;
    window.__lastTarget = `${t.tagName}.${(t.className || "").toString().slice(0, 60)}`;
  }, true);
});

const info = await page.evaluate(() => {
  const a = document.querySelector('a[href*="smash-list"]');
  const r = a.getBoundingClientRect();
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  const top = document.elementFromPoint(cx, cy);
  return {
    rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    center: { cx: Math.round(cx), cy: Math.round(cy) },
    topElement: top ? `${top.tagName}.${(top.className || "").toString().slice(0, 70)}` : null,
    topIsInsideAnchor: top ? !!top.closest('a[href*="smash-list"]') : false,
    anchorCount: document.querySelectorAll('a[href*="smash-list"]').length,
    dialogs: document.querySelectorAll('[role="dialog"]').length,
    bodyText: document.body.innerText.slice(0, 300).replace(/\n+/g, " | "),
  };
});
console.log("\nanchor info:", JSON.stringify(info, null, 2));

await page.mouse.click(info.center.cx, info.center.cy);
await sleep(2500);
const after = await page.evaluate(() => ({
  clicks: window.__clicks,
  lastTarget: window.__lastTarget,
  url: location.pathname,
  dialogs: document.querySelectorAll('[role="dialog"]').length,
  overlay: (() => {
    const el = document.querySelector("div.z-\\[9990\\]");
    return el ? { opacity: getComputedStyle(el).opacity, kids: el.querySelectorAll("div").length } : null;
  })(),
}));
console.log("\nafter click:", JSON.stringify(after, null, 2));
await page.screenshot({ path: ".preview-shots/loader-home-diag.png" });
await browser.close();
