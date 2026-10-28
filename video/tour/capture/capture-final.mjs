import { chromium, devices } from "playwright";
import { BASE as base, captureDir, requireEnv } from "./env.mjs";

const out = captureDir("a");
const email = requireEnv("TOUR_EMAIL");
const password = requireEnv("TOUR_PASSWORD");
const CSS = `
  nextjs-portal{display:none!important}
  html{scroll-behavior:auto!important;scrollbar-width:none!important}
  ::-webkit-scrollbar{display:none!important}
  *{caret-color:transparent!important}
  *{animation-play-state:running!important}
`;

const browser = await chromium.launch();
const log = [];

async function prep(page) {
  await page.addStyleTag({ content: CSS });
  await page.waitForLoadState("load");
  await page.waitForTimeout(1400);
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    const step = window.innerHeight * 0.7;
    for (let y = 0; y < h; y += step) {
      document.documentElement.scrollTop = y;
      await new Promise((r) => setTimeout(r, 70));
    }
    document.documentElement.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: "instant" });
    await new Promise((r) => setTimeout(r, 400));
  });
  await page.waitForTimeout(900);
  const y = await page.evaluate(() => window.scrollY);
  if (y !== 0) await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(300);
}

async function shot(page, name, opts = {}) {
  await page.screenshot({ path: `${out}/${name}.png`, ...opts });
  const pos = await page.evaluate(() => window.scrollY);
  log.push(`${name} (scrollY=${pos})`);
}

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();

await page.goto(`${base}/account/login`, { waitUntil: "load" });
await page.locator("#login-email").fill(email);
await page.locator("#login-password").fill(password);
await page.getByRole("button", { name: /^sign in$/i }).click();
await page.waitForURL((u) => u.pathname === "/account", { timeout: 25000 });

await page.goto(`${base}/`, { waitUntil: "load" });
await prep(page);
await shot(page, "home");
await page.evaluate(() => window.scrollTo({ top: 720, behavior: "instant" }));
await page.waitForTimeout(700);
await shot(page, "home-mid");

await page.goto(`${base}/shop`, { waitUntil: "load" });
await prep(page);
await shot(page, "shop");

await page.locator('a[href^="/product/"]').first().click();
await prep(page);
await shot(page, "product");

await page.getByRole("button", { name: /add to cart/i }).first().click();
await page.waitForTimeout(1000);
await page.goto(`${base}/shop`, { waitUntil: "load" });
const hrefs = await page.locator('a[href^="/product/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("href")))]);
await page.goto(`${base}${hrefs[2]}`, { waitUntil: "load" });
await page.getByRole("button", { name: /add to cart/i }).first().click();
await page.waitForTimeout(1000);

await page.goto(`${base}/cart`, { waitUntil: "load" });
await prep(page);
await shot(page, "cart");

await page.goto(`${base}/checkout`, { waitUntil: "load" });
await prep(page);
await shot(page, "checkout");

await page.getByRole("radio", { name: /pay online/i }).scrollIntoViewIfNeeded();
await page.waitForTimeout(700);
await shot(page, "checkout-lower");

await page.goto(`${base}/account`, { waitUntil: "load" });
await prep(page);
await shot(page, "account");
await page.getByRole("heading", { name: "Saved addresses" }).scrollIntoViewIfNeeded();
await page.waitForTimeout(900);
await shot(page, "account-addresses");

await page.goto(`${base}/checkout`, { waitUntil: "load" });
await prep(page);
await page.getByRole("radio", { name: /pay online/i }).check();
await page.waitForTimeout(3000);
await page.getByRole("button", { name: /^place order$/i }).click();
await page.getByTestId("cashfree-dropin-status").waitFor({ state: "visible", timeout: 40000 });
await page.waitForFunction(
  () => /ready|could not|error/i.test(document.querySelector('[data-testid="cashfree-dropin-status"]')?.textContent ?? ""),
  undefined,
  { timeout: 60000 },
).catch(() => {});
await page.waitForTimeout(4000);
await page.getByTestId("cashfree-dropin-status").scrollIntoViewIfNeeded();
await page.waitForTimeout(1500);
await shot(page, "payment");
const box = await page.locator("#cashfree-dropin-container").boundingBox();
if (box) {
  await page.screenshot({
    path: `${out}/payment-card.png`,
    clip: { x: Math.max(0, box.x - 24), y: Math.max(0, box.y - 90), width: Math.min(1440 - box.x, box.width + 48), height: Math.min(900 - Math.max(0, box.y - 90), box.height + 200) },
  });
  log.push("payment-card");
}
log.push(`payment status: ${await page.getByTestId("cashfree-dropin-status").textContent()}`);
await ctx.close();

const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p2 = await ctx2.newPage();
await p2.goto(`${base}/account/login`, { waitUntil: "load" });
await p2.locator("#login-email").fill(email);
await p2.locator("#login-password").fill(password);
await p2.getByRole("button", { name: /^sign in$/i }).click();
await p2.waitForURL((u) => u.pathname === "/account", { timeout: 25000 });
await p2.goto(`${base}/shop`, { waitUntil: "load" });
const h2 = await p2.locator('a[href^="/product/"]').first().getAttribute("href");
await p2.goto(`${base}${h2}`, { waitUntil: "load" });
await p2.getByRole("button", { name: /add to cart/i }).first().click();
await p2.waitForTimeout(1000);
await p2.goto(`${base}/checkout`, { waitUntil: "load" });
await prep(p2);
await p2.getByRole("radio", { name: /cash on delivery/i }).check();
await p2.waitForTimeout(700);
await p2.getByRole("button", { name: /^place order$/i }).click();
await p2.waitForURL(/checkout\/success/, { timeout: 40000 });
await prep(p2);
await shot(p2, "success");
await p2.goto(`${base}/order-tracking`, { waitUntil: "load" });
await prep(p2);
await shot(p2, "tracking");
await ctx2.close();

const mctx = await browser.newContext({ ...devices["iPhone 13"] });
const mp = await mctx.newPage();
await mp.goto(`${base}/`, { waitUntil: "load" });
await prep(mp);
await shot(mp, "mobile-home");
await mp.goto(`${base}/shop`, { waitUntil: "load" });
await prep(mp);
await shot(mp, "mobile-shop");
await mp.goto(`${base}/cart`, { waitUntil: "load" });
await prep(mp);
await shot(mp, "mobile-cart");
await mctx.close();

await browser.close();
console.log(log.join("\n"));
