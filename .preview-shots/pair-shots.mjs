// Temporary harness (untracked): one settled right-hover capture per deck
// index, for A/B demo pairs. node .preview-shots/pair-shots.mjs <clicks> <name>
import puppeteer from "puppeteer-core";

const [CLICKS, NAME] = [Number(process.argv[2]), process.argv[3]];
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await sleep(2500);
await page.waitForSelector('button[title="Go back to the previous card in the cycle"]', { timeout: 60000 });
for (let i = 0; i < CLICKS; i++) {
  await page.click('button[title="Go back to the previous card in the cycle"]');
  await sleep(50);
}
await sleep(1000);
const setSlider = (labelText, mult) =>
  page.evaluate((labelText, mult) => {
    const label = Array.from(document.querySelectorAll("label")).find((l) =>
      l.querySelector("span")?.textContent === labelText
    );
    const input = label?.querySelector('input[type="range"]');
    if (!input) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String((Math.log10(mult) + 1) / 2));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, labelText, mult);
await setSlider("Ambient", 0.1);
await sleep(1200);
const r = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  const b = c.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
});
console.log("card:", await page.evaluate(() => {
  const c = document.querySelector("canvas");
  return c?.closest("div").parentElement.textContent.slice(0, 70);
}));
await page.mouse.move(r.x + r.w * 0.97, r.y + r.h * 0.5, { steps: 12 });
await sleep(2500);
await page.screenshot({
  path: new URL(`./pair-${NAME}.png`, import.meta.url).pathname,
  clip: { x: r.x - 8, y: r.y - 8, width: r.w + 16, height: r.h + 16 },
});
await browser.close();
console.log("shot pair-" + NAME + ".png");
