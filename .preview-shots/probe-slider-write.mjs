// Why does a dispatched `input` event on the "Release settle time" range input
// change el.value but never reach React?
//
// Evidence so far: reactKey is true (React committed the node), el.value sticks
// at the written value (so React's restoreControlledState never ran, i.e. React
// never processed the event), and a trusted mouse click also does nothing.
//
// This probes four independent things, cheaply and with hard timings:
//   1. does the event propagate? listeners at element / panel / document / window
//   2. is something covering the control? document.elementFromPoint
//   3. is React's own handler reachable and functional? call the onChange prop
//      off __reactProps$ directly -- if the display moves, the state machinery is
//      fine and only DOM event plumbing is broken
//   4. is the main thread starved? rAF rate
import puppeteer from "puppeteer-core";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = "http://localhost:3000/en/preview/loading";
const LABEL = "Release settle time";

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 900, height: 1200 },
});
const errs = [];
const page = await browser.newPage();
page.on("pageerror", (e) => errs.push(`pageerror: ${e.message.slice(0, 200)}`));
page.on("console", (m) => {
  if (m.type() === "error") errs.push(`console: ${m.text().slice(0, 140)}`);
});

const t0 = Date.now();
const at = () => `${Date.now() - t0}ms`;
await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 90000 });
console.log(`domcontentloaded at ${at()}`);

await page.evaluate(
  ({ label }) => {
    window.__el = () =>
      Array.from(document.querySelectorAll("input[type=range]")).find((e) => {
        const lab = e.closest("label");
        const n = lab && lab.querySelector("span span");
        return !!n && n.textContent === label;
      });
    window.__display = () => {
      const el = window.__el();
      if (!el) return "(no element)";
      const spans = el.closest("label").querySelectorAll("span");
      return spans[spans.length - 1].textContent;
    };
    window.__hits = [];
    const el = window.__el();
    if (el) {
      const nodes = [
        ["element", el],
        ["panel", el.closest("div.fixed") || el.parentElement.parentElement],
        ["document", document],
        ["window", window],
      ];
      for (const [name, node] of nodes) {
        for (const capture of [false, true]) {
          node.addEventListener(
            "input",
            () => window.__hits.push(`${name}${capture ? "(capture)" : ""}`),
            { capture }
          );
        }
      }
    }
  },
  { label: LABEL }
);

// Wait for hydration: React stamps __reactProps$ on commit.
let hydrated = false;
for (let i = 0; i < 40; i++) {
  hydrated = await page.evaluate(() => {
    const el = window.__el();
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps$"));
  });
  if (hydrated) break;
  await sleep(250);
}
console.log(`hydrated=${hydrated} at ${at()}`);

// --- 4. main-thread responsiveness -----------------------------------------
const raf = await page.evaluate(
  () =>
    new Promise((resolve) => {
      let n = 0;
      const start = performance.now();
      const step = () => {
        n++;
        if (performance.now() - start < 1000) requestAnimationFrame(step);
        else resolve({ frames: n, fps: Math.round(n / ((performance.now() - start) / 1000)) });
      };
      requestAnimationFrame(step);
    })
);
console.log(`rAF over 1s: ${JSON.stringify(raf)}`);

// --- 2. is the control covered? --------------------------------------------
const cover = await page.evaluate(() => {
  const el = window.__el();
  const r = el.getBoundingClientRect();
  const top = document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5);
  const desc = (n) =>
    n ? `${n.tagName.toLowerCase()}${n.className ? `.${String(n.className).split(" ")[0]}` : ""}` : "null";
  return { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, topIsEl: top === el, top: desc(top) };
});
console.log(`elementFromPoint: ${JSON.stringify(cover)}`);

// --- 1. does the dispatched event propagate? -------------------------------
const prop = await page.evaluate(() => {
  window.__hits = [];
  const el = window.__el();
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(el, "1.5");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return { hits: window.__hits.slice(), valueAfter: el.value, displayAfter: window.__display() };
});
console.log(`dispatch: ${JSON.stringify(prop)}`);
await sleep(600);
console.log(`dispatch +600ms: value/display = ${JSON.stringify(await page.evaluate(() => ({ v: window.__el().value, d: window.__display() })))}`);

// --- 3. call React's own onChange prop directly ----------------------------
const direct = await page.evaluate(() => {
  const el = window.__el();
  const key = Object.keys(el).find((k) => k.startsWith("__reactProps$"));
  if (!key) return { err: "no react props" };
  const props = el[key];
  const names = Object.keys(props);
  if (typeof props.onChange !== "function") return { err: "no onChange prop", names };
  // Reset the DOM value first so we can see whether React writes it back.
  props.onChange({ target: { value: "1.5" }, currentTarget: el, preventDefault() {}, stopPropagation() {} });
  return { names, called: true };
});
console.log(`reactProps: ${JSON.stringify(direct)}`);
await sleep(600);
console.log(`onChange-direct +600ms: ${JSON.stringify(await page.evaluate(() => ({ v: window.__el().value, d: window.__display() })))}`);

// --- control: is ANY slider writable the normal way? ------------------------
const other = await page.evaluate(() => {
  const els = Array.from(document.querySelectorAll("input[type=range]"));
  const el = els.find((e) => {
    const n = e.closest("label")?.querySelector("span span");
    return !!n && n.textContent === "Pause time";
  });
  if (!el) return { err: "no Pause time slider" };
  const before = el.closest("label").querySelectorAll("span").slice(-1)[0].textContent;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(el, "2.5");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return { before, valueAfter: el.value };
});
await sleep(600);
const otherAfter = await page.evaluate(() => {
  const el = Array.from(document.querySelectorAll("input[type=range]")).find((e) => {
    const n = e.closest("label")?.querySelector("span span");
    return !!n && n.textContent === "Pause time";
  });
  return { value: el.value, display: el.closest("label").querySelectorAll("span").slice(-1)[0].textContent };
});
console.log(`control slider "Pause time": ${JSON.stringify(other)} -> +600ms ${JSON.stringify(otherAfter)}`);

console.log("\n--- errors ---");
console.log(errs.length ? errs.slice(0, 8).join("\n") : "  (none)");
await browser.close();
