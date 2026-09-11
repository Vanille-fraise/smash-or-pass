// Verifies that a loader card released after the host finished loading closes
// the overlay at the rest pose instead of rolling a whole new cycle, and that
// the grab -> release -> home motion itself is unchanged.
//
//   node .preview-shots/loader-release-finish.mjs baseline   (before the edit)
//   node .preview-shots/loader-release-finish.mjs after      (after the edit)
//
// The "after" run also diffs its grab-to-home trace against the baseline file.
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const LABEL = process.argv[2] || "run";
const OUT = `.preview-shots/loader-release-${LABEL}.json`;
const BASE = ".preview-shots/loader-release-baseline.json";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const URL_404 = "http://localhost:3000/en/this-page-does-not-exist-xyz";
const OVERLAY = "div.z-\\[9990\\]";
// Deterministic drag, identical across runs so the traces are comparable.
const DRAG_STEPS = [
  [24, 12],
  [48, 24],
  [72, 36],
  [96, 48],
  [108, 54],
];

// The resettle writes every slot as `from * keep(t / resettleDur)` with a
// single shared easeOutCubic `keep`, so the trajectory is exactly proportional
// to the pose captured at release. resettleDur itself scales with the swing
// angle, which varies run to run, so comparing fixed millisecond offsets is
// meaningless. Normalising both amplitude and time by the release pose and the
// measured home duration makes the two runs directly comparable: identical
// code must produce an identical normalised curve.
function normalise(data) {
  const { trace, metrics } = data;
  const home = metrics.releaseToHomeMs;
  let ref = null;
  for (const s of trace) if (s.relRelease < 0) ref = s;
  const post = trace.filter((s) => s.relRelease >= 0 && s.s0 && s.s1);
  // Linear interpolation between the bracketing frames. Nearest-sample picking
  // leaves up to half a frame (8ms) of misalignment, which on the steep part of
  // this decay is worth ~0.1 of normalised amplitude and would swamp the very
  // difference being measured.
  const at = (want) => {
    let lo = null;
    let hi = null;
    for (const s of post) {
      if (s.relRelease <= want) lo = s;
      if (s.relRelease >= want && !hi) hi = s;
    }
    if (!lo || !hi || lo === hi) return lo || hi;
    const span = hi.relRelease - lo.relRelease;
    const k = span > 0 ? (want - lo.relRelease) / span : 0;
    const mix = (p, q) => p + (q - p) * k;
    return {
      s0: { rot: mix(lo.s0.rot, hi.s0.rot), tx: mix(lo.s0.tx, hi.s0.tx), ty: mix(lo.s0.ty, hi.s0.ty) },
      s1: { rot: mix(lo.s1.rot, hi.s1.rot), tx: mix(lo.s1.tx, hi.s1.tx), ty: mix(lo.s1.ty, hi.s1.ty) },
    };
  };
  const curve = [];
  for (let f = 0; f <= 1.0001; f += 0.05) {
    const s = at(f * home);
    if (!s || !s.s0 || !s.s1 || !ref || !ref.s0 || !ref.s1) continue;
    curve.push({
      f: +f.toFixed(2),
      rot: [ref.s0.rot ? s.s0.rot / ref.s0.rot : 0, ref.s1.rot ? s.s1.rot / ref.s1.rot : 0],
      tx: [ref.s0.tx ? s.s0.tx / ref.s0.tx : 0, ref.s1.tx ? s.s1.tx / ref.s1.tx : 0],
      ty: [ref.s0.ty ? s.s0.ty / ref.s0.ty : 0, ref.s1.ty ? s.s1.ty / ref.s1.ty : 0],
    });
  }
  return { home, ref, curve };
}

function diffRuns(baseData, afterData, baseLabel, afterLabel) {
  const b = normalise(baseData);
  const a = normalise(afterData);
  console.log(`\n--- grab-to-home motion, normalised (${baseLabel} -> ${afterLabel}) ---`);
  console.log(
    `  release pose  : ${baseLabel} rot ${b.ref.s1.rot}deg tx ${b.ref.s1.tx}px  |  ${afterLabel} rot ${a.ref.s1.rot}deg tx ${a.ref.s1.tx}px`
  );
  console.log(`  home reached  : ${baseLabel} ${b.home}ms  |  ${afterLabel} ${a.home}ms`);
  let maxRot = 0;
  let maxT = 0;
  let worstF = 0;
  const rows = [];
  for (let i = 0; i < Math.min(b.curve.length, a.curve.length); i++) {
    const x = b.curve[i];
    const y = a.curve[i];
    const dr = Math.max(Math.abs(x.rot[0] - y.rot[0]), Math.abs(x.rot[1] - y.rot[1]));
    const dt = Math.max(
      Math.abs(x.tx[0] - y.tx[0]), Math.abs(x.tx[1] - y.tx[1]),
      Math.abs(x.ty[0] - y.ty[0]), Math.abs(x.ty[1] - y.ty[1])
    );
    if (Math.max(dr, dt) >= Math.max(maxRot, maxT)) worstF = x.f;
    maxRot = Math.max(maxRot, dr);
    maxT = Math.max(maxT, dt);
    if (i % 4 === 0) rows.push(`    ${x.f.toFixed(2)}   ${x.rot[1].toFixed(4)} -> ${y.rot[1].toFixed(4)}`);
  }
  console.log("    frac   grabbed-card rot (base -> after)");
  console.log(rows.join("\n"));
  console.log(`  max normalised rotation delta   : ${maxRot.toFixed(4)} (at f=${worstF})`);
  console.log(`  max normalised translate delta  : ${maxT.toFixed(4)}`);
  console.log(`  MOTION UNCHANGED : ${maxRot < 0.05 && maxT < 0.05}`);
  return { maxRot, maxT };
}

function verdict(baseData, afterData, afterLabel) {
  console.log("\n--- close-vs-restart verdict ---");
  console.log(
    `  ${baseData.label}: fade ${baseData.metrics.releaseToFadeMs}ms after release, unmount ${baseData.metrics.releaseToUnmountMs}ms, max rot after home ${baseData.metrics.maxAbsRotAfterHome}deg`
  );
  console.log(
    `  ${afterLabel}: fade ${afterData.metrics.releaseToFadeMs}ms after release, unmount ${afterData.metrics.releaseToUnmountMs}ms, max rot after home ${afterData.metrics.maxAbsRotAfterHome}deg`
  );
}

const loadRun = (p) => JSON.parse(readFileSync(p, "utf8"));

// Re-diff saved traces without driving the browser again.
//   compare [afterFile] [baseFile]
if (LABEL === "compare") {
  const afterData = loadRun(process.argv[3] || ".preview-shots/loader-release-after.json");
  const baseData = loadRun(process.argv[4] || BASE);
  diffRuns(baseData, afterData, baseData.label, afterData.label);
  verdict(baseData, afterData, afterData.label);
  process.exit(0);
}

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

// Frame-rate sampler living in the page, so tracing costs no round trips. It
// survives the client-side router.replace the 404 performs at the end.
const startSampler = () =>
  page.evaluate((sel) => {
    window.__samplerOn = true;
    window.__trace = [];
    window.__samplerDone = false;
    const parse = (s) => {
      const rot = /rotate\((-?[\d.]+)deg\)/.exec(s || "");
      const tr = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(s || "");
      return {
        rot: rot ? +(+rot[1]).toFixed(2) : 0,
        tx: tr ? +(+tr[1]).toFixed(2) : 0,
        ty: tr ? +(+tr[2]).toFixed(2) : 0,
      };
    };
    let gone = 0;
    const step = () => {
      const ov = document.querySelector(sel);
      const slots = ov ? Array.from(ov.querySelectorAll('[class*="cardSlot"]')) : [];
      window.__trace.push({
        t: Math.round(performance.now()),
        op: ov ? +(+getComputedStyle(ov).opacity).toFixed(3) : null,
        n: slots.length,
        s0: slots[0] ? parse(slots[0].style.transform) : null,
        s1: slots[1] ? parse(slots[1].style.transform) : null,
        url: location.pathname,
      });
      gone = slots.length === 0 ? gone + 1 : 0;
      if (window.__trace.length < 1200 && gone < 40) requestAnimationFrame(step);
      else window.__samplerDone = true;
    };
    requestAnimationFrame(step);
  }, OVERLAY);

const overlayState = () =>
  page
    .evaluate((sel) => {
      const ov = document.querySelector(sel);
      if (!ov) return null;
      const wrap = ov.firstElementChild;
      const r = wrap ? wrap.getBoundingClientRect() : null;
      return {
        op: +(+getComputedStyle(ov).opacity).toFixed(3),
        pe: wrap ? getComputedStyle(wrap).pointerEvents : null,
        n: ov.querySelectorAll('[class*="cardSlot"]').length,
        box: r && r.width > 10 ? { cx: r.x + r.width / 2, cy: r.y + r.height / 2 } : null,
      };
    }, OVERLAY)
    .catch(() => null);

async function waitForActive() {
  for (let i = 0; i < 500; i++) {
    const s = await overlayState();
    if (s && s.op > 0.95 && s.pe === "auto" && s.n === 2 && s.box) return s;
    await sleep(20);
  }
  return null;
}

const nowInPage = () => page.evaluate(() => Math.round(performance.now())).catch(() => null);

async function loadRoute() {
  await page.goto(URL_404, { waitUntil: "domcontentloaded", timeout: 90000 });
  const s = await waitForActive();
  if (!s) throw new Error("loader never became active");
  await startSampler();
  return s;
}

// --- Pass A: control, no grab. Establishes when the overlay would close. ---
const a = await loadRoute();
const tA0 = await nowInPage();
let controlFadeMs = null;
let controlGoneMs = null;
for (let i = 0; i < 400; i++) {
  const s = await overlayState();
  const dt = (await nowInPage()) - tA0;
  if (s && s.op < 0.95 && controlFadeMs === null) controlFadeMs = dt;
  if ((!s || s.n === 0) && controlGoneMs === null) controlGoneMs = dt;
  if (controlGoneMs !== null) break;
  await sleep(25);
}
console.log("--- pass A: control (never grabbed) ---");
console.log(`  box center      : ${JSON.stringify(a.box)}`);
console.log(`  fade starts at  : ${controlFadeMs} ms`);
console.log(`  cards unmounted : ${controlGoneMs} ms`);

// --- Pass B: grab, hold past the point the control closed, then release. ---
// HOLD_MS overrides the hold so the regression case (release while loading is
// still pending) can be driven through the same script.
const holdMs = Number(process.env.HOLD_MS) || Math.max(3000, (controlFadeMs ?? 2400) + 1200);
const b = await loadRoute();
const tGrab = await nowInPage();
await page.mouse.move(b.box.cx, b.box.cy);
await page.mouse.down();
for (const [dx, dy] of DRAG_STEPS) {
  await page.mouse.move(b.box.cx + dx, b.box.cy + dy, { steps: 2 });
  await sleep(40);
}
await sleep(Math.max(0, holdMs - DRAG_STEPS.length * 45));
const atRelease = await overlayState();
const tRelease = await nowInPage();
await page.mouse.up();
for (let i = 0; i < 200; i++) {
  const s = await overlayState();
  if (!s || s.n === 0) break;
  await sleep(25);
}
const trace = await page.evaluate(() => window.__trace).catch(() => []);

// Normalise the trace around grab and release, then derive the metrics.
const rel = trace.map((s) => ({ ...s, relGrab: s.t - tGrab, relRelease: s.t - tRelease }));
const post = rel.filter((s) => s.relRelease >= 0);
const atHome = (s) =>
  s.n === 2 && s.s0 && s.s1 &&
  Math.abs(s.s0.rot) < 1 && Math.abs(s.s1.rot) < 1 &&
  Math.abs(s.s0.tx) < 1 && Math.abs(s.s0.ty) < 1 &&
  Math.abs(s.s1.tx) < 1 && Math.abs(s.s1.ty) < 1;
const homeSample = post.find(atHome);
const fadeSample = post.find((s) => s.op !== null && s.op < 0.95);
const goneSample = post.find((s) => s.n === 0);
const afterHome = homeSample ? post.filter((s) => s.t >= homeSample.t) : [];
const maxAbsRotAfterHome = afterHome.reduce(
  (m, s) => Math.max(m, s.s0 ? Math.abs(s.s0.rot) : 0, s.s1 ? Math.abs(s.s1.rot) : 0),
  0
);
const heldSamples = rel.filter((s) => s.relGrab >= 0 && s.relRelease <= 0);
const minOpWhileHeld = heldSamples.reduce(
  (m, s) => (s.op === null ? m : Math.min(m, s.op)),
  1
);

const metrics = {
  controlFadeMs,
  controlGoneMs,
  holdMs: tRelease - tGrab,
  mountedAtRelease: atRelease ? atRelease.n : null,
  opAtRelease: atRelease ? atRelease.op : null,
  minOpWhileHeld: +minOpWhileHeld.toFixed(3),
  releaseToHomeMs: homeSample ? homeSample.relRelease : null,
  releaseToFadeMs: fadeSample ? fadeSample.relRelease : null,
  releaseToUnmountMs: goneSample ? goneSample.relRelease : null,
  maxAbsRotAfterHome: +maxAbsRotAfterHome.toFixed(2),
  urlAtEnd: rel.length ? rel[rel.length - 1].url : null,
  samples: rel.length,
};

console.log("\n--- pass B: grabbed, held past the control's close, released ---");
for (const [k, v] of Object.entries(metrics)) console.log(`  ${k.padEnd(20)}: ${v}`);

writeFileSync(OUT, JSON.stringify({ label: LABEL, metrics, trace: rel }, null, 1));
console.log(`\n  wrote ${OUT}`);

// --- Diff the grab-to-home segment against the baseline. ---
const self = { label: LABEL, metrics, trace: rel };
if (LABEL !== "baseline" && existsSync(BASE)) {
  const baseData = loadRun(BASE);
  diffRuns(baseData, self, baseData.label, LABEL);
  verdict(baseData, self, LABEL);
}

console.log("\n--- errors ---");
console.log(errs.length ? errs.slice(0, 6).join("\n") : "  (none)");
await browser.close();
