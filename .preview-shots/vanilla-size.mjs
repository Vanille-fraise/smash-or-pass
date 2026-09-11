import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(2500);
console.log(await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  const vanilla = document.querySelector("canvas") ?
    document.evaluate("//img[contains(@alt,'')]", document, null, 0, null) : null;
  const vImg = Array.from(document.querySelectorAll("img")).find((i) => i.closest("div")?.parentElement?.className?.includes?.("vanillaCard") || i.closest("[class*='vanillaCard']"));
  const c = canvas.getBoundingClientRect();
  const v = vImg.getBoundingClientRect();
  return {
    main: { w: +c.width.toFixed(1), h: +c.height.toFixed(1), cy: +(c.y + c.height / 2).toFixed(1) },
    vanilla: { w: +v.width.toFixed(1), h: +v.height.toFixed(1), cy: +(v.y + v.height / 2).toFixed(1) },
  };
}));
await page.screenshot({ path: new URL("./vanilla-size.png", import.meta.url).pathname, clip: { x: 0, y: 60, width: 1440, height: 840 } });
await browser.close();
