// Probe for the release-settle duration model:
//
//   rAng = maxTravelDeg / maxRollDeg
//   rPos = maxTravelPx  / rollArcPx
//   r    = min(SETTLE_MAX_TRAVEL, max(rAng, rPos))
//   resettleDur = max(SETTLE_MIN_MS, resettleRatio * ROLL_PHASE_MS * r^resettleCurve)
//
// and for the claim that rotation and position share ONE clock and ONE curve,
// so the card finishes rotating exactly when it finishes translating.
//
// Runs on /en/preview/loading, whose host never sets `finishing`, so the loader
// stays mounted and grab/release can be repeated for each slider pair.
//
// Measurable without guessing, via three structural facts:
//   - landing: applyCycleStart() writes a bare `rotate(0deg)` with no
//     translate(), while every rolling and resettle frame writes
//     `translate(...)`. So the single frame whose raw transform has no
//     "translate(" IS the frame the resettle completed.
//   - shape: for a cubic decay v(t) = v0*(1-(t-t0)/D)^3, cbrt(v(t)/v(tRef)) is
//     a STRAIGHT LINE in t with slope m = -1/(D-(tRef-t0)), so -1/m recovers D
//     to within the (sub-frame) offset between the reference frame and the
//     true settle start, and needs neither t0 nor the landing frame.
//   - zero crossing: that line hits 0 at absolute time t0+D, which must equal
//     the structural landing marker. An independent cross-check.
//
// The same fit is run on the rotation channel and the translation channel; if
// they agree on -1/m they provably share one duration.
import puppeteer from "puppeteer-core";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = "http://localhost:3000/en/preview/loading";
const RATIO_LABEL = "Release settle time";
const CURVE_LABEL = "Release settle curve";

const CURVES = (process.env.CURVES || "0,0.5,1").split(",").map(Number);
const RATIOS = (process.env.RATIOS || "0.35,0.7,1.4").split(",").map(Number);
// Drag distance in screen px, scaled from the reference 108px topple drag.
const DRAG_MAX = Number(process.env.DRAG_MAX) || 108;
const DRAG_STEPS = [
  [0.22, 0.11],
  [0.44, 0.22],
  [0.67, 0.33],
  [0.89, 0.44],
  [1, 0.5],
].map(([fx, fy]) => [Math.round(fx * DRAG_MAX), Math.round(fy * DRAG_MAX)]);
const HOLD_MS = Number(process.env.HOLD_MS) || 3900;
const PRE_RELEASE_MS = Number(process.env.PRE_RELEASE_MS) || 200;
const SETTLE_WATCH_MS = Number(process.env.SETTLE_WATCH_MS) || 4200;
const TRACE_FRAMES = Number(process.env.TRACE_FRAMES) || 900;

// Mirrored from src/components/LoadingCards.tsx.
const ROLL_PHASE_MS = 700;
const SETTLE_MIN_MS = 160;
const SETTLE_MAX_TRAVEL = 4;
const DEFAULT_SPEED = 1.1; // virtual -> real divisor
const FRAME_MS = 16.7;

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

// Centre of the front slot in screen px. Re-read before every grab: a stale
// point silently misses the card, the pair just keeps rolling, and the cell
// reports "never landed" because no bare rotate(0deg) frame is ever written.
const readBox = () =>
  page
    .evaluate(() => {
      const slots = Array.from(document.querySelectorAll('[class*="cardSlot"]'));
      if (slots.length !== 2) return null;
      const top = slots.find((s) => Number(s.style.zIndex) === 2) || slots[0];
      const r = top.getBoundingClientRect();
      if (r.width < 10) return null;
      return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
    })
    .catch(() => null);

// --- wait for the loader to render -----------------------------------------
let box = null;
for (let i = 0; i < 400; i++) {
  box = await readBox();
  if (box) break;
  await sleep(25);
}
if (!box) {
  console.log("ABORT: loader never rendered");
  await browser.close();
  process.exit(1);
}

// --- geometry: the two references the model normalises against --------------
// offsetWidth is transform-independent, so it reads the same local-px cardWidth
// the component uses; the contact-angle formula is ported verbatim.
const geom = await page.evaluate(() => {
  const CARD_HEIGHT_WIDTH_RATIO = 4 / 3;
  const CARD_CORNER_RADIUS_PX = 12;
  const minContactAngleDeg = (widthPx) => {
    const w = widthPx;
    const h = widthPx * CARD_HEIGHT_WIDTH_RATIO;
    const r = Math.min(CARD_CORNER_RADIUS_PX, w / 2, h / 2);
    const theta =
      Math.acos((w / 2 - r) / Math.hypot(w - r, r)) - Math.atan2(r, w - r);
    const contactHeight = (w - r) * Math.sin(theta) + r * Math.cos(theta);
    const angle = contactHeight > h ? Math.acos(0.5) : theta;
    return (angle * 180) / Math.PI;
  };
  const slots = Array.from(document.querySelectorAll('[class*="cardSlot"]'));
  const cardWidth = slots[0] ? slots[0].offsetWidth : 0;
  const maxRollDeg = cardWidth > 0 ? minContactAngleDeg(cardWidth) : 60;
  const rollArcPx =
    Math.hypot(cardWidth / 2, (cardWidth * CARD_HEIGHT_WIDTH_RATIO) / 2) *
    ((maxRollDeg * Math.PI) / 180);
  return { cardWidth, maxRollDeg, rollArcPx };
});
console.log(
  `geometry: cardWidth ${geom.cardWidth}px  maxRollDeg ${geom.maxRollDeg.toFixed(2)}deg  ` +
    `rollArcPx ${geom.rollArcPx.toFixed(1)}px (${(geom.rollArcPx / geom.cardWidth).toFixed(3)} x cardWidth)`
);

// --- sampler + slider accessors -------------------------------------------
await page.evaluate((frames) => {
  window.__findSlider = (label) => {
    const inputs = Array.from(document.querySelectorAll("input[type=range]"));
    return inputs.find((el) => {
      const lab = el.closest("label");
      if (!lab) return false;
      const name = lab.querySelector("span span");
      return !!name && name.textContent === label;
    });
  };
  window.__parse = (s) => {
    const rot = /rotate\((-?[\d.]+)deg\)/.exec(s || "");
    const tr = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(s || "");
    return {
      rot: rot ? +rot[1] : 0,
      tx: tr ? +tr[1] : 0,
      ty: tr ? +tr[2] : 0,
      hasTr: /translate\(/.test(s || ""),
    };
  };
  window.__trace = [];
  window.__sampling = false;
  window.__maxFrames = frames;
  window.__startTrace = () => {
    window.__trace = [];
    if (window.__sampling) return;
    window.__sampling = true;
    const step = () => {
      const slots = Array.from(document.querySelectorAll('[class*="cardSlot"]'));
      const raw = slots.map((s) => s.style.transform || "");
      window.__trace.push({
        t: Math.round(performance.now()),
        n: slots.length,
        raw,
        s: raw.map(window.__parse),
      });
      if (window.__trace.length < window.__maxFrames) requestAnimationFrame(step);
      else window.__sampling = false;
    };
    requestAnimationFrame(step);
  };
}, TRACE_FRAMES);

const readSlider = (label) =>
  page.evaluate((l) => {
    const el = window.__findSlider(l);
    if (!el) return null;
    const spans = el.closest("label").querySelectorAll("span");
    return {
      attrs: { min: el.min, max: el.max, step: el.step },
      value: el.value,
      display: spans[spans.length - 1].textContent,
    };
  }, label);

const setSlider = (label, v) =>
  page.evaluate(
    (l, val) => {
      const el = window.__findSlider(l);
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value"
      ).set;
      setter.call(el, String(val));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
    label,
    v
  );

// Setting a React controlled input from the outside is not reliably picked up on
// the first dispatch, so retry until the panel's own rendered display agrees
// with the requested value: measuring before that would silently test the old
// value (a first naive pass of the earlier harness did exactly that).
const applySlider = async (label, v, fmt) => {
  const want = fmt(v);
  for (let attempt = 0; attempt < 16; attempt++) {
    // From the fifth attempt, route through a neighbouring value first. If
    // React's tracker already holds v (see the hydration gate below), a direct
    // write of v compares equal to the tracked value and is dropped, so it can
    // never succeed by repetition alone.
    if (attempt >= 4) await setSlider(label, v + 0.05);
    await setSlider(label, v);
    await sleep(250);
    const s = await readSlider(label);
    if (s && s.display === want) return { ...s, attempts: attempt + 1 };
  }
  const s = await readSlider(label);
  return { ...s, attempts: "FAILED" };
};

const fmtRatio = (v) => `${v.toFixed(2)}x`;
const fmtCurve = (v) => v.toFixed(2);

for (const [label, fmt] of [[RATIO_LABEL, fmtRatio], [CURVE_LABEL, fmtCurve]]) {
  const s = await readSlider(label);
  if (!s) {
    console.log(`ABORT: no slider labelled "${label}"`);
    await browser.close();
    process.exit(1);
  }
  console.log(
    `slider "${label}": min ${s.attrs.min} max ${s.attrs.max} step ${s.attrs.step} initial ${s.value} (${s.display})`
  );
}
console.log(
  `drag ${DRAG_MAX}px, hold ${HOLD_MS}ms, pre-release ${PRE_RELEASE_MS}ms, watch ${SETTLE_WATCH_MS}ms`
);
console.log(`grid: curve {${CURVES.join(", ")}} x ratio {${RATIOS.join(", ")}}`);

// Wait for hydration before touching the panel at all, and this is load-bearing
// rather than merely polite. React stamps __reactProps$ on commit and installs
// its input value tracker at the same time, seeding it from the DOM value at
// that instant. A write made BEFORE hydration therefore poisons the tracker:
// node.value already equals the tracked value, so every later write of that same
// value is judged "unchanged" and React drops the event forever. The display
// then never moves however long we retry -- measured at 40 attempts across 18
// minutes, with el.value pinned at the pre-hydration write and the panel's own
// display pinned at 0.70x. Waiting for the stamp, and never writing before it,
// removes the failure entirely: the same dispatch lands in under a frame.
{
  const t0 = Date.now();
  let ready = false;
  for (let i = 0; i < 240; i++) {
    ready = await page.evaluate((l) => {
      const el = window.__findSlider(l);
      return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps$"));
    }, RATIO_LABEL);
    if (ready) break;
    await sleep(250);
  }
  if (!ready) {
    console.log("ABORT: tuning panel never hydrated within 60s");
    await browser.close();
    process.exit(1);
  }
  console.log(`panel hydrated after ${Date.now() - t0} ms`);
}

// The pair must be back in the plain rolling state before a cell starts, so a
// previous release that never landed cannot contaminate the next grab. While
// rolling, both slots read `translate(0px, 0px)` and |rot| <= maxRollDeg; a held
// or resettling card carries a large centre-origin translate.
const inRollEnvelope = () =>
  page.evaluate((maxRoll) => {
    const slots = Array.from(document.querySelectorAll('[class*="cardSlot"]'));
    if (slots.length !== 2) return false;
    return slots.every((s) => {
      const t = s.style.transform || "";
      const tr = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(t);
      const rot = /rotate\((-?[\d.]+)deg\)/.exec(t);
      const dx = tr ? Math.abs(+tr[1]) : 0;
      const dy = tr ? Math.abs(+tr[2]) : 0;
      return Math.hypot(dx, dy) < 5 && (rot ? Math.abs(+rot[1]) : 0) < maxRoll + 5;
    });
  }, geom.maxRollDeg);

const waitRolling = async (budgetMs) => {
  const t0 = Date.now();
  while (Date.now() - t0 < budgetMs) {
    if (await inRollEnvelope()) return Date.now() - t0;
    await sleep(30);
  }
  return -1;
};

// --- least-squares fit of cbrt(v/v0) against time --------------------------
const fitCubic = (pts) => {
  const n = pts.length;
  if (n < 3) return { m: NaN, dev: NaN, n };
  const st = pts.reduce((a, p) => a + p.t, 0);
  const sc = pts.reduce((a, p) => a + p.c, 0);
  const stt = pts.reduce((a, p) => a + p.t * p.t, 0);
  const stc = pts.reduce((a, p) => a + p.t * p.c, 0);
  const m = (n * stc - st * sc) / (n * stt - st * st);
  const b = (sc - m * st) / n;
  const dev = pts.reduce((mx, p) => Math.max(mx, Math.abs(p.c - (b + m * p.t))), 0);
  return { m, b, dev, n };
};

// --- one grab/hold/release per grid cell -----------------------------------
const rows = [];
for (const curve of CURVES) {
  for (const ratio of RATIOS) {
    const sR = await applySlider(RATIO_LABEL, ratio, fmtRatio);
    const sC = await applySlider(CURVE_LABEL, curve, fmtCurve);
    if (sR.attempts === "FAILED" || sC.attempts === "FAILED") {
      rows.push({ curve, ratio, error: `slider stuck (${sR.display}/${sC.display})` });
      continue;
    }

    // Never grab while a previous release is still in the air, and re-aim at the
    // live card centre instead of a point captured before the run started.
    if ((await waitRolling(6000)) < 0) {
      rows.push({ curve, ratio, error: "pair never returned to rolling" });
      continue;
    }
    const target = (await readBox()) || box;
    const tGrab = await page.evaluate(() => Math.round(performance.now()));
    await page.mouse.move(target.cx, target.cy);
    await page.mouse.down();
    for (const [dx, dy] of DRAG_STEPS) {
      await page.mouse.move(target.cx + dx, target.cy + dy, { steps: 2 });
      await sleep(40);
    }
    await sleep(HOLD_MS);

    // Start sampling just before the release so the frame budget covers the
    // settle rather than the hold.
    await page.evaluate(() => window.__startTrace());
    await sleep(PRE_RELEASE_MS);
    const tRelease = await page.evaluate(() => Math.round(performance.now()));
    await page.mouse.up();
    await sleep(SETTLE_WATCH_MS);
    await page.mouse.move(20, 20);

    const trace = await page.evaluate(() => window.__trace);
    const post = trace.filter((x) => x.t >= tRelease && x.n === 2 && x.s.length === 2);
    if (post.length < 12) {
      rows.push({ curve, ratio, error: `trace too short (${post.length})` });
      continue;
    }

    const dist = (f, k) => Math.hypot(f.s[k].tx, f.s[k].ty);
    const travelOf = (f, k) =>
      Math.max(Math.abs(f.s[k].rot) / geom.maxRollDeg, dist(f, k) / geom.rollArcPx);

    // The released card is the one carrying the larger normalised travel.
    let idx = 0;
    let best = -1;
    for (const f of post) {
      for (const k of [0, 1]) {
        const tv = travelOf(f, k);
        if (tv > best) {
          best = tv;
          idx = k;
        }
      }
    }

    const landIdx = post.findIndex((x) => !x.s[0].hasTr && !x.s[1].hasTr);
    if (landIdx < 0) {
      rows.push({
        curve,
        ratio,
        error:
          best < 0.05
            ? "grab missed (pair never left rolling)"
            : "never landed",
        peakTravel: +best.toFixed(2),
      });
      continue;
    }
    const land = post[landIdx];

    // Earliest frame from which both channels of the released card decay
    // monotonically all the way to landing: that is the settle's first frame
    // (or the last held one, at most a frame earlier).
    const EPS = 0.4;
    let i0 = landIdx;
    for (let i = 0; i < landIdx; i++) {
      let ok = true;
      for (let j = i + 1; j <= landIdx; j++) {
        if (Math.abs(post[j].s[idx].rot) > Math.abs(post[i].s[idx].rot) + EPS) {
          ok = false;
          break;
        }
        if (dist(post[j], idx) > dist(post[i], idx) + EPS) {
          ok = false;
          break;
        }
      }
      if (ok) {
        i0 = i;
        break;
      }
    }

    const ref = post[i0];
    const other = 1 - idx;
    const rot0 = ref.s[idx].rot;
    const d0 = dist(ref, idx);
    const rotW0 = Math.abs(ref.s[other].rot);
    const dW0 = dist(ref, other);
    const maxAng = Math.max(Math.abs(rot0), rotW0);
    const maxDist = Math.max(d0, dW0);
    const rAng = maxAng / geom.maxRollDeg;
    const rPos = maxDist / geom.rollArcPx;
    const r = Math.min(SETTLE_MAX_TRAVEL, Math.max(rAng, rPos));
    const bound = rAng >= rPos ? "ang" : "pos";

    const dPredVirt = Math.max(
      SETTLE_MIN_MS,
      ratio * ROLL_PHASE_MS * Math.pow(r, curve)
    );
    const dPred = dPredVirt / DEFAULT_SPEED;

    const win = post.slice(i0, landIdx + 1);
    const rotPts = win
      .filter((f) => f.s[idx].rot * rot0 > 0)
      .map((f) => ({ t: f.t - ref.t, c: Math.cbrt(f.s[idx].rot / rot0) }));
    const distPts = win
      .filter((f) => dist(f, idx) > 0.05 && d0 > 0.05)
      .map((f) => ({ t: f.t - ref.t, c: Math.cbrt(dist(f, idx) / d0) }));
    const fRot = fitCubic(rotPts);
    const fDist = fitCubic(distPts);
    const dRot = fRot.m < 0 ? -1 / fRot.m : NaN;
    const dDist = fDist.m < 0 ? -1 / fDist.m : NaN;
    // Absolute zero crossing of the rotation fit, for comparison with the
    // structural landing marker.
    const zeroAbs = Number.isFinite(dRot) ? ref.t + dRot : NaN;

    rows.push({
      curve,
      ratio,
      tries: Math.max(sR.attempts, sC.attempts),
      holdMs: tRelease - tGrab,
      maxAng: +maxAng.toFixed(2),
      maxDist: +maxDist.toFixed(1),
      rAng: +rAng.toFixed(3),
      rPos: +rPos.toFixed(3),
      bound,
      r: +r.toFixed(3),
      dPred: +dPred.toFixed(0),
      dRot: +dRot.toFixed(0),
      dDist: Number.isFinite(dDist) ? +dDist.toFixed(0) : null,
      devRot: +fRot.dev.toFixed(4),
      devDist: Number.isFinite(fDist.dev) ? +fDist.dev.toFixed(4) : null,
      frames: fRot.n,
      landMs: land.t - tRelease,
      zeroErr: Number.isFinite(zeroAbs) ? +(zeroAbs - land.t).toFixed(0) : null,
      resid: Number.isFinite(dRot) ? +(dPred - dRot).toFixed(0) : null,
    });
    await sleep(700);
  }
}

// --- report ---------------------------------------------------------------
console.log(
  "\ncurve ratio tries  maxAng maxDist   rAng   rPos bnd      r  dPred  dRot dDist devRot devDist  land zeroErr resid"
);
for (const x of rows) {
  if (x.error) {
    console.log(`${String(x.curve).padEnd(5)} ${String(x.ratio).padEnd(5)} ERROR ${x.error}`);
    continue;
  }
  console.log(
    `${String(x.curve).padEnd(5)} ${String(x.ratio).padEnd(5)} ${String(x.tries).padStart(4)} ` +
      `${String(x.maxAng).padStart(7)} ${String(x.maxDist).padStart(7)} ` +
      `${String(x.rAng).padStart(6)} ${String(x.rPos).padStart(6)} ${x.bound.padEnd(3)} ` +
      `${String(x.r).padStart(6)} ${String(x.dPred).padStart(6)} ${String(x.dRot).padStart(5)} ` +
      `${String(x.dDist).padStart(5)} ${String(x.devRot).padStart(6)} ${String(x.devDist).padStart(7)} ` +
      `${String(x.landMs).padStart(5)} ${String(x.zeroErr).padStart(7)} ${String(x.resid).padStart(5)}`
  );
}

const ok = rows.filter((x) => !x.error);
const f = (v, w) => String(v).padStart(w);

console.log("\n--- interpretation ---");
console.log(
  `  model: r = min(${SETTLE_MAX_TRAVEL}, max(maxAng/${geom.maxRollDeg.toFixed(2)}, ` +
    `maxDist/${geom.rollArcPx.toFixed(1)}));  D = max(${SETTLE_MIN_MS}, ratio*${ROLL_PHASE_MS}*r^curve) virtual; ` +
    `real = virtual/${DEFAULT_SPEED}`
);
if (!ok.length) {
  console.log("  no usable rows");
}

// One shared clock: rotation and translation must agree on the duration.
const bothChannels = ok.filter((x) => x.dDist !== null);
const clockSpread = bothChannels.map((x) => Math.abs(x.dRot - x.dDist) / x.dRot);
const worstClock = clockSpread.length ? Math.max(...clockSpread) : NaN;

// One shared curve: both channels must be straight cube-root lines.
const worstDev = ok.reduce(
  (mx, x) => Math.max(mx, x.devRot, x.devDist === null ? 0 : x.devDist),
  0
);

// The duration formula: -1/m underestimates D by the sub-frame offset between
// the reference frame and the true settle start, so the residual must sit in
// [0, ~1 frame] and be consistent across the whole grid.
const resids = ok.map((x) => x.resid).filter((v) => v !== null);
const medResid = resids.length
  ? resids.slice().sort((a, b) => a - b)[Math.floor(resids.length / 2)]
  : NaN;
const tol = (x) => Math.max(0.06 * x.dPred, 1.4 * FRAME_MS);
const modelBad = ok.filter((x) => x.resid === null || Math.abs(x.resid - medResid) > tol(x));

// Zero crossing of the fitted cubic must land on the structural marker.
const zeroErrs = ok.map((x) => Math.abs(x.zeroErr)).filter((v) => v !== null);
const worstZero = zeroErrs.length ? Math.max(...zeroErrs) : NaN;

// Both knobs must move the duration: compare cells at a similar travel r.
const atCurve = (c) => ok.filter((x) => x.curve === c);
const curveEffect = CURVES.map((c) => {
  const g = atCurve(c);
  if (!g.length) return null;
  // D / r^c must be constant per ratio if the exponent is really applied.
  return g.map((x) => ({
    ratio: x.ratio,
    norm: x.dRot / Math.pow(x.r, c) / x.ratio,
  }));
});
const norms = curveEffect.flat().filter((x) => x).map((x) => x.norm);
const normSpread = norms.length > 1
  ? (Math.max(...norms) - Math.min(...norms)) /
    (norms.reduce((a, v) => a + v, 0) / norms.length)
  : NaN;
// norms are fitted REAL ms per (ratio * r^curve); the model says that quantity
// is ROLL_PHASE_MS virtual, i.e. ROLL_PHASE_MS / DEFAULT_SPEED real.
const normMean = norms.length
  ? norms.reduce((a, v) => a + v, 0) / norms.length
  : NaN;

console.log(`  rows: ${ok.length}/${rows.length}, position-bound rows: ${ok.filter((x) => x.bound === "pos").length}`);
console.log(
  `  rotation vs translation duration: worst disagreement ${(worstClock * 100).toFixed(1)}% ` +
    `(${bothChannels.length} rows had a usable translation channel)`
);
console.log(
  `  worst deviation from a straight cube-root decay: ${worstDev.toFixed(4)} (c units, 0 = perfect cubic)`
);
console.log(
  `  model residual (predicted - fitted): median ${f(medResid, 4)} ms, ` +
    `worst deviation from that median ${f(modelBad.length ? "SEE ROWS" : Math.max(...ok.map((x) => Math.abs(x.resid - medResid))).toFixed(0), 8)} ms ` +
    `(one frame = ${FRAME_MS} ms; the fit under-reads D by the sub-frame settle-start offset)`
);
console.log(`  fitted zero crossing vs structural landing marker: worst ${f(worstZero, 4)} ms`);
console.log(
  `  fitted D / (ratio * r^curve) across the whole grid: ` +
    `${Number.isFinite(normMean) ? (normMean * DEFAULT_SPEED).toFixed(1) : "n/a"} virtual ms ` +
    `(expected ${ROLL_PHASE_MS}), spread ${(normSpread * 100).toFixed(1)}%`
);

const verdict = {
  sameCurveForBothChannels: worstDev < 0.005,
  rotationAndPositionShareOneClock: Number.isFinite(worstClock) && worstClock < 0.05,
  durationFormulaHolds: modelBad.length === 0 && resids.length === ok.length,
  zeroCrossingMatchesLanding: Number.isFinite(worstZero) && worstZero < 2.5 * FRAME_MS,
  exponentKnobIsLive: Number.isFinite(normSpread) && normSpread < 0.15,
  allCellsRan: ok.length === CURVES.length * RATIOS.length,
};
console.log(
  `\nVERDICT ${Object.entries(verdict)
    .map(([k, v]) => `${k}= ${v}`)
    .join("  ")}`
);
if (modelBad.length) {
  console.log(
    `  off-model rows: ${modelBad.map((x) => `c${x.curve}/r${x.ratio}(pred ${x.dPred}, fit ${x.dRot})`).join(", ")}`
  );
}
console.log("\n--- errors ---");
console.log(errs.length ? errs.slice(0, 6).join("\n") : "  (none)");
await browser.close();
