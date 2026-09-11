// Temporary harness (untracked): report mean abs diff between two captures for a
// set of integer pixel translations of b, to tell a rigid shift from a tone change.
//   node .preview-shots/shift-test.mjs a.png b.png
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";

const [a, b] = process.argv.slice(2);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
const data = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
const out = await page.evaluate(
  async (da, db) => {
    const img = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
    const [ia, ib] = [await img(da), await img(db)];
    const px = (im) => {
      const cv = document.createElement("canvas");
      cv.width = im.width; cv.height = im.height;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(im, 0, 0);
      return ctx.getImageData(0, 0, cv.width, cv.height).data;
    };
    const [pa, pb] = [px(ia), px(ib)];
    const W = ia.width, H = ia.height;
    const meanFor = (dx, dy) => {
      let sum = 0, n = 0;
      for (let y = 2; y < H - 2; y++) {
        for (let x = 2; x < W - 2; x++) {
          const i = (y * W + x) * 4;
          const j = ((y + dy) * W + (x + dx)) * 4;
          sum += (Math.abs(pa[i] - pb[j]) + Math.abs(pa[i + 1] - pb[j + 1]) + Math.abs(pa[i + 2] - pb[j + 2])) / 3;
          n++;
        }
      }
      return Number((sum / n).toFixed(4));
    };
    const res = {};
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) res[`${dx},${dy}`] = meanFor(dx, dy);
    return res;
  },
  data(a),
  data(b)
);
await browser.close();
console.log(JSON.stringify(out, null, 1));
