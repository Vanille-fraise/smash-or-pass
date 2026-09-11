import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900 },
});
const page = await browser.newPage();
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await sleep(3000);
console.log(await page.evaluate(() =>
  Array.from(document.querySelectorAll("button")).map((b) => `${b.getAttribute("aria-label")}|${b.title}|${b.textContent.trim().slice(0, 24)}`).join("\n")
));
console.log("counter:", await page.evaluate(() => document.body.textContent.match(/\d+\/\d+/)?.[0]));
await browser.close();
