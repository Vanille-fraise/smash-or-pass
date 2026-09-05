// Temporary harness (untracked): samples the grabbed slot's rotation every
// animation frame to check the pendulum is SMOOTH (no high-frequency jitter
// from the pointer-acceleration term) during a gentle wiggle and a hold.
//   node .preview-shots/pendulum-feel.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL = "http://localhost:3111/en/preview/loading";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n) => Math.round(n * 100) / 100;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await sleep(1400);

const setSlider = (labelText, value) =>
  page.evaluate((labelText, value) => {
    const labels = Array.from(document.querySelectorAll("label"));
    const target = labels.find((l) => {
      const span = l.querySelector("span span");
      return span && span.textContent.trim() === labelText;
    });
    if (!target) return false;
    const input = target.querySelector('input[type="range"]');
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    ).set;
    setter.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, labelText, value);

const cardBox = () =>
  page.evaluate(() => {
    const s = Array.from(document.querySelectorAll("div")).find(
      (d) => getComputedStyle(d).backgroundColor === "rgb(0, 0, 0)"
    );
    const r = s.parentElement.parentElement.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, h: r.height };
  });

// Start an in-page per-frame sampler of the black slot rotation (deg).
const startSampler = (ms) =>
  page.evaluate((ms) => {
    window.__samples = [];
    const surface = Array.from(document.querySelectorAll("div")).find(
      (d) => getComputedStyle(d).backgroundColor === "rgb(0, 0, 0)"
    );
    const slot = surface.parentElement.parentElement.parentElement;
    const t0 = performance.now();
    const step = () => {
      const tf = getComputedStyle(slot).transform;
      const m =
        tf && tf !== "none" ? new DOMMatrixReadOnly(tf) : new DOMMatrixReadOnly();
      window.__samples.push([
        Math.round(performance.now() - t0),
        Math.round((Math.atan2(m.m12, m.m11) * 180) / Math.PI * 100) / 100,
      ]);
      if (performance.now() - t0 < ms) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, ms);

const readSamples = () => page.evaluate(() => window.__samples);

await setSlider("Grab lead-in delay", 2);
await sleep(300);

const box = await cardBox();
// Grab near the top-centre (COM below pin -> hangs, stable) so a wiggle reads
// as a clean driven swing.
const gx = box.cx;
const gy = box.cy - box.h * 0.28;
await page.mouse.move(gx, gy);
await page.mouse.down();
await sleep(80);

await startSampler(2400);
// Gentle wiggle: +/-40px, ~120ms per half (a human-ish shake), then hold still.
for (let k = 0; k < 3; k++) {
  await page.mouse.move(gx - 40, gy, { steps: 6 });
  await sleep(60);
  await page.mouse.move(gx + 40, gy, { steps: 6 });
  await sleep(60);
}
await sleep(1500); // hold still: swing should decay smoothly
await page.mouse.up();

const series = await readSamples();
// Frame-to-frame angular velocity and its change (jerk) to expose jitter.
let maxOmega = 0;
let maxJerk = 0;
let prevOmega = null;
let prevDt = null;
for (let i = 1; i < series.length; i++) {
  const dt = (series[i][0] - series[i - 1][0]) / 1000;
  if (dt <= 0) continue;
  let dth = series[i][1] - series[i - 1][1];
  if (dth > 180) dth -= 360;
  if (dth < -180) dth += 360;
  const omega = dth / dt;
  maxOmega = Math.max(maxOmega, Math.abs(omega));
  if (prevOmega !== null && prevDt) {
    maxJerk = Math.max(maxJerk, Math.abs(omega - prevOmega) / prevDt);
  }
  prevOmega = omega;
  prevDt = dt;
}

const downsampled = series.filter((_, i) => i % 4 === 0).map((s) => s[1]);
console.log(
  JSON.stringify(
    {
      frames: series.length,
      maxOmegaDegPerS: round(maxOmega),
      maxJerkDegPerS2: round(maxJerk),
      thetaEvery4Frames: downsampled,
    },
    null,
    1
  )
);
await browser.close();
