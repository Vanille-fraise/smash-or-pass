import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900 },
});
const page = await browser.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 200)); });
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await sleep(4000);
console.log("buttons:", await page.evaluate(() =>
  Array.from(document.querySelectorAll("button")).map((b) => b.title || b.textContent.slice(0, 24)).slice(0, 12)
));
console.log("canvas:", await page.evaluate(() => document.querySelectorAll("canvas").length));
console.log("errors:", errs.slice(0, 6));
await browser.close();
