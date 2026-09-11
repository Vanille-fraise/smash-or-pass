// Temporary harness (untracked): persist-to-source smoke test.
//   node .preview-shots/persist-smoke.mjs
import puppeteer from "puppeteer-core";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--enable-unsafe-swiftshader"], defaultViewport: { width: 1280, height: 1600, deviceScaleFactor: 2 } });
const page = await browser.newPage();
await page.goto("http://localhost:3000/en/preview/swipe", { waitUntil: "load", timeout: 90000 });
await sleep(2500);
await page.waitForSelector('button[title="Go back to the previous card in the cycle"]', { timeout: 60000 });

const setSelect = (title, value) =>
  page.evaluate((title, value) => {
    const select = document.querySelector(`select[title="${title}"]`);
    if (!select) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
    setter.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, title, value);

const setInt = (labelText, value) =>
  page.evaluate((labelText, value) => {
    const label = Array.from(document.querySelectorAll("label")).find((l) => l.querySelector("span")?.textContent === labelText);
    const input = label?.querySelector('input[type="range"]');
    if (!input) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, labelText, value);

const setLog = (labelText, mult) =>
  page.evaluate((labelText, mult) => {
    const label = Array.from(document.querySelectorAll("label")).find((l) => l.querySelector("span")?.textContent === labelText);
    const input = label?.querySelector('input[type="range"]');
    if (!input) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, String((Math.log10(mult) + 1) / 2));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, labelText, mult);

await setSelect("Edition (preview only)", "circleHolo");
await sleep(600);
if (!(await setInt("Rings", 6))) throw new Error("Rings slider not found");
if (!(await setLog("Wobble amount", 2))) throw new Error("Wobble amount slider not found");
await sleep(400);
const clicked = await page.evaluate(() => {
  const button = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Set as default");
  if (!button) return false;
  button.click();
  return true;
});
if (!clicked) throw new Error("Set as default button not found");
await sleep(2500);
const status = await page.evaluate(() => document.querySelector("details")?.textContent?.includes("default") );
console.log("persisted", JSON.stringify({ clicked, status }));
await browser.close();
