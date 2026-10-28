import { chromium } from "playwright";
import { BASE as base, captureDir, requireEnv } from "./env.mjs";

const out = captureDir("more");
const email = requireEnv("TOUR_EMAIL");
const password = requireEnv("TOUR_PASSWORD");
const adminEmail = requireEnv("TOUR_ADMIN_EMAIL");
const adminPassword = requireEnv("TOUR_ADMIN_PASSWORD");
const CSS = `
  nextjs-portal{display:none!important}
  html{scroll-behavior:auto!important;scrollbar-width:none!important}
  ::-webkit-scrollbar{display:none!important}
  *{caret-color:transparent!important}
`;

const browser = await chromium.launch();
const log = [];

async function prep(page) {
  await page.addStyleTag({ content: CSS });
  await page.waitForLoadState("load");
  await page.waitForTimeout(1300);
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    const step = window.innerHeight * 0.7;
    for (let y = 0; y < h; y += step) {
      document.documentElement.scrollTop = y;
      await new Promise((r) => setTimeout(r, 60));
    }
    document.documentElement.scrollTop = 0;
    await new Promise((r) => setTimeout(r, 300));
  });
  await page.waitForTimeout(800);
}

async function shot(page, name) {
  await page.screenshot({ path: `${out}/${name}.png` });
  log.push(name);
}

// logged-out admin login
const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const login = await ctxA.newPage();
await login.goto(`${base}/admin/login`, { waitUntil: "load" });
await prep(login);
await shot(login, "admin-login");
await ctxA.close();

// staff session
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(`${base}/admin/login`, { waitUntil: "load" });
await p.locator("#admin-email").fill(adminEmail);
await p.locator("#admin-password").fill(adminPassword);
await p.getByRole("button", { name: /sign in/i }).click();
await p.waitForURL((u) => u.pathname.startsWith("/admin"), { timeout: 30000 });

for (const [route, name] of [
  ["/admin", "admin-dashboard"],
  ["/admin/orders", "admin-orders"],
  ["/admin/products", "admin-products"],
  ["/admin/customers", "admin-customers"],
  ["/admin/logistics", "admin-logistics"],
  ["/admin/messages", "admin-messages"],
]) {
  await p.goto(`${base}${route}`, { waitUntil: "load" });
  await prep(p);
  await shot(p, name);
}

// first order detail
await p.goto(`${base}/admin/orders`, { waitUntil: "load" });
await p.waitForTimeout(1200);
const orderHref = await p.locator('a[href^="/admin/orders/"]').first().getAttribute("href");
if (orderHref) {
  await p.goto(`${base}${orderHref}`, { waitUntil: "load" });
  await prep(p);
  await shot(p, "admin-order-detail");
  log.push(`order detail: ${orderHref}`);
}

// products page scrolled for inventory
await p.goto(`${base}/admin/products`, { waitUntil: "load" });
await prep(p);
await p.evaluate(() => window.scrollTo({ top: 420, behavior: "instant" }));
await p.waitForTimeout(700);
await shot(p, "admin-products-mid");
await ctx.close();

// customer-session screens
const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const c = await ctx2.newPage();
await c.goto(`${base}/account/login`, { waitUntil: "load" });
await c.locator("#login-email").fill(email);
await c.locator("#login-password").fill(password);
await c.getByRole("button", { name: /^sign in$/i }).click();
await c.waitForURL((u) => u.pathname === "/account", { timeout: 25000 });

await c.goto(`${base}/category/sensors`, { waitUntil: "load" }).catch(() => {});
await prep(c);
await shot(c, "category");

await c.goto(`${base}/search?q=sensor`, { waitUntil: "load" });
await prep(c);
await shot(c, "search");

await c.goto(`${base}/account/orders`, { waitUntil: "load" });
await prep(c);
await shot(c, "account-orders");

// cart drawer
await c.goto(`${base}/shop`, { waitUntil: "load" });
await c.waitForTimeout(1000);
const addBtn = c.getByRole("button", { name: /add to cart/i }).first();
if (await addBtn.count()) {
  await addBtn.click();
  await c.waitForTimeout(1200);
}
const cartBtn = c.getByRole("button", { name: /cart/i }).first();
if (await cartBtn.count()) {
  await cartBtn.click().catch(() => {});
  await c.waitForTimeout(1400);
}
await shot(c, "cart-drawer");
await ctx2.close();

await browser.close();
console.log(log.join("\n"));
