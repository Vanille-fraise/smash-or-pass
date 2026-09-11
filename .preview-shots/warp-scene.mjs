// Temporary harness (untracked): A/B captures of the mesh vs warp render modes
// on the swipe preview, hovering the card edges at full tilt.
//   node .preview-shots/warp-ab.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/preview/swipe";
const OUT = new URL("./", import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text()}`);
});

await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await sleep(2500);

// Cycle to the cutout card at manifest index 13 ("Akademie des Gobs").
for (let i = 0; i < 0; i++) {
  await page.click('button[title="Go back to the previous card in the cycle"]');
  await sleep(50);
}
await sleep(1000);
console.log("card label:", await page.evaluate(() => {
  const c = document.querySelector("canvas");
  return c ? c.closest("div").parentElement.textContent.slice(0, 60) : "no canvas";
}));

const cardRect = () =>
  page.evaluate(() => {
    const c = document.querySelector("canvas");
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });

const hover = async (fx) => {
  const r = await cardRect();
  await page.mouse.move(r.x + r.w * fx, r.y + r.h * 0.5, { steps: 12 });
  await sleep(1200);
  return r;
};

const shot = (name, r) =>
  page.screenshot({
    path: `${OUT}${name}`,
    clip: { x: r.x - 24, y: r.y - 24, width: r.w + 48, height: r.h + 48 },
  });

const setRenderMode = (value) =>
  page.evaluate((value) => {
    const sel = Array.from(document.querySelectorAll("select")).find((s) =>
      Array.from(s.options).some((o) => o.textContent.includes("Occlusion-aware warp"))
    );
    if (!sel) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
    setter.call(sel, value);
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, value);

// Mesh mode, full tilt both ways.
let r = await hover(0.97);
await shot("warp-scene-mesh-right.png", r);
r = await hover(0.03);
await shot("warp-scene-mesh-left.png", r);

// Warp mode, same captures.
console.log("warp select found:", await setRenderMode("warp"));
await sleep(1500);
r = await hover(0.97);
await shot("warp-scene-warp-right.png", r);
r = await hover(0.03);
await shot("warp-scene-warp-left.png", r);

// Idle orbit in warp mode.
await page.mouse.move(30, 30);
await sleep(1200);
r = await cardRect();
await shot("warp-scene-warp-idle.png", r);

// Regression: back to mesh.
console.log("mesh select found:", await setRenderMode("mesh"));
await sleep(1200);
r = await hover(0.97);
await shot("warp-scene-mesh-right-after.png", r);

console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
