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
  await page.screenshot({ path: `${out}/${width > 600 ? "desktop" : "phone"}-welcome.png` });
  // The study opens only from the welcome screen
  await page.getByRole("button", { name: /Start the study/ }).click();
  await page.waitForURL("**/task/*");
  return page;
}

for (const [label, width, height] of [["desktop", 1440, 900], ["phone", 390, 844]]) {
  const page = await openApp(width, height);
  const stops = [
    ["task", "/task/saddle-a"],
  ];
  for (const [name, path] of stops) {
    await page.goto(base + path);
    await page.waitForTimeout(1200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 0) errors.push(`Horizontal overflow of ${overflow}px on ${path} at ${width}px`);
    await page.screenshot({ path: `${out}/${label}-${name}.png` });
  }
  // Session journey
  await page.goto(`${base}/task/saddle-a/setup`);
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
    "$f_x=3x^2-3y=0$ and $f_y=3y^2-3x=0$ give $(0,0)$ and $(1,1)$.",
    "$f_{xx}=6x$, $f_{yy}=6y$, $f_{xy}=-3$.",
    "$D(0,0)=-9<0$: saddle. $D(1,1)=27>0$ with $f_{xx}>0$: local minimum.",
  ];
  for (const [i, text] of steps.entries()) await page.locator(`#attempt-${i}`).fill(text);
  await page.locator("#attempt-1").click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${label}-work-filled.png` });
  await page.getByRole("button", { name: /Review my attempt/ }).click();
  await page.waitForURL("**/review");
  await page.waitForTimeout(5200);
  await page.screenshot({ path: `${out}/${label}-review.png` });
  await page.getByRole("button", { name: /finish with this issue open/i }).click();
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
