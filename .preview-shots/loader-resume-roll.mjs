// Regression guard for the post-release finish checkpoint: on a host that is
// still loading (`finishing` never set, which is exactly what the stuck
// /preview/loading tuning page is), a released card must come home and then
// resume rolling. If the checkpoint fired here the loader would freeze flat.
import puppeteer from "puppeteer-core";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = "http://localhost:3000/en/preview/loading";
const DRAG_STEPS = [
  [24, 12],
  [48, 24],
  [72, 36],
  [96, 48],
  [108, 54],
];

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

await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 90000 });

const parse = (s) => {
  const rot = /rotate\((-?[\d.]+)deg\)/.exec(s || "");
  const tr = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(s || "");
  return { rot: rot ? +(+rot[1]).toFixed(2) : 0, tx: tr ? +(+tr[1]).toFixed(2) : 0 };
};

// Wait for the loader to be present and interactive.
let box = null;
for (let i = 0; i < 400; i++) {
  box = await page.evaluate(() => {
    const slots = Array.from(document.querySelectorAll('[class*="cardSlot"]'));
    if (slots.length !== 2) return null;
    const top = slots.find((s) => Number(s.style.zIndex) === 2) || slots[0];
    const r = top.getBoundingClientRect();
    if (r.width < 10) return null;
    return { n: slots.length, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  }).catch(() => null);
  if (box) break;
  await sleep(25);
}
if (!box) {
  console.log("ABORT: loader never rendered on the preview page");
  await browser.close();
  process.exit(1);
}

await page.evaluate(() => {
  window.__trace = [];
  const parse = (s) => {
    const rot = /rotate\((-?[\d.]+)deg\)/.exec(s || "");
    const tr = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(s || "");
    return { rot: rot ? +(+rot[1]).toFixed(2) : 0, tx: tr ? +(+tr[1]).toFixed(2) : 0 };
  };
  const step = () => {
    const slots = Array.from(document.querySelectorAll('[class*="cardSlot"]'));
    window.__trace.push({
      t: Math.round(performance.now()),
      n: slots.length,
      s0: slots[0] ? parse(slots[0].style.transform) : null,
      s1: slots[1] ? parse(slots[1].style.transform) : null,
    });
    if (window.__trace.length < 400) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

const hit = await page.evaluate((p) => {
  const el = document.elementFromPoint(p.cx, p.cy);
  const slots = Array.from(document.querySelectorAll('[class*="cardSlot"]'));
  return { tag: el ? el.tagName : null, insideSlot: slots.some((s) => s.contains(el)) };
}, box);

const tGrab = await page.evaluate(() => Math.round(performance.now()));
await page.mouse.move(box.cx, box.cy);
await page.mouse.down();
for (const [dx, dy] of DRAG_STEPS) {
  await page.mouse.move(box.cx + dx, box.cy + dy, { steps: 2 });
  await sleep(40);
}
await sleep(600);
const tRelease = await page.evaluate(() => Math.round(performance.now()));
await page.mouse.up();
await sleep(3200);

const trace = (await page.evaluate(() => window.__trace)).map((s) => ({
  ...s,
  rel: s.t - tRelease,
}));
const post = trace.filter((s) => s.rel >= 0 && s.s0 && s.s1);
const atHome = (s) =>
  s.n === 2 &&
  Math.abs(s.s0.rot) < 1 && Math.abs(s.s1.rot) < 1 &&
  Math.abs(s.s0.tx) < 1 && Math.abs(s.s1.tx) < 1;
const home = post.find(atHome);
const afterHome = home ? post.filter((s) => s.rel > home.rel) : [];
const maxRotAfterHome = afterHome.reduce(
  (m, s) => Math.max(m, Math.abs(s.s0.rot), Math.abs(s.s1.rot)),
  0
);
const last = trace[trace.length - 1];

console.log("--- released while the host is still loading (/preview/loading) ---");
console.log(`  slots found        : ${box.n}`);
console.log(`  pointer hit a slot : ${hit.insideSlot} (${hit.tag})`);
console.log(`  hold duration      : ${tRelease - tGrab} ms`);
console.log(`  home reached       : ${home ? home.rel : "never"} ms after release`);
console.log(`  max |rot| after home: ${maxRotAfterHome.toFixed(2)} deg`);
console.log(`  slots at end       : ${last ? last.n : null}`);
console.log(`  rot at end         : ${last && last.s1 ? last.s1.rot : null} deg`);
console.log(
  `\nVERDICT rollResumed= ${maxRotAfterHome > 30}  loaderStillMounted= ${!!last && last.n === 2}  cameHomeFirst= ${!!home}`
);
console.log("\n--- errors ---");
console.log(errs.length ? errs.slice(0, 6).join("\n") : "  (none)");
await browser.close();
