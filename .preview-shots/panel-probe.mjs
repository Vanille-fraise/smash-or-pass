// Temporary harness (untracked): dynamic tuning-panel probes.
//   node .preview-shots/panel-probe.mjs
// Screenshots the tuning strip per edition/texture selection (the visible field
// set must follow the dropdowns) and captures the card with formula parameters
// pushed off-default (the surface must visibly respond).
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = (n) => new URL(`./${n}.png`, import.meta.url).pathname;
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

const setLog = (labelText, mult) =>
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

// Integer sliders are linear min..max step 1: the value IS the integer.
const setInt = (labelText, value) =>
  page.evaluate((labelText, value) => {
    const label = Array.from(document.querySelectorAll("label")).find((l) =>
      l.querySelector("span")?.textContent === labelText
    );
    const input = label?.querySelector('input[type="range"]');
    if (!input) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, labelText, value);

const setSelect = (title, value) =>
  page.evaluate((title, value) => {
    const select = document.querySelector(`select[title="${title}"]`);
    if (!select) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
    setter.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, title, value);

const panelShot = async (path) => {
  const clip = await page.evaluate(() => {
    const b = document.querySelector("details").getBoundingClientRect();
    return { x: b.x - 4, y: b.y - 4, width: b.width + 8, height: b.height + 8 };
  });
  await page.screenshot({ path, clip });
  console.log("shot", path);
};

const cardShot = async (path) => {
  const aim = await page.evaluate(() => {
    const list = document.querySelectorAll("canvas");
    const b = list[list.length - 1].getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  await page.mouse.move(aim.x + aim.w * 0.5, aim.y + aim.h * 0.5, { steps: 12 });
  await sleep(3000);
  const r = await page.evaluate(() => {
    const list = document.querySelectorAll("canvas");
    const b = list[list.length - 1].getBoundingClientRect();
    return { x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16 };
  });
  await page.screenshot({ path, clip: r });
  console.log("shot", path);
};

await setLog("Ambient", 0.1);
await sleep(600);

// 1. Field set follows the Edition dropdown.
await setSelect("Edition (preview only)", "circleHolo");
await sleep(600);
await panelShot(OUT("panel-circle"));
await setSelect("Edition (preview only)", "fireworkHolo");
await sleep(600);
await panelShot(OUT("panel-firework"));

// 2. Field set follows the Holo texture dropdown.
await setSelect("Edition (preview only)", "circleHolo");
await setSelect("Holo texture (preview only)", "fbm");
await sleep(600);
await panelShot(OUT("panel-fbm"));
await setSelect("Holo texture (preview only)", "voronoi");
await sleep(600);
await panelShot(OUT("panel-voronoi"));

// 3. Live formula response: ring count 4 -> 8 and wobble amplitude x3.
await setSelect("Holo texture (preview only)", "perlin");
await sleep(600);
if (!(await setInt("Rings", 8))) throw new Error("Rings slider not found");
if (!(await setLog("Wobble amount", 3))) throw new Error("Wobble amount slider not found");
await sleep(800);
await panelShot(OUT("panel-circle-tuned"));
await cardShot(OUT("live-circle-tuned"));

// 4. Live relief response: fbm octaves 1 then 8.
await setInt("Rings", 4);
await setLog("Wobble amount", 1);
await setSelect("Holo texture (preview only)", "fbm");
await sleep(600);
if (!(await setInt("Octaves", 1))) throw new Error("Octaves slider not found");
await sleep(800);
await cardShot(OUT("live-fbm-o1"));
await setInt("Octaves", 8);
await sleep(800);
await cardShot(OUT("live-fbm-o8"));

await browser.close();
