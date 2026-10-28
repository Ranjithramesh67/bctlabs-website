import { chromium } from "playwright";
import { BASE, captureDir, requireEnv } from "./env.mjs";

const OUT = captureDir("assets");
const ADMIN_EMAIL = requireEnv("TOUR_ADMIN_EMAIL");
const ADMIN_PASSWORD = requireEnv("TOUR_ADMIN_PASSWORD");

const hideChrome = `
  nextjs-portal{display:none!important}
  [data-nextjs-toast]{display:none!important}
  html{scroll-behavior:auto!important;scrollbar-width:none!important}
  ::-webkit-scrollbar{display:none!important}
`;

async function prep(page) {
  await page.addStyleTag({ content: hideChrome });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(600);
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  const y = await page.evaluate(() => window.scrollY);
  console.log(`${name} scrollY=${y}`);
}

const browser = await chromium.launch();

// 1. admin: flip 4418 to processing through the real UI
const actx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const admin = await actx.newPage();
await admin.goto(`${BASE}/admin/login`, { waitUntil: "load" });
await admin.locator("#admin-email").fill(ADMIN_EMAIL);
await admin.locator("#admin-password").fill(ADMIN_PASSWORD);
await admin.getByRole("button", { name: /sign in/i }).click();
await admin.waitForURL((u) => u.pathname === "/admin", { timeout: 25000 });
await admin.goto(`${BASE}/admin/orders/4418`, { waitUntil: "load" });

const select = admin.locator("select").first();
const options = await select.locator("option").allTextContents();
console.log("status options:", options.join(" | "));
await select.selectOption({ label: "Processing" }).catch(async () => {
  await select.selectOption("wc-processing");
});
const update = admin.getByRole("button", { name: /update status/i });
await update.click();
await admin.waitForTimeout(2500);
console.log("after update url:", admin.url());
console.log("banner:", (await admin.locator("main").innerText()).slice(0, 160).replace(/\n/g, " / "));

// refresh the admin orders list with the new row
await admin.goto(`${BASE}/admin/orders`, { waitUntil: "load" });
await prep(admin);
await shot(admin, "admin-orders");
await actx.close();

// 2. public success page for 4418
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const url = `${BASE}/checkout/success?order=4418&key=wc_1ce426d578a3920ce4877b7a5735d946`;
const res = await page.goto(url, { waitUntil: "load" });
console.log("success status:", res?.status());
console.log("body:", (await page.locator("body").innerText()).slice(0, 220).replace(/\n/g, " / "));
await prep(page);
await shot(page, "success");
await ctx.close();
await browser.close();
