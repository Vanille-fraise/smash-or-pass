// Temporary harness (untracked): with an edition selected on the preview, drag the
// top card aside to expose the frozen stacked card (which must show NO foil),
// then release past the threshold to promote and grab frames right after, so a
// promotion white-flash would show up as a blown-out frame.
//   node .preview-shots/edition-promote.mjs [edition]
import puppeteer from "puppeteer-core";

const EDITION = process.argv[2] ?? "circleHolo";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = new URL("./", import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 1600, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await sleep(2500);
await page.waitForSelector('button[title="Go back to the previous card in the cycle"]', { timeout: 60000 });

await page.evaluate((value) => {
  const select = document.querySelector('select[title="Edition (preview only)"]');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
  setter.call(select, value);
  select.dispatchEvent(new Event("change", { bubbles: true }));
}, EDITION);
await sleep(800);

const rect = await page.evaluate(() => {
  const list = document.querySelectorAll("canvas");
  const b = list[list.length - 1].getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
});
const cx = rect.x + rect.w / 2;
const cy = rect.y + rect.h / 2;

await page.mouse.move(cx, cy, { steps: 5 });
await page.mouse.down();
await page.mouse.move(cx - 150, cy, { steps: 15 });
await sleep(700);
await page.screenshot({ path: `${OUT}edition-promote-middrag.png` });
console.log("shot edition-promote-middrag.png");
await page.mouse.move(cx - 600, cy - 40, { steps: 12 });
await page.mouse.up();
await sleep(120);
await page.screenshot({ path: `${OUT}edition-promote-t0.png` });
console.log("shot edition-promote-t0.png");
await sleep(700);
await page.screenshot({ path: `${OUT}edition-promote-settled.png` });
console.log("shot edition-promote-settled.png");
await browser.close();
