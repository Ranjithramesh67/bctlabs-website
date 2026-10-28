import { chromium } from "playwright";
import { BASE as base, captureDir, requireEnv } from "./env.mjs";

const email = requireEnv("TOUR_ADMIN_EMAIL");
const password = requireEnv("TOUR_ADMIN_PASSWORD");
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(`${base}/admin/login`, { waitUntil: "load" });
await p.locator("#admin-email").fill(email);
await p.locator("#admin-password").fill(password);
await p.getByRole("button", { name: /sign in/i }).click();
await p.waitForURL((u) => u.pathname.startsWith("/admin"), { timeout: 40000 });
await p.addStyleTag({ content: "nextjs-portal{display:none!important}::-webkit-scrollbar{display:none!important}" });
await p.waitForTimeout(2500);
const h = await p.locator("h1").first().textContent();
await p.screenshot({ path: `${captureDir("more")}/admin-dashboard.png` });
console.log("heading:", h);
await browser.close();
