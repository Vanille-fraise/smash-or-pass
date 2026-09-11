// Temporary harness (untracked): numeric pixel-diff stats between two captures.
//   node .preview-shots/edition-diffstats.mjs a.png b.png
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";

const [a, b] = process.argv.slice(2);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
const data = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
const stats = await page.evaluate(
  async (da, db) => {
    const img = async (src) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      return im;
    };
    const [ia, ib] = [await img(da), await img(db)];
    // Clips are card-relative, so captures of different strip heights stay
    // top-aligned and the surplus rows sit at the bottom: compare the common
    // top-aligned region instead of refusing the pair.
    if (ia.width !== ib.width) {
      return { sizeMismatch: [ia.width, ia.height, ib.width, ib.height] };
    }
    const w = ia.width;
    const h = Math.min(ia.height, ib.height);
    const trimmed = ia.height !== ib.height;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(ia, 0, 0);
    const pa = ctx.getImageData(0, 0, w, h).data;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(ib, 0, 0);
    const pb = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    let max = 0;
    let over1 = 0;
    let over4 = 0;
    const n = pa.length / 4;
    for (let i = 0; i < pa.length; i += 4) {
      const d =
        (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2])) / 3;
      sum += d;
      if (d > max) max = d;
      if (d > 1) over1++;
      if (d > 4) over4++;
    }
    return {
      pixels: n,
      trimmed,
      mean: Number((sum / n).toFixed(4)),
      max: Number(max.toFixed(2)),
      pctOver1: Number(((over1 / n) * 100).toFixed(3)),
      pctOver4: Number(((over4 / n) * 100).toFixed(3)),
    };
  },
  data(a),
  data(b)
);
await browser.close();
console.log(JSON.stringify(stats));
