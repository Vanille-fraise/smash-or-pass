// Temporary harness (untracked): amplified |a-b| map as PNG.
//   node .preview-shots/edition-diffmap.mjs a.png b.png out.png [gain]
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync } from "node:fs";

const [a, b, out, gainArg] = process.argv.slice(2);
const GAIN = Number(gainArg ?? 4);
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
    const w = ia.width;
    const h = Math.min(ia.height, ib.height);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(ia, 0, 0);
    const pa = ctx.getImageData(0, 0, w, h).data;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(ib, 0, 0);
    const pb = ctx.getImageData(0, 0, w, h).data;
    const outImg = ctx.createImageData(w, h);
    for (let i = 0; i < pa.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        outImg.data[i + c] = Math.min(255, Math.abs(pa[i + c] - pb[i + c]) * gain);
      }
      outImg.data[i + 3] = 255;
    }
    ctx.putImageData(outImg, 0, 0);
    return cv.toDataURL("image/png").split(",")[1];
  },
  data(a),
  data(b),
  GAIN
);
await browser.close();
writeFileSync(out, Buffer.from(png, "base64"));
console.log("wrote", out);
