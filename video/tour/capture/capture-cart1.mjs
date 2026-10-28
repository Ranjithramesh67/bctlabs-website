import { chromium } from "playwright";
import { BASE as base, captureDir, requireEnv } from "./env.mjs";

const out = captureDir("a2");
const email = requireEnv("TOUR_EMAIL");
const password = requireEnv("TOUR_PASSWORD");
const CSS = `
  nextjs-portal{display:none!important}
  html{scroll-behavior:auto!important;scrollbar-width:none!important}
  ::-webkit-scrollbar{display:none!important}
  *{caret-color:transparent!important}
`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const log = [];

async function shot(name) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${name}.png` });
  log.push(name);
}

await page.goto(`${base}/account/login`, { waitUntil: "load" });
await page.locator("#login-email").fill(email);
await page.locator("#login-password").fill(password);
await page.getByRole("button", { name: /^sign in$/i }).click();
await page.waitForURL((u) => u.pathname === "/account", { timeout: 25000 });

// empty the cart so the totals match the single-item order 4419
await page.goto(`${base}/cart`, { waitUntil: "load" });
for (let i = 0; i < 10; i++) {
  const rm = page.getByRole("button", { name: /^Remove .* from cart$/i }).first();
  if (!(await rm.count())) break;
  await rm.click();
  await page.waitForTimeout(900);
}

await page.goto(`${base}/product/male-dc-to-split-dc-cable`, { waitUntil: "load" });
await page.getByRole("button", { name: /add to cart/i }).first().click();
await page.waitForTimeout(1200);

await page.goto(`${base}/cart`, { waitUntil: "load" });
await page.addStyleTag({ content: CSS });
await shot("cart");

await page.goto(`${base}/checkout`, { waitUntil: "load" });
await page.addStyleTag({ content: CSS });
const y = await page.evaluate(() => window.scrollY);
if (y !== 0) await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await shot("checkout");
await page.getByRole("radio", { name: /pay online/i }).scrollIntoViewIfNeeded();
await shot("checkout-lower");

console.log(log.join("\n"));
await browser.close();
