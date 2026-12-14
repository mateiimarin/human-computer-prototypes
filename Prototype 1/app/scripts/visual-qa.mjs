// Captures the main screens at desktop and phone widths and checks for horizontal overflow.
// Usage: start the app (npm run dev -- --port 3100), then: node scripts/visual-qa.mjs
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const out = "docs/screenshots";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const errors = [];

async function openApp(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/${width > 600 ? "desktop" : "phone"}-exercises.png` });
  return page;
}

for (const [label, width, height] of [["desktop", 1440, 900], ["phone", 390, 844]]) {
  const page = await openApp(width, height);
  const stops = [
    ["task", "/task/t1"],
  ];
  for (const [name, path] of stops) {
    await page.goto(base + path);
    await page.waitForTimeout(1200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 0) errors.push(`Horizontal overflow of ${overflow}px on ${path} at ${width}px`);
    await page.screenshot({ path: `${out}/${label}-${name}.png` });
  }
  // Session journey
  await page.goto(`${base}/task/t1/setup`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/${label}-setup.png` });
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /Continue/ }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${label}-setup-plan.png` });
  await page.getByRole("button", { name: /Start working/ }).click();
  await page.waitForURL("**/work");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${label}-work.png` });
  const steps = [
    "For $n=1$, $T(1)=1=1^2$, so the base case holds.",
    "Assume $T(k+1)=(k+1)^2$ for an integer $k\\geq1$.",
    "From the recurrence, $T(k+1)=T(k)+2(k+1)-1$.",
  ];
  for (const [i, text] of steps.entries()) {
    const pIndex = await page.locator('[data-testid="solution-editor"]').evaluate((editor, idx) => {
      const heading = editor.querySelector(`#attempt-step-${idx}`);
      if (!heading) return -1;
      let el = heading.nextElementSibling;
      while (el && el.tagName !== "P") el = el.nextElementSibling;
      if (!el) return -1;
      return [...editor.querySelectorAll(":scope > p")].indexOf(el);
    }, i);
    if (pIndex >= 0) {
      await page.locator('[data-testid="solution-editor"] > p').nth(pIndex).click();
      await page.keyboard.type(text);
    }
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${label}-work-filled.png` });
  await page.getByRole("button", { name: /Review my attempt/ }).click();
  await page.waitForURL("**/review");
  await page.waitForTimeout(5200);
  await page.screenshot({ path: `${out}/${label}-review.png` });
  await page.getByRole("button", { name: "Finish anyway" }).click();
  await page.getByRole("button", { name: /Continue to reflection/ }).click();
  await page.waitForURL("**/reflect");
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/${label}-reflect.png` });
  await page.context().close();
}

await browser.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Screenshots written to", out);
