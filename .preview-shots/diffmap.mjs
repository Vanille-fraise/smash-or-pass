// Temporary harness (untracked): amplified pixel-diff heatmap between two
// captures, to locate WHERE a slider actually changes pixels.
//   node .preview-shots/diffmap.mjs a.png b.png out.png [gain]
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync } from "node:fs";

const [a, b, out, gainArg] = process.argv.slice(2);
const GAIN = Number(gainArg ?? 8);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
const data = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
const png = await page.evaluate(
  async (da, db, gain) => {
    const img = async (src) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      return im;
    };
    const [ia, ib] = [await img(da), await img(db)];
    const cv = document.createElement("canvas");
    cv.width = ia.width;
    cv.height = ia.height;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(ia, 0, 0);
    const pa = ctx.getImageData(0, 0, cv.width, cv.height);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(ib, 0, 0);
    const pb = ctx.getImageData(0, 0, cv.width, cv.height);
    const out = ctx.createImageData(cv.width, cv.height);
    for (let i = 0; i < pa.data.length; i += 4) {
      const d =
        (Math.abs(pa.data[i] - pb.data[i]) +
          Math.abs(pa.data[i + 1] - pb.data[i + 1]) +
          Math.abs(pa.data[i + 2] - pb.data[i + 2])) /
        3;
      const v = Math.min(255, d * gain);
      out.data[i] = v;
      out.data[i + 1] = v;
      out.data[i + 2] = v;
      out.data[i + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
    return cv.toDataURL("image/png").split(",")[1];
  },
  data(a),
  data(b),
  GAIN
);
writeFileSync(out, Buffer.from(png, "base64"));
await browser.close();
console.log("wrote", out);
