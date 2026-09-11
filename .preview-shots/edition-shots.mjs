// Temporary harness (untracked): deterministic captures of the preview top card
// for the edition (holo) work.
//   node .preview-shots/edition-shots.mjs <name> [edition] [baseUrl] [hx] [hy] [texture]
// Procedure is fixed on purpose: ambient sway damped to 0.1x and the pointer held
// at one spot so the surface settles to a still pose, making two runs comparable.
// Hovering the exact centre (hx=hy=0.5) drives the eased tilt to zero, so the
// card body is unrotated and the capture is pose-invariant - use that for
// pixel-identity diffs; off-centre points are for the tilt-reactivity shots.
// The tall viewport keeps the card width-constrained, so tuning-strip height
// changes can never alter the card box between runs.
import puppeteer from "puppeteer-core";

const [NAME, EDITION, BASE, HX, HY, TEXTURE] = [
  process.argv[2],
  process.argv[3] ?? "none",
  process.argv[4] ?? "http://localhost:3000",
  Number(process.argv[5] ?? 0.62),
  Number(process.argv[6] ?? 0.5),
  process.argv[7] ?? "",
];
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
await sleep(600);

if (EDITION !== "none") {
  const ok = await page.evaluate((value) => {
    const select = document.querySelector('select[title="Edition (preview only)"]');
    if (!select) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
    setter.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, EDITION);
  if (!ok) throw new Error("edition select not found");
  await sleep(600);
}

if (TEXTURE) {
  const ok = await page.evaluate((value) => {
    const select = document.querySelector('select[title="Holo texture (preview only)"]');
    if (!select) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
    setter.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, TEXTURE);
  if (!ok) throw new Error("texture select not found");
  await sleep(600);
}

const rect = () =>
  page.evaluate(() => {
    // Last canvas in DOM order = the interactive top card (the stacked frozen
    // surface renders first, behind it).
    const list = document.querySelectorAll("canvas");
    const b = list[list.length - 1].getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });

const shot = async (hx, hy, path, full = false) => {
  // Hover aim uses the pre-settle rect; the CLIP must use the rect read after
  // the pose settled, otherwise the clip is stale by the ambient-pose offset
  // and two runs differ by a rigid translation.
  const aim = await rect();
  await page.mouse.move(aim.x + aim.w * hx, aim.y + aim.h * hy, { steps: 12 });
  await sleep(3000);
  if (full) {
    await page.screenshot({ path });
  } else {
    const r = await rect();
    await page.screenshot({ path, clip: { x: r.x - 8, y: r.y - 8, width: r.w + 16, height: r.h + 16 } });
  }
  console.log("shot", path);
};

await shot(HX, HY, new URL(`./edition-${NAME}.png`, import.meta.url).pathname);
if (EDITION !== "none") {
  await shot(0.25, 0.3, new URL(`./edition-${NAME}-tilt.png`, import.meta.url).pathname);
  await shot(HX, HY, new URL(`./edition-${NAME}-full.png`, import.meta.url).pathname, true);
}
await browser.close();
