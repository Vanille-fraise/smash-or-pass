// Temporary verification harness (untracked, not committed).
// Verifies the pendulum grab on the loading animation:
//   A) centre grab -> the pin tracks the cursor 1:1 in SCREEN space (no
//      rotation, rigid translation).
//   B) bottom grab, hold still -> gravity topples the card (COM ends below
//      the pin), i.e. the "needle" falls over.
//   C) upper grab + wiggle -> the card keeps swinging (momentum/balance).
// Captures screenshots for a subjective "does it look good" check.
//   node .preview-shots/pendulum-test.mjs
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
  page.evaluate(
    (labelText, value) => {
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
    },
    labelText,
    value
  );

// Read the black (top) card's slot transform + the rendered card box.
const readState = () =>
  page.evaluate(() => {
    const round = (n) => Math.round(n * 100) / 100;
    const surfaces = Array.from(document.querySelectorAll("div")).filter((d) => {
      return getComputedStyle(d).backgroundColor === "rgb(0, 0, 0)";
    });
    const surface = surfaces[0];
    const card = surface.parentElement.parentElement; // surface->inner->card
    const slot = card.parentElement; // cardSlot (pendulum transform lives here)
    const tf = getComputedStyle(slot).transform;
    const m =
      tf && tf !== "none" ? new DOMMatrixReadOnly(tf) : new DOMMatrixReadOnly();
    const r = card.getBoundingClientRect();
    return {
      thetaDeg: round((Math.atan2(m.m12, m.m11) * 180) / Math.PI),
      tx: round(m.m41),
      ty: round(m.m42),
      scale: round(Math.hypot(m.m11, m.m12)),
      origin: getComputedStyle(slot).transformOrigin,
      z: getComputedStyle(slot).zIndex,
      cx: round(r.x + r.width / 2),
      cy: round(r.y + r.height / 2),
      w: round(r.width),
      h: round(r.height),
    };
  });

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  return `${OUT}/${name}.png`;
};

// Quiet the shake/hop combo so geometry reads are clean (gravity still acts).
await setSlider("Grab lead-in delay", 2);
await sleep(300);

const results = { errors, tests: {} };

// ---- Test A: centre grab, horizontal drag -> 1:1 pin tracking ----
{
  const before = await readState();
  const cx = before.cx;
  const cy = before.cy;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await sleep(60);
  const atGrab = await readState();
  await shot("pend-A-grab");
  await page.mouse.move(cx + 160, cy - 20, { steps: 24 });
  await sleep(90);
  const afterDrag = await readState();
  await shot("pend-A-drag");
  await page.mouse.up();
  results.tests.A_tracking = {
    cursorDelta: { x: 160, y: -20 },
    renderedCenterDelta: {
      x: round(afterDrag.cx - atGrab.cx),
      y: round(afterDrag.cy - atGrab.cy),
    },
    thetaAtGrab: atGrab.thetaDeg,
    thetaAfterDrag: afterDrag.thetaDeg,
    originDuringHold: atGrab.origin,
  };
  await sleep(700); // let it resettle before the next grab
}

// ---- Test B: bottom grab, hold still -> topple ----
{
  const before = await readState();
  const bx = before.cx + 8; // slightly off-centre to bias the topple
  const by = before.cy + before.h * 0.33; // lower part of the card
  await page.mouse.move(bx, by);
  await page.mouse.down();
  await sleep(50);
  const atGrab = await readState();
  await shot("pend-B-grab");
  const samples = [];
  for (let i = 0; i < 9; i++) {
    await sleep(160);
    const s = await readState();
    samples.push({ t: round((i + 1) * 0.16), thetaDeg: s.thetaDeg, cy: s.cy });
    if (i === 2) await shot("pend-B-mid");
    if (i === 8) await shot("pend-B-end");
  }
  await page.mouse.up();
  results.tests.B_topple = {
    pinY: by,
    thetaAtGrab: atGrab.thetaDeg,
    centerAtGrab: atGrab.cy,
    samples,
    // COM (card centre) should end BELOW the pin after toppling.
    centerEndVsPin: round(samples[samples.length - 1].cy - by),
  };
  await sleep(800);
}

// ---- Test C: upper grab + wiggle -> swing / momentum ----
{
  const before = await readState();
  const wx = before.cx;
  const wy = before.cy - before.h * 0.3; // upper part -> COM below pin, hangs
  await page.mouse.move(wx, wy);
  await page.mouse.down();
  await sleep(120);
  const atGrab = await readState();
  // Wiggle the cursor left-right a few times to pump the swing.
  const wiggleTheta = [];
  for (let k = 0; k < 4; k++) {
    await page.mouse.move(wx - 90, wy, { steps: 8 });
    await sleep(40);
    await page.mouse.move(wx + 90, wy, { steps: 8 });
    await sleep(40);
    const s = await readState();
    wiggleTheta.push(s.thetaDeg);
  }
  await shot("pend-C-wiggle");
  // Stop moving; the swing should keep going (momentum) then decay.
  const decay = [];
  for (let k = 0; k < 6; k++) {
    await sleep(140);
    decay.push((await readState()).thetaDeg);
  }
  await page.mouse.up();
  results.tests.C_swing = {
    thetaAtGrab: atGrab.thetaDeg,
    thetaDuringWiggle: wiggleTheta,
    thetaAfterStop: decay,
    swingRange: round(Math.max(...decay) - Math.min(...decay)),
  };
  await sleep(600);
}

console.log(JSON.stringify(results, null, 2));
await browser.close();
