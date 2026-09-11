// Temporary harness (untracked): settle the preview exactly like edition-shots.mjs
// then dump the top-card canvas rect and the card-body transform, so pose/layout
// differences between runs can be read as numbers instead of guessed from pixels.
//   node .preview-shots/pose-probe.mjs [baseUrl]
import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 1600, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto(`${BASE}/en/preview/swipe`, { waitUntil: "load", timeout: 90000 });
await sleep(2500);
await page.waitForSelector('button[title="Go back to the previous card in the cycle"]', { timeout: 60000 });

await page.evaluate(() => {
  const label = Array.from(document.querySelectorAll("label")).find((l) =>
    l.querySelector("span")?.textContent === "Ambient"
  );
  const input = label?.querySelector('input[type="range"]');
  if (!input) return false;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(input, String((Math.log10(0.1) + 1) / 2));
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
});
await sleep(600);

const read = () =>
  page.evaluate(() => {
    const list = document.querySelectorAll("canvas");
    const cv = list[list.length - 1];
    const b = cv.getBoundingClientRect();
    // Walk up to the element carrying the body tilt transform.
    let el = cv;
    let transform = "";
    for (let i = 0; i < 6 && el; i++) {
      const t = el.style?.transform ?? "";
      if (t) { transform = t; break; }
      el = el.parentElement;
    }
    return {
      canvases: list.length,
      rect: { x: +b.x.toFixed(3), y: +b.y.toFixed(3), w: +b.width.toFixed(3), h: +b.height.toFixed(3) },
      transform,
      scroll: [window.scrollX, window.scrollY],
      inner: [window.innerWidth, window.innerHeight],
    };
  });

const before = await read();
const r = before.rect;
await page.mouse.move(r.x + r.w * 0.62, r.y + r.h * 0.5, { steps: 12 });
await sleep(3000);
const after = await read();
await browser.close();
console.log(JSON.stringify({ before, after }, null, 1));
