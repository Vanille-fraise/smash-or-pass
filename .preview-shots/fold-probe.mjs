// Temporary harness (untracked): folding-panel probe.
//   node .preview-shots/fold-probe.mjs
import puppeteer from "puppeteer-core";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = (n) => new URL(`./${n}.png`, import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"], defaultViewport: { width: 1280, height: 1600, deviceScaleFactor: 2 } });
const page = await browser.newPage();
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await sleep(2500);
await page.waitForSelector('button[title="Go back to the previous card in the cycle"]', { timeout: 60000 });
await page.evaluate(() => {
  const select = document.querySelector('select[title="Edition (preview only)"]');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
  setter.call(select, "circleHolo");
  select.dispatchEvent(new Event("change", { bubbles: true }));
});
await sleep(600);
const panelShot = async (path) => {
  const clip = await page.evaluate(() => {
    const b = document.querySelector("details").getBoundingClientRect();
    return { x: b.x - 4, y: b.y - 4, width: b.width + 8, height: b.height + 8 };
  });
  await page.screenshot({ path, clip });
  console.log("shot", path);
};
await panelShot(OUT("panel-folded"));
const opened = await page.evaluate(() => {
  const names = ["Motion", "Circle holo formula"];
  const summaries = Array.from(document.querySelectorAll("details summary"));
  const hit = [];
  for (const name of names) {
    const s = summaries.find((el) => el.textContent === name);
    if (!s) return { ok: false, hit, available: summaries.map((el) => el.textContent) };
    s.click();
    hit.push(name);
  }
  return { ok: true, hit };
});
console.log("opened", JSON.stringify(opened));
if (!opened.ok) throw new Error("fold summaries not found");
await sleep(400);
await panelShot(OUT("panel-folds-open"));
await browser.close();
