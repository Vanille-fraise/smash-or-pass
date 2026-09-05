// Temporary verification harness (untracked, not committed).
// Confirms the new "Card weight" slider changes the pendulum dynamics:
// weight is an inertia multiplier, so a HEAVIER card must topple / swing
// more slowly than a LIGHTER one. We grab low (COM above the pin) and hold
// the cursor still, then sample theta over time at weight 0.3 / 1.0 / 3.0.
//   node .preview-shots/weight-test.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL = "http://localhost:3111/en/preview/loading";
const OUT = ".preview-shots";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n) => Math.round(n * 100) / 100;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));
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

// Confirm the new slider exists at all.
const hasWeightSlider = await page.evaluate(() => {
  const labels = Array.from(document.querySelectorAll("label span span"));
  return labels.some((s) => s.textContent.trim() === "Card weight");
});

const readTheta = () =>
  page.evaluate(() => {
    const round = (n) => Math.round(n * 100) / 100;
    const surface = Array.from(document.querySelectorAll("div")).find(
      (d) => getComputedStyle(d).backgroundColor === "rgb(0, 0, 0)"
    );
    const card = surface.parentElement.parentElement;
    const slot = card.parentElement;
    const tf = getComputedStyle(slot).transform;
    const m =
      tf && tf !== "none" ? new DOMMatrixReadOnly(tf) : new DOMMatrixReadOnly();
    const r = card.getBoundingClientRect();
    return {
      thetaDeg: round((Math.atan2(m.m12, m.m11) * 180) / Math.PI),
      cx: round(r.x + r.width / 2),
      cy: round(r.y + r.height / 2),
      h: round(r.height),
    };
  });

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  return `${OUT}/${name}.png`;
};

// Quiet the shake/hop so theta reads are pure pendulum (gravity still acts).
await setSlider("Grab lead-in delay", 2);
await sleep(300);

const results = { errors, hasWeightSlider, runs: {} };

// Grab low (below centre) so gravity topples the card, hold still, sample.
async function toppleRun(weight) {
  await setSlider("Card weight", weight);
  await sleep(250);
  const before = await readTheta();
  const bx = before.cx + 8;
  const by = before.cy + before.h * 0.33;
  await page.mouse.move(bx, by);
  await page.mouse.down();
  await sleep(40);
  const samples = [];
  for (let i = 0; i < 9; i++) {
    await sleep(150);
    const s = await readTheta();
    samples.push({ t: round((i + 1) * 0.15), theta: s.thetaDeg });
  }
  await shot(`weight-${weight}-topple`);
  await page.mouse.up();
  await sleep(800); // resettle before the next run
  // Time (s) to first exceed |theta| >= 30deg, and theta at t=0.6s.
  const crossed = samples.find((s) => Math.abs(s.theta) >= 30);
  const at06 = samples.find((s) => s.t === 0.6) || samples[3];
  return {
    weight,
    thetaSamples: samples.map((s) => s.theta),
    timeTo30Deg: crossed ? crossed.t : null,
    thetaAt0_6s: at06 ? at06.theta : null,
  };
}

for (const w of [0.3, 1.0, 3.0]) {
  results.runs[w] = await toppleRun(w);
}

console.log(JSON.stringify(results, null, 2));
await browser.close();
