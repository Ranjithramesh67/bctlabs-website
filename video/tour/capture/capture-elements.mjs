import { chromium } from "playwright";
import { BASE as base, captureDir, requireEnv } from "./env.mjs";

const out = captureDir("elem");
const email = requireEnv("TOUR_ADMIN_EMAIL");
const password = requireEnv("TOUR_ADMIN_PASSWORD");
const CSS = `nextjs-portal{display:none!important} ::-webkit-scrollbar{display:none!important} *{caret-color:transparent!important}`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(`${base}/admin/login`, { waitUntil: "load" });
await p.locator("#admin-email").fill(email);
await p.locator("#admin-password").fill(password);
await p.getByRole("button", { name: /sign in/i }).click();
await p.waitForURL((u) => u.pathname.startsWith("/admin"), { timeout: 30000 });
await p.addStyleTag({ content: CSS });

async function grab(loc, name) {
  if (!(await loc.count())) { console.log("miss", name); return; }
  await loc.first().scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  await loc.first().screenshot({ path: `${out}/${name}.png` });
  console.log("ok", name);
}

await p.goto(`${base}/admin`, { waitUntil: "load" }); await p.waitForTimeout(1200);
await grab(p.locator('section[aria-label="Store statistics"]'), "kpi-grid");
await grab(p.locator('section:has(h2:text-is("Recent orders"))'), "recent-orders");

await p.goto(`${base}/admin/orders/4419`, { waitUntil: "load" }); await p.waitForTimeout(1200);
await grab(p.locator('div:has(> h2:text-is("Shipment"))'), "shipment-card");
await grab(p.locator('div:has(> h2:text-is("Update status"))'), "status-card");
await grab(p.locator('div:has(> div > table)', ).last(), "order-items");

await p.goto(`${base}/admin/products`, { waitUntil: "load" }); await p.waitForTimeout(1200);
await grab(p.locator('div:has(> div > table)').last(), "products-table");

await p.goto(`${base}/admin/customers`, { waitUntil: "load" }); await p.waitForTimeout(1200);
await grab(p.locator('div:has(> div > table)').last(), "customers-table");

await p.goto(`${base}/admin/messages`, { waitUntil: "load" }); await p.waitForTimeout(1200);
await grab(p.locator('main, body').last(), "messages-main");

await p.goto(`${base}/admin/logistics`, { waitUntil: "load" }); await p.waitForTimeout(1200);
await grab(p.locator('main, body').last(), "logistics-main");

await browser.close();
