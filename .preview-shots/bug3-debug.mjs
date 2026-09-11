// Temporary harness (untracked): capture [handoff] debug logs across one promotion.
//   node .preview-shots/bug3-debug.mjs
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PAGE_URL = "http://localhost:3000/en/smash-list/497ed0b2-2c28-4017-b3b0-f2d52373ea75";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"],
  defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
const logs = [];
page.on("console", (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

await page.goto(PAGE_URL, { waitUntil: "load", timeout: 90000 });
await page.waitForSelector('button[aria-label="Like"]', { timeout: 60000 });
await sleep(4000);
logs.length = 0; // ignore load-phase noise

await page.click('button[aria-label="Like"]');
await sleep(2500);

console.log(logs.filter((l) => l.includes("[handoff]") || l.includes("pageerror")).join("\n") || "(no handoff logs)");
console.log("--- other errors ---");
console.log(logs.filter((l) => l.startsWith("[error]") || l.startsWith("[pageerror]")).slice(0, 10).join("\n") || "none");
await browser.close();
