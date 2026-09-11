// Temporary harness (untracked): drive the five holo sliders on the preview tuning
// panel to the values judged from the captures, then press "Set as default" so the
// registry persists them into DEFAULT_HOLO_PARAMS in src/lib/parallaxPreview.ts.
//   node .preview-shots/edition-tune.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// target = default * multiplier; the panel slider is a log multiplier of default.
const TARGETS = [
  ["Holo intensity", 0.9091], // 0.55 -> 0.5
  ["Holo sheen", 0.6], // 0.5 -> 0.3: the sweep band was too hot over the artwork
  ["Holo sparkle", 0.8571], // 0.35 -> 0.3
  ["Holo scale", 1],
  ["Holo depth", 1],
];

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

for (const [label, mult] of TARGETS) {
  const ok = await page.evaluate((label, mult) => {
    const lab = Array.from(document.querySelectorAll("label")).find((l) =>
      l.querySelector("span")?.textContent === label
    );
    const input = lab?.querySelector('input[type="range"]');
    if (!input) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String((Math.log10(mult) + 1) / 2));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, label, mult);
  console.log("set", label, ok);
  await sleep(250);
}
await sleep(500);

const readout = await page.evaluate(() => {
  const out = {};
  for (const lab of document.querySelectorAll("label")) {
    const name = lab.querySelector("span")?.textContent ?? "";
    if (name.startsWith("Holo ")) out[name] = lab.querySelector(".value, span:last-child")?.textContent;
  }
  return out;
});
console.log("panel readout", JSON.stringify(readout));

const clicked = await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll("button")).find((b) =>
    b.textContent?.trim() === "Set as default"
  );
  if (!btn) return false;
  btn.click();
  return true;
});
console.log("clicked Set as default:", clicked);
await sleep(2500);
const status = await page.evaluate(() => document.body.innerText.match(/persisted|saved|default[^\n]*/i)?.[0] ?? "");
console.log("status:", status);
await browser.close();
