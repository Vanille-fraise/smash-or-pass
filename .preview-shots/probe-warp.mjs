import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900 },
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await sleep(2500);
const dump = (tag) => page.evaluate((tag) => {
  const canvases = document.querySelectorAll("canvas").length;
  const imgs = Array.from(document.querySelectorAll("img")).map(i => i.src.split("/").slice(-1)[0]);
  const progress = document.querySelector("span");
  return { tag, canvases, imgs: imgs.slice(0,4), text: document.body.innerText.replace(/\n+/g, " | ").slice(0, 220) };
}, tag);
console.log(JSON.stringify(await dump("idx0"), null, 1));
for (let i = 0; i < 41; i++) {
  await page.click('button[title="Go back to the previous card in the cycle"]');
  await sleep(40);
}
await sleep(2000);
console.log(JSON.stringify(await dump("idx13"), null, 1));
await browser.close();
